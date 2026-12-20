interface PomofreeDesktopApi {
  isDesktop: true
  showNotification: (title: string, body: string) => Promise<boolean>
  onTimerAction: (callback: (action: 'toggle' | 'reset') => void) => void
  setLoginStart: (enabled: boolean) => Promise<boolean>
  setDnd: (enabled: boolean) => Promise<boolean>
}

interface Window {
  pomofreeDesktop?: PomofreeDesktopApi
}
