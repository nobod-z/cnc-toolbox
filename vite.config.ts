import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative URLs, so the same build works at a domain root or in a subfolder.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Plain registration script on purpose: the plugin's virtual module calls
      // location.reload() on update, which could wipe a measurement in progress.
      injectRegister: 'script-defer',
      // globPatterns already covers the icons; without this they are listed twice.
      includeManifestIcons: false,
      workbox: {
        // The plugin only implies these two for its default injectRegister mode.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
      manifest: {
        name: 'CNC Helper – dielenský pomocník',
        short_name: 'CNC Helper',
        description: 'Offline pomocník pre CNC dielňu: vycentrovanie dielu a ďalšie nástroje.',
        lang: 'sk',
        dir: 'ltr',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#101214',
        background_color: '#101214',
        categories: ['utilities', 'productivity'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          // Same file: the art already stays inside the maskable safe zone.
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
