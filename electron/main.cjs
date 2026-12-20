const { app, BrowserWindow, Notification, globalShortcut, ipcMain, shell } = require('electron')
const path = require('node:path')
const { execFile } = require('node:child_process')

let dndPreviousValues = {}

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
}

function setLinuxDnd(enabled) {
  if (process.platform !== 'linux') return false

  const settings = [
    ['org.gnome.desktop.notifications', 'show-banners'],
    ['org.gnome.desktop.notifications', 'show-in-lock-screen'],
    ['org.gnome.desktop.notifications', 'enable-sound-alerts'],
  ]
  let handled = false

  settings.forEach(([schema, key]) => {
    const stateKey = `${schema}:${key}`
    if (enabled) {
      execFile('gsettings', ['get', schema, key], (error, stdout) => {
        if (error) return
        dndPreviousValues[stateKey] = stdout.trim()
        execFile('gsettings', ['set', schema, key, 'false'])
      })
    } else if (Object.prototype.hasOwnProperty.call(dndPreviousValues, stateKey)) {
      execFile('gsettings', ['set', schema, key, dndPreviousValues[stateKey]], () => {
        delete dndPreviousValues[stateKey]
      })
    } else {
      execFile('gsettings', ['reset', schema, key])
    }
    handled = true
  })
  return handled
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 720,
    minHeight: 600,
    title: 'Pomofree',
    backgroundColor: '#0b0d10',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  })

  const devUrl = process.env.ELECTRON_START_URL
  if (devUrl) {
    window.loadURL(devUrl)
  } else {
    window.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

app.whenReady().then(() => {
  app.on('second-instance', () => {
    const window = BrowserWindow.getAllWindows()[0]
    if (!window) return
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
  })

  createWindow()

  globalShortcut.register('CommandOrControl+Alt+P', () => {
    const window = BrowserWindow.getAllWindows()[0]
    window?.webContents.send('pomofree:timer-action', 'toggle')
  })
  globalShortcut.register('CommandOrControl+Alt+R', () => {
    const window = BrowserWindow.getAllWindows()[0]
    window?.webContents.send('pomofree:timer-action', 'reset')
  })

  ipcMain.handle('pomofree:set-dnd', (_event, enabled) => {
    return setLinuxDnd(Boolean(enabled))
  })

  ipcMain.handle('pomofree:set-login-start', (_event, enabled) => {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      openAsHidden: true,
    })
    return app.getLoginItemSettings().openAtLogin
  })

  ipcMain.handle('pomofree:show-notification', (_event, { title, body }) => {
    if (!Notification.isSupported()) return false
    const notification = new Notification({ title, body, silent: false })
    notification.on('click', () => {
      const window = BrowserWindow.getAllWindows()[0]
      if (window) {
        if (window.isMinimized()) window.restore()
        window.show()
        window.focus()
      }
    })
    notification.show()
    return true
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  if (Object.keys(dndPreviousValues).length > 0) setLinuxDnd(false)
  globalShortcut.unregisterAll()
})
