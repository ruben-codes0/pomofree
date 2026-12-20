const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('pomofreeDesktop', {
  isDesktop: true,
  showNotification: (title, body) =>
    ipcRenderer.invoke('pomofree:show-notification', { title, body }),
  onTimerAction: (callback) =>
    ipcRenderer.on('pomofree:timer-action', (_event, action) => callback(action)),
  setLoginStart: (enabled) => ipcRenderer.invoke('pomofree:set-login-start', enabled),
  setDnd: (enabled) => ipcRenderer.invoke('pomofree:set-dnd', enabled),
})
