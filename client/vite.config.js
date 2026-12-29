// Vite config: React plugin, dev server on 5173, and the /api, /uploads and /socket.io proxy to the API server.
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The API server Vite proxies to. Default: the normal dev server on 5000.
// A second, separate pair can run with e.g. API_TARGET=http://localhost:5055 vite --port 5174
const API_TARGET = process.env.API_TARGET || 'http://localhost:5000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': API_TARGET,
      '/uploads': API_TARGET,
      '/socket.io': { target: API_TARGET, ws: true },
    },
  },
})
