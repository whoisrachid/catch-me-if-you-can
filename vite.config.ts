import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
/** `--mode solo` produit la version entraînement, sans serveur, publiable comme simple page. */
export default defineConfig(({ mode }) => ({
  plugins: [react()], base: './', resolve: { alias: { 'react/jsx-runtime': 'preact/jsx-runtime', 'react-dom/client': 'preact/compat/client', 'react-dom': 'preact/compat', react: 'preact/compat' } }, define: { __SOLO__: JSON.stringify(mode === 'solo') },
  build: { outDir: mode === 'solo' ? 'dist/solo' : 'dist/client', emptyOutDir: true, target: ['chrome80', 'safari14', 'firefox78'], cssTarget: ['chrome80', 'safari14'], chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
}));
