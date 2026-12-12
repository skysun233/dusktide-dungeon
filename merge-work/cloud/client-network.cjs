'use strict';
const {readFileSync} = require('node:fs');
const {isIP, SocketAddress} = require('node:net');

function numericAddress(raw) {
  let family = isIP(raw);
  if (!family || raw.includes('%')) return null;
  let address = new SocketAddress({address:raw,family:family===4?'ipv4':'ipv6'}).address;
  if (address.startsWith('::ffff:') && isIP(address.slice(7))===4) {
    address = address.slice(7);
    family = 4;
  }
  const octets = value => value.split('.').reduce((result, part)=>(result<<8n)+BigInt(part),0n);
  if (family===4) return {family, number:octets(address), quotaKey:address};
  const tail = address.slice(address.lastIndexOf(':')+1);
  if (tail.includes('.')) {
    const suffix = octets(tail);
    address = address.slice(0,-tail.length)+(suffix>>16n).toString(16)+':'+(suffix&0xffffn).toString(16);
  }
  const [left,right] = address.split('::');
  const groups = left ? left.split(':') : [];
  if (right!==undefined) {
    const suffix = right ? right.split(':') : [];
    groups.push(...Array(8-groups.length-suffix.length).fill('0'),...suffix);
  }
  const number = groups.reduce((result, part)=>(result<<16n)+BigInt('0x'+part),0n);
  return {family, number, quotaKey:'v6-'+(number>>64n).toString(16)};
}

function peerAddress(req, localProxy) {
  const peer = req.socket.remoteAddress;
  if (!localProxy) return numericAddress(peer);
  if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(peer)) return null;
  const forwarded = req.headers['x-dungeon-client-ip'];
  return typeof forwarded==='string' ? numericAddress(forwarded) : null;
}

function loadMainlandRanges(file) {
  const loaded = JSON.parse(readFileSync(file,'utf8'));
  if (loaded.country!=='CN') throw Error('Expected mainland China IP range data');
  const ranges = {};
  for (const family of [4,6]) {
    const entries = loaded.ranges?.[family];
    if (!Array.isArray(entries) || entries.length===0) throw Error(`Missing IPv${family} ranges`);
    const limit = 1n<<BigInt(family===4?32:128);
    let previous = -1n;
    ranges[family] = entries.map(([first,last])=>{
      if (!/^[0-9a-f]{1,32}$/.test(first) || !/^[0-9a-f]{1,32}$/.test(last)) throw Error('Invalid IP range data');
      const start=BigInt('0x'+first), end=BigInt('0x'+last);
      if (start<=previous || end<start || end>=limit) throw Error('Invalid IP range order');
      previous=end;
      return [start,end];
    });
  }
  return address=>{
    if (!address) return false;
    const values = ranges[address.family];
    let low=0, high=values.length-1;
    while (low<=high) {
      const middle=Math.floor((low+high)/2), [start,end]=values[middle];
      if (address.number<start) high=middle-1;
      else if (address.number>end) low=middle+1;
      else return true;
    }
    return false;
  };
}

module.exports = {peerAddress,loadMainlandRanges};
