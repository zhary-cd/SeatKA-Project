import { useState, useEffect } from 'react';
import {
  Database, Clock, CheckCircle2, XCircle,
  ExternalLink, Loader2, Train, MessageSquare,
  LayoutGrid, AtSign, ArrowUp, Trophy,
  FileSpreadsheet, BellRing, Camera, CalendarDays,
  X, ChevronLeft, ChevronRight, ImageOff, Send,
  ShieldCheck, ArrowUpRight, BarChart3, PanelTop, MessageSquarePlus
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  fetchSensusData,
  fetchUpdateLogData,
  fetchKeretaData,
  fetchStasiunData,
  parseNomorKaList,
  parseTipeRangkaianList,
  formatCarLabel,
  SEATKA_REFRESH_EVENT,
} from '../sheets';
import type { SensusData, UpdateLogData, KeretaData } from '../sheets';
import {
  kategoriKursi,
  matchKategoriRangkaian,
  formatKelasRingkas,
  isEksekutifClass,
} from '../data';

// =========================================================================
// GANTI LINK SALURAN WHATSAPP DI SINI (atau atur VITE_WA_CHANNEL_URL)
// =========================================================================
const URL_WHATSAPP_CHANNEL = (
  import.meta.env.VITE_WA_CHANNEL_URL || 'https://whatsapp.com/channel/0029Vb9LBQz1yT2BucKfFh3U'
).trim();

interface PhotoEvidenceItem {
  originalUrl: string;
  previewUrl: string;
}

function extractDriveFileId(url: string): string | null {
  const trimmed = url.trim();
  const byPath = trimmed.match(/\/file\/d\/([-\w]{20,})/);
  if (byPath) return byPath[1];
  const byParam = trimmed.match(/[?&]id=([-\w]{20,})/);
  if (byParam) return byParam[1];
  return null;
}

function parsePhotoEvidenceList(raw: string): PhotoEvidenceItem[] {
  const urls = raw
    .split(/[\s,;\n]+/)
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u));

  return urls.map((originalUrl) => {
    const driveId = extractDriveFileId(originalUrl);
    return {
      originalUrl,
      previewUrl: driveId
        ? `https://drive.google.com/thumbnail?id=${driveId}&sz=w1600`
        : originalUrl,
    };
  });
}

