import { useState, useEffect, useMemo } from 'react';
import { Star, TrainFront, ChevronRight, Search, Train } from 'lucide-react';
import { Link } from 'react-router-dom';
import { kategoriKursi } from '../data';
import { fetchKeretaData, fetchStasiunData, buildStationMap, resolveStationName } from '../sheets';
import { getFavorites, saveFavorites, toggleTrainFavorite } from '../utils/favorites';
import type { FavoriteTrain } from '../utils/favorites';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface HeroHeading {
  top: string;
  bottom: string;
}

let lastHeadingIndex = -1;

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Selamat Pagi!';
  if (hour >= 11 && hour < 15) return 'Selamat Siang!';
  if (hour >= 15 && hour < 18) return 'Selamat Sore!';
  return 'Selamat Malam!';
}

function pickRandomHeading(): HeroHeading {
  const headings: HeroHeading[] = [
    { top: 'Pilih Kursi,', bottom: 'Hindari Hadap Belakang.' },
    { top: 'Siap Naik Kereta?', bottom: 'Cek Kursimu Dulu.' },
    { top: 'Mau Kemana', bottom: 'Hari Ini?' },
    { top: getTimeGreeting(), bottom: 'Yuk Cek Arah Kursi.' },
    { top: 'Jangan Sampai', bottom: 'Dapat Kursi Tembok.' },
    { top: 'Cari View Jendela', bottom: 'Terbaik di Gerbong.' },
    { top: 'Berangkat Lagi?', bottom: 'Pastikan Hadap Depan.' },
    { top: 'Sudah Checkout Tiket?', bottom: 'Intip Posisi Jendelamu.' },
    { top: 'Perjalanan Jauh?', bottom: 'Pilih Kursi Paling Nyaman.' },
    { top: 'Bukan Sekadar Duduk,', bottom: 'Nikmati Pemandangannya.' },
  ];

  let nextIndex = Math.floor(Math.random() * headings.length);
  if (headings.length > 1 && nextIndex === lastHeadingIndex) {
    nextIndex = (nextIndex + 1) % headings.length;
  }
  lastHeadingIndex = nextIndex;
  return headings[nextIndex];
}

