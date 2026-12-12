'use strict';
/* Offline single-player adapter. No sockets, accounts, relay or server dependency. */
(() => {
  const noop = () => {};
  const offline = () => { G.net.status = '独立离线版不提供联机'; };
  G.net = {
    role: null, ws: null, connected: false, peer: false, pendingPick: null,
    myHero: null, guestHero: null, guestReady: false, meta: null, buff: null,
    lostPeer: false, toastT: 0, toast: '', transT: 0, status: '', ips: [], port: 0,
    active: () => false, isHost: () => false, isGuest: () => false,
    takeGuestInput: () => null, buffWaiting: () => false,
    connect: offline, hostCreate: offline, guestJoin: offline,
    hostTick: noop, guestTick: noop, beginBuffChoice: noop,
    guestPickBuff: noop, sendFloor: noop, onHeroPicked: noop,
    reset() { this.role = this.pendingPick = this.buff = this.meta = null; this.connected = this.peer = this.guestReady = this.lostPeer = false; this.status = ''; }
  };
})();
