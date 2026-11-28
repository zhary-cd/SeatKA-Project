import { useState, useEffect } from 'react';
import { 
  Database, Clock, CheckCircle2, XCircle, 
  ExternalLink, Loader2, Train, MessageSquare, 
  LayoutGrid, Award, AtSign, ArrowUp, Trophy, 
  FileSpreadsheet, BellRing, Camera, CalendarDays
} from 'lucide-react';
import { fetchSensusData, fetchUpdateLogData } from '../sheets';
import type { SensusData, UpdateLogData } from '../sheets';

export default function Sensus() {
  const [activeTab, setActiveTab] = useState<'forum' | 'update' | 'stats' | 'pusat'>('forum');
  
  // State Sensus
  const [data, setData] = useState<SensusData[]>([]);
  const [loading, setLoading] = useState(true);

  // State Update Log
  const [updates, setUpdates] = useState<UpdateLogData[]>([]);
  const [loadingUpdates, setLoadingUpdates] = useState(true);

  const [showScrollButton, setShowScrollButton] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 300) setShowScrollButton(true);
      else setShowScrollButton(false);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Fetch Data Sensus
  useEffect(() => {
    const getData = async () => {
      try {
        const res = await fetchSensusData();
        setData(res);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    getData();
  }, []);

  // Fetch Data Update Log
  useEffect(() => {
    const getUpdateData = async () => {
      try {
        const res = await fetchUpdateLogData();
        setUpdates(res);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingUpdates(false);
      }
    };
    getUpdateData();
  }, []);

  const totalLaporan = data.length;
  const totalApproved = data.filter(d => d.Status_Review === 'Disetujui').length;

  const userCounts: Record<string, number> = {};
  data.forEach(item => {
    const user = item.Username_Instagram?.trim();
    if (user && user.toLowerCase() !== 'anonim') {
      userCounts[user] = (userCounts[user] || 0) + 1;
    }
  });

  const leaderboard = Object.keys(userCounts)
    .map(username => ({ username, total: userCounts[username] }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const getStatusUI = (status?: string) => {
    switch (status) {
      case 'Disetujui':
        return { badge: 'bg-emerald-100 text-emerald-700', icon: <CheckCircle2 size={14} />, text: 'Disetujui', color: 'bg-emerald-500' };
      case 'Ditolak':
        return { badge: 'bg-red-100 text-red-700', icon: <XCircle size={14} />, text: 'Ditolak', color: 'bg-red-500' };
      default:
        return { badge: 'bg-amber-100 text-amber-700', icon: <Clock size={14} />, text: 'Menunggu', color: 'bg-amber-500' };
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="w-full bg-slate-50 min-h-screen">
      
      {/* HERO SECTION */}
      <div className="bg-slate-900 pt-20 md:pt-28 pb-24 px-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        <div className="relative z-10 max-w-5xl mx-auto text-center">
          <h1 className="text-3xl md:text-5xl font-bold text-white mb-2 tracking-tight">Pusat Sensus</h1>
          <p className="text-slate-400 text-sm md:text-base">Pantau keakuratan data kursi dari relawan di lapangan.</p>
        </div>
      </div>

      {/* KONTEN UTAMA */}
      <div className="max-w-5xl mx-auto px-4 md:px-6 -mt-12 relative z-20 pb-24">
        
        {/* TABS NAVIGATION */}
        <div className="flex justify-center mb-8">
          <div className="grid grid-cols-4 gap-1 w-full md:w-auto md:inline-flex bg-white border border-slate-200 rounded-2xl md:rounded-full p-1 md:p-1.5 shadow-sm">
            <button onClick={() => setActiveTab('forum')} className={`px-1.5 py-2 md:px-5 md:py-2.5 text-[11px] md:text-sm font-bold rounded-xl md:rounded-full transition-all flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 leading-tight ${activeTab === 'forum' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}>
              <MessageSquare size={16} /> <span>Forum</span>
            </button>
            <button onClick={() => setActiveTab('update')} className={`px-1.5 py-2 md:px-5 md:py-2.5 text-[11px] md:text-sm font-bold rounded-xl md:rounded-full transition-all flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 leading-tight ${activeTab === 'update' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}>
              <BellRing size={16} /> <span>Update</span>
            </button>
            <button onClick={() => setActiveTab('stats')} className={`px-1.5 py-2 md:px-5 md:py-2.5 text-[11px] md:text-sm font-bold rounded-xl md:rounded-full transition-all flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 leading-tight ${activeTab === 'stats' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}>
              <Trophy size={16} /> <span>Statistik</span>
            </button>
            <button onClick={() => setActiveTab('pusat')} className={`px-1.5 py-2 md:px-5 md:py-2.5 text-[11px] md:text-sm font-bold rounded-xl md:rounded-full transition-all flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 leading-tight ${activeTab === 'pusat' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}>
              <LayoutGrid size={16} /> <span className="whitespace-nowrap">Pusat Data</span>
            </button>
          </div>
        </div>

        {/* ================= TAB 1: FORUM LAPORAN ================= */}
        {activeTab === 'forum' && (
          <div className="max-w-3xl mx-auto space-y-4">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-2xl">
                <Loader2 className="animate-spin text-[#F58220] mb-3" size={32} />
                <p className="text-slate-500 text-sm font-medium">Menarik data dari database...</p>
              </div>
            ) : data.length === 0 ? (
              <div className="text-center py-16 bg-white border border-slate-200 rounded-2xl">
                <Database size={48} className="mx-auto text-slate-300 mb-3" />
                <p className="text-slate-500 font-medium">Belum ada laporan sensus.</p>
              </div>
            ) : (
              data.map((item, index) => {
                const ui = getStatusUI(item.Status_Review);
                const initial = item.Username_Instagram ? item.Username_Instagram.charAt(0).toUpperCase() : '?';
                
                return (
                  <div key={index} className="bg-white border border-slate-200 rounded-2xl p-5 hover:shadow-md transition-shadow relative overflow-hidden">
                    <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${ui.color}`}></div>
                    
                    <div className="flex justify-between items-start mb-4 pl-2">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-600">
                          {initial}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                            <AtSign size={14} className="text-pink-500" /> 
                            {item.Username_Instagram || 'anonim'}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{item.Timestamp}</p>
                        </div>
                      </div>
                      <span className={`text-[11px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5 ${ui.badge}`}>
                        {ui.icon} {ui.text}
                      </span>
                    </div>
                    
                    <div className="pl-2 mb-4">
                      <div className="flex items-center gap-2 mb-3">
                        <Train size={18} className="text-[#F58220]" />
                        <h3 className="font-bold text-slate-900 text-lg">
                          {item.Nama_Kereta} 
                          <span className="text-sm font-normal text-slate-500 ml-1">
                            (KA {item.Nomor_Perjalanan})
                          </span>
                        </h3>
                      </div>
                      
                      <div className="flex flex-wrap gap-2">
                        <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                          <span className="text-xs text-slate-500">Kursi</span>
                          <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">{item.Nomor_Kursi}{item.Huruf_Kursi}</span>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                          <span className="text-xs text-slate-500">Gerbong</span>
                          <span className="font-bold text-slate-900">{item.Gerbong}</span>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                          <span className="text-xs text-slate-500">Jendela</span>
                          <span className="text-sm font-bold text-slate-800">{item.Keadaan_Jendela || '-'}</span>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                          <span className="text-xs text-slate-500">Hadap</span>
                          <span className="text-sm font-bold text-slate-800">{item.Arah_Hadap || '-'}</span>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                          <span className="text-xs text-slate-500">Sisi</span>
                          <span className="text-sm font-bold text-slate-800">{item.Sisi_AD || '-'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pl-2">
                      {item.Catatan && (
                        <div className="bg-slate-50 p-3 rounded-xl rounded-tl-none border border-slate-100 relative mb-3">
                          <p className="text-sm text-slate-600 italic">"{item.Catatan}"</p>
                        </div>
                      )}
                      
                      {item.Dokumentasi && (
                        <div className="flex justify-center pt-1">
                          <a href={item.Dokumentasi} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 px-4 py-2 rounded-lg transition-colors shadow-xs">
                            <Camera size={14} /> Lihat Bukti Foto
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ================= TAB 2: UPDATE TERBARU ================= */}
        {activeTab === 'update' && (
          <div className="max-w-3xl mx-auto">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8">
              <h2 className="text-base sm:text-xl font-bold text-slate-900 mb-6 flex items-center gap-2 whitespace-nowrap">
                <BellRing className="w-4 h-4 sm:w-5 sm:h-5 text-[#F58220] shrink-0" /> Pembaruan Denah Terbaru
              </h2>
              
              {loadingUpdates ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="animate-spin text-[#F58220] mb-3" size={32} />
                  <p className="text-slate-500 text-sm font-medium">Memuat log pembaruan...</p>
                </div>
              ) : updates.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-slate-500 font-medium">Belum ada log pembaruan dari admin.</p>
                </div>
              ) : (
                <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
                  {updates.map((update, idx) => (
                    <div key={idx} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white bg-slate-100 text-slate-500 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                        <CheckCircle2 size={18} className="text-[#F58220]" />
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex flex-col md:flex-row md:items-center justify-between mb-2 gap-2">
                          <span className="text-[10px] font-bold text-[#F58220] bg-orange-100 px-2 py-1 rounded w-fit uppercase tracking-wider">{update.Tipe_Rangkaian}</span>
                          <span className="text-xs text-slate-500 flex items-center gap-1"><CalendarDays size={12}/> {update.Tanggal}</span>
                        </div>
                        <h3 className="font-bold text-slate-900">{update.Nama_KA} <span className="text-sm font-normal text-slate-500">({update.Nomor_KA})</span></h3>
                        <p className="text-sm text-slate-600 mt-1 leading-relaxed">{update.Keterangan}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 3: STATISTIK & LEADERBOARD ================= */}
        {activeTab === 'stats' && (
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <Award className="text-[#F58220]" size={20} /> Ringkasan Data
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-sm text-slate-600 font-medium">Total Laporan Masuk</span>
                    <span className="text-2xl font-extrabold text-slate-900">{totalLaporan}</span>
                  </div>
                  <div className="flex justify-between items-center p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                    <span className="text-sm text-emerald-700 font-medium">Telah Disetujui</span>
                    <span className="text-2xl font-extrabold text-emerald-800">{totalApproved}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Trophy className="text-yellow-500" size={20} /> Leaderboard Relawan
              </h3>
              
              {leaderboard.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">Belum ada data relawan.</p>
              ) : (
                <div className="space-y-3">
                  {leaderboard.map((user, idx) => (
                    <div key={idx} className={`flex items-center justify-between p-3 rounded-xl border ${idx === 0 ? 'bg-yellow-50 border-yellow-200' : idx === 1 ? 'bg-slate-100 border-slate-300' : idx === 2 ? 'bg-orange-50 border-orange-200' : 'bg-white border-slate-100'}`}>
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${idx === 0 ? 'bg-yellow-400 text-yellow-900' : idx === 1 ? 'bg-slate-300 text-slate-700' : idx === 2 ? 'bg-orange-300 text-orange-900' : 'bg-slate-100 text-slate-500'}`}>
                          #{idx + 1}
                        </div>
                        <span className="font-bold text-slate-800">@{user.username}</span>
                      </div>
                      <span className="text-sm font-semibold text-slate-600">{user.total} Laporan</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: PUSAT DATA ================= */}
        {activeTab === 'pusat' && (
          <div className="max-w-2xl mx-auto space-y-4">
             <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 text-center shadow-sm">
              <div className="bg-orange-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-[#F58220]">
                <Database size={32} />
              </div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">Bantu Lengkapi Data</h2>
              <p className="text-slate-500 text-sm mb-6 max-w-md mx-auto">
                Punya info kursi kereta? Isi form di bawah ini. Laporanmu akan ditinjau oleh admin sebelum tayang di web.
              </p>
              
              {/* ======================================================== */}
              {/* GANTI LINK GFORM DI SINI (Hapus tanda # dan masukkan link) */}
              {/* ======================================================== */}
              <a 
                href="https://docs.google.com/forms/d/e/1FAIpQLSdVKz1z5_yITlCglZG9IfA5poPFUXW-F-Q2GLMfhfqCcq8v9A/viewform?usp=dialog" 
                target="_blank" 
                rel="noreferrer" 
                className="inline-flex items-center justify-center gap-2 w-full md:w-auto bg-[#F58220] text-white font-bold px-8 py-3.5 rounded-xl hover:bg-[#d97318] transition-colors shadow-md"
              >
                Isi Form Sensus <ExternalLink size={18} />
              </a>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center shadow-lg relative overflow-hidden">
              <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '15px 15px' }}></div>
              <div className="relative z-10">
                <FileSpreadsheet className="mx-auto text-slate-500 mb-3" size={32} />
                <h3 className="font-bold text-white mb-2">Transparansi Database</h3>
                <p className="text-slate-400 text-sm mb-4 max-w-md mx-auto">Ingin melihat data mentah (Pending, Disetujui, Ditolak) secara langsung? Buka file Google Sheets-nya.</p>
                
                {/* ======================================================== */}
                {/* GANTI LINK SHEETS DI SINI (Hapus tanda # dan masukkan link) */}
                {/* ======================================================== */}
                <a 
                  href="https://docs.google.com/spreadsheets/d/12zg15aLbkMIPWoO2xffyEEVXUY8dAQhqdn5gjAXZmk0/edit?usp=sharing" 
                  target="_blank" 
                  rel="noreferrer" 
                  className="inline-flex items-center gap-2 bg-slate-800 text-slate-200 border border-slate-700 px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-slate-700 transition-colors"
                >
                  Buka Database Google Sheets <ExternalLink size={14} />
                </a>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* TOMBOL SCROLL TO TOP */}
      {showScrollButton && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-24 md:bottom-10 right-4 md:right-10 bg-slate-900 text-white p-3.5 rounded-full shadow-xl hover:bg-[#F58220] transition-colors z-50"
          title="Kembali ke atas"
        >
          <ArrowUp size={24} />
        </button>
      )}

    </div>
  );
}