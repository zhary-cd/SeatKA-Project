import {
  Train,
  Search,
  Map,
  AlertCircle,
  Heart,
  Code,
  ExternalLink,
  ArrowLeft,
  Info,
  Users,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function About() {
  return (
    <div className="w-full bg-slate-50 min-h-screen pt-20 md:pt-28 pb-12 px-4 md:px-6">
      <div className="max-w-3xl mx-auto">
        {/* Header Title */}
        <div className="mb-10 text-center">
          <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-3 tracking-tight">
            Apa itu SeatKA<span className="text-kai">?</span>
          </h1>
          <p className="text-slate-500 text-sm md:text-base max-w-xl mx-auto">
            Panduan komunitas untuk mengecek kondisi jendela, posisi kolom, dan arah hadap kursi kereta Ekonomi hingga Eksekutif sebelum memesan tiket.
          </p>
        </div>

        {/* Latar Belakang */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-8 mb-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Train className="text-kai" size={20} /> Latar Belakang
          </h2>
          <p className="text-slate-600 text-sm leading-relaxed mb-4">
            Saat memilih nomor kursi di aplikasi pemesanan tiket kereta api, informasi yang tampil belum memperlihatkan detail kabin—apakah kursinya mendapat jendela penuh, terpotong sekat kaca, tertutup pilar dinding, atau pada kelas tertentu menghadap berlawanan arah laju kereta.
          </p>
          <p className="text-slate-600 text-sm leading-relaxed">
            <strong>SeatKA</strong> hadir sebagai referensi berbasis komunitas untuk memetakan denah kursi dari laporan penumpang dan dokumentasi railfans, sehingga kamu bisa memilih posisi duduk terbaik sesuai preferensi perjalananmu.
          </p>
        </div>

        {/* Cara Kerja */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 text-center shadow-sm">
            <div className="bg-slate-100 w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-700">
              <Search size={18} />
            </div>
            <h3 className="font-bold text-slate-900 text-sm mb-1">1. Cari Kereta / Kelas</h3>
            <p className="text-xs text-slate-500">
              Pilih stasiun asal dan tujuan atau telusuri berdasarkan tipe rangkaiannya.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 text-center shadow-sm">
            <div className="bg-slate-100 w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-700">
              <Map size={18} />
            </div>
            <h3 className="font-bold text-slate-900 text-sm mb-1">2. Cek Denah Kursi</h3>
            <p className="text-xs text-slate-500">
              Periksa status jendela (Full, Setengah, Blank), sisi kolom, dan arah hadap kursi.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 text-center shadow-sm">
            <div className="bg-slate-100 w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-700">
              <Heart size={18} />
            </div>
            <h3 className="font-bold text-slate-900 text-sm mb-1">3. Pesan Tiket</h3>
            <p className="text-xs text-slate-500">
              Checkout tiket di kanal resmi dengan kursi pilihan terbaikmu.
            </p>
          </div>
        </div>

        {/* Tips Memilih Kursi & Dinamika Rangkaian */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 md:p-6 mb-6 shadow-sm">
          <h2 className="text-base md:text-lg font-bold text-slate-900 mb-2.5 flex items-center gap-2">
            <Info className="text-kai shrink-0" size={20} /> Tips Memilih Kursi
          </h2>
          <p className="text-slate-600 text-xs md:text-sm leading-relaxed">
            Gunakan denah SeatKA sebagai acuan saat memilih baris jendela dan sisi kanan atau kiri rangkaian, namun tetap perhatikan bahwa susunan serta jenis sarana dapat berubah sewaktu-waktu mengikuti ketersediaan armada operasional di stasiun.
          </p>
        </div>

        {/* DISCLAIMER */}
        <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-5 md:p-6 mb-6 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="bg-rose-100 border border-rose-200 text-rose-600 p-2.5 rounded-lg shrink-0">
              <AlertCircle size={20} />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-base mb-1">
                Disclaimer
              </h3>
              <p className="text-xs md:text-sm text-slate-900 leading-relaxed font-bold">
                SeatKA adalah proyek independen yang dikembangkan secara mandiri bersama para kontributor serta tidak berafiliasi atau terikat dengan PT Kereta Api Indonesia (Persero) maupun instansi mana pun.
              </p>
            </div>
          </div>
        </div>

        {/* Informasi Kontributor (Moderator / Developer) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 md:p-7 mb-6 shadow-sm">
          <div className="flex items-center gap-2.5 mb-2">
            <Users className="text-kai shrink-0" size={20} />
            <h2 className="text-base md:text-lg font-bold text-slate-900">
              Tertarik Jadi Kontributor?
            </h2>
          </div>
          <p className="text-xs md:text-sm text-slate-600 leading-relaxed mb-4">
            SeatKA terbuka untuk kamu yang ingin ikut berkontribusi sebagai moderator maupun developer:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 mb-1">
                <ShieldCheck size={15} className="text-kai shrink-0" />
                <span>Moderator Sensus &amp; Denah</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Membantu verifikasi laporan sensus masuk, pembaruan rute kereta, dan penyusunan denah kursi di database.
              </p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 mb-1">
                <Terminal size={15} className="text-blue-600 shrink-0" />
                <span>Developer Web &amp; Script</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Membantu pengembangan antarmuka web, optimasi PWA, atau integrasi database Google Sheets &amp; GAS.
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Ingin bergabung? Silakan hubungi langsung melalui tautan <span className="font-semibold text-slate-700">Pengembang &amp; Pengelola</span> di bawah ini.
          </p>
        </div>

        {/* Credit Section */}
        <div className="bg-slate-900 rounded-xl p-6 md:p-8 text-center relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-[0.05]"
            style={{
              backgroundImage:
                'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
              backgroundSize: '30px 30px',
            }}
          ></div>

          <div className="relative z-10">
            <Code className="text-slate-600 mx-auto mb-3" size={28} />
            <h3 className="text-white font-bold text-lg mb-1">Pengembang &amp; Pengelola</h3>
            <p className="text-kai font-extrabold text-xl mb-4 tracking-tight">
              @zhary.sc
            </p>
            <p className="text-slate-400 text-xs max-w-md mx-auto mb-6 leading-relaxed">
              Dibangun dengan React, Tailwind CSS, dan database terbuka berbasis Google Sheets. Terima kasih untuk seluruh kontributor sensus dan dokumentasi foto yang ikut melengkapi SeatKA.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <a
                href="https://www.instagram.com/zhary.sc/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-slate-800 text-slate-200 border border-slate-700 px-4 py-2 rounded-md text-sm font-semibold hover:bg-slate-700 hover:border-kai transition-colors"
              >
                <svg
                  className="w-4 h-4 text-kai"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
                Instagram @zhary.sc <ExternalLink size={13} />
              </a>
              <a
                href="https://github.com/zhary-cd/SeatKA-Project"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white text-slate-900 px-4 py-2 rounded-md text-sm font-semibold hover:bg-kai hover:text-white transition-colors"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                  <path d="M9 18c-4.51 2-5-2-7-2" />
                </svg>
                Repo GitHub <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </div>

        {/* Tombol Balik ke Home */}
        <div className="mt-10 mb-6 text-center">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 bg-white border-2 border-slate-300 text-slate-700 font-bold px-8 py-3.5 rounded-lg hover:border-kai hover:text-kai transition-all w-full md:w-auto shadow-sm"
          >
            <ArrowLeft size={18} strokeWidth={2.5} />
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}