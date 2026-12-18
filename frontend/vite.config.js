import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const { SPEAKFLOW_API_TARGET } = loadEnv(mode, process.cwd(), 'SPEAKFLOW_')
  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: { '/api': SPEAKFLOW_API_TARGET || 'http://127.0.0.1:3000' },
    },
  }
})
