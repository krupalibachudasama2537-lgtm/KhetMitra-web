import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { offlinePlugin } from './pwa/offlinePlugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), offlinePlugin()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // only React gets a shared long-cache chunk; everything else (Radix, Recharts, sonner…)
          // is split by the router so the landing page never downloads dashboard-only code
          groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ }],
        },
      },
    },
  },
})
