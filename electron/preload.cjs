const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('pomofreeDesktop', {
  isDesktop: true,
  showNotification: (title, body) =>
    ipcRenderer.invoke('pomofree:show-notification', { title, body }),
})
