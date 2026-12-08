import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

// One page per year: /honesty_coincard/2026/, /honesty_coincard/2027/ ...
// Add the new year's folder here each year.
export default defineConfig({
  plugins: [react()],
  base: '/honesty_coincard/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        y2026: resolve(__dirname, '2026/index.html'),
        y2027: resolve(__dirname, '2027/index.html'),
      },
    },
  },
})
