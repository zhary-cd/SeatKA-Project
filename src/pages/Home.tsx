import { useState, useEffect } from 'react';
import { Star, TrainFront, ChevronRight, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { kategoriKursi } from '../data';
// Anggap lo masih punya data dummy semuaKereta di data.ts buat ngetes favorit
import { semuaKereta } from '../data'; 

export default function Home() {
  const [favorites, setFavorites] = useState<string[]>(() => {
    const saved = localStorage.getItem('seatka_favorites');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('seatka_favorites', JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    setFavorites((prev) => 
      prev.includes(id) ? prev.filter(favId => favId !== id) : [...prev, id]
    );
  };

  const keretaFavorit = semuaKereta.filter((ka) => favorites.includes(ka.id));

  return (
    <div className="w-full bg-slate-50 min-h-screen">
      
      {/* HERO SECTION */}
      <div className="bg-slate-900 pt-6 md:pt-28 pb-24 px-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        
        <div className="relative z-10 max-w-6xl mx-auto flex flex-col items-center">
          <div className="flex justify-between items-center w-full mb-10 md:hidden">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">SeatKA<span className="text-[#F58220]">.</span></h1>
            <Link to="/about" className="text-slate-300 text-[11px] font-medium border border-slate-700 px-3 py-1.5 rounded-md hover:bg-slate-800 transition-colors">
              Apa itu SeatKA?
            </Link>
          </div>

          <div className="text-center flex flex-col items-center">
            <div className="inline-flex items-center gap-2 bg-slate-800 text-slate-300 px-3 py-1 rounded-full text-xs font-medium mb-6 border border-slate-700">
              <span className="w-2 h-2 rounded-full bg-[#F58220] animate-pulse"></span>
              Database Sensus Kursi
            </div>
            <h2 className="text-3xl md:text-5xl font-bold text-white mb-4 tracking-tight">Pilih Kursi,<br className="md:hidden" /> Hindari Hadap Belakang.</h2>
            <p className="text-slate-400 text-sm md:text-base max-w-xl mx-auto mb-8">
              Cek posisi jendela dan arah hadap kursi sebelum kamu beli tiket kereta ekonomi.
            </p>
            
            <Link to="/search" className="inline-flex items-center gap-2 bg-white text-slate-900 font-bold px-8 py-3.5 rounded-lg hover:bg-[#F58220] hover:text-white transition-colors shadow-lg">
              <Search size={20} /> Cari Kereta / Relasi
            </Link>
          </div>
        </div>
      </div>

      {/* KONTEN UTAMA */}
      <div className="max-w-6xl mx-auto px-4 md:px-6 -mt-10 relative z-20 pb-12">
        
        {/* FITUR FAVORIT (Kembali Hadir) */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 mb-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-4 uppercase tracking-wider">
            <Star size={16} className="text-[#F58220] fill-[#F58220]" /> KA Favoritmu
          </h3>
          {keretaFavorit.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Belum ada KA favorit. Silakan cari KA dan klik ikon bintang.</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {keretaFavorit.map((ka) => (
                <div key={ka.id} className="flex items-center gap-3 bg-slate-50 border border-slate-200 px-4 py-2 rounded-full">
                  <span className="font-semibold text-slate-800 text-sm">{ka.nama}</span>
                  <button onClick={(e) => toggleFavorite(ka.id, e)} className="text-[#F58220] hover:text-slate-400">
                    <Star size={14} className="fill-[#F58220]" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* EKSPLOR KATEGORI */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 md:p-8">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wider">
              <TrainFront size={20} className="text-[#F58220]" /> Eksplor Tipe Rangkaian
            </h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {kategoriKursi.map((kat) => (
              <Link to={`/kategori/${kat.id}`} key={kat.id} className="bg-white rounded-lg border border-slate-200 overflow-hidden hover:border-[#F58220] transition-colors group flex flex-col relative">
                <div className="h-48 bg-slate-100 relative overflow-hidden">
                  <img src={kat.img} alt={kat.nama} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent opacity-90"></div>
                  <div className="absolute bottom-0 left-0 w-full p-4 z-10">
                    <span className="text-base font-bold text-white leading-tight drop-shadow-sm">{kat.nama}</span>
                  </div>
                </div>
                <div className="p-4 bg-white flex justify-between items-center">
                  <span className="text-sm text-[#F58220] font-semibold group-hover:underline flex items-center gap-1">
                    Lihat Denah <ChevronRight size={14} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}