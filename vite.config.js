import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: [
      '@supabase/supabase-js', 
      'tslib',
      'xlsx',
      'jspdf',
      'jspdf-autotable'
    ]
  },
  server: {
    hmr: {
      overlay: true
    }
  },
  build: {
    commonjsOptions: {
      include: [/xlsx/, /jspdf/, /node_modules/],
      transformMixedEsModules: true
    }
  },
  resolve: {
    alias: {
      // Se necessário, adicione aliases para resolver módulos
      'xlsx': 'xlsx',
      'jspdf': 'jspdf',
      'jspdf-autotable': 'jspdf-autotable'
    }
  }
})
