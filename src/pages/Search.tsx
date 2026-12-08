import { useState, useEffect, useMemo } from 'react';
import { ArrowRight, ArrowLeftRight, Train, MapPin, X, Loader2, Search as SearchIcon, Star, Info } from 'lucide-react';
import { fetchKeretaData, fetchStasiunData, buildStationMap, resolveStationName, parseTipeRangkaianList, SEATKA_REFRESH_EVENT } from '../sheets';
import type { KeretaData, StasiunData } from '../sheets';
import { Link } from 'react-router-dom';
import { formatKelasRingkas, isEksekutifClass } from '../data';
import { getFavorites, isTrainFavorite, toggleTrainFavorite } from '../utils/favorites';
import type { FavoriteTrain } from '../utils/favorites';

const SEARCH_STATE_KEY = 'seatka_search_state';

interface SavedSearchState {
  stasiunAsal: StasiunData | null;
  stasiunTujuan: StasiunData | null;
  showResults: boolean;
}

const loadSavedSearch = (): SavedSearchState => {
  try {
    const raw = sessionStorage.getItem(SEARCH_STATE_KEY);
    if (!raw) return { stasiunAsal: null, stasiunTujuan: null, showResults: false };
    const parsed = JSON.parse(raw);
    return {
      stasiunAsal: parsed.stasiunAsal ?? null,
      stasiunTujuan: parsed.stasiunTujuan ?? null,
      showResults: Boolean(parsed.showResults && parsed.stasiunAsal && parsed.stasiunTujuan),
    };
  } catch {
    return { stasiunAsal: null, stasiunTujuan: null, showResults: false };
  }
};

