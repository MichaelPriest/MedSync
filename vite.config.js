import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { isDiagnosticsPreview } from './src/lib/diagnosticos/preview.js'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_DIAGNOSTICOS_PREVIEW': JSON.stringify(isDiagnosticsPreview(process.env))
  },
  optimizeDeps: {
    include: [
      '@supabase/supabase-js', 
      'tslib',
      'xlsx'
    ]
  },
  server: {
    hmr: {
      overlay: true
    }
  },
  build: {
    commonjsOptions: {
      include: [/xlsx/, /node_modules/],
      transformMixedEsModules: true
    }
  }
})
