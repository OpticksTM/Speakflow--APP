import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const { SPEAKFLOW_API_TARGET } = loadEnv(mode, process.cwd(), 'SPEAKFLOW_')
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        manifest: false,
        registerType: 'autoUpdate',
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,webp,png,webmanifest}'],
          globIgnores: ['**/mascotScene-*.js'],
          navigateFallbackDenylist: [/^\/api\//],
        },
      }),
    ],
    server: {
      proxy: { '/api': SPEAKFLOW_API_TARGET || 'http://127.0.0.1:3000' },
    },
  }
})
