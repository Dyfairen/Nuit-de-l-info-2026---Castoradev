import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [
    react(),
    tailwindcss(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  build: {
    // Three.js (~542 ko / 134 ko gzip) et Firestore (~504 ko / 152 ko gzip) sont isolés en chunks vendeurs dédiés.
    chunkSizeWarningLimit: 560,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|react-helmet-async)/ },
            { name: 'vendor-firebase-firestore', test: /node_modules[\\/](@firebase\/firestore|firebase\/firestore)/ },
            { name: 'vendor-firebase-auth', test: /node_modules[\\/](@firebase\/auth|firebase\/auth|@firebase\/app|firebase\/app)/ },
            { name: 'vendor-three', test: /node_modules[\\/]three/ },
          ],
        },
      },
    },
  },
})
