import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/sitemap.xml': { target: 'http://127.0.0.1:2004', changeOrigin: true },
      '/robots.txt': { target: 'http://127.0.0.1:2004', changeOrigin: true },
      '/api': {
        target: 'http://127.0.0.1:2004',
        changeOrigin: true,
        secure: false,
        timeout: 60000,
        proxyTimeout: 60000,
        configure: (proxy) => {
          proxy.on('error', (err, _req, res) => {
            // Gracefully handle momentary restart/cold-start without crashing TCP stream
            if (res && !res.headersSent && typeof res.writeHead === 'function') {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  success: false,
                  message: 'Backend API is starting up or temporarily unavailable. Please retry in a moment.'
                })
              );
            }
          });
        }
      }
    }
  },
  build: {
    chunkSizeWarningLimit: 600,
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        // React is cached separately; everything else splits along the lazy routes
        manualChunks: {
          'vendor-react': ['react', 'react-dom']
        }
      }
    }
  }
});
