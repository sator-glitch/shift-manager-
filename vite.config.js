import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        curriculum: resolve(__dirname, 'curriculum.html'),
        backfill: resolve(__dirname, 'backfill.html'),
        shampoo: resolve(__dirname, 'shampoo.html'),
        model: resolve(__dirname, 'model.html'),
        refa: resolve(__dirname, 'refa.html'),
        guide: resolve(__dirname, 'guide.html'),
      },
    },
  },
});
