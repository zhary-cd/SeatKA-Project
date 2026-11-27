import { useState, useEffect } from 'react';
import { ArrowRight, ArrowLeftRight, Train, MapPin, X, Loader2, Search as SearchIcon } from 'lucide-react';
import { fetchKeretaData, fetchStasiunData } from '../sheets';
import type { KeretaData, StasiunData } from '../sheets';
import { Link } from 'react-router-dom';

export default function Search() {
  const [dataKA, setDataKA] = useState<KeretaData[]>([]);
  const [dataStasiun, setDataStasiun] = useState<StasiunData[]>([]);
  const [loading, setLoading] = useState(true);
  
  // State buat milih stasiun
  const [stasiunAsal, setStasiunAsal] = useState<StasiunData | null>(null);
  const [stasiunTujuan, setStasiunTujuan] = useState<StasiunData | null>(null);

  // State buat Modal Pilih Stasiun
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'asal' | 'tujuan'>('asal');
  const [searchStasiun, setSearchStasiun] = useState('');

  // State buat nampilin hasil
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    const getData = async () => {
      try {
        const [kaRes, stasiunRes] = await Promise.all([fetchKeretaData(), fetchStasiunData()]);
        setDataKA(kaRes);
        setDataStasiun(stasiunRes);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    getData();
  }, []);

  // Fungsi buat Tukar Stasiun (Asal <-> Tujuan)
  const handleSwap = () => {
    const temp = stasiunAsal;
    setStasiunAsal(stasiunTujuan);
    setStasiunTujuan(temp);
  };

  // Buka Modal Pilih Stasiun
  const openModal = (type: 'asal' | 'tujuan') => {
    setModalType(type);
    setSearchStasiun('');
    setIsModalOpen(true);
  };

  // Pilih Stasiun dari Modal
  const handleSelectStasiun = (stasiun: StasiunData) => {
    if (modalType === 'asal') setStasiunAsal(stasiun);
    else setStasiunTujuan(stasiun);
    setIsModalOpen(false);
    setShowResults(false); // Reset hasil kalo ganti stasiun
  };

  // Logika Pencarian
  const handleSearch = () => {
    if (!stasiunAsal || !stasiunTujuan) return alert('Pilih stasiun asal dan tujuan terlebih dahulu!');
    setShowResults(true);
  };

  // Filter Kereta Berdasarkan Kode Stasiun di Rute
  const hasilPencarian = dataKA.filter((ka) => {
    if (!stasiunAsal || !stasiunTujuan) return false;
    
    const rute = ka.Rute_Stasiun.split(',').map(s => s.trim().toUpperCase());
    
    const indexAsal = rute.indexOf(stasiunAsal.Kode_Stasiun.toUpperCase());
    const indexTujuan = rute.indexOf(stasiunTujuan.Kode_Stasiun.toUpperCase());

    return indexAsal !== -1 && indexTujuan !== -1 && indexAsal < indexTujuan;
  });

  // Daftar stasiun yang difilter sesuai ketikan di modal
  const filteredStasiun = dataStasiun.filter(s => 
    s.Nama_Stasiun.toLowerCase().includes(searchStasiun.toLowerCase()) || 
    s.Kode_Stasiun.toLowerCase().includes(searchStasiun.toLowerCase())
  );

  return (
    <div className="w-full bg-slate-50 min-h-screen relative">
      
      {/* HERO SECTION (Banner Gelap) */}
      <div className="bg-slate-900 pt-20 md:pt-28 pb-24 px-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        
        {/* DI SINI GUE UBAH JADI text-center SEMUA */}
        <div className="relative z-10 max-w-4xl mx-auto text-center">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2 tracking-tight">Pencarian Kereta</h1>
          <p className="text-slate-400 text-sm md:text-base">Pilih stasiun keberangkatan dan tujuanmu.</p>
        </div>
      </div>

      {/* KONTEN UTAMA (Narik ke atas nutupin banner) */}
      <div className="max-w-4xl mx-auto px-4 md:px-6 -mt-12 relative z-20 pb-12">
        
        {/* KARTU PENCARIAN (Mirip Access) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 md:p-6 shadow-sm mb-8 relative">
          
          <div className="flex flex-col relative">
            {/* Input Asal */}
            <div 
              onClick={() => openModal('asal')}
              className="flex items-center gap-4 cursor-pointer group p-3 border-b border-slate-100 hover:bg-slate-50 rounded-t-lg transition-colors"
            >
              <div className="text-slate-400 group-hover:text-[#F58220] transition-colors">
                <Train size={24} />
              </div>
              <div className="flex-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Stasiun Keberangkatan</p>
                <p className={`font-semibold ${stasiunAsal ? 'text-slate-900 text-lg' : 'text-slate-400 text-base'}`}>
                  {stasiunAsal ? `${stasiunAsal.Nama_Stasiun} (${stasiunAsal.Kode_Stasiun})` : 'Pilih stasiun atau kota'}
                </p>
              </div>
            </div>

            {/* Input Tujuan */}
            <div 
              onClick={() => openModal('tujuan')}
              className="flex items-center gap-4 cursor-pointer group p-3 hover:bg-slate-50 rounded-b-lg transition-colors"
            >
              <div className="text-slate-400 group-hover:text-[#F58220] transition-colors">
                <MapPin size={24} />
              </div>
              <div className="flex-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Stasiun Tujuan</p>
                <p className={`font-semibold ${stasiunTujuan ? 'text-slate-900 text-lg' : 'text-slate-400 text-base'}`}>
                  {stasiunTujuan ? `${stasiunTujuan.Nama_Stasiun} (${stasiunTujuan.Kode_Stasiun})` : 'Pilih stasiun atau kota'}
                </p>
              </div>
            </div>

            {/* TOMBOL TUKAR (Absolute Position di Tengah Kanan) */}
            <button 
              onClick={handleSwap}
              className="absolute right-4 top-1/2 -translate-y-1/2 bg-white border border-slate-200 text-[#F58220] p-2.5 rounded-full shadow-sm hover:shadow-md hover:border-[#F58220] transition-all z-10"
              title="Tukar Stasiun"
            >
              <ArrowLeftRight size={20} />
            </button>
          </div>

          {/* Tombol Cari */}
          <button 
            onClick={handleSearch}
            className="w-full mt-6 bg-[#F58220] text-white font-bold text-lg py-3.5 rounded-lg hover:bg-[#d97318] transition-colors shadow-md shadow-orange-500/20"
          >
            Cari Kereta
          </button>
        </div>

        {/* HASIL PENCARIAN */}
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
            
            {hasilPencarian.map((ka, index) => (
              <Link 
                to={`/seatmap/${ka.Nama_KA.replace(/\s+/g, '-').toLowerCase()}`} 
                key={index}
                className="block bg-white border border-slate-200 rounded-xl p-4 hover:border-[#F58220] transition-colors group shadow-sm"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="bg-slate-100 p-3 rounded-lg text-slate-600 group-hover:bg-orange-50 group-hover:text-[#F58220] transition-colors">
                      <Train size={24} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-lg">{ka.Nama_KA}</h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                        <span className="font-mono bg-slate-100 px-2 py-0.5 rounded">KA {ka.Nomor_KA}</span>
                        <span className="font-medium text-[#F58220]">{ka.Tipe_Kursi}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-50 px-4 py-2 rounded-lg border border-slate-100 flex items-center gap-3 text-sm font-semibold text-slate-700">
                    <span>{stasiunAsal?.Nama_Stasiun}</span>
                    <ArrowRight size={14} className="text-slate-400" />
                    <span>{stasiunTujuan?.Nama_Stasiun}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

      </div>

      {/* MODAL PILIH STASIUN */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-slate-900">Pilih Stasiun {modalType === 'asal' ? 'Asal' : 'Tujuan'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-red-500">
                <X size={24} />
              </button>
            </div>
            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Cari nama atau kode stasiun..." 
                  value={searchStasiun}
                  onChange={(e) => setSearchStasiun(e.target.value)}
                  className="w-full bg-slate-100 border border-slate-200 text-slate-900 text-sm rounded-md focus:ring-[#F58220] focus:border-[#F58220] block p-3 pl-10"
                  autoFocus
                />
              </div>
            </div>
            <div className="overflow-y-auto flex-1 p-2">
              {filteredStasiun.length === 0 ? (
                <p className="text-center text-slate-500 py-6 text-sm">Stasiun tidak ditemukan.</p>
              ) : (
                filteredStasiun.map((st, idx) => (
                  <button 
                    key={idx}
                    onClick={() => handleSelectStasiun(st)}
                    className="w-full text-left p-3 hover:bg-slate-50 border-b border-slate-50 rounded-md transition-colors flex justify-between items-center group"
                  >
                    <span className="font-semibold text-slate-800 group-hover:text-[#F58220]">{st.Nama_Stasiun}</span>
                    <span className="font-mono text-xs bg-slate-100 px-2 py-1 rounded text-slate-500">{st.Kode_Stasiun}</span>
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