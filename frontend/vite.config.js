import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Tailwind v4 se configura desde el CSS (src/index.css): no lleva tailwind.config.js
export default defineConfig({
  // En local/base por defecto es '/'. En GitHub Pages se compila con
  // VITE_BASE_PATH=/lingerie-luxury/ para que los assets y rutas residan bajo ese prefijo.
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
  },
})