export default function Sensus() {
  const [activeTab, setActiveTab] = useState<'forum' | 'update' | 'stats' | 'pusat'>('forum');
  
  // State Sensus, Update Log & Database Master (Statistik)
  const [data, setData] = useState<SensusData[]>([]);
  const [loading, setLoading] = useState(true);
  const [updates, setUpdates] = useState<UpdateLogData[]>([]);
  const [loadingUpdates, setLoadingUpdates] = useState(true);
  const [keretaList, setKeretaList] = useState<KeretaData[]>([]);
  const [stationCount, setStationCount] = useState(0);

  const [showScrollButton, setShowScrollButton] = useState(false);
  const [selectedReport, setSelectedReport] = useState<SensusData | null>(null);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 300) setShowScrollButton(true);
      else setShowScrollButton(false);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Fetch Data Sensus, Update Log, Daftar KA & Stasiun
  useEffect(() => {
    let active = true;
    const loadAll = async (force = false) => {
      if (force) {
        setLoading(true);
        setLoadingUpdates(true);
      }
      try {
        const [sensusRes, updateRes, kaRes, stasiunRes] = await Promise.all([
          fetchSensusData(force),
          fetchUpdateLogData(force),
          fetchKeretaData(force).catch(() => [] as KeretaData[]),
          fetchStasiunData(force).catch(() => []),
        ]);
        if (active) {
          setData(sensusRes);
          setUpdates(updateRes);
          setKeretaList(kaRes);
          setStationCount(stasiunRes.length);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) {
          setLoading(false);
          setLoadingUpdates(false);
        }
      }
    };

    loadAll(false);
    const onRefresh = () => loadAll(true);
    window.addEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    return () => {
      active = false;
      window.removeEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    };
  }, []);

  const isBanned = (status?: string) =>
    String(status || '').trim().toLowerCase() === 'banned';
  const isRejected = (status?: string) =>
    String(status || '').trim().toLowerCase() === 'ditolak';

  const visibleForumData = data.filter((d) => !isBanned(d.Status_Review));
  const activeStatsData = visibleForumData.filter((d) => !isRejected(d.Status_Review));
  const totalLaporan = visibleForumData.length;
  const totalApproved = visibleForumData.filter(
    (d) => String(d.Status_Review || '').trim().toLowerCase() === 'disetujui'
  ).length;

  const userCounts: Record<string, number> = {};
  activeStatsData.forEach(item => {
    const user = item.Username_Instagram?.trim().replace(/^@+/, '');
    if (user && user.toLowerCase() !== 'anonim') {
      userCounts[user] = (userCounts[user] || 0) + 1;
    }
  });

  const leaderboard = Object.keys(userCounts)
    .map(username => ({ username, total: userCounts[username] }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const classCoverage = kategoriKursi.map((kat) => ({
    id: kat.id,
    nama: formatKelasRingkas(kat.nama),
    fullNama: kat.nama,
    isEksekutif: kat.id.startsWith('eksekutif'),
    count: keretaList.filter((ka) =>
      matchKategoriRangkaian(ka.Tipe_Rangkaian || ka.Tipe_Kursi, kat)
    ).length,
  }));
  const maxClassCount = Math.max(1, ...classCoverage.map((c) => c.count));

  const windowBreakdown = activeStatsData.reduce(
    (acc, item) => {
      const w = (item.Keadaan_Jendela || '').toLowerCase();
      if (w.includes('penuh') || w.includes('full')) acc.full += 1;
      else if (w.includes('setengah') || w.includes('sebagian') || w.includes('partial')) acc.partial += 1;
      else if (w) acc.blank += 1;
      return acc;
    },
    { full: 0, partial: 0, blank: 0 }
  );
  const totalWindowReports = Math.max(
    1,
    windowBreakdown.full + windowBreakdown.partial + windowBreakdown.blank
  );

  const trainReportMap: Record<string, { name: string; nomor: string; total: number }> = {};
  activeStatsData.forEach((item) => {
    const nomor = (item.Nomor_Perjalanan || '').trim();
    const nama = (item.Nama_Kereta || '').trim();
    const key = nomor || nama;
    if (!key) return;
    if (!trainReportMap[key]) {
      trainReportMap[key] = { name: nama || `KA ${nomor}`, nomor, total: 0 };
    }
    trainReportMap[key].total += 1;
  });
  const topReportedTrains = Object.values(trainReportMap)
    .sort((a, b) => b.total - a.total)
    .slice(0, 4);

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

  useEffect(() => {
    if (!selectedReport) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedReport(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedReport]);

  const openReportDetail = (item: SensusData) => {
    const photos = parsePhotoEvidenceList(item.Dokumentasi || '');
    setSelectedReport(item);
    setSelectedPhotoIndex(0);
    setPhotoError(false);
    setPhotoLoading(photos.length > 0);
  };

  const detailPhotos = selectedReport
    ? parsePhotoEvidenceList(selectedReport.Dokumentasi || '')
    : [];

  return (
    <div className="w-full bg-slate-50 min-h-screen">
      
      {/* HERO SECTION */}
      <div className="bg-slate-900 pt-20 md:pt-28 pb-24 px-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        <div className="relative z-10 max-w-5xl mx-auto text-center">
          <h1 className="text-3xl md:text-5xl font-bold text-white mb-2 tracking-tight">Pusat Sensus</h1>
          <p className="text-slate-400 text-sm md:text-base">Pantau keakuratan data kursi dari kontributor di lapangan.</p>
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
              <LayoutGrid size={16} /> <span className="whitespace-nowrap">Kontribusi</span>
            </button>
          </div>
        </div>

        {/* ================= TAB 1: FORUM LAPORAN ================= */}
        {activeTab === 'forum' && (
          <div className="max-w-3xl mx-auto space-y-2.5">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-200 rounded-2xl">
                <Loader2 className="animate-spin text-kai mb-3" size={32} />
                <p className="text-slate-500 text-sm font-medium">Menarik data dari database...</p>
              </div>
            ) : visibleForumData.length === 0 ? (
              <div className="text-center py-16 bg-white border border-slate-200 rounded-2xl">
                <Database size={48} className="mx-auto text-slate-300 mb-3" />
                <p className="text-slate-500 font-medium">Belum ada laporan sensus yang ditampilkan.</p>
              </div>
            ) : (
              visibleForumData.map((item, index) => {
                const ui = getStatusUI(item.Status_Review);
                const cleanUsername = (item.Username_Instagram || '').replace(/^@+/, '');
                const travelDate = item.Tanggal_Perjalanan?.trim();
                const isItemRejected = isRejected(item.Status_Review);
                const moderationNote = item.Note_Moderasi?.trim();

                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => openReportDetail(item)}
                    className="w-full text-left bg-white border border-slate-200 hover:border-slate-300 rounded-2xl px-4 py-3.5 hover:shadow-md transition-all relative overflow-hidden group cursor-pointer"
                  >
                    <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${ui.color}`}></div>

                    <div className="pl-2 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-1.5 text-xs">
                          <span className="inline-flex items-center gap-1 font-bold text-slate-800 truncate">
                            <AtSign size={12} className="text-pink-500 shrink-0" />
                            <span className="truncate">{cleanUsername || 'anonim'}</span>
                          </span>
                          {item.Timestamp && (
                            <>
                              <span className="text-slate-300 shrink-0" aria-hidden="true">·</span>
                              <span className="text-[11px] text-slate-400 truncate">
                                {item.Timestamp}
                              </span>
                            </>
                          )}
                        </div>

                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0 ${ui.badge}`}>
                          {ui.icon} {ui.text}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-kai shrink-0">
                            <Train size={17} />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-snug truncate">
                              {item.Nama_Kereta || 'Kereta'}{' '}
                              {item.Nomor_Perjalanan && (
                                <span className="text-xs sm:text-sm font-normal text-slate-500">
                                  (KA {item.Nomor_Perjalanan})
                                </span>
                              )}
                            </h3>
                            {travelDate && (
                              <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                                <CalendarDays size={12} className="shrink-0 text-slate-400" />
                                <span className="truncate">Naik {travelDate}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <ChevronRight
                          size={16}
                          className="text-slate-300 group-hover:text-slate-600 transition-colors shrink-0"
                        />
                      </div>

                      {isItemRejected && moderationNote && (
                        <div className="bg-red-50 border border-red-200/80 rounded-xl px-3 py-2 text-xs text-red-800 leading-relaxed">
                          <span className="font-bold">Catatan Moderasi:</span>{' '}
                          <span>{moderationNote}</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* ================= TAB 2: UPDATE TERBARU ================= */}
        {activeTab === 'update' && (
          <div className="max-w-3xl mx-auto space-y-5">
            {/* BANNER SALURAN WHATSAPP */}
            <div className="bg-emerald-950 text-white rounded-2xl p-5 md:p-6 shadow-md border border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-white leading-snug">
                    Saluran WhatsApp SeatKA
                  </h3>
                  <p className="text-xs text-emerald-100/80 mt-1 leading-relaxed">
                    Langganan kabar terbaru soal penambahan daftar kereta, update denah kursi, dan info sensus langsung di WhatsApp.
                  </p>
                </div>
              </div>
              <a
                href={URL_WHATSAPP_CHANNEL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-colors shrink-0 shadow-sm"
              >
                Ikuti Saluran <ArrowUpRight size={15} />
              </a>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-7 shadow-sm">
              <h2 className="text-base sm:text-xl font-bold text-slate-900 mb-5 flex items-center gap-2 whitespace-nowrap">
                <BellRing className="w-4 h-4 sm:w-5 sm:h-5 text-kai shrink-0" /> Pembaruan Denah Terbaru
              </h2>
              
              {loadingUpdates ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="animate-spin text-kai mb-3" size={32} />
                  <p className="text-slate-500 text-sm font-medium">Memuat log pembaruan...</p>
                </div>
              ) : updates.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-slate-500 font-medium">Belum ada log pembaruan dari admin.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {updates.map((update, idx) => {
                    const nomorList = parseNomorKaList(update.Nomor_KA);
                    const tipeList = parseTipeRangkaianList(update.Tipe_Rangkaian);
                    const hasTrainIdentity = Boolean(update.Nama_KA || nomorList.length > 0);
                    const labelText = update.Label;
                    const labelNorm = labelText.toLowerCase();
                    const labelBadgeClass = labelNorm.includes('baru')
                      ? 'text-emerald-700 bg-emerald-100'
                      : labelNorm.includes('revisi') || labelNorm.includes('ganti')
                      ? 'text-amber-800 bg-amber-100'
                      : 'text-kai bg-orange-100';

                    return (
                      <div
                        key={idx}
                        className="bg-slate-50/80 hover:bg-slate-50 p-4 rounded-xl border border-slate-200 transition-colors"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          {labelText ? (
                            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-md uppercase tracking-wider ${labelBadgeClass}`}>
                              {labelText}
                            </span>
                          ) : tipeList.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {tipeList.map((kelas, kIdx) => {
                                const exec = isEksekutifClass(kelas);
                                return (
                                  <span
                                    key={kIdx}
                                    className={`text-[10px] font-bold px-2.5 py-1 rounded-md uppercase tracking-wider ${
                                      exec
                                        ? 'text-blue-700 bg-blue-100'
                                        : 'text-kai bg-orange-100'
                                    }`}
                                  >
                                    {formatKelasRingkas(kelas)}
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-[10px] font-bold text-kai bg-orange-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                              {hasTrainIdentity ? 'Update Denah' : 'Pengumuman'}
                            </span>
                          )}
                          {update.Tanggal && (
                            <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
                              <CalendarDays size={12} /> {update.Tanggal}
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                          {update.Nama_KA || (nomorList.length > 0 ? `Update KA ${nomorList.join(', ')}` : 'Pembaruan SeatKA')}
                          {update.Nama_KA && nomorList.length > 0 && (
                            <span className="text-xs sm:text-sm font-normal text-slate-500 ml-1">
                              (KA {nomorList.join(', ')})
                            </span>
                          )}
                        </h3>
                        {update.Keterangan && (
                          <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                            {update.Keterangan}
                          </p>
                        )}
                        {nomorList.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-2.5 border-t border-slate-200/70">
                            {nomorList.map((no) => (
                              <Link
                                key={no}
                                to={`/seatmap/${no}`}
                                className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-slate-700 bg-white border border-slate-200 hover:border-slate-900 px-2.5 py-1 rounded-md transition-colors"
                              >
                                KA {no} <ArrowUpRight size={11} />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 3: STATISTIK & LEADERBOARD ================= */}
        {activeTab === 'stats' && (
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className="space-y-5">
              {/* Cakupan Kelas Rangkaian di Database */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="font-bold text-slate-900 flex items-center gap-2">
                    <BarChart3 className="text-kai" size={19} /> Cakupan Kelas Rangkaian
                  </h3>
                  <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                    {keretaList.length} KA · {stationCount} Stasiun
                  </span>
                </div>

                <div className="space-y-3">
                  {classCoverage.map((item) => {
                    const widthPct =
                      item.count > 0
                        ? Math.max(12, Math.round((item.count / maxClassCount) * 100))
                        : 0;
                    return (
                      <Link
                        key={item.id}
                        to={`/kategori/${item.id}`}
                        className="block group"
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span
                            className={`font-bold group-hover:underline ${
                              item.isEksekutif ? 'text-blue-700' : 'text-slate-800'
                            }`}
                          >
                            {item.nama}
                          </span>
                          <span
                            className={`font-mono font-bold ${
                              item.count > 0 ? 'text-slate-700' : 'text-amber-600'
                            }`}
                          >
                            {item.count > 0 ? `${item.count} KA` : 'Belum Ada'}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          {item.count > 0 && (
                            <div
                              className={`h-full rounded-full transition-all ${
                                item.isEksekutif ? 'bg-blue-600' : 'bg-kai'
                              }`}
                              style={{ width: `${widthPct}%` }}
                            />
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Proporsi Kondisi Jendela & KA Teraktif */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
                <div>
                  <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2 text-sm">
                    <PanelTop className="text-kai" size={17} /> Sebaran Kondisi Jendela Masuk
                  </h3>
                  {activeStatsData.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Belum ada data laporan masuk.</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-orange-50/70 border border-orange-200 rounded-xl p-2.5">
                        <span className="text-lg font-extrabold text-kai block">
                          {Math.round((windowBreakdown.full / totalWindowReports) * 100)}%
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">Penuh ({windowBreakdown.full})</span>
                      </div>
                      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5">
                        <span className="text-lg font-extrabold text-amber-700 block">
                          {Math.round((windowBreakdown.partial / totalWindowReports) * 100)}%
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">Setengah ({windowBreakdown.partial})</span>
                      </div>
                      <div className="bg-slate-100 border border-slate-200 rounded-xl p-2.5">
                        <span className="text-lg font-extrabold text-slate-700 block">
                          {Math.round((windowBreakdown.blank / totalWindowReports) * 100)}%
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">Blank ({windowBreakdown.blank})</span>
                      </div>
                    </div>
                  )}
                </div>

                {topReportedTrains.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
                      KA Paling Sering Dilaporkan
                    </h4>
                    <div className="space-y-2">
                      {topReportedTrains.map((t, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200/70 px-3 py-2 rounded-lg"
                        >
                          <span className="font-bold text-slate-800 truncate">
                            {t.name}{' '}
                            {t.nomor && (
                              <span className="font-mono font-normal text-slate-500">
                                (KA {t.nomor})
                              </span>
                            )}
                          </span>
                          <span className="font-mono font-bold text-kai shrink-0 ml-2">
                            {t.total}x
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Trophy className="text-yellow-500" size={20} /> Leaderboard Kontributor
              </h3>
              
              {leaderboard.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">Belum ada data kontributor aktif.</p>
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

        {/* ================= TAB 4: KONTRIBUSI ================= */}
        {activeTab === 'pusat' && (
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {/* Card 1: Isi Form Sensus */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-kai"></div>
              <div>
                <div className="flex items-center gap-3.5 mb-4 pt-1">
                  <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center text-kai shrink-0">
                    <Send size={20} />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900 leading-tight">
                      Kirim Laporan Sensus
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Bantu penumpang lain dapat kursi terbaik
                    </p>
                  </div>
                </div>

                <p className="text-slate-600 text-xs leading-relaxed mb-4">
                  Naik kereta dan lihat posisi jendela atau rute kereta yang belum tercatat di SeatKA? Bagikan temuanmu lewat formulir singkat.
                </p>

                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 mb-5 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-kai shrink-0" />
                    <span>Terbuka untuk Ekonomi &amp; Eksekutif</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-kai shrink-0" />
                    <span>Catat nomor kursi, jendela &amp; sisi kolom A/D</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-kai shrink-0" />
                    <span>Username pelapor tampil di Leaderboard</span>
                  </div>
                </div>
              </div>

              <a 
                href="https://docs.google.com/forms/d/e/1FAIpQLSdVKz1z5_yITlCglZG9IfA5poPFUXW-F-Q2GLMfhfqCcq8v9A/viewform?usp=dialog" 
                target="_blank" 
                rel="noreferrer" 
                className="inline-flex items-center justify-center gap-2 w-full bg-kai text-white font-bold text-sm px-5 py-3 rounded-xl hover:bg-[#d97318] transition-colors shadow-md shadow-orange-500/20"
              >
                Isi Form Sensus <ExternalLink size={15} />
              </a>
            </div>

            {/* Card 2: Feedback & Saran */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-blue-600"></div>
              <div>
                <div className="flex items-center gap-3.5 mb-4 pt-1">
                  <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                    <MessageSquarePlus size={20} />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900 leading-tight">
                      Feedback &amp; Masukan
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Lapor kendala atau usul perbaikan
                    </p>
                  </div>
                </div>

                <p className="text-slate-600 text-xs leading-relaxed mb-4">
                  Menemukan bug tampilan, kesalahan rute/nomor KA, atau punya ide fitur baru untuk SeatKA? Sampaikan langsung lewat form feedback yang tersinkron ke database kami.
                </p>

                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 mb-5 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-blue-600 shrink-0" />
                    <span>Laporan bug &amp; error halaman</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-blue-600 shrink-0" />
                    <span>Koreksi data rute, stasiun &amp; denah</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-blue-600 shrink-0" />
                    <span>Saran pengembangan fitur aplikasi</span>
                  </div>
                </div>
              </div>

              <a 
                href="https://docs.google.com/forms/d/e/1FAIpQLSdjG8c4yMYaTjCz3Tt6CvOQbObg8CHxRuRmbihIqOh5Bbp0pw/viewform?usp=dialog" 
                target="_blank" 
                rel="noreferrer" 
                className="inline-flex items-center justify-center gap-2 w-full bg-blue-600 text-white font-bold text-sm px-5 py-3 rounded-xl hover:bg-blue-700 transition-colors shadow-md shadow-blue-600/20"
              >
                Kirim Feedback <ExternalLink size={15} />
              </a>
            </div>

            {/* Card 3: Transparansi Database */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg flex flex-col justify-between relative overflow-hidden md:col-span-2 lg:col-span-1">
              <div
                className="absolute inset-0 opacity-[0.06]"
                style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '18px 18px' }}
              ></div>
              <div className="relative z-10">
                <div className="flex items-center gap-3.5 mb-4">
                  <div className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-kai shrink-0">
                    <FileSpreadsheet size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-white leading-tight">
                      Transparansi Database
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Data terbuka berbasis Google Sheets
                    </p>
                  </div>
                </div>

                <p className="text-slate-300 text-xs leading-relaxed mb-4">
                  Seluruh daftar kereta, stasiun, log pembaruan, serta status tinjauan sensus dikelola secara terbuka dan dapat dilihat dalam mode baca.
                </p>

                <div className="grid grid-cols-2 gap-2.5 mb-5">
                  <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                      Laporan Aktif
                    </span>
                    <span className="text-xl font-extrabold text-white mt-0.5 block">
                      {totalLaporan}
                    </span>
                  </div>
                  <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3">
                    <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-1">
                      <ShieldCheck size={11} /> Disetujui
                    </span>
                    <span className="text-xl font-extrabold text-emerald-400 mt-0.5 block">
                      {totalApproved}
                    </span>
                  </div>
                </div>
              </div>

              <a 
                href="https://docs.google.com/spreadsheets/d/12zg15aLbkMIPWoO2xffyEEVXUY8dAQhqdn5gjAXZmk0/edit?usp=sharing" 
                target="_blank" 
                rel="noreferrer" 
                className="relative z-10 inline-flex items-center justify-center gap-2 w-full bg-white text-slate-900 font-bold text-sm px-5 py-3 rounded-xl hover:bg-slate-100 transition-colors shadow-sm"
              >
                Buka Google Sheets <ExternalLink size={15} />
              </a>
            </div>
          </div>
        )}

      </div>

      {/* TOMBOL SCROLL TO TOP */}
      {showScrollButton && (
        <button
          type="button"
          onClick={scrollToTop}
          className="fixed bottom-21 left-4 md:bottom-10 md:left-auto md:right-10 w-11 h-11 bg-slate-900 text-white rounded-full flex items-center justify-center shadow-lg shadow-slate-900/20 hover:bg-kai transition-all active:scale-95 z-30"
          title="Kembali ke atas"
          aria-label="Kembali ke atas"
        >
          <ArrowUp size={18} strokeWidth={2.2} />
        </button>
      )}

      {/* POPUP DETAIL LAPORAN SENSUS */}
      {selectedReport && (() => {
        const ui = getStatusUI(selectedReport.Status_Review);
        const cleanUsername = (selectedReport.Username_Instagram || '').replace(/^@+/, '');
        const initial = cleanUsername ? cleanUsername.charAt(0).toUpperCase() : '?';
        const currentPhoto = detailPhotos[selectedPhotoIndex];

        return (
          <div
            className="fixed inset-0 z-70 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            onClick={() => setSelectedReport(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header Pelapor & Status */}
              <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-100 bg-slate-50 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center font-bold text-sm text-slate-700 shrink-0">
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-sm font-bold text-slate-900 truncate">
                      <AtSign size={13} className="text-pink-500 shrink-0" />
                      <span className="truncate">{cleanUsername || 'anonim'}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{selectedReport.Timestamp}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1 ${ui.badge}`}>
                    {ui.icon} {ui.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedReport(null)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
                    aria-label="Tutup detail"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Isi Detail Laporan */}
              <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                {/* Identitas KA */}
                <div className="flex items-start gap-2.5">
                  <Train size={18} className="text-kai shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 text-base sm:text-lg leading-snug">
                      {selectedReport.Nama_Kereta || 'Kereta'}{' '}
                      {selectedReport.Nomor_Perjalanan && (
                        <span className="text-sm font-normal text-slate-500">
                          (KA {selectedReport.Nomor_Perjalanan})
                        </span>
                      )}
                    </h3>
                    {(selectedReport.Jenis_Rangkaian || selectedReport.Tanggal_Perjalanan) && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                        {selectedReport.Jenis_Rangkaian && (
                          <span
                            className={`font-semibold ${
                              isEksekutifClass(selectedReport.Jenis_Rangkaian)
                                ? 'text-blue-600'
                                : 'text-kai'
                            }`}
                          >
                            {formatKelasRingkas(selectedReport.Jenis_Rangkaian)}
                          </span>
                        )}
                        {selectedReport.Jenis_Rangkaian && selectedReport.Tanggal_Perjalanan && (
                          <span aria-hidden="true">·</span>
                        )}
                        {selectedReport.Tanggal_Perjalanan && (
                          <span>Naik {selectedReport.Tanggal_Perjalanan}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Detail Kursi & Sarana */}
                <div className="flex flex-wrap gap-2">
                  <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                    <span className="text-xs text-slate-500">Kursi</span>
                    <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {selectedReport.Nomor_Kursi}{selectedReport.Huruf_Kursi}
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                    <span className="text-xs text-slate-500">Kereta</span>
                    <span className="font-bold text-slate-900">
                      {formatCarLabel(selectedReport.Gerbong).replace(/^kereta\s+/i, '')}
                    </span>
                  </div>
                  {selectedReport.Nomor_Seri?.trim() && selectedReport.Nomor_Seri.trim() !== '-' && (
                    <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                      <span className="text-xs text-slate-500">Nomor Seri Rangkaian</span>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {selectedReport.Nomor_Seri.trim()}
                      </span>
                    </div>
                  )}
                  <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                    <span className="text-xs text-slate-500">Jendela</span>
                    <span className="text-sm font-bold text-slate-800">
                      {selectedReport.Keadaan_Jendela || '-'}
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                    <span className="text-xs text-slate-500">Hadap</span>
                    <span className="text-sm font-bold text-slate-800">
                      {selectedReport.Arah_Hadap || '-'}
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                    <span className="text-xs text-slate-500">Sisi</span>
                    <span className="text-sm font-bold text-slate-800">
                      {selectedReport.Sisi_AD || '-'}
                    </span>
                  </div>
                </div>

                {/* Deskripsi Trainset */}
                {selectedReport.Konfigurasi_Rangkaian?.trim() &&
                  selectedReport.Konfigurasi_Rangkaian.trim() !== '-' && (
                    <div className="bg-orange-50/70 border border-orange-200/80 px-3.5 py-2.5 rounded-xl">
                      <span className="block text-[11px] font-bold text-slate-500 mb-0.5">
                        Deskripsi Trainset
                      </span>
                      <p className="text-xs sm:text-sm font-medium text-slate-800 leading-relaxed">
                        {selectedReport.Konfigurasi_Rangkaian.trim()}
                      </p>
                    </div>
                  )}

                {/* Catatan Pelapor */}
                {selectedReport.Catatan && (
                  <div className="bg-slate-50 p-3 rounded-xl rounded-tl-none border border-slate-100">
                    <p className="text-sm text-slate-600 italic">&quot;{selectedReport.Catatan}&quot;</p>
                  </div>
                )}

                {/* Catatan Moderator */}
                {selectedReport.Note_Moderasi?.trim() && (
                  <div
                    className={`px-3.5 py-2.5 rounded-xl border text-xs leading-relaxed ${
                      isRejected(selectedReport.Status_Review)
                        ? 'bg-red-50 border-red-200 text-red-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="font-bold block mb-0.5">
                      {isRejected(selectedReport.Status_Review)
                        ? 'Catatan Penolakan / Moderasi'
                        : 'Catatan Moderator'}
                    </span>
                    <p>{selectedReport.Note_Moderasi.trim()}</p>
                  </div>
                )}

                {/* Bukti Foto Langsung Render */}
                {currentPhoto && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                        <Camera size={14} className="text-kai" />
                        Bukti Foto
                        {detailPhotos.length > 1 && (
                          <span className="font-normal text-slate-400">
                            ({selectedPhotoIndex + 1}/{detailPhotos.length})
                          </span>
                        )}
                      </span>
                      <a
                        href={currentPhoto.originalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900"
                      >
                        Buka Asli <ExternalLink size={11} />
                      </a>
                    </div>

                    <div className="relative bg-slate-950 rounded-xl min-h-52 max-h-[50vh] flex items-center justify-center overflow-hidden border border-slate-200">
                      {photoLoading && !photoError && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 z-10 pointer-events-none">
                          <Loader2 className="animate-spin text-kai mb-2" size={26} />
                          <span className="text-xs font-medium">Memuat bukti foto...</span>
                        </div>
                      )}

                      {photoError ? (
                        <div className="p-6 text-center text-slate-300 max-w-sm">
                          <ImageOff className="mx-auto text-slate-500 mb-2.5" size={32} />
                          <p className="text-sm font-bold text-white mb-1">
                            Pratinjau tidak dapat dimuat
                          </p>
                          <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                            File mungkin masih diset pribadi di Google Drive atau formatnya bukan gambar langsung.
                          </p>
                          <a
                            href={currentPhoto.originalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 bg-kai text-white text-xs font-bold px-4 py-2 rounded-lg hover:bg-[#d97318] transition-colors"
                          >
                            Buka di Google Drive <ExternalLink size={13} />
                          </a>
                        </div>
                      ) : (
                        <img
                          key={currentPhoto.previewUrl}
                          src={currentPhoto.previewUrl}
                          alt={`Bukti foto ${selectedReport.Nama_Kereta || 'Kereta'} Kursi ${selectedReport.Nomor_Kursi}${selectedReport.Huruf_Kursi}`}
                          onLoad={() => setPhotoLoading(false)}
                          onError={() => {
                            setPhotoLoading(false);
                            setPhotoError(true);
                          }}
                          className={`max-h-[50vh] w-full object-contain transition-opacity duration-200 ${
                            photoLoading ? 'opacity-0' : 'opacity-100'
                          }`}
                        />
                      )}

                      {detailPhotos.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setPhotoError(false);
                              setPhotoLoading(true);
                              setSelectedPhotoIndex(
                                (prev) => (prev - 1 + detailPhotos.length) % detailPhotos.length
                              );
                            }}
                            className="absolute left-2 top-1/2 -translate-y-1/2 bg-slate-900/80 text-white p-1.5 rounded-full hover:bg-slate-900 transition-colors"
                            aria-label="Foto sebelumnya"
                          >
                            <ChevronLeft size={18} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPhotoError(false);
                              setPhotoLoading(true);
                              setSelectedPhotoIndex((prev) => (prev + 1) % detailPhotos.length);
                            }}
                            className="absolute right-2 top-1/2 -translate-y-1/2 bg-slate-900/80 text-white p-1.5 rounded-full hover:bg-slate-900 transition-colors"
                            aria-label="Foto berikutnya"
                          >
                            <ChevronRight size={18} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Modal */}
              <div className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-50 border-t border-slate-100 shrink-0">
                <div>
                  {selectedReport.Nomor_Perjalanan && (
                    <Link
                      to={`/seatmap/${encodeURIComponent(
                        selectedReport.Nomor_Perjalanan.replace(/^ka\s*/i, '').trim()
                      )}`}
                      onClick={() => setSelectedReport(null)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-kai hover:underline"
                    >
                      Lihat Denah KA {selectedReport.Nomor_Perjalanan.replace(/^ka\s*/i, '').trim()}{' '}
                      <ArrowUpRight size={13} />
                    </Link>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  className="text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 px-4 py-2 rounded-lg transition-colors"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
}