import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import basicSsl from '@vitejs/plugin-basic-ssl';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    // `npm run dev:phone`: phones allow camera and encryption only over https, also on the local network
    mode === 'phone' && basicSsl(),
    VitePWA({
      registerType: 'autoUpdate',
      // The ONNX wasm (~27 MB) and caption worker load on demand when captions are enabled, never precached.
      workbox: { globIgnores: ['**/*.wasm', '**/captionWorker-*.js'], globPatterns: ['**/*.{js,css,html,woff2}'] },
      includeAssets: ['pwa-icon.svg'],
      manifest: {
        name: 'Screenloop',
        short_name: 'Screenloop',
        description: 'Watch films together with friends in the browser. No account needed.',
        theme_color: '#0f1619',
        background_color: '#0f1619',
        display: 'standalone',
        icons: [
          {
            src: 'pwa-icon.svg',
            sizes: '192x192 512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    // Other devices reach the signaling server through this one address (see src/utils/serverUrl.js)
    proxy: { '/socket.io': { target: 'http://localhost:4000', ws: true } },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          livekit: ['livekit-client'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    css: true,
    include: ['src/**/*.test.{js,jsx}', 'src/**/*.spec.{js,jsx}'],
  },
}));
