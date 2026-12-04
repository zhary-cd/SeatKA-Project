import { Train, Search, Map, AlertCircle, Heart, Code, ExternalLink, ArrowLeft, Info } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function About() {
  return (
    <div className="w-full bg-slate-50 min-h-screen pt-20 md:pt-28 pb-12 px-4 md:px-6">
      <div className="max-w-3xl mx-auto">
        
        {/* Header Title */}
        <div className="mb-10 text-center">
          <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-3 tracking-tight">
            Apa itu SeatKA<span className="text-[#F58220]">?</span>
          </h1>
          <p className="text-slate-500 text-sm md:text-base">
            Panduan cerdas memilih kursi kereta ekonomi sebelum kamu checkout tiket.
          </p>
        </div>

        {/* Card Penjelasan */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 md:p-8 mb-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Train className="text-[#F58220]" size={20} /> Latar Belakang
          </h2>
          <p className="text-slate-600 text-sm leading-relaxed mb-4">
            Seringkali saat membeli tiket kereta ekonomi, kita tidak tahu bagaimana posisi kursi yang sebenarnya. Apakah kursi ini menghadap ke depan? Apakah dapat jendela penuh, setengah, atau malah tembok? 
          </p>
          <p className="text-slate-600 text-sm leading-relaxed">
            <strong>SeatKA</strong> hadir untuk menjawab itu. Kami memetakan denah kursi secara manual berdasarkan sensus dari para relawan railfans. Tujuannya simpel: biar kamu nggak salah pilih kursi dan perjalanan jadi lebih nyaman.
          </p>
        </div>

        {/* Card Cara Kerja */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 text-center">
            <div className="bg-slate-100 w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-700">
              <Search size={18} />
            </div>
            <h3 className="font-bold text-slate-900 text-sm mb-1">1. Pilih Rangkaian</h3>
            <p className="text-xs text-slate-500">Cari tipe kereta yang sesuai dengan tiketmu.</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-5 text-center">
            <div className="bg-slate-100 w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-700">
              <Map size={18} />
            </div>
            <h3 className="font-bold text-slate-900 text-sm mb-1">2. Cek Denah</h3>
            <p className="text-xs text-slate-500">Lihat posisi jendela dan arah hadap tiap nomor kursi.</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-5 text-center">
            <div className="bg-slate-100 w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-700">
              <Heart size={18} />
            </div>
            <h3 className="font-bold text-slate-900 text-sm mb-1">3. Pesan Tiket</h3>
            <p className="text-xs text-slate-500">Beli tiket di aplikasi resmi dengan tenang.</p>
          </div>
        </div>

        {/* Tips Memilih Kursi & Dinamika Rangkaian */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 md:p-6 mb-6 shadow-sm">
          <h2 className="text-base md:text-lg font-bold text-slate-900 mb-2.5 flex items-center gap-2">
            <Info className="text-[#F58220] shrink-0" size={20} /> Tips Memilih Kursi
          </h2>
          <p className="text-slate-600 text-xs md:text-sm leading-relaxed">
            Kamu dapat memilih kursi berdasarkan data sensus penumpang sebelumnya. Namun harap diingat bahwa susunan dan tipe rangkaian kereta api bersifat dinamis serta dapat berubah sewaktu-waktu mengikuti stok sarana maupun kebijakan operasional PT KAI.{' '}
            <strong className="text-slate-800">
              SeatKA hanya menyajikan informasi referensi dari pengalaman penumpang terdahulu
            </strong>{' '}
            dan tidak dapat dijadikan patokan mutlak saat keberangkatan.
          </p>
        </div>

        {/* DISCLAIMER */}
        <div className="bg-amber-50 border-2 border-red-400 border-l-8 border-l-red-600 rounded-xl p-5 md:p-6 mb-6 shadow-md">
          <div className="flex items-start gap-3.5">
            <div className="bg-red-600 text-white p-2.5 rounded-lg shrink-0 shadow-sm">
              <AlertCircle size={22} />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-base mb-1.5">
                Disclaimer
              </h3>
              <p className="text-xs md:text-sm text-slate-800 leading-relaxed font-medium">
                SeatKA adalah proyek independen yang dikembangkan secara swadaya oleh komunitas pecinta kereta api (railfans).{' '}
                <strong className="text-red-700 underline decoration-red-300 decoration-2 underline-offset-2">
                  Kami TIDAK bekerja sama, berafiliasi, atau didukung secara resmi oleh PT. Kereta Api Indonesia (Persero) maupun instansi resmi lainnya.
                </strong>{' '}
                Seluruh data denah merupakan hasil prediksi dan validasi sensus komunitas yang dapat berubah sewaktu-waktu sesuai operasional rangkaian di lapangan.
              </p>
            </div>
          </div>
        </div>

        {/* Credit Section */}
        <div className="bg-slate-900 rounded-lg p-6 md:p-8 text-center relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '30px 30px' }}></div>
          
          <div className="relative z-10">
            <Code className="text-slate-600 mx-auto mb-3" size={28} />
            <h3 className="text-white font-bold text-lg mb-1">Pengembang</h3>
            <p className="text-[#F58220] font-extrabold text-xl mb-4 tracking-tight">
              @zhary.sc
            </p>
            <p className="text-slate-400 text-xs max-w-md mx-auto mb-6">
              Dibangun dengan React, Tailwind CSS, dan sistem database sederhana (Google Sheets). 
              Proyek ini bersifat open-source dan dikerjakan bersama para relawan sensus.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <a 
                href="https://www.instagram.com/zhary.sc/" 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-slate-800 text-slate-200 border border-slate-700 px-4 py-2 rounded-md text-sm font-semibold hover:bg-slate-700 hover:border-[#F58220] transition-colors"
              >
                <svg className="w-4 h-4 text-[#F58220]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
                className="inline-flex items-center gap-2 bg-white text-slate-900 px-4 py-2 rounded-md text-sm font-semibold hover:bg-[#F58220] hover:text-white transition-colors"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                  <path d="M9 18c-4.51 2-5-2-7-2" />
                </svg>
                Repo GitHub <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </div>

        {/* Tombol Balik ke Home (DITEBELIN) */}
        <div className="mt-10 mb-6 text-center">
          <Link 
            to="/" 
            className="inline-flex items-center justify-center gap-2 bg-white border-2 border-slate-300 text-slate-700 font-bold px-8 py-3.5 rounded-lg hover:border-[#F58220] hover:text-[#F58220] transition-all w-full md:w-auto shadow-sm"
          >
            <ArrowLeft size={18} strokeWidth={2.5} />
            Kembali ke Beranda
          </Link>
        </div>

      </div>
    </div>
  );
}