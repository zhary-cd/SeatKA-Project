# SeatKA

**SeatKA** adalah aplikasi web dan PWA (*Progressive Web App*) independen berbasis komunitas untuk mengecek **kondisi jendela** (*Full / Setengah / Blank*), **arah hadap kursi** (searah laju vs berlawanan laju), serta **susunan rangkaian** kereta api penumpang di Indonesia — mencakup kelas **Ekonomi** dan **Eksekutif**.

---

## Fitur Utama

- **Direktori Kelas Rangkaian**
  Informasi ringkas tiap tipe sarana kereta api di Indonesia (Ekonomi PSO, Ekonomi Premium, Ekonomi New Gen Modifikasi, Ekonomi SSNG, Eksekutif Biru Muda, dan Eksekutif SSNG) beserta karakteristik jendela dan arah kursinya.
- **Pencarian Kereta & Rute**
  Cari berdasarkan nama kereta, nomor perjalanan (KA), kode/nama stasiun keberangkatan–tujuan, maupun tipe kelas rangkaian. Mendukung daftar kereta favorit tersimpan di perangkat.
- **Denah Kursi & Konfigurasi Rangkaian Interaktif**
  Visualisasi susunan gerbong (Lokomotif, Pembangkit, Restorasi, Bagasi, serta gerbong penumpang Ekonomi & Eksekutif), posisi lorong `2-2`, `2-3`, atau `3-2`, status kaca jendela per kursi, dan arah hadap kursi.
- **Pusat Sensus Komunitas**
  Pantau laporan sensus lapangan yang masuk lengkap dengan bukti foto, status moderasi (*Pending / Disetujui / Ditolak*), statistik sebaran kondisi jendela, leaderboard kontributor, serta formulir pengiriman sensus dan feedback.
- **PWA & Dukungan Offline**
  Dapat dipasang ke layar utama (*Add to Home Screen*) dengan caching data lokal sehingga tetap dapat diakses saat sinyal lemah di perjalanan.
- **Master Editor Denah** *(akses terlindungi PIN)*
  Alat bantu pembuatan dan kompresi denah kursi ke format **Compact JSON v2** agar efisien disimpan langsung di sel Google Sheets maupun file statis.

---

## Teknologi yang Digunakan

- **Frontend:** React 19, TypeScript, Vite, React Router DOM
- **Styling & Ikon:** Tailwind CSS v4, Lucide React
- **Data & Sinkronisasi:** Google Sheets (CSV / Google Apps Script API), PapaParse
- **Offline & Installability:** `vite-plugin-pwa`

---

## Menjalankan Secara Lokal

### Prasyarat
- Node.js (disarankan v18+)

### Langkah Instalasi

1. Clone repositori ini lalu masuk ke folder proyek:
   ```bash
   git clone <url-repo-anda>
   cd seatka
   ```

2. Install dependensi:
   ```bash
   npm install
   ```

3. Salin `.env.example` menjadi `.env` (opsional, sesuaikan bila ingin mengaktifkan akses Editor atau URL Google Apps Script):
   ```bash
   cp .env.example .env
   ```

4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```

5. Build untuk produksi:
   ```bash
   npm run build
   ```

---

## Environment Variables

| Variabel | Keterangan |
| :--- | :--- |
| `VITE_EDITOR_PATH` | Path rute rahasia untuk halaman Master Editor (mis. `/editor-rahasia`). |
| `VITE_EDITOR_PIN` | PIN akses untuk membuka Master Editor di lingkungan produksi. |
| `VITE_GAS_API_URL` | *(Opsional)* URL Web App Google Apps Script sebagai endpoint pembacaan data Google Sheets dengan fallback otomatis ke CSV. |
| `VITE_WA_CHANNEL_URL` | *(Opsional)* Tautan saluran WhatsApp komunitas SeatKA. |

---

## Kontribusi & Catatan

- Ingin ikut berkontribusi data lapangan? Kirimkan laporan posisi kursi & jendela melalui menu **Sensus** di dalam aplikasi.
- Tertarik bergabung sebagai **moderator data** atau **developer**? Kontak pengelola tersedia di halaman **Tentang SeatKA** pada aplikasi.

> **Disclaimer:** **SeatKA merupakan proyek independen yang dikembangkan secara mandiri bersama para kontributor komunitas dan tidak terikat maupun berafiliasi resmi dengan PT Kereta Api Indonesia (Persero).**
