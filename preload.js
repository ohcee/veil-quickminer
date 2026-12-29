const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('qm', {
  validateAddress: (addr) => ipcRenderer.invoke('validate-address', addr),
  detectHardware: () => ipcRenderer.invoke('detect-hardware'),
  readVeilConf: () => ipcRenderer.invoke('read-veil-conf'),
  getPools: () => ipcRenderer.invoke('get-pools'),
  getMiners: () => ipcRenderer.invoke('get-miners'),
  getVersion: () => ipcRenderer.invoke('get-version'),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  startMining: (cfg) => ipcRenderer.invoke('start-mining', cfg),
  stopMining: () => ipcRenderer.invoke('stop-mining'),
  onMiningEvent: (cb) => {
    ipcRenderer.on('mining-event', (e, ev) => cb(ev));
  },
});
