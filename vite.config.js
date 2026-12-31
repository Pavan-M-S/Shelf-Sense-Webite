import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2019',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'firebase-sdk': ['firebase/app', 'firebase/firestore', 'firebase/analytics'],
          icons: ['lucide-react'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    globals: true,
  },
});
