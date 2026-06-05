import { defineConfig } from 'vite'
import { resolve } from 'path'

export default defineConfig({
  // Vite procesa los archivos desde la carpeta public/
  root: 'public',
  publicDir: false, // imgs y assets ya están dentro de public/

  server: {
    open: true,   // abre el browser automáticamente con: npm run dev
    port: 5173
  },

  build: {
    outDir: resolve(__dirname, 'dist'), // salida absoluta al root/dist
    emptyOutDir: true,

    // Multi-page: una entrada por cada HTML
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'public/index.html'),
        ia:   resolve(__dirname, 'public/ia.html')
      }
    }
  }
})