export default function Search() {
  const initialSearch = useMemo(() => loadSavedSearch(), []);
  const [dataKA, setDataKA] = useState<KeretaData[]>([]);
  const [dataStasiun, setDataStasiun] = useState<StasiunData[]>([]);
  const [loading, setLoading] = useState(true);
  const [stasiunAsal, setStasiunAsal] = useState<StasiunData | null>(initialSearch.stasiunAsal);
  const [stasiunTujuan, setStasiunTujuan] = useState<StasiunData | null>(initialSearch.stasiunTujuan);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'asal' | 'tujuan'>('asal');
  const [searchStasiun, setSearchStasiun] = useState('');
  const [showResults, setShowResults] = useState(initialSearch.showResults);
  const [favorites, setFavorites] = useState<FavoriteTrain[]>(() => getFavorites());

  const stationMap = useMemo(() => buildStationMap(dataStasiun), [dataStasiun]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        SEARCH_STATE_KEY,
        JSON.stringify({ stasiunAsal, stasiunTujuan, showResults })
      );
    } catch {
      // ignore storage errors
    }
  }, [stasiunAsal, stasiunTujuan, showResults]);

  const handleToggleFavorite = (ka: KeretaData, relasiAsli: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFavorites((prev) =>
      toggleTrainFavorite(prev, {
        nomorKa: ka.Nomor_KA,
        namaKa: ka.Nama_KA,
        tipeKursi: ka.Tipe_Rangkaian || ka.Tipe_Kursi,
        relasi: relasiAsli,
      })
    );
  };

  useEffect(() => {
    let active = true;
    const getData = async (force = false) => {
      if (force) setLoading(true);
      try {
        const [kaRes, stasiunRes] = await Promise.all([
          fetchKeretaData(force),
          fetchStasiunData(force),
        ]);
        if (active) {
          setDataKA(kaRes);
          setDataStasiun(stasiunRes);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    getData(false);
    const onRefresh = () => getData(true);
    window.addEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    return () => {
      active = false;
      window.removeEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    };
  }, []);

  const handleSwap = () => { const temp = stasiunAsal; setStasiunAsal(stasiunTujuan); setStasiunTujuan(temp); };
  const openModal = (type: 'asal' | 'tujuan') => { setModalType(type); setSearchStasiun(''); setIsModalOpen(true); };
  const handleSelectStasiun = (stasiun: StasiunData) => {
    if (modalType === 'asal') setStasiunAsal(stasiun); else setStasiunTujuan(stasiun);
    setIsModalOpen(false); setShowResults(false);
  };
  const handleSearch = () => {
    if (!stasiunAsal || !stasiunTujuan) return alert('Pilih stasiun asal dan tujuan terlebih dahulu!');
    setShowResults(true);
  };

  const hasilPencarian = dataKA.filter((ka) => {
    if (!stasiunAsal || !stasiunTujuan) return false;
    const rute = ka.Rute_Stasiun.split(',').map(s => s.trim().toUpperCase());
    const indexAsal = rute.indexOf(stasiunAsal.Kode_Stasiun.toUpperCase());
    const indexTujuan = rute.indexOf(stasiunTujuan.Kode_Stasiun.toUpperCase());
    return indexAsal !== -1 && indexTujuan !== -1 && indexAsal < indexTujuan;
  });

  const filteredStasiun = dataStasiun.filter(s => 
    s.Nama_Stasiun.toLowerCase().includes(searchStasiun.toLowerCase()) || s.Kode_Stasiun.toLowerCase().includes(searchStasiun.toLowerCase())
  );

  return (
    <div className="w-full bg-slate-50 min-h-screen relative">
      <div className="bg-slate-900 pt-20 md:pt-28 pb-24 px-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        <div className="relative z-10 max-w-4xl mx-auto text-center">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2 tracking-tight">Pencarian Kereta</h1>
          <p className="text-slate-400 text-sm md:text-base">Pilih stasiun keberangkatan dan tujuanmu.</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 md:px-6 -mt-12 relative z-20 pb-12">
        <div className="bg-white border border-slate-200 rounded-xl p-5 md:p-6 shadow-sm mb-8 relative">
          <div className="flex flex-col relative">
            <div onClick={() => openModal('asal')} className="flex items-center gap-4 cursor-pointer group p-3 border-b border-slate-100 hover:bg-slate-50 rounded-t-lg transition-colors">
              <div className="text-slate-400 group-hover:text-kai transition-colors"><Train size={24} /></div>
              <div className="flex-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Stasiun Keberangkatan</p>
                <p className={`font-semibold ${stasiunAsal ? 'text-slate-900 text-lg' : 'text-slate-400 text-base'}`}>
                  {stasiunAsal ? `${stasiunAsal.Nama_Stasiun} (${stasiunAsal.Kode_Stasiun})` : 'Pilih stasiun atau kota'}
                </p>
              </div>
            </div>
            <div onClick={() => openModal('tujuan')} className="flex items-center gap-4 cursor-pointer group p-3 hover:bg-slate-50 rounded-b-lg transition-colors">
              <div className="text-slate-400 group-hover:text-kai transition-colors"><MapPin size={24} /></div>
              <div className="flex-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Stasiun Tujuan</p>
                <p className={`font-semibold ${stasiunTujuan ? 'text-slate-900 text-lg' : 'text-slate-400 text-base'}`}>
                  {stasiunTujuan ? `${stasiunTujuan.Nama_Stasiun} (${stasiunTujuan.Kode_Stasiun})` : 'Pilih stasiun atau kota'}
                </p>
              </div>
            </div>
            <button onClick={handleSwap} className="absolute right-4 top-1/2 -translate-y-1/2 bg-white border border-slate-200 text-kai p-2.5 rounded-full shadow-sm hover:shadow-md hover:border-slate-900 transition-all z-10" title="Tukar Stasiun">
              <ArrowLeftRight size={20} />
            </button>
          </div>
          <button onClick={handleSearch} className="w-full mt-6 bg-kai text-white font-bold text-lg py-3.5 rounded-lg hover:bg-[#d97318] transition-colors shadow-md shadow-orange-500/20">
            Cari Kereta
          </button>
        </div>

        <div className="mb-8 bg-orange-50/90 border border-orange-200 rounded-xl px-4 py-3.5 flex items-start gap-3 shadow-sm">
          <Info size={18} className="text-kai shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            Daftar stasiun &amp; kereta bertambah bertahap sesuai laporan sensus penumpang. Rute atau keretamu belum muncul? Yuk bantu tambahkan lewat menu{' '}
            <Link to="/sensus" className="font-bold text-kai hover:underline">
              Sensus
            </Link>
            !
          </p>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <Loader2 className="animate-spin mb-4" size={32} />
            <p>Memuat data master...</p>
          </div>
        ) : showResults && (
          <div className="space-y-4">
            <h2 className="font-bold text-slate-800 text-lg mb-3">
              {hasilPencarian.length > 0 ? `Ditemukan ${hasilPencarian.length} Kereta` : 'Tidak ada kereta yang cocok'}
            </h2>
            {hasilPencarian.map((ka, index) => {
              const favorited = isTrainFavorite(favorites, ka.Nomor_KA);
              const asalAsli = resolveStationName(ka.Kode_Keberangkatan, stationMap);
              const tujuanAsli = resolveStationName(ka.Kode_Tujuan, stationMap);
              const relasiAsli = `${asalAsli} - ${tujuanAsli}`;
              const kelasList = parseTipeRangkaianList(ka.Tipe_Rangkaian || ka.Tipe_Kursi);

              return (
                <Link 
                  to={`/seatmap/${ka.Nomor_KA}`}
                  key={index}
                  className="block bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-900 focus-visible:border-slate-900 active:border-slate-900 transition-colors group shadow-sm"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start md:items-center justify-between gap-3 flex-1">
                      <div className="flex items-center gap-4">
                        <div className="bg-slate-100 p-3 rounded-lg text-slate-600 group-hover:bg-slate-200 group-hover:text-slate-900 transition-colors shrink-0">
                          <Train size={24} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900 text-base md:text-lg truncate">{ka.Nama_KA}</h3>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                            <span className="font-mono bg-slate-100 px-2 py-0.5 rounded whitespace-nowrap shrink-0 text-slate-700">KA {ka.Nomor_KA}</span>
                            {kelasList.length > 0 && (
                              <span className="font-semibold">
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
                        onClick={(e) => handleToggleFavorite(ka, relasiAsli, e)}
                        className={`p-2 rounded-full border transition-colors shrink-0 md:hidden ${
                          favorited
                            ? 'bg-orange-50 border-orange-200 text-kai'
                            : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-slate-900 hover:text-slate-900'
                        }`}
                        title={favorited ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                        aria-label={favorited ? `Hapus ${ka.Nama_KA} dari favorit` : `Simpan ${ka.Nama_KA} ke favorit`}
                      >
                        <Star size={18} className={favorited ? 'fill-kai' : ''} />
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 md:flex-initial bg-slate-50 px-4 py-2 rounded-lg border border-slate-100 flex items-center justify-center md:justify-start gap-3 text-sm font-semibold text-slate-700">
                        <span>{asalAsli}</span>
                        <ArrowRight size={14} className="text-slate-400" />
                        <span>{tujuanAsli}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleToggleFavorite(ka, relasiAsli, e)}
                        className={`hidden md:inline-flex p-2.5 rounded-lg border transition-colors shrink-0 ${
                          favorited
                            ? 'bg-orange-50 border-orange-200 text-kai'
                            : 'bg-white border-slate-200 text-slate-400 hover:border-slate-900 hover:text-slate-900'
                        }`}
                        title={favorited ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                        aria-label={favorited ? `Hapus ${ka.Nama_KA} dari favorit` : `Simpan ${ka.Nama_KA} ke favorit`}
                      >
                        <Star size={18} className={favorited ? 'fill-kai' : ''} />
                      </button>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 backdrop-blur-sm">
          <div className="bg-white w-full max-w-xs sm:max-w-sm rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[62vh]">
            <div className="px-3.5 py-2.5 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-sm text-slate-900">Pilih Stasiun {modalType === 'asal' ? 'Asal' : 'Tujuan'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-red-500 p-0.5"><X size={20} /></button>
            </div>
            <div className="p-2.5 border-b border-slate-100">
              <div className="relative">
                <SearchIcon size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" placeholder="Cari nama atau kode stasiun..." value={searchStasiun} onChange={(e) => setSearchStasiun(e.target.value)} className="w-full bg-slate-100 border border-slate-200 text-slate-900 text-xs sm:text-sm rounded-md focus:ring-kai focus:border-kai block py-2 pl-9 pr-3" />
              </div>
            </div>
            <div className="overflow-y-auto flex-1 p-1.5">
              {filteredStasiun.length === 0 ? (
                <p className="text-center text-slate-500 py-5 text-xs">Stasiun tidak ditemukan.</p>
              ) : (
                filteredStasiun.map((st, idx) => (
                  <button key={idx} onClick={() => handleSelectStasiun(st)} className="w-full text-left px-3 py-2 hover:bg-slate-50 border-b border-slate-50 last:border-b-0 rounded-md transition-colors flex justify-between items-center group">
                    <span className="font-semibold text-xs sm:text-sm text-slate-800 group-hover:text-kai">{st.Nama_Stasiun}</span>
                    <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">{st.Kode_Stasiun}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}