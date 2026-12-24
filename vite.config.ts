import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
/** `--mode solo` produit la version entraînement, sans serveur, publiable comme simple page. */
export default defineConfig(({ mode }) => ({
  plugins: [react()], base: './', define: { __SOLO__: JSON.stringify(mode === 'solo') },
  build: { outDir: mode === 'solo' ? 'dist/solo' : 'dist/client', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
}));
