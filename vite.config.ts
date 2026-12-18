import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/pomofree/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['pomofree.svg', 'timer-complete.mp3'],
      manifest: {
        name: 'Pomofree',
        short_name: 'Pomofree',
        description: 'A calm, focused Pomodoro timer',
        theme_color: '#0b0d10',
        background_color: '#0b0d10',
        display: 'standalone',
        icons: [
          {
            src: 'pomofree.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
})
