import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true // Biar PWA-nya bisa dites di localhost
      },
      manifest: {
        name: 'SeatKA - Sensus Kursi Kereta',
        short_name: 'SeatKA',
        description: 'Cek posisi jendela dan arah hadap kursi kereta ekonomi.',
        theme_color: '#0f172a', // Warna slate-900 (warna header kita)
        background_color: '#f1f5f9', // Warna background web
        display: 'standalone', // Biar keliatan kayak aplikasi (tanpa address bar browser)
        icons: [
          {
            src: '/vite.svg', // Sementara pakai logo Vite dulu, nanti kita ganti
            sizes: '192x192',
            type: 'image/svg+xml'
          },
          {
            src: '/vite.svg',
            sizes: '512x512',
            type: 'image/svg+xml'
          }
        ]
      }
    })
  ],
})