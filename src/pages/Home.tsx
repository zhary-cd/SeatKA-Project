import { useState, useEffect, useMemo } from 'react';
import { Star, TrainFront, ChevronRight, Search, Train, Camera } from 'lucide-react';
import { Link } from 'react-router-dom';
import { kategoriKursi, matchKategoriRangkaian, formatKelasRingkas, isEksekutifClass } from '../data';
import { fetchKeretaData, fetchStasiunData, buildStationMap, resolveStationName, parseTipeRangkaianList, SEATKA_REFRESH_EVENT } from '../sheets';
import type { KeretaData } from '../sheets';
import { getFavorites, saveFavorites, toggleTrainFavorite } from '../utils/favorites';
import type { FavoriteTrain } from '../utils/favorites';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SeatKALogo } from '../components/SeatKALogo';

interface HeroHeading {
  top: string;
  bottom: string;
}

const HERO_HEADING_STORAGE_KEY = 'seatka_hero_heading_v1';
const HERO_HEADING_TTL_MS = 2 * 60 * 1000; // Bertahan 2 menit
let cachedHeadingState: { index: number; expiresAt: number } | null = null;

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Selamat Pagi!';
  if (hour >= 11 && hour < 15) return 'Selamat Siang!';
  if (hour >= 15 && hour < 18) return 'Selamat Sore!';
  return 'Selamat Malam!';
}

function readStoredHeadingState(): { index: number; expiresAt: number } | null {
  try {
    const raw = localStorage.getItem(HERO_HEADING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { index?: unknown; expiresAt?: unknown };
      if (
        typeof parsed.index === 'number' &&
        Number.isInteger(parsed.index) &&
        typeof parsed.expiresAt === 'number'
      ) {
        return { index: parsed.index, expiresAt: parsed.expiresAt };
      }
    }
  } catch {
    // Abaikan jika storage diblokir
  }
  return cachedHeadingState;
}

