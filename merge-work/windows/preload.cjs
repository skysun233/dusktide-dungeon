'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('WhaleDungeonDisplay', {
  getState: () => ipcRenderer.invoke('dungeon-display:state'),
  toggle: () => ipcRenderer.invoke('dungeon-display:toggle'),
  onChange: callback => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, state) => callback({ fullscreen: state.fullscreen === true });
    ipcRenderer.on('dungeon-display:changed', listener);
    return () => ipcRenderer.removeListener('dungeon-display:changed', listener);
  }
});
contextBridge.exposeInMainWorld('WhaleCloud', {
  send:(method,route,token,body)=>ipcRenderer.invoke('dungeon-cloud:send',method,route,token,body),
});
contextBridge.exposeInMainWorld('WhaleRoom', {
  copyRoomCode:code=>ipcRenderer.invoke('dungeon-room:copy',code),
});
contextBridge.exposeInMainWorld('WhaleNet', {
  read:()=>ipcRenderer.sendSync('dungeon-net:read'),
  save:record=>ipcRenderer.sendSync('dungeon-net:save',record),
  clear:()=>ipcRenderer.sendSync('dungeon-net:clear'),
});
