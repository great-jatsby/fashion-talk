import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        experimentalMinChunkSize: 4096,
        entryFileNames: 'assets/[name]-[hash]-v411.js',
        chunkFileNames: 'assets/[name]-[hash]-v411.js',
        assetFileNames: 'assets/[name]-[hash]-v411.[ext]',
        manualChunks(id) {
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/') || id.includes('node_modules/scheduler')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/convex')) {
            return 'convex';
          }
        },
      },
    },
  },
});