function saveHeadingState(state: { index: number; expiresAt: number }): void {
  cachedHeadingState = state;
  try {
    localStorage.setItem(HERO_HEADING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan jika storage diblokir
  }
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

  const now = Date.now();
  const stored = readStoredHeadingState();
  if (
    stored &&
    stored.index >= 0 &&
    stored.index < headings.length &&
    now < stored.expiresAt
  ) {
    cachedHeadingState = stored;
    return headings[stored.index];
  }

  const prevIndex = stored?.index ?? -1;
  let nextIndex = Math.floor(Math.random() * headings.length);
  if (headings.length > 1 && nextIndex === prevIndex) {
    nextIndex = (nextIndex + 1) % headings.length;
  }

  saveHeadingState({ index: nextIndex, expiresAt: now + HERO_HEADING_TTL_MS });
  return headings[nextIndex];
}

export default function Home() {
  const heroHeading = useMemo(() => pickRandomHeading(), []);
  const [favorites, setFavorites] = useState<FavoriteTrain[]>(() => getFavorites());
  const [keretaList, setKeretaList] = useState<KeretaData[]>([]);
  const [keretaLoaded, setKeretaLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const loadKereta = (force = false) => {
      fetchKeretaData(force)
        .then((list) => {
          if (active) setKeretaList(list);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setKeretaLoaded(true);
        });
    };

    loadKereta(false);
    const onRefresh = () => loadKereta(true);
    window.addEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    return () => {
      active = false;
      window.removeEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    };
  }, []);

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
    const hydrateFavorites = async (force = false) => {
      try {
        const [freshKeretaList, stasiunList] = await Promise.all([
          fetchKeretaData(force),
          fetchStasiunData(force).catch(() => []),
        ]);
        if (!active) return;
        const stationMap = buildStationMap(stasiunList);
        let changed = false;
        const hydrated = favorites.map((fav) => {
          const match = freshKeretaList.find(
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
    hydrateFavorites(false);
    const onRefresh = () => hydrateFavorites(true);
    window.addEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    return () => {
      active = false;
      window.removeEventListener(SEATKA_REFRESH_EVENT, onRefresh);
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
            <h1 className="flex items-center" aria-label="SeatKA">
              <SeatKALogo variant="wordmark" tone="dark" />
            </h1>
            <div className="flex items-center gap-2">
              <PWAInstallButton variant="compact" />
              <Link to="/about" className="text-slate-300 text-[11px] font-medium border border-slate-700 px-3 py-1.5 rounded-md hover:bg-slate-800 transition-colors">
                Apa itu SeatKA?
              </Link>
            </div>
          </div>

          <div className="text-center flex flex-col items-center">
            <div className="inline-flex items-center gap-2 bg-slate-800 text-slate-300 px-3 py-1 rounded-full text-xs font-medium mb-6 border border-slate-700">
              <span className="w-2 h-2 rounded-full bg-kai animate-pulse"></span>
              Database Sensus Kursi
            </div>
            <h2 className="text-3xl md:text-5xl font-bold text-white mb-4 tracking-tight">
              {heroHeading.top}
              <br className="md:hidden" />{' '}
              {heroHeading.bottom}
            </h2>
            <p className="text-slate-400 text-sm md:text-base max-w-xl mx-auto mb-8">
              Cek posisi jendela dan arah hadap kursi sebelum kamu beli tiket kereta api.
            </p>
            
            <Link to="/search" className="inline-flex items-center gap-2 bg-white text-slate-900 font-bold px-8 py-3.5 rounded-lg hover:bg-kai hover:text-white transition-colors shadow-lg">
              <Search size={20} /> Cari Kereta / Relasi
            </Link>
          </div>
        </div>
      </div>

      {/* KONTEN UTAMA */}
      <div className="max-w-6xl mx-auto px-4 md:px-6 -mt-10 relative z-20 pb-12">
        
        {/* FITUR FAVORIT */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 mb-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-4 uppercase tracking-wider">
            <Star size={16} className="text-kai fill-kai" /> KA Favoritmu
          </h3>
          {favorites.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Belum ada KA favorit. Silakan cari KA dan klik ikon bintang.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {favorites.map((ka) => {
                const kelasList = parseTipeRangkaianList(ka.tipeKursi);
                return (
                  <Link
                    key={ka.nomorKa}
                    to={`/seatmap/${ka.nomorKa}`}
                    className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl hover:border-slate-900 focus-visible:border-slate-900 active:border-slate-900 hover:bg-white transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="bg-white border border-slate-200 p-2 rounded-lg text-slate-600 group-hover:text-slate-900 group-hover:border-slate-300 shrink-0 transition-colors">
                        <Train size={16} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 text-sm truncate">{ka.namaKa}</p>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 min-w-0">
                          <span className="font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-700 whitespace-nowrap shrink-0">KA {ka.nomorKa}</span>
                          {kelasList.length > 0 && (
                            <span className="truncate font-semibold">
                              {kelasList.map((kelas, i) => (
                                <span key={i}>
                                  {i > 0 && <span className="text-slate-300 mx-1">·</span>}
                                  <span className={isEksekutifClass(kelas) ? 'text-blue-600' : 'text-kai'}>
                                    {formatKelasRingkas(kelas)}
                                  </span>
                                </span>
                              ))}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleRemoveFavorite(ka, e)}
                      className="p-1.5 rounded-full text-kai hover:bg-slate-100 hover:text-slate-400 transition-colors shrink-0"
                      title="Hapus dari favorit"
                      aria-label={`Hapus ${ka.namaKa} dari favorit`}
                    >
                      <Star size={16} className="fill-kai" />
                    </button>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* EKSPLOR KATEGORI */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 md:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-5 md:mb-6">
            <h3 className="text-sm md:text-lg font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide md:tracking-wider whitespace-nowrap">
              <TrainFront className="w-4 h-4 md:w-5 md:h-5 text-kai shrink-0" /> Eksplor Tipe Rangkaian
            </h3>
            <p className="text-xs text-slate-500">
              Cakupan sensus terbuka untuk Ekonomi &amp; Eksekutif.
            </p>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {kategoriKursi.map((kat) => {
              const matchedCount = keretaList.filter((ka) =>
                matchKategoriRangkaian(ka.Tipe_Rangkaian || ka.Tipe_Kursi, kat)
              ).length;
              const hasData = matchedCount > 0;

              const isEksekutif = kat.id.startsWith('eksekutif');

              return (
                <Link
                  to={`/kategori/${kat.id}`}
                  key={kat.id}
                  className="bg-white rounded-lg border border-slate-200 overflow-hidden hover:border-slate-900 focus-visible:border-slate-900 active:border-slate-900 transition-colors group flex flex-col relative"
                >
                  <div className={`h-44 relative overflow-hidden ${isEksekutif ? 'bg-blue-950' : 'bg-slate-900'}`}>
                    {kat.img ? (
                      <>
                        <img
                          src={kat.img}
                          alt={kat.nama}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-linear-to-t from-slate-950 via-slate-900/50 to-transparent opacity-90"></div>
                      </>
                    ) : (
                      <>
                        <div
                          className="absolute inset-0 opacity-10"
                          style={{
                            backgroundImage:
                              'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
                            backgroundSize: '24px 24px',
                          }}
                        ></div>
                        <div
                          className={`absolute inset-0 bg-linear-to-t ${
                            isEksekutif
                              ? 'from-slate-950 via-blue-950/75 to-blue-900/40'
                              : 'from-slate-950 via-slate-900/80 to-slate-900/45'
                          }`}
                        ></div>
                        <div className="relative z-10 p-4 flex items-center justify-between text-slate-400">
                          <span
                            className={`text-[11px] font-mono font-semibold ${
                              isEksekutif ? 'text-blue-200' : 'text-slate-300'
                            }`}
                          >
                            {kat.formasiKursi}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 group-hover:text-slate-200 transition-colors">
                            <Camera size={12} />
                            <span>Butuh Foto</span>
                          </span>
                        </div>
                        <div
                          aria-hidden="true"
                          className="relative z-10 flex items-center justify-center pt-1 opacity-30 group-hover:opacity-50 transition-opacity"
                        >
                          <div className="flex flex-col gap-1.5">
                            {[0, 1].map((row) => (
                              <div key={row} className="flex items-center gap-3">
                                <div className="flex gap-1">
                                  {[0, 1].map((col) => (
                                    <span
                                      key={col}
                                      className={`w-4 h-3.5 rounded-xs border ${
                                        isEksekutif
                                          ? 'border-blue-300/70 bg-blue-400/15'
                                          : 'border-slate-300/70 bg-white/10'
                                      }`}
                                    />
                                  ))}
                                </div>
                                <span className="w-1 h-1 rounded-full bg-slate-400/60" />
                                <div className="flex gap-1">
                                  {(kat.formasiKursi.startsWith('3-2')
                                    ? [0, 1, 2]
                                    : [0, 1]
                                  ).map((col) => (
                                    <span
                                      key={col}
                                      className={`w-4 h-3.5 rounded-xs border ${
                                        isEksekutif
                                          ? 'border-blue-300/70 bg-blue-400/15'
                                          : 'border-slate-300/70 bg-white/10'
                                      }`}
                                    />
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}

                    <div className="absolute bottom-0 left-0 w-full p-4 z-10 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold mb-1">
                          {keretaLoaded ? (
                            hasData ? (
                              <span className="text-emerald-300">
                                {matchedCount} KA Tersedia
                              </span>
                            ) : (
                              <span className="text-amber-300">
                                Belum Ada Sensus
                              </span>
                            )
                          ) : (
                            <span className="text-slate-400">{kat.formasiKursi}</span>
                          )}
                        </div>
                        <span className="text-base font-bold text-white leading-tight block truncate">
                          {kat.nama}
                        </span>
                      </div>
                      <span
                        className={`w-7 h-7 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center text-white transition-colors shrink-0 ${
                          isEksekutif
                            ? 'group-hover:bg-blue-600 group-hover:border-blue-600'
                            : 'group-hover:bg-kai group-hover:border-kai'
                        }`}
                      >
                        <ChevronRight size={16} />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}