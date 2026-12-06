import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/HereFishy/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.png'],
      manifest: {
        name: 'HereFishy',
        short_name: 'HereFishy',
        description: 'South African angling cast tracker, logbook & conditions guide',
        theme_color: '#1e3a28',
        background_color: '#1e3a28',
        display: 'standalone',
        orientation: 'any',
        start_url: '/HereFishy/',
        scope: '/HereFishy/',
        icons: [
          {
            src: 'icon.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
    }),
  ],
  resolve: {
    alias: {
      'react-native': 'react-native-web',
    },
  },
  server: {
    port: 3000,
  },
});
