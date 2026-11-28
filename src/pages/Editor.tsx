import { useState, useEffect } from 'react';
import { Save, Settings, ArrowUp, ArrowDown, Plus, Trash2, Train, Utensils, Zap, Box, RefreshCw, DownloadCloud, Package } from 'lucide-react';
// UDAH DIBERSIHIN DARI WindowStatus & FacingStatus
import type { CarLayout, SeatItem, TrainLayout, TrainsetItem, TrainsetType } from '../types';
import { fetchKeretaData } from '../sheets';
import type { KeretaData } from '../sheets';

export default function Editor() {
  const [daftarKA, setDaftarKA] = useState<KeretaData[]>([]);
  const [selectedKA, setSelectedKA] = useState<string>('');

  const [trainMeta, setTrainMeta] = useState({
    nomorKa: '', namaKa: '', relasi: '', stations: '', tipeRangkaian: ''
  });

  const [trainset, setTrainset] = useState<TrainsetItem[]>([]);
  const [cars, setCars] = useState<CarLayout[]>([]);
  
  const [activeCarId, setActiveCarId] = useState<string>('');
  const activeCar = cars.find(c => c.id === activeCarId) || cars[0];
  
  const [colsInput, setColsInput] = useState('ABCD');
  const [rowsInput, setRowsInput] = useState(16);
  const [isReverse, setIsReverse] = useState(false); 
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const getKA = async () => {
      try {
        const data = await fetchKeretaData();
        setDaftarKA(data);
      } catch (err) { console.error("Gagal load data KA", err); }
    };
    getKA();
  }, []);

  const handleImportKA = (nomor: string) => {
    setSelectedKA(nomor);
    const ka = daftarKA.find(k => k.Nomor_KA === nomor);
    if (ka) {
      const ruteStasiun = ka.Rute_Stasiun ? ka.Rute_Stasiun.split(',').map(s => s.trim()).join(', ') : '';
      
      setTrainMeta({
        nomorKa: ka.Nomor_KA,
        namaKa: ka.Nama_KA,
        relasi: `${ka.Kode_Keberangkatan} - ${ka.Kode_Tujuan}`,
        stations: ruteStasiun,
        tipeRangkaian: ka.Tipe_Kursi
      });
      setTrainset([]);
      setCars([]);
      setActiveCarId('');
    }
  };

  const generateSeats = (carId: string, colsStr: string, rowsCount: number, reverse: boolean) => {
    const colsArr = colsStr.toUpperCase().split('');
    const newItems: Record<string, SeatItem> = {};
    const rowOrder = Array.from({ length: rowsCount }, (_, i) => reverse ? rowsCount - i : i + 1);

    rowOrder.forEach(rowNum => {
      colsArr.forEach(col => {
        const id = `${rowNum}${col}`;
        newItems[id] = { id, window: 'Full', facing: 'Depan' };
      });
    });

    setCars(prev => prev.map(c => c.id === carId ? { ...c, rows: rowsCount, cols: colsArr, items: newItems } : c));
  };

  const handleSeatClick = (id: string) => setSelectedSeatId(id);

  const updateSeat = (key: keyof SeatItem, value: any) => {
    if (!selectedSeatId || !activeCar) return;
    setCars(prev => prev.map(c => c.id === activeCar.id ? {
      ...c,
      items: { ...c.items, [selectedSeatId]: { ...c.items[selectedSeatId], [key]: value } }
    } : c));
  };

  const addCar = () => {
    const newId = `P${cars.length + 1}`;
    const newName = `Gerbong ${cars.length + 1}`;
    setCars([...cars, { id: newId, name: newName, rows: 16, cols: ['A','B','C','D'], items: {} }]);
    setTrainset([...trainset, { type: 'Kursi', name: newName, carId: newId }]);
    setActiveCarId(newId);
  };

  const addNonPassenger = (type: TrainsetType) => {
    let name = '';
    if (type === 'Loko') name = 'Loko';
    if (type === 'Pembangkit') name = 'Pembangkit';
    if (type === 'Makan') name = 'Kereta Makan';
    if (type === 'Bagasi') name = 'Bagasi';
    setTrainset([...trainset, { type, name }]);
  };

  const removeTrainset = (index: number) => {
    const ts = trainset[index];
    if (ts.type === 'Kursi' && ts.carId) {
      setCars(cars.filter(c => c.id !== ts.carId));
      if (activeCarId === ts.carId) setActiveCarId(cars[0]?.id || '');
    }
    setTrainset(trainset.filter((_, i) => i !== index));
  };

  const moveTrainset = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index > 0) {
      const newTs = [...trainset];
      [newTs[index - 1], newTs[index]] = [newTs[index], newTs[index - 1]];
      setTrainset(newTs);
    } else if (direction === 'down' && index < trainset.length - 1) {
      const newTs = [...trainset];
      [newTs[index + 1], newTs[index]] = [newTs[index], newTs[index + 1]];
      setTrainset(newTs);
    }
  };

  const handleExport = () => {
    if (!trainMeta.nomorKa) return alert("Pilih atau isi Nomor KA terlebih dahulu!");
    
    const fullTrainData: TrainLayout = {
      nomorKa: trainMeta.nomorKa,
      namaKa: trainMeta.namaKa,
      relasi: trainMeta.relasi,
      stations: trainMeta.stations.split(',').map(s => s.trim()).filter(Boolean),
      tipeRangkaian: trainMeta.tipeRangkaian,
      trainset: trainset,
      cars: cars
    };
    navigator.clipboard.writeText(JSON.stringify(fullTrainData, null, 2));
    setIsExporting(true);
    setTimeout(() => setIsExporting(false), 2000);
  };

  const getTsIcon = (type: string) => {
    if (type === 'Loko') return <Train size={12}/>;
    if (type === 'Makan') return <Utensils size={12}/>;
    if (type === 'Pembangkit') return <Zap size={12}/>;
    if (type === 'Bagasi') return <Package size={12}/>;
    return <Box size={12} className="text-[#F58220]"/>;
  };

  return (
    <div className="w-full bg-slate-50 min-h-screen pt-20 md:pt-28 pb-12 px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2"><Settings className="text-[#F58220]"/> Master Editor JSON</h1>
            <p className="text-xs text-slate-500 mt-1">Import data dari Sheet, atur denah, lalu Export JSON.</p>
          </div>
          <button onClick={handleExport} className="bg-emerald-600 text-white font-bold px-8 py-2.5 rounded-lg flex items-center justify-center gap-2 hover:bg-emerald-700 transition-colors shadow-sm text-sm">
            <Save size={16} /> {isExporting ? 'Copied to Clipboard!' : 'Export JSON'}
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          
          <div className="xl:col-span-3 space-y-4">
            
            <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 shadow-sm">
              <h3 className="font-bold text-orange-900 mb-3 border-b border-orange-200 pb-2 text-sm uppercase tracking-wider flex items-center gap-2">
                <DownloadCloud size={16}/> Import dari Sheet
              </h3>
              <select 
                value={selectedKA} 
                onChange={(e) => handleImportKA(e.target.value)}
                className="w-full border border-orange-300 bg-white p-2.5 rounded-lg text-sm font-medium focus:ring-2 focus:ring-[#F58220] outline-none"
              >
                <option value="">-- Pilih Nomor KA --</option>
                {daftarKA.map((ka, idx) => (
                  <option key={idx} value={ka.Nomor_KA}>{ka.Nomor_KA} - {ka.Nama_KA}</option>
                ))}
              </select>
              <p className="text-[10px] text-orange-700 mt-2 leading-tight">Data di bawah ini bisa diedit bebas tanpa mengubah Sheet asli.</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-3 border-b pb-2 text-sm uppercase tracking-wider">Info Kereta</h3>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Nomor KA</label>
              <input type="text" value={trainMeta.nomorKa} onChange={e => setTrainMeta({...trainMeta, nomorKa: e.target.value})} className="w-full border border-slate-200 bg-slate-50 p-2 rounded mb-2 text-sm focus:border-[#F58220] outline-none" />
              
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Nama KA</label>
              <input type="text" value={trainMeta.namaKa} onChange={e => setTrainMeta({...trainMeta, namaKa: e.target.value})} className="w-full border border-slate-200 bg-slate-50 p-2 rounded mb-2 text-sm focus:border-[#F58220] outline-none" />
              
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Relasi</label>
              <input type="text" value={trainMeta.relasi} onChange={e => setTrainMeta({...trainMeta, relasi: e.target.value})} className="w-full border border-slate-200 bg-slate-50 p-2 rounded mb-2 text-sm focus:border-[#F58220] outline-none" />
              
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Rute Stasiun (Pisah Koma)</label>
              <textarea value={trainMeta.stations} onChange={e => setTrainMeta({...trainMeta, stations: e.target.value})} className="w-full border border-slate-200 bg-slate-50 p-2 rounded text-sm resize-none focus:border-[#F58220] outline-none" rows={2} />
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-3 border-b pb-2 text-sm uppercase tracking-wider">Trainset Builder</h3>
              
              <div className="flex flex-wrap gap-1.5 mb-4">
                <button onClick={() => addNonPassenger('Loko')} className="text-[11px] bg-slate-100 border border-slate-200 text-slate-600 hover:bg-slate-200 px-2 py-1.5 rounded flex items-center gap-1 font-medium"><Train size={12}/> + Loko</button>
                <button onClick={() => addNonPassenger('Pembangkit')} className="text-[11px] bg-slate-100 border border-slate-200 text-slate-600 hover:bg-slate-200 px-2 py-1.5 rounded flex items-center gap-1 font-medium"><Zap size={12}/> + Pembangkit</button>
                <button onClick={() => addNonPassenger('Makan')} className="text-[11px] bg-slate-100 border border-slate-200 text-slate-600 hover:bg-slate-200 px-2 py-1.5 rounded flex items-center gap-1 font-medium"><Utensils size={12}/> + Makan</button>
                <button onClick={addCar} className="text-[11px] bg-orange-100 border border-orange-200 text-orange-700 hover:bg-orange-200 px-2 py-1.5 rounded flex items-center gap-1 font-bold"><Plus size={12}/> + Gerbong</button>
              </div>

              {trainset.length === 0 ? (
                <div className="text-center py-6 text-slate-400 text-xs italic border-2 border-dashed border-slate-200 rounded-xl">
                  Rangkaian kosong. Silakan tambah item.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {trainset.map((ts, i) => (
                    <div key={i} className={`text-xs flex items-center justify-between p-2 rounded-lg border ${ts.type === 'Kursi' ? (ts.carId === activeCarId ? 'bg-orange-50 border-orange-300' : 'bg-white border-slate-200') : 'bg-slate-100 border-slate-200'}`}>
                      <span className="font-bold flex items-center gap-2">
                        {getTsIcon(ts.type)} {ts.name}
                      </span>
                      
                      <div className="flex items-center gap-1">
                        <button onClick={() => moveTrainset(i, 'up')} disabled={i === 0} className="p-1 hover:bg-white rounded text-slate-500 disabled:opacity-30"><ArrowUp size={14}/></button>
                        <button onClick={() => moveTrainset(i, 'down')} disabled={i === trainset.length - 1} className="p-1 hover:bg-white rounded text-slate-500 disabled:opacity-30"><ArrowDown size={14}/></button>
                        <button onClick={() => removeTrainset(i)} className="p-1 hover:bg-red-100 text-slate-400 hover:text-red-600 rounded ml-1"><Trash2 size={14}/></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="xl:col-span-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm h-full">
              
              {cars.length === 0 ? (
                <div className="h-full min-h-[400px] flex flex-col items-center justify-center text-slate-400">
                  <Box size={48} className="mb-3 opacity-20" />
                  <p className="font-medium">Belum ada gerbong.</p>
                  <p className="text-xs mt-1">Klik "+ Gerbong" di panel kiri untuk mulai menggambar denah.</p>
                </div>
              ) : (
                <>
                  <div className="flex gap-2 mb-4 overflow-x-auto pb-2 border-b border-slate-100">
                    {cars.map(c => (
                      <button key={c.id} onClick={() => { setActiveCarId(c.id); setSelectedSeatId(null); }} className={`px-4 py-1.5 text-sm font-bold rounded-full whitespace-nowrap transition-colors ${activeCarId === c.id ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{c.name}</button>
                    ))}
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-6 flex flex-wrap items-end gap-3">
                    <div className="flex-1 min-w-[100px]">
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">Huruf Kolom</label>
                      <input type="text" value={colsInput} onChange={e => setColsInput(e.target.value)} className="w-full border border-slate-300 p-1.5 rounded text-sm uppercase font-mono font-bold text-center" placeholder="ABCD" />
                    </div>
                    <div className="w-20">
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">Baris</label>
                      <input type="number" value={rowsInput} onChange={e => setRowsInput(parseInt(e.target.value) || 1)} className="w-full border border-slate-300 p-1.5 rounded text-sm font-mono font-bold text-center" />
                    </div>
                    <div>
                       <label className="block text-[10px] font-bold text-slate-500 mb-1">Arah Penomoran</label>
                       <div className="flex bg-slate-200 p-0.5 rounded">
                         <button onClick={() => setIsReverse(false)} className={`px-2 py-1 text-xs font-bold rounded ${!isReverse ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>1-N</button>
                         <button onClick={() => setIsReverse(true)} className={`px-2 py-1 text-xs font-bold rounded ${isReverse ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>N-1</button>
                       </div>
                    </div>
                    <button onClick={() => generateSeats(activeCar.id, colsInput, rowsInput, isReverse)} className="bg-slate-800 text-white px-4 py-1.5 rounded text-sm font-bold flex items-center gap-2 hover:bg-slate-700">
                      <RefreshCw size={14}/> Generate
                    </button>
                  </div>

                  <div className="bg-slate-100 border-4 border-slate-300 rounded-2xl p-4 overflow-x-auto flex justify-center min-h-[300px]">
                    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${activeCar.cols.length}, minmax(0, 1fr))` }}>
                      {Array.from({ length: activeCar.rows }).map((_, visualRowIndex) => {
                        const actualRowNum = isReverse ? activeCar.rows - visualRowIndex : visualRowIndex + 1;
                        
                        return activeCar.cols.map((col) => {
                          const seatId = `${actualRowNum}${col}`;
                          const seat = activeCar.items[seatId];
                          
                          if (!seat) return <div key={seatId} className="w-10 h-10 md:w-12 md:h-12 bg-slate-200 rounded opacity-50"></div>;

                          return (
                            <button key={seatId} onClick={() => handleSeatClick(seatId)} className={`w-10 h-10 md:w-12 md:h-12 rounded-md border-2 flex flex-col items-center justify-center font-mono text-[11px] md:text-xs transition-all relative ${selectedSeatId === seatId ? 'ring-2 ring-[#F58220] ring-offset-1 z-10' : ''} ${seat.window === 'Full' ? 'bg-white border-slate-400' : seat.window === 'Partial' ? 'bg-orange-50 border-orange-300 border-dashed' : 'bg-slate-300 border-slate-400'}`}>
                              <span className="font-bold text-slate-800">{seat.id}</span>
                              {seat.facing === 'Depan' ? <ArrowUp size={9} className="opacity-50 absolute top-0.5 text-slate-700"/> : <ArrowDown size={9} className="opacity-50 absolute bottom-0.5 text-red-500"/>}
                            </button>
                          );
                        });
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="xl:col-span-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm sticky top-24">
              <h3 className="font-bold text-slate-800 mb-4 border-b pb-2 text-sm uppercase tracking-wider">Atur Kursi</h3>
              
              {(!selectedSeatId || !activeCar || !activeCar.items[selectedSeatId]) ? (
                <div className="text-center text-slate-400 text-sm py-10 flex flex-col items-center">
                  <Box size={32} className="mb-2 opacity-30" />
                  <p>Pilih kursi di denah untuk mengubah status jendela & arah hadap.</p>
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl">
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="font-bold text-slate-800 text-xl font-mono">{selectedSeatId}</h4>
                    <span className="text-xs bg-slate-200 text-slate-600 px-2 py-1 rounded">Gerbong: {activeCar.name}</span>
                  </div>
                  
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Status Jendela</label>
                  <div className="flex flex-col gap-1 mb-4">
                    <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="radio" name="window" checked={activeCar.items[selectedSeatId].window === 'Full'} onChange={() => updateSeat('window', 'Full')} className="accent-[#F58220]"/> Jendela Full</label>
                    <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="radio" name="window" checked={activeCar.items[selectedSeatId].window === 'Partial'} onChange={() => updateSeat('window', 'Partial')} className="accent-[#F58220]"/> Jendela Partial</label>
                    <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="radio" name="window" checked={activeCar.items[selectedSeatId].window === 'Blank'} onChange={() => updateSeat('window', 'Blank')} className="accent-[#F58220]"/> Tanpa Jendela (Blank)</label>
                  </div>

                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Arah Hadap</label>
                  <div className="flex flex-col gap-1">
                    <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="radio" name="facing" checked={activeCar.items[selectedSeatId].facing === 'Depan'} onChange={() => updateSeat('facing', 'Depan')} className="accent-[#F58220]"/> Menghadap Depan</label>
                    <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="radio" name="facing" checked={activeCar.items[selectedSeatId].facing === 'Belakang'} onChange={() => updateSeat('facing', 'Belakang')} className="accent-[#F58220]"/> Menghadap Belakang</label>
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}