export default function Home() {
  const heroHeading = useMemo(() => pickRandomHeading(), []);
  const [favorites, setFavorites] = useState<FavoriteTrain[]>(() => getFavorites());

  useEffect(() => {
    const syncFavorites = () => setFavorites(getFavorites());
    window.addEventListener('storage', syncFavorites);
    window.addEventListener('focus', syncFavorites);
    return () => {
      window.removeEventListener('storage', syncFavorites);
      window.removeEventListener('focus', syncFavorites);
    };
  }, []);

  // Pastikan setiap KA Favorit selalu sinkron label kelas & relasinya dari master sheet
  useEffect(() => {
    if (favorites.length === 0) return;
    let active = true;
    const hydrateFavorites = async () => {
      try {
        const [keretaList, stasiunList] = await Promise.all([
          fetchKeretaData(),
          fetchStasiunData().catch(() => []),
        ]);
        if (!active) return;
        const stationMap = buildStationMap(stasiunList);
        let changed = false;
        const hydrated = favorites.map((fav) => {
          const match = keretaList.find(
            (k) => String(k.Nomor_KA).trim() === String(fav.nomorKa).trim()
          );
          if (!match) return fav;
          const nextTipe = match.Tipe_Rangkaian || match.Tipe_Kursi || fav.tipeKursi || '';
          const nextNama = match.Nama_KA || fav.namaKa;
          const nextRelasi =
            match.Kode_Keberangkatan && match.Kode_Tujuan
              ? `${resolveStationName(match.Kode_Keberangkatan, stationMap)} - ${resolveStationName(match.Kode_Tujuan, stationMap)}`
              : fav.relasi;

          if (
            nextTipe !== (fav.tipeKursi || '') ||
            nextNama !== fav.namaKa ||
            nextRelasi !== fav.relasi
          ) {
            changed = true;
            return {
              ...fav,
              namaKa: nextNama,
              tipeKursi: nextTipe,
              relasi: nextRelasi,
            };
          }
          return fav;
        });

        if (changed) {
          saveFavorites(hydrated);
          setFavorites(hydrated);
        }
      } catch {
        // ignore network errors when offline
      }
    };
    hydrateFavorites();
    return () => {
      active = false;
    };
  }, [favorites.length]);

  const handleRemoveFavorite = (train: FavoriteTrain, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFavorites((prev) => toggleTrainFavorite(prev, train));
  };

  return (
    <div className="w-full bg-slate-50 min-h-screen">
      
      {/* HERO SECTION */}
      <div className="bg-slate-900 pt-6 md:pt-28 pb-24 px-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        
        <div className="relative z-10 max-w-6xl mx-auto flex flex-col items-center">
          <div className="flex justify-between items-center w-full mb-10 md:hidden gap-2">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">SeatKA<span className="text-[#F58220]">.</span></h1>
            <div className="flex items-center gap-2">
              <PWAInstallButton variant="compact" />
              <Link to="/about" className="text-slate-300 text-[11px] font-medium border border-slate-700 px-3 py-1.5 rounded-md hover:bg-slate-800 transition-colors">
                Apa itu SeatKA?
              </Link>
            </div>
          </div>

          <div className="text-center flex flex-col items-center">
            <div className="inline-flex items-center gap-2 bg-slate-800 text-slate-300 px-3 py-1 rounded-full text-xs font-medium mb-6 border border-slate-700">
              <span className="w-2 h-2 rounded-full bg-[#F58220] animate-pulse"></span>
              Database Sensus Kursi
            </div>
            <h2 className="text-3xl md:text-5xl font-bold text-white mb-4 tracking-tight">
              {heroHeading.top}
              <br className="md:hidden" />{' '}
              {heroHeading.bottom}
            </h2>
            <p className="text-slate-400 text-sm md:text-base max-w-xl mx-auto mb-8">
              Cek posisi jendela dan arah hadap kursi sebelum kamu beli tiket kereta ekonomi.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <Link to="/search" className="inline-flex items-center gap-2 bg-white text-slate-900 font-bold px-8 py-3.5 rounded-lg hover:bg-[#F58220] hover:text-white transition-colors shadow-lg">
                <Search size={20} /> Cari Kereta / Relasi
              </Link>
              <PWAInstallButton variant="hero" />
            </div>
          </div>
        </div>
      </div>

      {/* KONTEN UTAMA */}
      <div className="max-w-6xl mx-auto px-4 md:px-6 -mt-10 relative z-20 pb-12">
        
        {/* FITUR FAVORIT */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 mb-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-4 uppercase tracking-wider">
            <Star size={16} className="text-[#F58220] fill-[#F58220]" /> KA Favoritmu
          </h3>
          {favorites.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Belum ada KA favorit. Silakan cari KA dan klik ikon bintang.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {favorites.map((ka) => (
                <Link
                  key={ka.nomorKa}
                  to={`/seatmap/${ka.nomorKa}`}
                  className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl hover:border-[#F58220] hover:bg-orange-50/40 transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="bg-white border border-slate-200 p-2 rounded-lg text-slate-600 group-hover:text-[#F58220] group-hover:border-orange-200 shrink-0 transition-colors">
                      <Train size={16} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm truncate group-hover:text-[#F58220] transition-colors">{ka.namaKa}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                        <span className="font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-600 whitespace-nowrap shrink-0">KA {ka.nomorKa}</span>
                        {ka.tipeKursi && (
                          <span className="font-medium text-[#F58220] whitespace-nowrap truncate">{ka.tipeKursi}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleRemoveFavorite(ka, e)}
                    className="p-1.5 rounded-full text-[#F58220] hover:bg-orange-100/70 hover:text-slate-400 transition-colors shrink-0"
                    title="Hapus dari favorit"
                    aria-label={`Hapus ${ka.namaKa} dari favorit`}
                  >
                    <Star size={16} className="fill-[#F58220]" />
                  </button>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* EKSPLOR KATEGORI */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 md:p-8">
          <div className="flex items-center justify-between mb-5 md:mb-6">
            <h3 className="text-sm md:text-lg font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide md:tracking-wider whitespace-nowrap">
              <TrainFront className="w-4 h-4 md:w-5 md:h-5 text-[#F58220] shrink-0" /> Eksplor Tipe Rangkaian
            </h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {kategoriKursi.map((kat) => (
              <Link to={`/kategori/${kat.id}`} key={kat.id} className="bg-white rounded-lg border border-slate-200 overflow-hidden hover:border-[#F58220] transition-colors group flex flex-col relative">
                <div className="h-48 bg-slate-100 relative overflow-hidden">
                  <img src={kat.img} alt={kat.nama} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent opacity-90"></div>
                  <div className="absolute bottom-0 left-0 w-full p-4 z-10 flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-white leading-tight drop-shadow-sm">{kat.nama}</span>
                    <span className="w-7 h-7 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center text-white group-hover:bg-[#F58220] group-hover:border-[#F58220] transition-colors shrink-0">
                      <ChevronRight size={16} />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}