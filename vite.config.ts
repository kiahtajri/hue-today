import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Relative base: the same build works at a domain root, in a GitHub Pages
// sub-folder, or anywhere else, without being edited.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt', // wait for "Update now"; see src/lib/update.ts
      injectRegister: null,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], cleanupOutdatedCaches: true, clientsClaim: true, importScripts: ['sw-handoff.js'], globIgnores: ['**/registerSW.js', '**/sw-handoff.js'] },
      manifest: {
        id: 'hue-today',
        name: 'hue today.',
        short_name: 'hue today.',
        description: 'a little colour goes a long way. A daily outfit colour companion.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#fff0cf',
        theme_color: '#fff0cf',
        categories: ['lifestyle'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
