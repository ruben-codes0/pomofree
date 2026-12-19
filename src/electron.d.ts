interface PomofreeDesktopApi {
  isDesktop: true
  showNotification: (title: string, body: string) => Promise<boolean>
}

interface Window {
  pomofreeDesktop?: PomofreeDesktopApi
}
