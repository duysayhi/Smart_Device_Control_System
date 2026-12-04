const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopSettings', Object.freeze({
  get: () => ipcRenderer.invoke('settings:get'),
  selectAdb: () => ipcRenderer.invoke('settings:adb'),
  save: (key, adbPath) => ipcRenderer.invoke('settings:save', { key, adbPath }),
  openGoogle: () => ipcRenderer.invoke('settings:google'),
  openAndroid: () => ipcRenderer.invoke('settings:android'),
}));
