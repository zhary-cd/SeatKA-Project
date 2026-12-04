import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Info, ArrowUp, ArrowDown, Map, ChevronLeft, ChevronRight, Navigation, X, CheckCircle2, Clock, Star, Zap, Utensils, Package, HelpCircle } from 'lucide-react';
import { fetchDenahByNomor, fetchSensusData, fetchUpdateLogData } from '../sheets';
import type { SensusData, UpdateLogData } from '../sheets';
import type { SeatItem, TrainLayout } from '../types';
import { getFavorites, isTrainFavorite, toggleTrainFavorite } from '../utils/favorites';
import type { FavoriteTrain } from '../utils/favorites';

export default function SeatMap() {
  const { nomorKa } = useParams();
  
  const [trainData, setTrainData] = useState<TrainLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCarIndex, setActiveCarIndex] = useState(0);
  const [selectedSeat, setSelectedSeat] = useState<SeatItem | null>(null);
  const [favorites, setFavorites] = useState<FavoriteTrain[]>(() => getFavorites());

  const [sensusHistory, setSensusHistory] = useState<SensusData[]>([]);
  const [updateHistory, setUpdateHistory] = useState<UpdateLogData[]>([]);

  useEffect(() => {
    const loadData = async () => {
      if (!nomorKa) return;
      setLoading(true);
      try {
        const denah = await fetchDenahByNomor(nomorKa);
        setTrainData(denah);

        if (denah) {
          const [allSensus, allUpdates] = await Promise.all([fetchSensusData(), fetchUpdateLogData()]);

          setSensusHistory(allSensus.filter(s => 
            s.Nama_Kereta.toLowerCase().includes(denah.namaKa.toLowerCase().replace('ka ', '')) && 
            s.Nomor_Perjalanan === nomorKa
          ));
          setUpdateHistory(allUpdates.filter(u => 
            u.Nama_KA.toLowerCase().includes(denah.namaKa.toLowerCase().replace('ka ', '')) && 
            u.Nomor_KA === nomorKa
          ));
        }
      } catch (err) { console.error(err); } finally { setLoading(false); }
    };
    loadData();
  }, [nomorKa]);

  if (loading) return <div className="min-h-screen flex items-center justify-center font-bold text-slate-500">Memuat denah...</div>;

  if (!trainData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4">
        <h1 className="text-2xl font-bold text-slate-800 mb-2">Denah Belum Tersedia</h1>
        <p className="text-slate-500 mb-5 text-center max-w-md text-sm">
          Data denah untuk KA {nomorKa} belum tersedia di database saat ini.
        </p>
        <Link to="/search" className="text-slate-700 font-bold bg-white border border-slate-200 px-5 py-2.5 rounded-lg hover:bg-slate-100 transition-colors text-sm shadow-sm">
          Kembali ke Pencarian
        </Link>
      </div>
    );
  }

  const activeCar = trainData.cars[activeCarIndex];
  const trainsetList = trainData.trainset || [];
  const hasTrainset = trainsetList.length > 0;

  const getSeatStyle = (seat: SeatItem) => {
    if (seat.window === 'Full') return 'bg-white border-2 border-[#F58220] text-slate-900';
    if (seat.window === 'Partial') return 'bg-white border-2 border-orange-300 border-dashed text-slate-700';
    return 'bg-white border-2 border-slate-300 text-slate-500';
  };

  const renderTrainsetUI = () => {
    return trainsetList.map((ts, idx) => {
      const isSelectable = ts.type === 'Kursi';
      const isActive = ts.carId === activeCar?.id;
      let carBox;

      if (ts.type === 'Loko') {
        carBox = (
          <div
            className="w-16 h-9 bg-slate-800 flex items-center justify-center shadow-sm"
            style={{ clipPath: 'polygon(22% 0, 100% 0, 100% 100%, 22% 100%, 0 50%)' }}
          >
            <span className="text-[9px] font-bold text-white tracking-wider uppercase ml-2">Loko</span>
          </div>
        );
      } else if (ts.type === 'Pembangkit') {
        carBox = (
          <div className="w-16 h-9 rounded-md border-2 border-amber-400 bg-amber-50 text-amber-700 flex flex-col items-center justify-center shadow-sm">
            <Zap size={14} className="text-amber-600" />
            <span className="text-[8px] font-bold uppercase tracking-tight leading-none mt-0.5">P</span>
          </div>
        );
      } else if (ts.type === 'Makan') {
        carBox = (
          <div className="w-16 h-9 rounded-md border-2 border-emerald-400 bg-emerald-50 text-emerald-700 flex flex-col items-center justify-center shadow-sm">
            <Utensils size={14} className="text-emerald-600" />
            <span className="text-[8px] font-bold uppercase tracking-tight leading-none mt-0.5">KM</span>
          </div>
        );
      } else if (ts.type === 'Bagasi') {
        carBox = (
          <div className="w-16 h-9 rounded-md border-2 border-sky-400 bg-sky-50 text-sky-700 flex flex-col items-center justify-center shadow-sm">
            <Package size={14} className="text-sky-600" />
            <span className="text-[8px] font-bold uppercase tracking-tight leading-none mt-0.5">B</span>
          </div>
        );
      } else {
        carBox = (
          <button
            type="button"
            onClick={() => {
              if (isSelectable && ts.carId) {
                const carIdx = trainData.cars.findIndex(c => c.id === ts.carId);
                if (carIdx !== -1) { setActiveCarIndex(carIdx); setSelectedSeat(null); }
              }
            }}
            className={`w-16 h-9 rounded-md border-2 flex items-center justify-center transition-all ${
              isActive
                ? 'border-[#F58220] bg-orange-50 cursor-pointer ring-2 ring-orange-200'
                : 'border-slate-300 bg-white cursor-pointer hover:border-slate-400'
            }`}
          >
            <div className="flex gap-0.5">
              <div className="w-2 h-4 rounded-sm bg-slate-200"></div>
              <div className={`w-2.5 h-4 rounded-sm ${isActive ? 'bg-[#F58220]' : 'bg-slate-300'}`}></div>
              <div className="w-2 h-4 rounded-sm bg-slate-200"></div>
            </div>
          </button>
        );
      }

      const labelColor =
        ts.type === 'Kursi'
          ? isActive
            ? 'text-[#F58220]'
            : 'text-slate-600'
          : ts.type === 'Pembangkit'
          ? 'text-amber-700'
          : ts.type === 'Makan'
          ? 'text-emerald-700'
          : ts.type === 'Bagasi'
          ? 'text-sky-700'
          : 'text-slate-700';

      return (
        <div key={idx} className="flex items-start shrink-0">
          <div className="flex flex-col items-center">
            {carBox}
            <span className={`mt-1.5 text-[10px] font-bold whitespace-nowrap ${labelColor}`}>
              {ts.name}
            </span>
          </div>
          {idx !== trainsetList.length - 1 && (
            <div className="w-2.5 h-1 bg-slate-400 mx-0.5 mt-4 rounded-full"></div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="w-full bg-slate-50 min-h-screen pt-20 md:pt-28 pb-12 px-4 md:px-6">
      <div className="max-w-6xl mx-auto">
        {/* HEADER & RUTE */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Link to="/search" className="bg-white p-2.5 rounded-lg border border-slate-200 hover:border-slate-800 transition-colors shadow-sm mt-1">
              <ArrowLeft size={20} className="text-slate-600" />
            </Link>
            <div>
              <h1 className="text-xl md:text-2xl font-extrabold text-slate-900 leading-tight">
                {trainData.namaKa} <span className="text-slate-400 font-normal">({trainData.nomorKa})</span>
              </h1>
              <p className="text-sm font-bold text-slate-600 mt-1">{trainData.relasi}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-bold text-[#F58220] bg-orange-50 px-2 py-0.5 rounded border border-orange-100">{trainData.tipeRangkaian}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setFavorites((prev) =>
                toggleTrainFavorite(prev, {
                  nomorKa: trainData.nomorKa,
                  namaKa: trainData.namaKa,
                  tipeKursi: trainData.tipeRangkaian,
                  relasi: trainData.relasi,
                })
              )
            }
            className={`mt-1 p-2.5 rounded-lg border shadow-sm transition-colors shrink-0 ${
              isTrainFavorite(favorites, trainData.nomorKa)
                ? 'bg-orange-50 border-orange-200 text-[#F58220]'
                : 'bg-white border-slate-200 text-slate-400 hover:border-[#F58220] hover:text-[#F58220]'
            }`}
            title={isTrainFavorite(favorites, trainData.nomorKa) ? 'Hapus dari favorit' : 'Simpan ke favorit'}
            aria-label={isTrainFavorite(favorites, trainData.nomorKa) ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          >
            <Star size={20} className={isTrainFavorite(favorites, trainData.nomorKa) ? 'fill-[#F58220]' : ''} />
          </button>
        </div>

        <div className="mb-6 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm overflow-hidden">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2"><Map size={14} /> Rute Perjalanan</h3>
          <div className="flex overflow-x-auto pb-2 no-scrollbar items-start pt-2">
            {trainData.stations.map((station, idx) => (
              <div key={idx} className="flex items-center shrink-0">
                <div className="flex flex-col items-center min-w-[78px] px-1">
                  <div className="w-3.5 h-3.5 rounded-full bg-slate-800 border-2 border-white ring-1 ring-slate-800 z-10"></div>
                  <span className="text-[11px] font-bold text-slate-800 mt-2 text-center leading-tight">{station}</span>
                </div>
                {idx !== trainData.stations.length - 1 && <div className="w-10 md:w-16 h-0.5 border-t-2 border-dashed border-slate-400 -mt-5"></div>}
              </div>
            ))}
          </div>
        </div>

        {hasTrainset && (
          <div className="mb-6 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2"><Navigation size={14} /> Konfigurasi Rangkaian</h3>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block"></span> Pembangkit</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block"></span> Kereta Makan</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#F58220] inline-block"></span> Kereta Penumpang</span>
              </div>
            </div>
            <div className="flex gap-1 overflow-x-auto no-scrollbar items-start justify-start md:justify-center pb-1">{renderTrainsetUI()}</div>
          </div>
        )}

        {/* TIPS PEMILIHAN KURSI */}
        <div className="mb-6 bg-amber-50/90 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 shadow-sm">
          <Info size={18} className="text-[#F58220] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-1">
              Tips &amp; Catatan Pemilihan Kursi
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              Kamu dapat memilih kursi berdasarkan data sensus penumpang sebelumnya. Harap diingat bahwa susunan dan tipe rangkaian bersifat dinamis serta dapat berubah sewaktu-waktu mengikuti stok sarana/operator KAI. SeatKA hanya menyajikan informasi referensi dari pengalaman penumpang sebelumnya dan tidak dapat dijadikan patokan mutlak dalam memilih kursi.
            </p>
          </div>
        </div>

        {/* GRID UTAMA */}
        {!activeCar ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-500 text-sm">
            Data gerbong belum tersedia untuk kereta ini.
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 relative">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden pb-20 lg:pb-0">
            <div className="bg-slate-100 p-3 flex justify-between items-center border-b border-slate-200">
              <button onClick={() => { setActiveCarIndex(prev => Math.max(0, prev - 1)); setSelectedSeat(null); }} disabled={activeCarIndex === 0} className="p-1.5 disabled:opacity-30 hover:bg-slate-200 rounded-full transition-colors text-slate-700"><ChevronLeft size={20}/></button>
              <div className="flex items-center gap-2 font-bold text-slate-800">{activeCar.name}</div>
              <button onClick={() => { setActiveCarIndex(prev => Math.min(trainData.cars.length - 1, prev + 1)); setSelectedSeat(null); }} disabled={activeCarIndex === trainData.cars.length - 1} className="p-1.5 disabled:opacity-30 hover:bg-slate-200 rounded-full transition-colors text-slate-700"><ChevronRight size={20}/></button>
            </div>

            {!hasTrainset && trainData.cars.length > 1 && (
              <div className="flex gap-1.5 px-3 py-2.5 border-b border-slate-100 bg-slate-50/70 overflow-x-auto no-scrollbar">
                {trainData.cars.map((car, idx) => (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => {
                      setActiveCarIndex(idx);
                      setSelectedSeat(null);
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-bold whitespace-nowrap transition-colors ${
                      idx === activeCarIndex
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    {car.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-3 md:gap-5 py-3.5 px-3 border-b border-slate-100 bg-white text-xs font-semibold text-slate-600">
              <div className="flex items-center gap-1.5"><div className="w-4 h-4 rounded-sm bg-white border-2 border-[#F58220]"></div> Jendela Full</div>
              <div className="flex items-center gap-1.5"><div className="w-4 h-4 rounded-sm bg-white border-2 border-orange-300 border-dashed"></div> Jendela Partial</div>
              <div className="flex items-center gap-1.5"><div className="w-4 h-4 rounded-sm bg-white border-2 border-slate-300"></div> Tanpa Jendela</div>
              <div className="flex items-center gap-1.5"><HelpCircle size={14} className="text-amber-500" /> Arah Belum Pasti</div>
            </div>

            <div className="p-4 md:p-8 flex justify-center bg-slate-50">
              <div className="relative bg-white border border-slate-300 rounded-xl shadow-sm w-full max-w-[430px] flex flex-col overflow-hidden">
                <div className="bg-slate-900 text-white text-[10px] font-bold text-center py-1.5 uppercase tracking-widest flex items-center justify-center gap-2"><ArrowUp size={12}/> Arah Laju Kereta <ArrowUp size={12}/></div>
                <div className="flex flex-1">
                  <div className="w-8 md:w-10 border-r-2 border-dashed border-slate-300 flex items-center justify-center bg-slate-50/50"><span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest -rotate-90 whitespace-nowrap">Jendela</span></div>
                  <div className="flex-1 py-6 px-2 md:px-4 flex flex-col gap-2">
                    {Array.from({ length: activeCar.rows }).map((_, rowIndex) => {
                      const rowNum = activeCar.reverse ? activeCar.rows - rowIndex : rowIndex + 1;
                      const cols = activeCar.cols?.length ? activeCar.cols : ['A', 'B', 'C', 'D'];
                      const splitIdx = cols.length >= 5 ? 3 : Math.ceil(cols.length / 2);
                      const leftCols = cols.slice(0, splitIdx);
                      const rightCols = cols.slice(splitIdx);
                      const seatBtnSize = cols.length >= 5 ? 'w-8 h-8 md:w-10 md:h-10' : 'w-9 h-9 md:w-11 md:h-11';

                      const renderSeat = (col: string) => {
                        const seat = activeCar.items[`${rowNum}${col}`];
                        if (!seat) return <div key={col} className={seatBtnSize}></div>;
                        return (
                          <button
                            key={col}
                            onClick={() => setSelectedSeat(seat)}
                            className={`${seatBtnSize} rounded-md flex flex-col items-center justify-center relative transition-transform hover:scale-105 ${getSeatStyle(seat)} ${selectedSeat?.id === seat.id ? 'ring-2 ring-slate-800 ring-offset-1' : ''}`}
                          >
                            <span className="text-[10px] md:text-xs font-mono font-bold">{seat.id}</span>
                            {seat.facing === 'Depan' ? (
                              <ArrowUp size={9} className="opacity-60 absolute top-0.5" />
                            ) : seat.facing === 'Belakang' ? (
                              <ArrowDown size={9} className="opacity-60 absolute bottom-0.5 text-red-500" />
                            ) : (
                              <HelpCircle size={9} className="opacity-85 absolute top-0.5 text-amber-500" />
                            )}
                          </button>
                        );
                      };

                      return (
                        <div key={rowNum} className="flex justify-between items-center gap-1">
                          <div className="flex gap-1 md:gap-1.5">{leftCols.map(renderSeat)}</div>
                          <div className="text-[10px] md:text-xs font-bold text-slate-400 font-mono w-4 text-center shrink-0">{rowNum}</div>
                          <div className="flex gap-1 md:gap-1.5">{rightCols.map(renderSeat)}</div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="w-8 md:w-10 border-l-2 border-dashed border-slate-300 flex items-center justify-center bg-slate-50/50"><span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest rotate-90 whitespace-nowrap">Jendela</span></div>
                </div>
              </div>
            </div>
          </div>

          {/* KOLOM KANAN: DETAIL KURSI & RIWAYAT (KHUSUS DESKTOP) */}
          <div className="hidden lg:block lg:col-span-1">
            <div className="sticky top-24 space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm min-h-[150px]">
                <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2 border-b pb-3"><Info size={18} className="text-slate-800" /> Detail Kursi</h3>
                {selectedSeat ? (
                  <div className="animate-in fade-in zoom-in duration-200">
                    <div className="flex justify-between items-center mb-4">
                      <p className="text-4xl font-mono font-extrabold text-slate-800">{selectedSeat.id}</p>
                      <div className={`px-3 py-1 rounded-full text-xs font-bold ${selectedSeat.window === 'Full' ? 'bg-slate-800 text-white' : selectedSeat.window === 'Partial' ? 'bg-slate-200 text-slate-800' : 'bg-slate-100 text-slate-500'}`}>{selectedSeat.window === 'Full' ? 'Jendela Full' : selectedSeat.window === 'Partial' ? 'Jendela Partial' : 'Tanpa Jendela'}</div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-sm text-slate-500 font-medium">Arah Hadap</span>
                      <span className="font-bold text-slate-800 flex items-center gap-1.5 text-sm text-right">
                        {selectedSeat.facing === 'Depan' ? (
                          <><ArrowUp size={16} className="text-slate-800" /> Depan</>
                        ) : selectedSeat.facing === 'Belakang' ? (
                          <><ArrowDown size={16} className="text-red-500" /> Belakang</>
                        ) : (
                          <><HelpCircle size={16} className="text-amber-500 shrink-0" /> Belum bisa dipastikan</>
                        )}
                      </span>
                    </div>
                  </div>
                ) : <div className="flex flex-col items-center justify-center py-6 text-slate-400"><Map size={40} className="mb-3 opacity-20" /><p className="text-sm text-center">Klik kursi untuk detail.</p></div>}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2 border-b pb-3"><CheckCircle2 size={18} className="text-slate-800" /> Riwayat KA Ini</h3>
                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                  {sensusHistory.length > 0 ? sensusHistory.slice(0,3).map((s, i) => (
                    <div key={`s-${i}`} className="text-xs border-l-2 border-emerald-400 pl-3 py-1">
                      <p className="font-bold text-slate-800 mb-0.5">Sensus Kursi {s.Nomor_Kursi}{s.Huruf_Kursi}</p>
                      <p className="text-slate-500">{s.Keadaan_Jendela} • Hadap {s.Arah_Hadap}</p>
                    </div>
                  )) : <p className="text-xs text-slate-400 italic">Belum ada sensus disetujui.</p>}
                  {updateHistory.length > 0 && updateHistory.slice(0,2).map((u, i) => (
                    <div key={`u-${i}`} className="text-xs border-l-2 border-orange-400 pl-3 py-1 mt-3">
                      <p className="font-bold text-slate-800 mb-0.5 flex items-center gap-1"><Clock size={10}/> Update Admin</p>
                      <p className="text-slate-500">{u.Keterangan}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* FIX: RIWAYAT DI MOBILE (Muncul di bawah seatmap) */}
        <div className="lg:hidden mt-6 space-y-4">
           <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2 border-b pb-3"><CheckCircle2 size={18} className="text-slate-800" /> Riwayat KA Ini</h3>
            <div className="space-y-4">
              {sensusHistory.length > 0 ? sensusHistory.slice(0,3).map((s, i) => (
                <div key={`sm-${i}`} className="text-xs border-l-2 border-emerald-400 pl-3 py-1">
                  <p className="font-bold text-slate-800 mb-0.5">Sensus Kursi {s.Nomor_Kursi}{s.Huruf_Kursi}</p>
                  <p className="text-slate-500">{s.Keadaan_Jendela} • Hadap {s.Arah_Hadap}</p>
                </div>
              )) : <p className="text-xs text-slate-400 italic">Belum ada sensus.</p>}
              {updateHistory.length > 0 && updateHistory.slice(0,2).map((u, i) => (
                <div key={`um-${i}`} className="text-xs border-l-2 border-orange-400 pl-3 py-1 mt-3">
                  <p className="font-bold text-slate-800 mb-0.5 flex items-center gap-1"><Clock size={10}/> Update Admin</p>
                  <p className="text-slate-500">{u.Keterangan}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* MOBILE FLOATING CARD */}
      {selectedSeat && (
        <div className="lg:hidden fixed bottom-[80px] left-3 right-3 bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl p-3 shadow-[0_10px_40px_rgba(0,0,0,0.2)] z-40 animate-in slide-in-from-bottom duration-300 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-slate-900 text-white font-mono font-bold text-lg px-3.5 py-1.5 rounded-lg">{selectedSeat.id}</div>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-slate-800">{selectedSeat.window === 'Full' ? 'Jendela Full' : selectedSeat.window === 'Partial' ? 'Jendela Partial' : 'Tanpa Jendela'}</span>
              <span className="text-[10px] text-slate-500 flex items-center gap-1 font-medium mt-0.5">
                {selectedSeat.facing === 'Depan' ? (
                  <><ArrowUp size={10} className="text-slate-800"/> Hadap Depan</>
                ) : selectedSeat.facing === 'Belakang' ? (
                  <><ArrowDown size={10} className="text-red-500"/> Hadap Belakang</>
                ) : (
                  <><HelpCircle size={10} className="text-amber-500"/> Arah belum bisa dipastikan</>
                )}
              </span>
            </div>
          </div>
          <button onClick={() => setSelectedSeat(null)} className="text-slate-400 hover:text-red-500 bg-slate-100 p-2 rounded-full transition-colors"><X size={18} /></button>
        </div>
      )}
    </div>
  );
}