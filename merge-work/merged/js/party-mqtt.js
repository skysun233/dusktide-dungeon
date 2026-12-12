'use strict';
/*
 * Minimal MQTT 3.1.1 client over WebSocket, written for this project (MIT, see LICENSE).
 *
 * It replaces the previously bundled MQTT.js build and implements only what the
 * four-player signalling channel in party-room.js uses:
 *   mqtt.connect(url, {clean, protocolVersion, reconnectPeriod, connectTimeout, keepalive})
 *   client.on('connect' | 'message' | 'close' | 'error' | 'reconnect', handler)
 *   client.subscribe(topic, [options], callback)     callback(err, [{topic, qos}])
 *   client.publish(topic, payload, [options], callback)
 *   client.unsubscribe(topic, callback)
 *   client.connected, client.end([force], [callback])
 *
 * Payloads arrive as Uint8Array, so payload.subarray() keeps working.
 * Not implemented on purpose: username/password, will messages, MQTT 5, QoS 2 publishing.
 */
var mqtt = (() => {
  'use strict';
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const randomId = bytes => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, '0')).join('');

  function encodeString(text) {
    const bytes = encoder.encode(text);
    if (bytes.length > 0xffff) throw new Error('MQTT string is too long');
    const out = new Uint8Array(2 + bytes.length);
    out[0] = bytes.length >> 8;
    out[1] = bytes.length & 0xff;
    out.set(bytes, 2);
    return out;
  }

  function decodeString(bytes, offset) {
    if (offset + 2 > bytes.length) throw new Error('truncated MQTT string');
    const start = offset + 2, end = start + ((bytes[offset] << 8) | bytes[offset + 1]);
    if (end > bytes.length) throw new Error('truncated MQTT string');
    return { value: decoder.decode(bytes.subarray(start, end)), next: end };
  }

  function concat(parts) {
    let size = 0;
    for (const part of parts) size += part.length;
    const out = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) { out.set(part, offset); offset += part.length; }
    return out;
  }

  function packet(type, flags, body) {
    const header = [];
    let length = body.length;
    do {
      let digit = length % 128;
      length = Math.floor(length / 128);
      if (length > 0) digit |= 0x80;
      header.push(digit);
    } while (length > 0);
    return concat([Uint8Array.of((type << 4) | flags), Uint8Array.from(header), body]);
  }

  const idBytes = id => Uint8Array.of(id >> 8, id & 0xff);

  function packetId(body, offset) {
    if (offset + 2 > body.length) throw new Error('truncated packet id');
    return (body[offset] << 8) | body[offset + 1];
  }

  function toBytes(payload) {
    if (typeof payload === 'string') return encoder.encode(payload);
    if (payload instanceof Uint8Array) return payload;
    if (payload instanceof ArrayBuffer) return new Uint8Array(payload);
    if (ArrayBuffer.isView(payload)) return new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength);
    throw new Error('unsupported MQTT payload');
  }

  function createClient(url, options) {
    const opts = Object.assign({ clean: true, protocolVersion: 4, reconnectPeriod: 1500, connectTimeout: 30000, keepalive: 60 }, options);
    if (opts.protocolVersion !== 4) throw new Error('only MQTT 3.1.1 is supported');
    const handlers = new Map();
    const pending = new Map();   // packet id -> {kind, callback, topics, qos}
    const incoming = new Map();  // QoS 2 messages waiting for PUBREL
    const client = { connected: false, reconnecting: false, disconnecting: false };
    let queue = [];              // subscriptions requested while offline
    let socket = null, buffer = new Uint8Array(0), ended = false;
    let nextId = 1, connectTimer = 0, reconnectTimer = 0, pingTimer = 0, pingOutstanding = false;

    function emit(event, a, b, c) {
      const list = handlers.get(event);
      if (!list) return;
      for (const handler of list.slice()) {
        try { handler(a, b, c); }
        catch (error) { if (event !== 'error') emit('error', error); }
      }
    }

    function call(callback, a, b) {
      if (typeof callback !== 'function') return;
      try { callback(a, b); } catch (error) { emit('error', error); }
    }

    function send(bytes) {
      if (!socket || socket.readyState !== 1) throw new Error('socket is not open');
      socket.send(bytes);
    }

    function nextPacketId() {
      const id = nextId;
      nextId = nextId >= 0xffff ? 1 : nextId + 1;
      return id;
    }

    function open() {
      if (ended) return;
      reconnectTimer = 0;
      buffer = new Uint8Array(0);
      pingOutstanding = false;
      let ws;
      try { ws = new WebSocket(url, ['mqtt']); }
      catch (error) { fail(error); return; }
      socket = ws;
      ws.binaryType = 'arraybuffer';
      connectTimer = setTimeout(() => fail(new Error('connect timeout')), opts.connectTimeout);
      ws.onopen = () => { if (socket === ws) sendConnect(); };
      ws.onmessage = event => { if (socket === ws) { try { receive(event.data); } catch (error) { fail(error); } } };
      ws.onerror = () => { if (socket === ws) emit('error', new Error('websocket error')); };
      ws.onclose = () => { if (socket === ws) closed(); };
    }

    function fail(error) {
      emit('error', error instanceof Error ? error : new Error(String(error)));
      const ws = socket;
      if (!ws || ws.readyState === 3) { closed(); return; }
      try { ws.close(); } catch (closeError) { closed(); }
    }

    function closed() {
      client.connected = false;
      socket = null;
      buffer = new Uint8Array(0);
      clearTimeout(connectTimer); connectTimer = 0;
      clearInterval(pingTimer); pingTimer = 0;
      pingOutstanding = false;
      for (const entry of pending.values()) call(entry.callback, new Error('connection closed'));
      pending.clear();
      incoming.clear();
      queue = [];
      emit('close');
      if (ended) return;
      client.reconnecting = true;
      reconnectTimer = setTimeout(open, opts.reconnectPeriod);
      emit('reconnect');
    }

    function sendConnect() {
      const keepalive = Math.max(0, Math.floor(opts.keepalive) || 0);
      const body = concat([
        encodeString('MQTT'),
        Uint8Array.of(4, opts.clean === false ? 0 : 2, keepalive >> 8, keepalive & 0xff),
        encodeString('wn' + randomId(10))
      ]);
      send(packet(1, 0, body));
    }

    function startKeepalive() {
      clearInterval(pingTimer);
      pingOutstanding = false;
      if (!opts.keepalive) return;
      pingTimer = setInterval(() => {
        if (pingOutstanding) { fail(new Error('keepalive timeout')); return; }
        pingOutstanding = true;
        try { send(packet(12, 0, new Uint8Array(0))); }
        catch (error) { fail(error); }
      }, opts.keepalive * 1000);
    }

    function receive(data) {
      const chunk = data instanceof ArrayBuffer ? new Uint8Array(data)
        : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : null;
      if (!chunk) return;
      buffer = buffer.length ? concat([buffer, chunk]) : chunk;
      for (;;) {
        if (buffer.length < 2) return;
        let size = 0, multiplier = 1, index = 1, digit;
        do {
          if (index >= buffer.length) return;
          if (index > 4) throw new Error('malformed remaining length');
          digit = buffer[index++];
          size += (digit & 0x7f) * multiplier;
          multiplier *= 128;
        } while (digit & 0x80);
        const total = index + size;
        if (buffer.length < total) return;
        const type = buffer[0] >> 4, flags = buffer[0] & 0x0f, body = buffer.subarray(index, total);
        buffer = buffer.subarray(total);
        handle(type, flags, body);
      }
    }

    function handle(type, flags, body) {
      switch (type) {
        case 2: return onConnack(body);
        case 3: return onPublish(flags, body);
        case 4: case 7: return settle(body);
        case 5: return send(packet(6, 2, idBytes(packetId(body, 0))));
        case 6: return onPubrel(body);
        case 9: return onSuback(body);
        case 11: return onUnsuback(body);
        case 13: pingOutstanding = false; return;
        case 14: throw new Error('broker closed the connection');
      }
    }

    function onConnack(body) {
      if (body.length < 2) throw new Error('malformed CONNACK');
      if (body[1] !== 0) throw new Error('connection refused by broker (code ' + body[1] + ')');
      clearTimeout(connectTimer); connectTimer = 0;
      client.connected = true;
      client.reconnecting = false;
      startKeepalive();
      const queued = queue;
      queue = [];
      for (const entry of queued) sendSubscribe(entry);
      emit('connect', { sessionPresent: body[0] === 1 });
    }

    function onPublish(flags, body) {
      const topic = decodeString(body, 0);
      const qos = (flags >> 1) & 3;
      let offset = topic.next, id = 0;
      if (qos > 0) { id = packetId(body, offset); offset += 2; }
      const payload = body.slice(offset);
      const message = { topic: topic.value, qos, retain: (flags & 1) === 1, dup: (flags & 8) === 8, messageId: id };
      if (qos === 1) send(packet(4, 0, idBytes(id)));
      if (qos === 2) { send(packet(5, 0, idBytes(id))); incoming.set(id, [topic.value, payload, message]); return; }
      emit('message', topic.value, payload, message);
    }

    function onPubrel(body) {
      const id = packetId(body, 0);
      send(packet(7, 0, idBytes(id)));
      const stored = incoming.get(id);
      if (!stored) return;
      incoming.delete(id);
      emit('message', stored[0], stored[1], stored[2]);
    }

    function settle(body) {
      const id = packetId(body, 0), entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      call(entry.callback, null);
    }

    function onSuback(body) {
      const id = packetId(body, 0), entry = pending.get(id);
      if (!entry || entry.kind !== 'subscribe') return;
      pending.delete(id);
      const codes = body.subarray(2);
      call(entry.callback, null, entry.topics.map((topic, index) => ({ topic, qos: index < codes.length ? codes[index] : 128 })));
    }

    function onUnsuback(body) {
      const id = packetId(body, 0), entry = pending.get(id);
      if (!entry || entry.kind !== 'unsubscribe') return;
      pending.delete(id);
      call(entry.callback, null);
    }

    function sendSubscribe(entry) {
      const id = nextPacketId(), parts = [idBytes(id)];
      for (const topic of entry.topics) parts.push(encodeString(topic), Uint8Array.of(entry.qos));
      pending.set(id, entry);
      try { send(packet(8, 2, concat(parts))); }
      catch (error) { pending.delete(id); call(entry.callback, error); }
    }

    client.on = (event, handler) => {
      if (typeof handler === 'function') {
        if (!handlers.has(event)) handlers.set(event, []);
        handlers.get(event).push(handler);
      }
      return client;
    };
    client.once = (event, handler) => {
      const wrapper = (a, b, c) => { client.off(event, wrapper); handler(a, b, c); };
      return client.on(event, wrapper);
    };
    client.off = client.removeListener = (event, handler) => {
      const list = handlers.get(event), index = list ? list.indexOf(handler) : -1;
      if (index >= 0) list.splice(index, 1);
      return client;
    };
    client.removeAllListeners = event => {
      if (event === undefined) handlers.clear(); else handlers.delete(event);
      return client;
    };
    client.subscribe = (topic, options, callback) => {
      if (typeof options === 'function') { callback = options; options = {}; }
      const qos = options && Number.isInteger(options.qos) ? Math.max(0, Math.min(2, options.qos)) : 0;
      const entry = { kind: 'subscribe', callback, topics: Array.isArray(topic) ? topic.slice() : [topic], qos };
      if (!client.connected) { queue.push(entry); return client; }
      sendSubscribe(entry);
      return client;
    };
    client.unsubscribe = (topic, callback) => {
      if (!client.connected) { call(callback, new Error('not connected')); return client; }
      const id = nextPacketId(), parts = [idBytes(id)];
      for (const item of Array.isArray(topic) ? topic : [topic]) parts.push(encodeString(item));
      pending.set(id, { kind: 'unsubscribe', callback });
      try { send(packet(10, 2, concat(parts))); }
      catch (error) { pending.delete(id); call(callback, error); }
      return client;
    };
    client.publish = (topic, payload, options, callback) => {
      if (typeof options === 'function') { callback = options; options = {}; }
      options = options || {};
      const qos = Number.isInteger(options.qos) ? options.qos : 0;
      if (qos < 0 || qos > 1) { call(callback, new Error('only QoS 0 and 1 publishing is supported')); return client; }
      if (ended) { call(callback, new Error('client is ending')); return client; }
      if (!client.connected) { call(callback, new Error('not connected')); return client; }
      const parts = [encodeString(topic)];
      let id = 0;
      if (qos) { id = nextPacketId(); parts.push(idBytes(id)); pending.set(id, { kind: 'publish', callback }); }
      parts.push(toBytes(payload));
      const flags = (options.dup ? 8 : 0) | (qos << 1) | (options.retain ? 1 : 0);
      try { send(packet(3, flags, concat(parts))); }
      catch (error) { if (id) pending.delete(id); call(callback, error); return client; }
      if (!qos) call(callback, null);
      return client;
    };
    client.end = (force, options, callback) => {
      if (typeof force === 'function') { callback = force; force = false; }
      if (typeof options === 'function') { callback = options; }
      if (ended) { call(callback, null); return client; }
      ended = true;
      client.disconnecting = true;
      clearTimeout(reconnectTimer); reconnectTimer = 0;
      clearTimeout(connectTimer); connectTimer = 0;
      clearInterval(pingTimer); pingTimer = 0;
      const ws = socket;
      if (ws && ws.readyState === 1) { try { ws.send(packet(14, 0, new Uint8Array(0))); } catch (error) { /* closing anyway */ } }
      if (ws && ws.readyState !== 3) { try { ws.close(); } catch (closeError) { closed(); } }
      else closed();
      call(callback, null);
      return client;
    };

    open();
    return client;
  }

  return { connect: (url, options) => createClient(url, options) };
})();
