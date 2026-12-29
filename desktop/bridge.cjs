// The few things the game's menu may ask the app to do. Runs inside the window, before the page does.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  load: () => ipcRenderer.sendSync('load'),
  save: (player) => ipcRenderer.send('save', player),
  about: () => ipcRenderer.invoke('about'),
  quit: () => ipcRenderer.send('quit'),
  setFull: (on) => ipcRenderer.send('full', on),
  onFull: (tell) => { ipcRenderer.on('full', (e, on) => tell(on)); },
  icons: (yes) => ipcRenderer.invoke('icons', yes),
});
