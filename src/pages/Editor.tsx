import { useState, useEffect, useMemo, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Save,
  Settings,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Train,
  Utensils,
  Zap,
  Box,
  RefreshCw,
  DownloadCloud,
  Package,
  Copy,
  Download,
  HelpCircle,
  Paintbrush,
  FileJson,
  Check,
  X,
  Eraser,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Layers,
  Minus,
} from 'lucide-react';
import type {
  CarLayout,
  FacingStatus,
  SeatItem,
  TrainLayout,
  TrainsetItem,
  TrainsetType,
  WindowStatus,
} from '../types';
import {
  fetchDenahByNomor,
  fetchKeretaData,
  fetchStasiunData,
  buildStationMap,
  buildReverseStationMap,
  resolveStationCode,
  resolveRelasiCodes,
} from '../sheets';
import type { KeretaData, StasiunData } from '../sheets';
import { decodeTrainLayout, encodeTrainLayout } from '../utils/seatLayoutCodec';
import { getAisleSplitIndex } from '../data';

type BrushAction =
  | { kind: 'window'; value: WindowStatus }
  | { kind: 'facing'; value: FacingStatus }
  | { kind: 'remove' }
  | { kind: 'restore' };

type CarClass = 'Ekonomi' | 'Eksekutif';

interface CarTemplateSpec {
  id: string;
  kelas: CarClass;
  label: string;
  cols: string[];
  splitAt?: number;
  rows: number;
  facingMode: 'split-half' | 'alternating' | 'forward';
}

const CAR_TEMPLATES: CarTemplateSpec[] = [
  {
    id: 'ekonomi-pso',
    kelas: 'Ekonomi',
    label: 'Ekonomi PSO AB–CDE (2-3 · 22 Baris)',
    cols: ['A', 'B', 'C', 'D', 'E'],
    rows: 22,
    facingMode: 'alternating',
  },
  {
    id: 'ekonomi-pso-abc-de',
    kelas: 'Ekonomi',
    label: 'Ekonomi PSO ABC–DE (3-2 · 22 Baris)',
    cols: ['A', 'B', 'C', 'D', 'E'],
    splitAt: 3,
    rows: 22,
    facingMode: 'alternating',
  },
  {
    id: 'ekonomi-pso-reverse',
    kelas: 'Ekonomi',
    label: 'Ekonomi PSO EDC–BA (3-2 · 22 Baris)',
    cols: ['E', 'D', 'C', 'B', 'A'],
    rows: 22,
    facingMode: 'alternating',
  },
  {
    id: 'ekonomi-premium',
    kelas: 'Ekonomi',
    label: 'Ekonomi Premium (2-2 · 20 Baris)',
    cols: ['A', 'B', 'C', 'D'],
    rows: 20,
    facingMode: 'split-half',
  },
  {
    id: 'ekonomi-new-gen-modifikasi',
    kelas: 'Ekonomi',
    label: 'Ekonomi New Gen Modifikasi (2-2 · 18 Baris)',
    cols: ['A', 'B', 'C', 'D'],
    rows: 18,
    facingMode: 'forward',
  },
  {
    id: 'ekonomi-ssng',
    kelas: 'Ekonomi',
    label: 'Ekonomi New Gen SSNG (2-2 · 18 Baris)',
    cols: ['A', 'B', 'C', 'D'],
    rows: 18,
    facingMode: 'forward',
  },
  {
    id: 'eksekutif-biru-muda',
    kelas: 'Eksekutif',
    label: 'Eksekutif Biru Muda (2-2 · 13 Baris)',
    cols: ['A', 'B', 'C', 'D'],
    rows: 13,
    facingMode: 'forward',
  },
  {
    id: 'eksekutif-ssng',
    kelas: 'Eksekutif',
    label: 'Eksekutif New Gen SSNG (2-2 · 13 Baris)',
    cols: ['A', 'B', 'C', 'D'],
    rows: 13,
    facingMode: 'forward',
  },
];

const EKONOMI_TEMPLATES = CAR_TEMPLATES.filter((t) => t.kelas === 'Ekonomi');
const EKSEKUTIF_TEMPLATES = CAR_TEMPLATES.filter((t) => t.kelas === 'Eksekutif');

function detectCarClass(name: string): CarClass | null {
  const low = name.toLowerCase();
  if (/\b(eks|ekse|eksekutif|k1)\b/.test(low)) return 'Eksekutif';
  if (/\b(eko|ekonomi|k3|pso|premium)\b/.test(low)) return 'Ekonomi';
  return null;
}

function getNextCarId(existingCars: CarLayout[]): string {
  const existingNums = existingCars.map((c) => {
    const m = c.id.match(/^P(\d+)$/);
    return m ? parseInt(m[1], 10) : 0;
  });
  const nextNum = Math.max(existingCars.length, ...existingNums, 0) + 1;
  return `P${nextNum}`;
}

function getNextClassCarName(
  kelas: CarClass,
  existingCars: CarLayout[],
  existingTrainset: TrainsetItem[]
): string {
  const usedNums = new Set<number>();
  const regex =
    kelas === 'Eksekutif'
      ? /^(?:eksekutif|eks|ekse)\s*(\d+)$/i
      : /^(?:ekonomi|eko)\s*(\d+)$/i;

  existingCars.forEach((c) => {
    const m = c.name.trim().match(regex);
    if (m) usedNums.add(parseInt(m[1], 10));
  });
  existingTrainset.forEach((ts) => {
    const m = ts.name.trim().match(regex);
    if (m) usedNums.add(parseInt(m[1], 10));
  });

  let n = 1;
  while (usedNums.has(n)) n += 1;
  return `${kelas} ${n}`;
}

function buildTemplateSeats(tpl: CarTemplateSpec): Record<string, SeatItem> {
  const items: Record<string, SeatItem> = {};
  for (let rowNum = 1; rowNum <= tpl.rows; rowNum += 1) {
    let facing: FacingStatus = 'Depan';
    if (tpl.facingMode === 'split-half') {
      facing = rowNum <= Math.ceil(tpl.rows / 2) ? 'Depan' : 'Belakang';
    } else if (tpl.facingMode === 'alternating') {
      facing = rowNum % 2 === 1 ? 'Belakang' : 'Depan';
    }
    tpl.cols.forEach((col) => {
      const id = `${rowNum}${col}`;
      items[id] = { id, window: 'Full', facing };
    });
  }
  return items;
}

const EDITOR_SESSION_KEY = 'seatka_editor_session';

function getPinSignature(pin: string): string {
  let hash = 2166136261;
  for (let i = 0; i < pin.length; i += 1) {
    hash ^= pin.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `sk_${(hash >>> 0).toString(16)}`;
}

export default function Editor() {
  const configuredPin = (import.meta.env.VITE_EDITOR_PIN || '').trim();
  const isDevMode = import.meta.env.DEV;
  const expectedSig = useMemo(
    () => (configuredPin ? getPinSignature(configuredPin) : ''),
    [configuredPin]
  );

  const [unlocked, setUnlocked] = useState<boolean>(() => {
    if (!configuredPin) return isDevMode;
    try {
      return sessionStorage.getItem(EDITOR_SESSION_KEY) === getPinSignature(configuredPin);
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    if (!configuredPin) return;
    if (pinInput.trim() === configuredPin) {
      try {
        sessionStorage.setItem(EDITOR_SESSION_KEY, expectedSig);
      } catch {
        // Ignore storage restrictions
      }
      setUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('PIN salah. Periksa kembali PIN editor kamu.');
    }
  };

  const handleLock = () => {
    try {
      sessionStorage.removeItem(EDITOR_SESSION_KEY);
    } catch {
      // Ignore storage restrictions
    }
    setUnlocked(false);
    setPinInput('');
    setPinError('');
  };

  if (!configuredPin && !isDevMode) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 pt-16 pb-20">
        <div className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-6 text-center shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-4">
            <Lock size={22} />
          </div>
          <h1 className="text-lg font-extrabold text-slate-900 mb-1.5">Editor Dinonaktifkan</h1>
          <p className="text-xs text-slate-500 leading-relaxed mb-5">
            Atur environment variable <span className="font-mono font-bold text-slate-700">VITE_EDITOR_PIN</span> di pengaturan hosting untuk mengaktifkan akses editor.
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-1.5 w-full bg-slate-900 text-white text-xs font-bold py-2.5 px-4 rounded-xl hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft size={14} /> Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 pt-16 pb-20">
        <form
          onSubmit={handleUnlock}
          className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-md"
        >
          <div className="w-12 h-12 rounded-xl bg-slate-900 text-kai flex items-center justify-center mx-auto mb-4 shadow-sm">
            <Lock size={22} />
          </div>
          <h1 className="text-lg font-extrabold text-slate-900 text-center mb-1">
            Akses Terbatas
          </h1>
          <p className="text-xs text-slate-500 text-center mb-5">
            Masukkan PIN admin untuk membuka Master Editor Denah SeatKA.
          </p>

          <div className="relative mb-3">
            <input
              type={showPin ? 'text' : 'password'}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                if (pinError) setPinError('');
              }}
              placeholder="Masukkan PIN..."
              autoComplete="current-password"
              autoFocus
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 pr-10 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-kai focus:border-kai outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPin((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
              aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
            >
              {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {pinError && (
            <p className="text-xs font-semibold text-red-600 mb-3 text-center">{pinError}</p>
          )}

          <button
            type="submit"
            className="w-full bg-slate-900 text-white font-bold text-sm py-2.5 rounded-xl hover:bg-slate-800 transition-colors mb-3"
          >
            Buka Editor
          </button>

          <Link
            to="/"
            className="inline-flex items-center justify-center gap-1.5 w-full text-xs font-semibold text-slate-500 hover:text-slate-800 py-1.5"
          >
            <ArrowLeft size={13} /> Kembali ke Beranda
          </Link>
        </form>
      </div>
    );
  }

  return (
    <EditorWorkspace
      canLock={Boolean(configuredPin)}
      isDevWithoutPin={!configuredPin && isDevMode}
      onLock={handleLock}
    />
  );
}

interface EditorWorkspaceProps {
  canLock: boolean;
  isDevWithoutPin: boolean;
  onLock: () => void;
}

function EditorWorkspace({ canLock, isDevWithoutPin, onLock }: EditorWorkspaceProps) {
  const [daftarKA, setDaftarKA] = useState<KeretaData[]>([]);
  const [stasiunList, setStasiunList] = useState<StasiunData[]>([]);
  const [selectedKA, setSelectedKA] = useState<string>('');
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [syncingMeta, setSyncingMeta] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [trainMeta, setTrainMeta] = useState({
    nomorKa: '',
    namaKa: '',
    relasi: '',
    stations: '',
    balikArahDi: '',
    tipeRangkaian: '',
  });

  const [trainset, setTrainset] = useState<TrainsetItem[]>([]);
  const [includeTrainset, setIncludeTrainset] = useState(false);
  const [cars, setCars] = useState<CarLayout[]>([]);

  const [activeCarId, setActiveCarId] = useState<string>('');
  const activeCar = cars.find((c) => c.id === activeCarId) || cars[0];

  const [colsInput, setColsInput] = useState('ABCD');
  const [rowsInput, setRowsInput] = useState(20);
  const [isReverse, setIsReverse] = useState(false);
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Paint Brush / Quick Edit Mode
  const [editorMode, setEditorMode] = useState<'select' | 'paint'>('select');
  const [brush, setBrush] = useState<BrushAction>({ kind: 'facing', value: 'Belakang' });

  // Batch Row/Car Action
  const [batchTargetRow, setBatchTargetRow] = useState<number>(1);

  // Paste JSON Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [selectedEkoTemplateId, setSelectedEkoTemplateId] = useState(EKONOMI_TEMPLATES[0].id);
  const [selectedEksTemplateId, setSelectedEksTemplateId] = useState(EKSEKUTIF_TEMPLATES[0].id);

  useEffect(() => {
    const getMasterData = async () => {
      try {
        const [kaData, stData] = await Promise.all([
          fetchKeretaData(),
          fetchStasiunData().catch(() => [] as StasiunData[]),
        ]);
        setDaftarKA(kaData);
        setStasiunList(stData);
      } catch (err) {
        console.error('Gagal load data master KA', err);
      }
    };
    getMasterData();
  }, []);

  const stationMaps = useMemo(
    () => ({
      map: buildStationMap(stasiunList),
      rev: buildReverseStationMap(stasiunList),
    }),
    [stasiunList]
  );

  useEffect(() => {
    if (activeCar) {
      setColsInput(activeCar.cols.join(''));
      setRowsInput(activeCar.rows);
      setIsReverse(Boolean(activeCar.reverse));
      setBatchTargetRow((r) => Math.min(activeCar.rows, Math.max(1, r)));
    }
  }, [activeCarId]);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const applyTrainLayout = (layout: TrainLayout) => {
    setTrainMeta({
      nomorKa: layout.nomorKa || '',
      namaKa: layout.namaKa || '',
      relasi: layout.relasi || '',
      stations: (layout.stations || []).join(', '),
      balikArahDi: layout.balikArahDi || '',
      tipeRangkaian: layout.tipeRangkaian || '',
    });
    const loadedTrainset = layout.trainset || [];
    setTrainset(loadedTrainset);
    setIncludeTrainset(loadedTrainset.length > 0);
    setCars(layout.cars || []);
    setActiveCarId(layout.cars?.[0]?.id || '');
    setSelectedSeatId(null);
  };

  const handleImportKA = (nomor: string) => {
    setSelectedKA(nomor);
    const ka = daftarKA.find((k) => k.Nomor_KA === nomor);
    if (ka) {
      const ruteStasiun = ka.Rute_Stasiun
        ? ka.Rute_Stasiun.split(',').map((s) => s.trim()).join(', ')
        : '';

      setTrainMeta({
        nomorKa: ka.Nomor_KA,
        namaKa: ka.Nama_KA,
        relasi: `${ka.Kode_Keberangkatan} - ${ka.Kode_Tujuan}`,
        stations: ruteStasiun,
        balikArahDi: '',
        tipeRangkaian: ka.Tipe_Rangkaian || ka.Tipe_Kursi || '',
      });
      const tipeLower = (ka.Tipe_Rangkaian || ka.Tipe_Kursi || '').toLowerCase();
      const matchedEko = EKONOMI_TEMPLATES.find((t) => {
        if (t.id === 'ekonomi-pso') return tipeLower.includes('pso');
        if (t.id === 'ekonomi-premium') return tipeLower.includes('premium');
        if (t.id === 'ekonomi-new-gen-modifikasi') return tipeLower.includes('modifikasi') || tipeLower.includes('retrofit');
        if (t.id === 'ekonomi-ssng') return tipeLower.includes('ekonomi') && tipeLower.includes('ssng');
        return false;
      });
      if (matchedEko) setSelectedEkoTemplateId(matchedEko.id);

      const isEks = tipeLower.includes('eksekutif') || /\beks\b/.test(tipeLower) || tipeLower.includes('ekse');
      if (isEks) {
        setSelectedEksTemplateId(
          tipeLower.includes('ssng') ? 'eksekutif-ssng' : 'eksekutif-biru-muda'
        );
      }
      setTrainset([]);
      setIncludeTrainset(false);
      setCars([]);
      setActiveCarId('');
      setSelectedSeatId(null);
    }
  };

  const normalizeLayoutToStationCodes = (
    layout: TrainLayout,
    masterKA?: KeretaData
  ): TrainLayout => {
    const masterStations = masterKA?.Rute_Stasiun
      ? masterKA.Rute_Stasiun.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const rawStations = masterStations.length > 0 ? masterStations : layout.stations || [];
    const codeStations = rawStations.map((st) =>
      resolveStationCode(st, stationMaps.map, stationMaps.rev)
    );

    const masterRelasi =
      masterKA?.Kode_Keberangkatan && masterKA?.Kode_Tujuan
        ? `${masterKA.Kode_Keberangkatan} - ${masterKA.Kode_Tujuan}`
        : '';
    const rawRelasi = masterRelasi || layout.relasi || '';
    const fallbackRelasi =
      codeStations.length >= 2
        ? `${codeStations[0]} - ${codeStations[codeStations.length - 1]}`
        : '';
    const codeRelasi =
      resolveRelasiCodes(rawRelasi, stationMaps.map, stationMaps.rev) || fallbackRelasi;

    const codeBalikArah = layout.balikArahDi
      ? resolveStationCode(layout.balikArahDi, stationMaps.map, stationMaps.rev)
      : '';

    return {
      ...layout,
      namaKa: masterKA?.Nama_KA || layout.namaKa,
      tipeRangkaian:
        masterKA?.Tipe_Rangkaian || masterKA?.Tipe_Kursi || layout.tipeRangkaian || '',
      relasi: codeRelasi,
      stations: codeStations,
      ...(codeBalikArah ? { balikArahDi: codeBalikArah } : {}),
    };
  };

  const handleLoadExistingDenah = async () => {
    const targetNomor = trainMeta.nomorKa.trim() || selectedKA.trim();
    if (!targetNomor) {
      showToast('Pilih atau isi Nomor KA terlebih dahulu.');
      return;
    }
    setLoadingExisting(true);
    try {
      const existing = await fetchDenahByNomor(targetNomor, {
        forceRefresh: true,
        preserveStationCodes: true,
      });
      if (existing) {
        applyTrainLayout(existing);
        if (daftarKA.some((k) => String(k.Nomor_KA).trim() === targetNomor)) {
          setSelectedKA(targetNomor);
        }
        showToast(`Denah KA ${targetNomor} dimuat (kode stasiun sinkron dengan Sheet).`);
      } else {
        showToast(`Belum ada denah tersimpan untuk KA ${targetNomor}.`);
      }
    } catch {
      showToast('Gagal memuat denah dari database.');
    } finally {
      setLoadingExisting(false);
    }
  };

  const handleSyncMetaFromSheet = async () => {
    const targetNomor = trainMeta.nomorKa.trim() || selectedKA.trim();
    if (!targetNomor) {
      showToast('Pilih atau isi Nomor KA terlebih dahulu.');
      return;
    }
    setSyncingMeta(true);
    try {
      const [freshKA, freshStasiun] = await Promise.all([
        fetchKeretaData(true),
        fetchStasiunData(true).catch(() => stasiunList),
      ]);
      setDaftarKA(freshKA);
      setStasiunList(freshStasiun);

      const ka = freshKA.find((k) => String(k.Nomor_KA).trim() === targetNomor);
      if (!ka) {
        showToast(`KA ${targetNomor} tidak ditemukan di tab Database Kereta.`);
        return;
      }

      const stMap = buildStationMap(freshStasiun);
      const revMap = buildReverseStationMap(freshStasiun);
      const codeStations = (ka.Rute_Stasiun || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => resolveStationCode(s, stMap, revMap));
      const codeRelasi =
        ka.Kode_Keberangkatan && ka.Kode_Tujuan
          ? resolveRelasiCodes(
              `${ka.Kode_Keberangkatan} - ${ka.Kode_Tujuan}`,
              stMap,
              revMap
            )
          : '';

      setSelectedKA(ka.Nomor_KA);
      setTrainMeta((prev) => ({
        nomorKa: ka.Nomor_KA,
        namaKa: ka.Nama_KA,
        tipeRangkaian: ka.Tipe_Rangkaian || ka.Tipe_Kursi || '',
        relasi: codeRelasi,
        stations: codeStations.join(', '),
        balikArahDi: prev.balikArahDi,
      }));
      showToast(`Info KA ${ka.Nomor_KA} disinkronkan dari Database Kereta (denah kursi tetap aman).`);
    } catch {
      showToast('Gagal menyinkronkan data dari sheet.');
    } finally {
      setSyncingMeta(false);
    }
  };

  const handleParsePastedJson = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      const decoded = decodeTrainLayout(parsed);
      if (!decoded) {
        showToast('Format JSON denah tidak dikenali.');
        return;
      }
      const matchedKA = daftarKA.find(
        (k) => String(k.Nomor_KA).trim() === String(decoded.nomorKa).trim()
      );
      const normalized = normalizeLayoutToStationCodes(decoded, matchedKA);
      applyTrainLayout(normalized);
      if (matchedKA) setSelectedKA(matchedKA.Nomor_KA);
      setShowImportModal(false);
      setJsonInput('');
      showToast('JSON berhasil diimpor & rute disesuaikan ke kode stasiun.');
    } catch {
      showToast('JSON tidak valid. Periksa kembali tanda kutip atau kurung.');
    }
  };

  const generateSeats = (
    carId: string,
    colsStr: string,
    rowsCount: number,
    reverse: boolean
  ) => {
    const colsArr = colsStr
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .split('');
    if (colsArr.length === 0 || rowsCount < 1) return;

    const newItems: Record<string, SeatItem> = {};
    const rowOrder = Array.from({ length: rowsCount }, (_, i) =>
      reverse ? rowsCount - i : i + 1
    );

    rowOrder.forEach((rowNum) => {
      colsArr.forEach((col) => {
        const id = `${rowNum}${col}`;
        newItems[id] = { id, window: 'Full', facing: 'Depan' };
      });
    });

    setCars((prev) =>
      prev.map((c) => {
        if (c.id !== carId) return c;
        const nextSplit =
          c.splitAt && c.splitAt >= 1 && c.splitAt < colsArr.length
            ? c.splitAt
            : undefined;
        return {
          ...c,
          rows: rowsCount,
          cols: colsArr,
          splitAt: nextSplit,
          reverse,
          items: newItems,
        };
      })
    );
    setSelectedSeatId(null);
  };

  const setActiveCarSplitAt = (nextSplitAt: number) => {
    if (!activeCar) return;
    setCars((prev) =>
      prev.map((c) => (c.id === activeCar.id ? { ...c, splitAt: nextSplitAt } : c))
    );
  };

  const handleSeatClick = (seatId: string) => {
    if (!activeCar) return;

    if (editorMode === 'select') {
      setSelectedSeatId(seatId);
      return;
    }

    // Paint mode
    setCars((prev) =>
      prev.map((c) => {
        if (c.id !== activeCar.id) return c;
        const nextItems = { ...c.items };
        if (brush.kind === 'remove') {
          delete nextItems[seatId];
        } else if (brush.kind === 'restore') {
          if (!nextItems[seatId]) {
            nextItems[seatId] = { id: seatId, window: 'Full', facing: 'Depan' };
          }
        } else if (brush.kind === 'window') {
          const base = nextItems[seatId] || { id: seatId, window: 'Full', facing: 'Depan' };
          nextItems[seatId] = { ...base, window: brush.value };
        } else if (brush.kind === 'facing') {
          const base = nextItems[seatId] || { id: seatId, window: 'Full', facing: 'Depan' };
          nextItems[seatId] = { ...base, facing: brush.value };
        }
        return { ...c, items: nextItems };
      })
    );
  };

  const updateSeat = <K extends keyof SeatItem>(key: K, value: SeatItem[K]) => {
    if (!selectedSeatId || !activeCar || !activeCar.items[selectedSeatId]) return;
    setCars((prev) =>
      prev.map((c) =>
        c.id === activeCar.id
          ? {
              ...c,
              items: {
                ...c.items,
                [selectedSeatId]: { ...c.items[selectedSeatId], [key]: value },
              },
            }
          : c
      )
    );
  };

  const removeOrRestoreSeat = (seatId: string) => {
    if (!activeCar) return;
    setCars((prev) =>
      prev.map((c) => {
        if (c.id !== activeCar.id) return c;
        const nextItems = { ...c.items };
        if (nextItems[seatId]) {
          delete nextItems[seatId];
        } else {
          nextItems[seatId] = { id: seatId, window: 'Full', facing: 'Depan' };
        }
        return { ...c, items: nextItems };
      })
    );
    if (selectedSeatId === seatId) setSelectedSeatId(null);
  };

  const applyBatchToCar = (
    scope: 'row' | 'all',
    field: 'window' | 'facing',
    value: WindowStatus | FacingStatus
  ) => {
    if (!activeCar) return;
    setCars((prev) =>
      prev.map((c) => {
        if (c.id !== activeCar.id) return c;
        const nextItems = { ...c.items };
        Object.keys(nextItems).forEach((seatId) => {
          const matchesRow =
            scope === 'all' || seatId.replace(/[^0-9]/g, '') === String(batchTargetRow);
          if (matchesRow && nextItems[seatId]) {
            nextItems[seatId] = {
              ...nextItems[seatId],
              [field]: value,
            };
          }
        });
        return { ...c, items: nextItems };
      })
    );
    showToast(
      scope === 'all'
        ? `Semua kursi di ${activeCar.name} diubah ke ${value}.`
        : `Baris ${batchTargetRow} diubah ke ${value}.`
    );
  };

  const addCar = (kelas: CarClass) => {
    const newId = getNextCarId(cars);
    const newName = getNextClassCarName(kelas, cars, trainset);
    const defaultRows = kelas === 'Eksekutif' ? 13 : 20;
    const newCar: CarLayout = {
      id: newId,
      name: newName,
      rows: defaultRows,
      cols: ['A', 'B', 'C', 'D'],
      reverse: false,
      items: {},
    };
    setCars((prev) => [...prev, newCar]);
    if (includeTrainset) {
      setTrainset((prev) => [...prev, { type: 'Kursi', name: newName, carId: newId }]);
    }
    setActiveCarId(newId);
    setSelectedSeatId(null);
  };

  const duplicateActiveCar = () => {
    if (!activeCar) return;
    const newId = getNextCarId(cars);
    const carClass: CarClass = detectCarClass(activeCar.name) || 'Ekonomi';
    const newName = getNextClassCarName(carClass, cars, trainset);
    const clonedItems: Record<string, SeatItem> = {};
    Object.entries(activeCar.items).forEach(([k, v]) => {
      clonedItems[k] = { ...v };
    });
    const clonedCar: CarLayout = {
      ...activeCar,
      id: newId,
      name: newName,
      nomorSeri: undefined,
      cols: [...activeCar.cols],
      items: clonedItems,
    };
    setCars((prev) => [...prev, clonedCar]);
    if (includeTrainset) {
      setTrainset((prev) => [...prev, { type: 'Kursi', name: newName, carId: newId }]);
    }
    setActiveCarId(newId);
    setSelectedSeatId(null);
    showToast(`${activeCar.name} berhasil diduplikasi menjadi ${newName}.`);
  };

  const deleteActiveCar = () => {
    if (!activeCar) return;
    const remainingCars = cars.filter((c) => c.id !== activeCar.id);
    setCars(remainingCars);
    setTrainset((prev) => prev.filter((ts) => ts.carId !== activeCar.id));
    setActiveCarId(remainingCars[0]?.id || '');
    setSelectedSeatId(null);
    showToast(`${activeCar.name} dihapus.`);
  };

  const renameActiveCar = (newName: string) => {
    if (!activeCar) return;
    setCars((prev) =>
      prev.map((c) => (c.id === activeCar.id ? { ...c, name: newName } : c))
    );
    setTrainset((prev) =>
      prev.map((ts) => (ts.carId === activeCar.id ? { ...ts, name: newName } : ts))
    );
  };

  const setActiveCarNomorSeri = (newSeri: string) => {
    if (!activeCar) return;
    setCars((prev) =>
      prev.map((c) => (c.id === activeCar.id ? { ...c, nomorSeri: newSeri } : c))
    );
  };

  const syncTrainsetFromCars = () => {
    setIncludeTrainset(true);
    setTrainset((prev) => {
      const existingCarIds = new Set(prev.filter((t) => t.carId).map((t) => t.carId));
      const missingCars = cars
        .filter((c) => !existingCarIds.has(c.id))
        .map((c) => ({ type: 'Kursi' as const, name: c.name, carId: c.id }));
      return [...prev, ...missingCars];
    });
    showToast('Susunan rangkaian disinkronkan dengan daftar kereta.');
  };

  const addNonPassenger = (type: TrainsetType, placeholderClass: CarClass = 'Eksekutif') => {
    let name = '';
    if (type === 'Loko') name = 'Loko';
    if (type === 'Pembangkit') name = 'Pembangkit';
    if (type === 'Makan') name = 'Restorasi';
    if (type === 'Bagasi') name = 'Bagasi';
    if (type === 'BelumTersedia') {
      name = getNextClassCarName(placeholderClass, cars, trainset);
    }
    setIncludeTrainset(true);
    setTrainset((prev) => [...prev, { type, name }]);
  };

  const convertPlaceholderToCar = (index: number) => {
    const target = trainset[index];
    if (!target || target.type !== 'BelumTersedia') return;

    const detected = detectCarClass(target.name) || 'Eksekutif';
    const tplId = detected === 'Eksekutif' ? selectedEksTemplateId : selectedEkoTemplateId;
    const tpl =
      CAR_TEMPLATES.find((t) => t.id === tplId) ||
      (detected === 'Eksekutif' ? EKSEKUTIF_TEMPLATES[0] : EKONOMI_TEMPLATES[0]);

    const newId = getNextCarId(cars);
    const cleanName = target.name.trim() || getNextClassCarName(detected, cars, trainset);
    const newCar: CarLayout = {
      id: newId,
      name: cleanName,
      rows: tpl.rows,
      cols: [...tpl.cols],
      ...(tpl.splitAt ? { splitAt: tpl.splitAt } : {}),
      reverse: false,
      items: buildTemplateSeats(tpl),
    };

    setCars((prev) => [...prev, newCar]);
    setTrainset((prev) =>
      prev.map((item, idx) =>
        idx === index ? { type: 'Kursi', name: cleanName, carId: newId } : item
      )
    );
    setActiveCarId(newId);
    setColsInput(tpl.cols.join(''));
    setRowsInput(tpl.rows);
    setIsReverse(false);
    setSelectedSeatId(null);
    showToast(`"${cleanName}" diubah menjadi kereta berdenah (${tpl.label}).`);
  };

  const renameTrainsetItem = (index: number, nextName: string) => {
    setTrainset((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, name: nextName } : item))
    );
  };

  const applyCarTemplate = (templateId: string, createNew = false) => {
    const tpl = CAR_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;

    const newItems = buildTemplateSeats(tpl);

    if (!activeCar || createNew) {
      const newId = getNextCarId(cars);
      const newName = getNextClassCarName(tpl.kelas, cars, trainset);
      const newCar: CarLayout = {
        id: newId,
        name: newName,
        rows: tpl.rows,
        cols: [...tpl.cols],
        ...(tpl.splitAt ? { splitAt: tpl.splitAt } : {}),
        reverse: false,
        items: newItems,
      };
      setCars((prev) => [...prev, newCar]);
      setActiveCarId(newId);
      setColsInput(tpl.cols.join(''));
      setRowsInput(tpl.rows);
      setIsReverse(false);
      setSelectedSeatId(null);
      if (includeTrainset) {
        setTrainset((prev) => [...prev, { type: 'Kursi', name: newName, carId: newId }]);
      }
      showToast(`Template "${tpl.label}" ditambahkan sebagai ${newName}.`);
      return;
    }

    setCars((prev) =>
      prev.map((c) =>
        c.id === activeCar.id
          ? {
              ...c,
              rows: tpl.rows,
              cols: [...tpl.cols],
              splitAt: tpl.splitAt,
              reverse: false,
              items: newItems,
            }
          : c
      )
    );
    setColsInput(tpl.cols.join(''));
    setRowsInput(tpl.rows);
    setIsReverse(false);
    setSelectedSeatId(null);
    showToast(`Template "${tpl.label}" diterapkan ke ${activeCar.name}.`);
  };

  const removeTrainset = (index: number) => {
    setTrainset((prev) => prev.filter((_, i) => i !== index));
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

  const fullTrainData: TrainLayout = useMemo(() => {
    const rawBalik = trainMeta.balikArahDi.trim();
    const resolvedBalik = rawBalik
      ? resolveStationCode(rawBalik, stationMaps.map, stationMaps.rev)
      : '';
    return {
      nomorKa: trainMeta.nomorKa.trim(),
      namaKa: trainMeta.namaKa.trim(),
      relasi: trainMeta.relasi.trim(),
      stations: trainMeta.stations
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      ...(resolvedBalik ? { balikArahDi: resolvedBalik } : {}),
      tipeRangkaian: trainMeta.tipeRangkaian.trim(),
      ...(includeTrainset && trainset.length > 0 ? { trainset } : {}),
      cars,
    };
  }, [trainMeta, stationMaps, includeTrainset, trainset, cars]);

  const compactJsonMinified = useMemo(
    () => JSON.stringify(encodeTrainLayout(fullTrainData)),
    [fullTrainData]
  );

  const legacyJsonLength = useMemo(
    () => JSON.stringify(fullTrainData, null, 2).length,
    [fullTrainData]
  );

  const savingsPct = useMemo(() => {
    if (legacyJsonLength <= 0) return 0;
    return Math.max(
      0,
      Math.round(((legacyJsonLength - compactJsonMinified.length) / legacyJsonLength) * 100)
    );
  }, [legacyJsonLength, compactJsonMinified]);

  const handleCopyCompactJson = () => {
    if (!trainMeta.nomorKa.trim()) {
      showToast('Pilih atau isi Nomor KA terlebih dahulu!');
      return;
    }
    navigator.clipboard.writeText(compactJsonMinified);
    setIsExporting(true);
    setTimeout(() => setIsExporting(false), 2000);
  };

  const handleDownloadJsonFile = () => {
    if (!trainMeta.nomorKa.trim()) {
      showToast('Pilih atau isi Nomor KA terlebih dahulu!');
      return;
    }
    const blob = new Blob([compactJsonMinified], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trainMeta.nomorKa.trim()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`File ${trainMeta.nomorKa.trim()}.json diunduh (bisa taruh di public/denah/).`);
  };

  const getTsIcon = (type: string) => {
    if (type === 'Loko') return <Train size={12} />;
    if (type === 'Makan') return <Utensils size={12} className="text-emerald-600" />;
    if (type === 'Pembangkit') return <Zap size={12} className="text-amber-600" />;
    if (type === 'Bagasi') return <Package size={12} className="text-sky-600" />;
    if (type === 'BelumTersedia') return <HelpCircle size={12} className="text-amber-500" />;
    return <Box size={12} className="text-kai" />;
  };

  return (
    <div className="w-full bg-slate-50 min-h-screen pt-20 md:pt-28 pb-20 px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        {isDevWithoutPin && (
          <div className="mb-4 bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium px-4 py-2.5 rounded-xl flex items-center justify-between gap-2">
            <span>
              Mode Dev: Editor terbuka tanpa PIN. Untuk produksi, atur{' '}
              <span className="font-mono font-bold">VITE_EDITOR_PIN</span> dan{' '}
              <span className="font-mono font-bold">VITE_EDITOR_PATH</span> di environment variable hosting.
            </span>
          </div>
        )}
        {statusMessage && (
          <div className="mb-4 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-md flex items-center justify-between">
            <span>{statusMessage}</span>
            <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-white">
              <X size={14} />
            </button>
          </div>
        )}

        {/* HEADER */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-6 gap-4 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <Settings className="text-kai" /> Master Editor Denah Kursi
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Format Ringkas v2:{' '}
              <span className="font-mono font-bold text-slate-800">
                {compactJsonMinified.length.toLocaleString('id-ID')} karakter
              </span>{' '}
              {cars.length > 0 && (
                <span className="text-emerald-600 font-semibold">
                  (hemat ~{savingsPct}% vs JSON lama, aman masuk 1 sel Google Sheets!)
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canLock && (
              <button
                type="button"
                onClick={onLock}
                className="bg-red-50 text-red-700 border border-red-200 font-bold px-3 py-2 rounded-lg flex items-center gap-1.5 hover:bg-red-100 transition-colors text-xs"
                title="Kunci kembali akses Editor"
              >
                <Lock size={14} /> Kunci
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="bg-slate-100 text-slate-700 border border-slate-200 font-bold px-3.5 py-2 rounded-lg flex items-center gap-1.5 hover:bg-slate-200 transition-colors text-xs"
            >
              <FileJson size={15} /> Tempel JSON
            </button>
            <button
              type="button"
              onClick={handleDownloadJsonFile}
              className="bg-slate-900 text-white font-bold px-4 py-2 rounded-lg flex items-center gap-1.5 hover:bg-slate-800 transition-colors text-xs"
              title="Simpan sebagai file statis public/denah/{nomorKa}.json"
            >
              <Download size={15} /> Download .json
            </button>
            <button
              type="button"
              onClick={handleCopyCompactJson}
              className="bg-emerald-600 text-white font-bold px-5 py-2 rounded-lg flex items-center gap-1.5 hover:bg-emerald-700 transition-colors shadow-sm text-xs"
            >
              {isExporting ? <Check size={15} /> : <Save size={15} />}
              {isExporting ? 'Compact JSON Disalin!' : 'Copy Compact JSON (Sheet)'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* PANEL KIRI */}
          <div className="xl:col-span-3 space-y-4">
            <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 shadow-sm">
              <h3 className="font-bold text-orange-900 mb-3 border-b border-orange-200 pb-2 text-xs uppercase tracking-wider flex items-center gap-2">
                <DownloadCloud size={16} /> Import dari Sheet
              </h3>
              <select
                value={selectedKA}
                onChange={(e) => handleImportKA(e.target.value)}
                className="w-full border border-orange-300 bg-white p-2.5 rounded-lg text-sm font-medium focus:ring-2 focus:ring-kai outline-none"
              >
                <option value="">-- Pilih Nomor KA --</option>
                {daftarKA.map((ka, idx) => (
                  <option key={idx} value={ka.Nomor_KA}>
                    {ka.Nomor_KA} - {ka.Nama_KA}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleLoadExistingDenah}
                disabled={loadingExisting}
                className="mt-2.5 w-full bg-white border border-orange-300 text-orange-900 hover:bg-orange-100 text-xs font-bold py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw size={13} className={loadingExisting ? 'animate-spin' : ''} />
                {loadingExisting ? 'Memuat denah...' : 'Muat Denah Tersimpan'}
              </button>
              <p className="text-[10px] text-orange-700 mt-2 leading-tight">
                Pilih KA untuk isi metadata otomatis, atau klik Muat Denah untuk mengedit denah yang sudah ada.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                  Info Kereta
                </h3>
                <button
                  type="button"
                  onClick={handleSyncMetaFromSheet}
                  disabled={syncingMeta}
                  className="text-[10px] font-bold px-2 py-1 rounded-md bg-orange-50 text-kai border border-orange-200 hover:bg-orange-100 inline-flex items-center gap-1 disabled:opacity-50"
                  title="Tarik ulang nama KA, tipe, relasi & rute terbaru dari tab Database Kereta tanpa menghapus kursi"
                >
                  <RefreshCw size={11} className={syncingMeta ? 'animate-spin' : ''} />
                  {syncingMeta ? 'Sync...' : 'Sync Sheet'}
                </button>
              </div>
              <p className="text-[10px] text-slate-400 leading-snug mb-3">
                Di halaman Denah Kursi, nama, tipe, relasi, dan rute otomatis ikut tab <span className="font-semibold text-slate-600">Database Kereta</span>. Editor menyimpan kode stasiun.
              </p>

              <label className="block text-[11px] font-bold text-slate-500 mb-1">Nomor KA</label>
              <input
                type="text"
                value={trainMeta.nomorKa}
                onChange={(e) => setTrainMeta({ ...trainMeta, nomorKa: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50 p-2 rounded mb-2 text-sm focus:border-kai outline-none"
              />

              <label className="block text-[11px] font-bold text-slate-500 mb-1">Nama KA</label>
              <input
                type="text"
                value={trainMeta.namaKa}
                onChange={(e) => setTrainMeta({ ...trainMeta, namaKa: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50 p-2 rounded mb-2 text-sm focus:border-kai outline-none"
              />

              <label className="block text-[11px] font-bold text-slate-500 mb-1">Tipe Rangkaian</label>
              <input
                type="text"
                placeholder="mis. Ekonomi Premium"
                value={trainMeta.tipeRangkaian}
                onChange={(e) => setTrainMeta({ ...trainMeta, tipeRangkaian: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50 p-2 rounded mb-2 text-sm focus:border-kai outline-none"
              />

              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Relasi (Kode Stasiun)
              </label>
              <input
                type="text"
                placeholder="mis. GMR - SDR"
                value={trainMeta.relasi}
                onChange={(e) => setTrainMeta({ ...trainMeta, relasi: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50 p-2 rounded mb-2 text-sm font-mono focus:border-kai outline-none"
              />

              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Rute Stasiun (Kode Stasiun, Pisah Koma)
              </label>
              <textarea
                placeholder="mis. GMR, JNG, BKS, BD"
                value={trainMeta.stations}
                onChange={(e) => setTrainMeta({ ...trainMeta, stations: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50 p-2 rounded mb-2 text-sm font-mono resize-none focus:border-kai outline-none"
                rows={2}
              />

              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Stasiun Balik Arah <span className="font-normal text-slate-400">(Opsional, Kode Stasiun)</span>
              </label>
              <input
                type="text"
                placeholder="mis. KYA atau CKP"
                value={trainMeta.balikArahDi}
                onChange={(e) => setTrainMeta({ ...trainMeta, balikArahDi: e.target.value })}
                className="w-full border border-slate-200 bg-slate-50 p-2 rounded text-sm font-mono focus:border-kai outline-none"
              />
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-3 border-b pb-2">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                  Susunan Rangkaian{' '}
                  <span className="text-[10px] font-medium text-slate-400 normal-case">(Opsional)</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    if (includeTrainset) {
                      setIncludeTrainset(false);
                    } else {
                      syncTrainsetFromCars();
                    }
                  }}
                  className={`text-[10px] font-bold px-2 py-1 rounded-md border transition-colors ${
                    includeTrainset
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {includeTrainset ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              {!includeTrainset ? (
                <div className="text-center py-4 px-2 bg-slate-50 border border-dashed border-slate-200 rounded-xl">
                  <p className="text-[11px] text-slate-500 leading-relaxed mb-3">
                    Susunan rangkaian dilewati — JSON hanya menyimpan denah kursi per kereta agar lebih ringkas.
                  </p>
                  <button
                    type="button"
                    onClick={syncTrainsetFromCars}
                    className="text-[11px] font-bold bg-white border border-slate-300 text-slate-700 hover:border-kai hover:text-kai px-3 py-1.5 rounded-lg transition-colors"
                  >
                    + Aktifkan Susunan Rangkaian
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5 mb-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => addNonPassenger('Loko')}
                        className="text-[11px] bg-slate-100 border border-slate-200 text-slate-600 hover:bg-slate-200 px-2 py-1.5 rounded flex items-center gap-1 font-medium"
                      >
                        <Train size={12} /> + Loko
                      </button>
                      <button
                        type="button"
                        onClick={() => addNonPassenger('Pembangkit')}
                        className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 px-2 py-1.5 rounded flex items-center gap-1 font-medium"
                      >
                        <Zap size={12} /> + Pembangkit
                      </button>
                      <button
                        type="button"
                        onClick={() => addNonPassenger('Makan')}
                        className="text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 px-2 py-1.5 rounded flex items-center gap-1 font-medium"
                      >
                        <Utensils size={12} /> + Restorasi
                      </button>
                      <button
                        type="button"
                        onClick={() => addNonPassenger('Bagasi')}
                        className="text-[11px] bg-sky-50 border border-sky-200 text-sky-800 hover:bg-sky-100 px-2 py-1.5 rounded flex items-center gap-1 font-medium"
                      >
                        <Package size={12} /> + Bagasi
                      </button>
                      <button
                        type="button"
                        onClick={syncTrainsetFromCars}
                        className="text-[11px] bg-orange-100 border border-orange-200 text-orange-700 hover:bg-orange-200 px-2.5 py-1.5 rounded flex items-center gap-1 font-bold"
                      >
                        <RefreshCw size={11} /> Sinkron Kereta
                      </button>
                    </div>

                    {/* Kereta Belum Disensus */}
                    <div className="bg-amber-50/60 border border-dashed border-amber-300 rounded-xl p-2.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-900 uppercase tracking-wider mb-1">
                        <HelpCircle size={12} className="text-amber-600" />
                        Kereta Belum Disensus (Placeholder)
                      </div>
                      <p className="text-[10px] text-amber-800/80 leading-snug mb-2">
                        Untuk menampilkan posisi kereta di rangkaian meski denah kursinya belum disensus. Bisa diubah jadi denah kapan saja.
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => addNonPassenger('BelumTersedia', 'Ekonomi')}
                          className="text-[11px] bg-white border border-orange-300 text-kai hover:bg-orange-50 px-2.5 py-1 rounded-md font-bold flex items-center gap-1"
                        >
                          <Plus size={12} /> Eko Belum Sensus
                        </button>
                        <button
                          type="button"
                          onClick={() => addNonPassenger('BelumTersedia', 'Eksekutif')}
                          className="text-[11px] bg-white border border-blue-300 text-blue-700 hover:bg-blue-50 px-2.5 py-1 rounded-md font-bold flex items-center gap-1"
                        >
                          <Plus size={12} /> Eks Belum Sensus
                        </button>
                      </div>
                    </div>
                  </div>

                  {trainset.length === 0 ? (
                    <div className="text-center py-5 text-slate-400 text-xs italic border-2 border-dashed border-slate-200 rounded-xl">
                      Rangkaian kosong. Tambah item di atas atau klik Sinkron Kereta.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {trainset.map((ts, i) => (
                        <div
                          key={i}
                          onClick={() => {
                            if (ts.type === 'Kursi' && ts.carId) {
                              setActiveCarId(ts.carId);
                              setSelectedSeatId(null);
                            }
                          }}
                          className={`text-xs flex items-center justify-between gap-2 p-2 rounded-lg border ${
                            ts.type === 'Kursi'
                              ? ts.carId === activeCar?.id
                                ? 'bg-orange-50 border-orange-300 cursor-pointer'
                                : 'bg-white border-slate-200 cursor-pointer hover:border-slate-300'
                              : ts.type === 'BelumTersedia'
                              ? 'bg-amber-50/40 border-dashed border-amber-300'
                              : 'bg-slate-100 border-slate-200'
                          }`}
                        >
                          <span className="font-bold flex items-center gap-2 min-w-0 flex-1">
                            {getTsIcon(ts.type)}
                            {ts.type === 'BelumTersedia' ? (
                              <input
                                type="text"
                                value={ts.name}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => renameTrainsetItem(i, e.target.value)}
                                className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[11px] font-bold text-slate-700 outline-none focus:border-kai"
                              />
                            ) : (
                              <span className="truncate">{ts.name}</span>
                            )}
                          </span>

                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            {ts.type === 'BelumTersedia' && (
                              <button
                                type="button"
                                onClick={() => convertPlaceholderToCar(i)}
                                className="px-2 py-1 text-[10px] font-bold bg-slate-900 text-white hover:bg-slate-800 rounded transition-colors mr-0.5"
                                title="Ubah placeholder ini menjadi kereta berdenah kursi"
                              >
                                Buat Denah
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => moveTrainset(i, 'up')}
                              disabled={i === 0}
                              className="p-1 hover:bg-white rounded text-slate-500 disabled:opacity-30"
                            >
                              <ArrowUp size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveTrainset(i, 'down')}
                              disabled={i === trainset.length - 1}
                              className="p-1 hover:bg-white rounded text-slate-500 disabled:opacity-30"
                            >
                              <ArrowDown size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeTrainset(i)}
                              className="p-1 hover:bg-red-100 text-slate-400 hover:text-red-600 rounded ml-1"
                              title="Hapus dari urutan rangkaian (denah kursi tetap aman)"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* PANEL TENGAH: GRID KURSI */}
          <div className="xl:col-span-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm h-full">
              {!activeCar ? (
                <div className="h-full min-h-105 flex flex-col items-center justify-center text-slate-400 text-center px-4">
                  <Box size={48} className="mb-3 opacity-20" />
                  <p className="font-medium text-slate-600">Belum ada kereta penumpang.</p>
                  <p className="text-xs mt-1 mb-5">
                    Pilih template sarana kelas Ekonomi atau Eksekutif, tambah kereta kosong, atau klik &quot;Muat Denah Tersimpan&quot;.
                  </p>

                  <div className="w-full max-w-lg space-y-2.5 mb-4 text-left">
                    {/* Template Ekonomi */}
                    <div className="bg-orange-50/50 border border-orange-200 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
                      <span className="text-[11px] font-extrabold text-kai uppercase tracking-wider w-20 shrink-0">
                        Ekonomi
                      </span>
                      <select
                        value={selectedEkoTemplateId}
                        onChange={(e) => setSelectedEkoTemplateId(e.target.value)}
                        className="flex-1 border border-orange-200 bg-white px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-kai"
                      >
                        {EKONOMI_TEMPLATES.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => applyCarTemplate(selectedEkoTemplateId, true)}
                        className="shrink-0 bg-kai text-white text-xs font-bold px-3.5 py-1.5 rounded-lg hover:bg-[#d97318] transition-colors inline-flex items-center justify-center gap-1"
                      >
                        <Layers size={13} /> + Ekonomi
                      </button>
                    </div>

                    {/* Template Eksekutif */}
                    <div className="bg-blue-50/50 border border-blue-200 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
                      <span className="text-[11px] font-extrabold text-blue-700 uppercase tracking-wider w-20 shrink-0">
                        Eksekutif
                      </span>
                      <select
                        value={selectedEksTemplateId}
                        onChange={(e) => setSelectedEksTemplateId(e.target.value)}
                        className="flex-1 border border-blue-200 bg-white px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
                      >
                        {EKSEKUTIF_TEMPLATES.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => applyCarTemplate(selectedEksTemplateId, true)}
                        className="shrink-0 bg-blue-600 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center justify-center gap-1"
                      >
                        <Layers size={13} /> + Eksekutif
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => addCar('Ekonomi')}
                      className="bg-white border border-orange-300 text-kai text-xs font-bold px-3.5 py-2 rounded-xl hover:bg-orange-50 transition-colors inline-flex items-center gap-1.5"
                    >
                      <Plus size={14} /> Ekonomi Kosong
                    </button>
                    <button
                      type="button"
                      onClick={() => addCar('Eksekutif')}
                      className="bg-white border border-blue-300 text-blue-700 text-xs font-bold px-3.5 py-2 rounded-xl hover:bg-blue-50 transition-colors inline-flex items-center gap-1.5"
                    >
                      <Plus size={14} /> Eksekutif Kosong
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* TAB GERBONG DIBAGI 2 KELAS (EKONOMI & EKSEKUTIF) */}
                  <div className="mb-4 pb-3 border-b border-slate-100 space-y-2.5">
                    {(() => {
                      const ekoCars = cars.filter((c) => detectCarClass(c.name) !== 'Eksekutif');
                      const eksCars = cars.filter((c) => detectCarClass(c.name) === 'Eksekutif');

                      return (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {/* Kolom Kereta Ekonomi */}
                          <div className="bg-orange-50/40 border border-orange-200/80 rounded-xl p-2">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="text-[10px] font-extrabold text-kai uppercase tracking-wider">
                                Ekonomi ({ekoCars.length})
                              </span>
                              <button
                                type="button"
                                onClick={() => addCar('Ekonomi')}
                                className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-white text-kai border border-orange-200 hover:bg-orange-100 inline-flex items-center gap-0.5"
                                title="Tambah kereta Ekonomi baru"
                              >
                                <Plus size={11} /> Ekonomi
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {ekoCars.length === 0 ? (
                                <span className="text-[10px] text-slate-400 italic py-0.5">
                                  Belum ada kereta Ekonomi
                                </span>
                              ) : (
                                ekoCars.map((c) => (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => {
                                      setActiveCarId(c.id);
                                      setSelectedSeatId(null);
                                    }}
                                    className={`px-3 py-1 text-xs font-bold rounded-full whitespace-nowrap transition-colors ${
                                      activeCar.id === c.id
                                        ? 'bg-kai text-white shadow-sm'
                                        : 'bg-white text-slate-700 border border-orange-200 hover:border-kai'
                                    }`}
                                  >
                                    {c.name}
                                  </button>
                                ))
                              )}
                            </div>
                          </div>

                          {/* Kolom Kereta Eksekutif */}
                          <div className="bg-blue-50/40 border border-blue-200/80 rounded-xl p-2">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="text-[10px] font-extrabold text-blue-700 uppercase tracking-wider">
                                Eksekutif ({eksCars.length})
                              </span>
                              <button
                                type="button"
                                onClick={() => addCar('Eksekutif')}
                                className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-white text-blue-700 border border-blue-200 hover:bg-blue-100 inline-flex items-center gap-0.5"
                                title="Tambah kereta Eksekutif baru"
                              >
                                <Plus size={11} /> Eksekutif
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {eksCars.length === 0 ? (
                                <span className="text-[10px] text-slate-400 italic py-0.5">
                                  Belum ada kereta Eksekutif
                                </span>
                              ) : (
                                eksCars.map((c) => (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => {
                                      setActiveCarId(c.id);
                                      setSelectedSeatId(null);
                                    }}
                                    className={`px-3 py-1 text-xs font-bold rounded-full whitespace-nowrap transition-colors ${
                                      activeCar.id === c.id
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'bg-white text-slate-700 border border-blue-200 hover:border-blue-600'
                                    }`}
                                  >
                                    {c.name}
                                  </button>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Kontrol Kereta Aktif */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-500">
                            Kereta Aktif:
                          </span>
                          <input
                            type="text"
                            value={activeCar.name}
                            onChange={(e) => renameActiveCar(e.target.value)}
                            className="w-32 border border-slate-200 bg-slate-50 px-2.5 py-1 rounded text-xs font-bold text-slate-800 outline-none focus:border-kai"
                            title="Ubah nama kereta"
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-500">
                            No. Seri:
                          </span>
                          <input
                            type="text"
                            value={activeCar.nomorSeri || ''}
                            onChange={(e) => setActiveCarNomorSeri(e.target.value)}
                            placeholder="mis. K3 0 18 05"
                            className="w-32 border border-slate-200 bg-slate-50 px-2.5 py-1 rounded text-xs font-mono font-bold text-slate-800 outline-none focus:border-kai"
                            title="Nomor seri unit kereta ini (opsional)"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={duplicateActiveCar}
                          className="text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-lg flex items-center gap-1"
                          title="Duplikat kereta ini beserta seluruh konfigurasi kursinya"
                        >
                          <Copy size={13} /> Duplikat
                        </button>
                        <button
                          type="button"
                          onClick={deleteActiveCar}
                          className="text-xs font-bold bg-red-50 hover:bg-red-100 text-red-600 p-1.5 rounded-lg"
                          title="Hapus kereta ini"
                          aria-label="Hapus kereta ini"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* TEMPLATE SARANA CEPAT (DIPISAH EKONOMI & EKSEKUTIF) */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 mb-3 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <span className="text-[11px] font-extrabold text-kai w-20 shrink-0 flex items-center gap-1">
                        <Layers size={12} /> Ekonomi:
                      </span>
                      <select
                        value={selectedEkoTemplateId}
                        onChange={(e) => setSelectedEkoTemplateId(e.target.value)}
                        className="flex-1 border border-slate-300 bg-white px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-kai"
                      >
                        {EKONOMI_TEMPLATES.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.label}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => applyCarTemplate(selectedEkoTemplateId, false)}
                          className="bg-slate-900 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-800 transition-colors"
                        >
                          Terapkan
                        </button>
                        <button
                          type="button"
                          onClick={() => applyCarTemplate(selectedEkoTemplateId, true)}
                          className="bg-orange-50 text-kai border border-orange-200 px-2.5 py-1.5 rounded-lg text-xs font-bold hover:bg-orange-100 transition-colors inline-flex items-center gap-1"
                          title="Buat kereta Ekonomi baru dari template ini"
                        >
                          <Plus size={12} /> Baru
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-200/70">
                      <span className="text-[11px] font-extrabold text-blue-700 w-20 shrink-0 flex items-center gap-1">
                        <Layers size={12} /> Eksekutif:
                      </span>
                      <select
                        value={selectedEksTemplateId}
                        onChange={(e) => setSelectedEksTemplateId(e.target.value)}
                        className="flex-1 border border-slate-300 bg-white px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
                      >
                        {EKSEKUTIF_TEMPLATES.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.label}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => applyCarTemplate(selectedEksTemplateId, false)}
                          className="bg-slate-900 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-800 transition-colors"
                        >
                          Terapkan
                        </button>
                        <button
                          type="button"
                          onClick={() => applyCarTemplate(selectedEksTemplateId, true)}
                          className="bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1.5 rounded-lg text-xs font-bold hover:bg-blue-100 transition-colors inline-flex items-center gap-1"
                          title="Buat kereta Eksekutif baru dari template ini"
                        >
                          <Plus size={12} /> Baru
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* GENERATOR BARIS & KOLOM */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-4 flex flex-wrap items-end gap-2.5">
                    <div className="flex-1 min-w-22.5">
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        Huruf Kolom
                      </label>
                      <input
                        type="text"
                        value={colsInput}
                        onChange={(e) => setColsInput(e.target.value)}
                        className="w-full border border-slate-300 bg-white p-1.5 rounded text-xs uppercase font-mono font-bold text-center"
                        placeholder="ABCD / ABCDE / EDCBA"
                      />
                    </div>
                    <div className="w-16">
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        Baris
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={rowsInput}
                        onChange={(e) => setRowsInput(parseInt(e.target.value, 10) || 1)}
                        className="w-full border border-slate-300 bg-white p-1.5 rounded text-xs font-mono font-bold text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        Penomoran
                      </label>
                      <div className="flex bg-slate-200 p-0.5 rounded">
                        <button
                          type="button"
                          onClick={() => setIsReverse(false)}
                          className={`px-2 py-1 text-[11px] font-bold rounded ${
                            !isReverse ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'
                          }`}
                        >
                          1-N
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsReverse(true)}
                          className={`px-2 py-1 text-[11px] font-bold rounded ${
                            isReverse ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'
                          }`}
                        >
                          N-1
                        </button>
                      </div>
                    </div>
                    {activeCar.cols.length >= 5 && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          Lorong
                        </label>
                        <div className="flex bg-slate-200 p-0.5 rounded">
                          {[2, 3].map((idx) => {
                            const currentSplit = getAisleSplitIndex(
                              activeCar.cols,
                              activeCar.splitAt
                            );
                            const leftPreview = activeCar.cols.slice(0, idx).join('');
                            const rightPreview = activeCar.cols.slice(idx).join('');
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setActiveCarSplitAt(idx)}
                                className={`px-2 py-1 text-[11px] font-bold rounded ${
                                  currentSplit === idx
                                    ? 'bg-white shadow-sm text-slate-800'
                                    : 'text-slate-500'
                                }`}
                                title={`Posisi lorong ${leftPreview} | ${rightPreview}`}
                              >
                                {idx}-{activeCar.cols.length - idx}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        generateSeats(activeCar.id, colsInput, rowsInput, isReverse)
                      }
                      className="bg-slate-800 text-white px-3.5 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 hover:bg-slate-700"
                    >
                      <RefreshCw size={13} /> Generate
                    </button>
                  </div>

                  {/* TOOLBAR MODE KUAS (QUICK PAINT) */}
                  <div className="bg-orange-50/60 border border-orange-200 rounded-xl p-3 mb-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                        <Paintbrush size={13} className="text-kai" /> Mode Edit:
                      </span>
                      <div className="flex bg-white border border-slate-200 p-0.5 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setEditorMode('select')}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                            editorMode === 'select'
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          Pilih Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorMode('paint')}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                            editorMode === 'paint'
                              ? 'bg-kai text-white'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          Kuas Cepat (1-Klik)
                        </button>
                      </div>
                    </div>

                    {editorMode === 'paint' && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(
                          [
                            { label: 'Jendela Full', action: { kind: 'window', value: 'Full' } },
                            { label: 'Jendela Setengah', action: { kind: 'window', value: 'Partial' } },
                            { label: 'Blank', action: { kind: 'window', value: 'Blank' } },
                            { label: '↑ Depan', action: { kind: 'facing', value: 'Depan' } },
                            { label: '↓ Belakang', action: { kind: 'facing', value: 'Belakang' } },
                            { label: '? Belum Pasti', action: { kind: 'facing', value: 'Belum Pasti' } },
                            { label: 'Hapus Kursi', action: { kind: 'remove' } },
                            { label: 'Pulihkan', action: { kind: 'restore' } },
                          ] as { label: string; action: BrushAction }[]
                        ).map((item, idx) => {
                          const active = JSON.stringify(brush) === JSON.stringify(item.action);
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setBrush(item.action)}
                              className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                                active
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-kai'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* DENAH KURSI INTERAKTIF */}
                  <div className="bg-slate-100 border-4 border-slate-300 rounded-2xl p-4 overflow-x-auto flex justify-center min-h-75">
                    {(() => {
                      const cols = activeCar.cols?.length
                        ? activeCar.cols
                        : ['A', 'B', 'C', 'D'];
                      const splitIdx = getAisleSplitIndex(cols, activeCar.splitAt);

                      return (
                        <div className="flex flex-col gap-1.5">
                          {/* Header Huruf Kolom */}
                          <div className="flex items-center gap-2 pb-1 border-b border-slate-200">
                            <span className="w-5 text-[10px] font-mono font-bold text-slate-400 text-right">
                              #
                            </span>
                            <div className="flex items-center gap-1.5">
                              {cols.map((col, colIdx) => (
                                <div key={col} className="flex items-center">
                                  {colIdx === splitIdx && <div className="w-3" />}
                                  <span className="w-10 md:w-11 text-center text-[10px] font-mono font-extrabold text-slate-500">
                                    {col}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {Array.from({ length: activeCar.rows }).map((_, visualRowIndex) => {
                            const actualRowNum = activeCar.reverse
                              ? activeCar.rows - visualRowIndex
                              : visualRowIndex + 1;

                            return (
                              <div key={actualRowNum} className="flex items-center gap-2">
                                <span className="w-5 text-[10px] font-mono font-bold text-slate-400 text-right">
                                  {actualRowNum}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {cols.map((col, colIdx) => {
                                    const seatId = `${actualRowNum}${col}`;
                                    const seat = activeCar.items[seatId];
                                    const aisleSpacer =
                                      colIdx === splitIdx ? <div className="w-3" /> : null;

                                    if (!seat) {
                                      return (
                                        <div key={seatId} className="flex items-center">
                                          {aisleSpacer}
                                          <button
                                            type="button"
                                            onClick={() => handleSeatClick(seatId)}
                                            className={`w-10 h-10 md:w-11 md:h-11 bg-slate-200/70 border border-dashed border-slate-300 rounded-md text-[10px] font-mono text-slate-400 hover:border-slate-500 flex items-center justify-center ${
                                              selectedSeatId === seatId && editorMode === 'select'
                                                ? 'ring-2 ring-kai ring-offset-1 z-10'
                                                : ''
                                            }`}
                                            title={`Slot kosong ${seatId} (klik di Mode Kuas Pulihkan atau Pilih Detail untuk isi kembali)`}
                                          >
                                            {seatId}
                                          </button>
                                        </div>
                                      );
                                    }

                                    return (
                                      <div key={seatId} className="flex items-center">
                                        {aisleSpacer}
                                        <button
                                          type="button"
                                          onClick={() => handleSeatClick(seatId)}
                                          className={`w-10 h-10 md:w-11 md:h-11 rounded-md border-2 flex flex-col items-center justify-center font-mono text-[11px] transition-all relative ${
                                            selectedSeatId === seatId && editorMode === 'select'
                                              ? 'ring-2 ring-kai ring-offset-1 z-10'
                                              : ''
                                          } ${
                                            seat.window === 'Full'
                                              ? 'bg-white border-slate-400'
                                              : seat.window === 'Partial'
                                              ? 'bg-orange-50 border-orange-300 border-dashed'
                                              : 'bg-slate-300 border-slate-400'
                                          }`}
                                        >
                                          <span className="font-bold text-slate-800">{seat.id}</span>
                                          {seat.facing === 'Depan' ? (
                                            <ArrowUp
                                              size={9}
                                              className="opacity-60 absolute top-0.5 text-slate-700"
                                            />
                                          ) : seat.facing === 'Belakang' ? (
                                            <ArrowDown
                                              size={9}
                                              className="opacity-70 absolute bottom-0.5 text-red-500"
                                            />
                                          ) : (
                                            <HelpCircle
                                              size={9}
                                              className="opacity-90 absolute top-0.5 text-amber-500"
                                            />
                                          )}
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* PANEL KANAN: ATUR KURSI & AKSI MASSAL */}
          <div className="xl:col-span-3">
            <div className="sticky top-24 space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <h3 className="font-bold text-slate-800 mb-4 border-b pb-2 text-xs uppercase tracking-wider">
                  Atur Kursi Satuan
                </h3>

                {!selectedSeatId || !activeCar ? (
                  <div className="text-center text-slate-400 text-xs py-8 flex flex-col items-center">
                    <Box size={28} className="mb-2 opacity-30" />
                    <p>
                      {editorMode === 'paint'
                        ? 'Sedang memakai Mode Kuas Cepat. Klik langsung kursi di denah.'
                        : 'Pilih kursi atau slot kosong di denah untuk mengatur statusnya.'}
                    </p>
                  </div>
                ) : !activeCar.items[selectedSeatId] ? (
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl">
                    <div className="flex justify-between items-center mb-3">
                      <h4 className="font-bold text-slate-800 text-xl font-mono">
                        {selectedSeatId}
                      </h4>
                      <span className="text-[11px] bg-slate-200 text-slate-700 px-2 py-1 rounded font-semibold">
                        Slot Kosong
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed mb-4">
                      Posisi ini sedang dikosongkan (bolong) di denah {activeCar.name}. Cocok untuk baris dekat pintu atau area difabel.
                    </p>
                    <button
                      type="button"
                      onClick={() => removeOrRestoreSeat(selectedSeatId)}
                      className="w-full py-2 px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Plus size={14} /> Pulihkan Kursi {selectedSeatId}
                    </button>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl">
                    <div className="flex justify-between items-center mb-4">
                      <h4 className="font-bold text-slate-800 text-xl font-mono">
                        {selectedSeatId}
                      </h4>
                      <span className="text-[11px] bg-slate-200 text-slate-700 px-2 py-1 rounded font-semibold">
                        {activeCar.name}
                      </span>
                    </div>

                    <label className="block text-[11px] font-bold text-slate-500 mb-1.5">
                      Status Jendela
                    </label>
                    <div className="flex flex-col gap-1.5 mb-4">
                      {(['Full', 'Partial', 'Blank'] as WindowStatus[]).map((w) => (
                        <label key={w} className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                          <input
                            type="radio"
                            name="window"
                            checked={activeCar.items[selectedSeatId].window === w}
                            onChange={() => updateSeat('window', w)}
                            className="accent-kai"
                          />
                          {w === 'Full'
                            ? 'Jendela Full'
                            : w === 'Partial'
                            ? 'Jendela Setengah'
                            : 'Tanpa Jendela (Blank)'}
                        </label>
                      ))}
                    </div>

                    <label className="block text-[11px] font-bold text-slate-500 mb-1.5">
                      Arah Hadap
                    </label>
                    <div className="flex flex-col gap-1.5 mb-4">
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="radio"
                          name="facing"
                          checked={activeCar.items[selectedSeatId].facing === 'Depan'}
                          onChange={() => updateSeat('facing', 'Depan')}
                          className="accent-kai"
                        />
                        Menghadap Depan
                      </label>
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="radio"
                          name="facing"
                          checked={activeCar.items[selectedSeatId].facing === 'Belakang'}
                          onChange={() => updateSeat('facing', 'Belakang')}
                          className="accent-kai"
                        />
                        Menghadap Belakang
                      </label>
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer text-amber-800">
                        <input
                          type="radio"
                          name="facing"
                          checked={activeCar.items[selectedSeatId].facing === 'Belum Pasti'}
                          onChange={() => updateSeat('facing', 'Belum Pasti')}
                          className="accent-amber-500"
                        />
                        Belum Bisa Dipastikan
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeOrRestoreSeat(selectedSeatId)}
                      className="w-full py-1.5 px-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Eraser size={13} /> Hapus Kursi Ini (Kosong)
                    </button>
                  </div>
                )}
              </div>

              {activeCar && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <h3 className="font-bold text-slate-800 mb-3 border-b pb-2 text-xs uppercase tracking-wider">
                    Aksi Massal Kereta
                  </h3>

                  <div className="mb-3">
                    <label className="block text-[11px] font-bold text-slate-500 mb-1.5">
                      Terapkan ke Baris Nomor:
                    </label>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex items-center border border-slate-200 bg-slate-50 rounded-lg overflow-hidden shrink-0">
                        <button
                          type="button"
                          onClick={() => setBatchTargetRow((r) => Math.max(1, r - 1))}
                          disabled={batchTargetRow <= 1}
                          className="px-2 py-1.5 text-slate-600 hover:bg-slate-200 disabled:opacity-35 transition-colors"
                          aria-label="Kurangi nomor baris"
                        >
                          <Minus size={13} />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={activeCar.rows}
                          value={batchTargetRow}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10) || 1;
                            setBatchTargetRow(Math.min(activeCar.rows, Math.max(1, val)));
                          }}
                          className="w-10 bg-transparent py-1 text-xs font-mono font-bold text-center text-slate-900 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setBatchTargetRow((r) => Math.min(activeCar.rows, r + 1))
                          }
                          disabled={batchTargetRow >= activeCar.rows}
                          className="px-2 py-1.5 text-slate-600 hover:bg-slate-200 disabled:opacity-35 transition-colors"
                          aria-label="Tambah nomor baris"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1 flex-1">
                        <button
                          type="button"
                          onClick={() => applyBatchToCar('row', 'facing', 'Depan')}
                          className="px-2 py-1 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 rounded"
                        >
                          ↑ Depan
                        </button>
                        <button
                          type="button"
                          onClick={() => applyBatchToCar('row', 'facing', 'Belakang')}
                          className="px-2 py-1 text-[10px] font-bold bg-red-50 text-red-700 hover:bg-red-100 rounded"
                        >
                          ↓ Belakang
                        </button>
                        <button
                          type="button"
                          onClick={() => applyBatchToCar('row', 'facing', 'Belum Pasti')}
                          className="px-2 py-1 text-[10px] font-bold bg-amber-50 text-amber-800 hover:bg-amber-100 rounded"
                        >
                          ? Belum Pasti
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1.5">
                      Set Semua Kursi ({activeCar.name}):
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('all', 'facing', 'Depan')}
                        className="px-2 py-1.5 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 rounded"
                      >
                        Semua Depan
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('all', 'facing', 'Belakang')}
                        className="px-2 py-1.5 text-[10px] font-bold bg-red-50 text-red-700 hover:bg-red-100 rounded"
                      >
                        Semua Belakang
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('all', 'facing', 'Belum Pasti')}
                        className="col-span-2 px-2 py-1.5 text-[10px] font-bold bg-amber-50 text-amber-800 hover:bg-amber-100 rounded border border-amber-200"
                      >
                        Semua Belum Bisa Dipastikan
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL TEMPEL JSON */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 backdrop-blur-sm">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-sm text-slate-900">
                Tempel JSON Denah (v1 atau v2)
              </h3>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-red-500"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-4">
              <textarea
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                rows={7}
                placeholder='Tempel JSON denah lama atau baru di sini untuk diedit / dikompres...'
                className="w-full border border-slate-200 bg-slate-50 p-3 rounded-lg text-xs font-mono focus:border-kai outline-none"
              />
              <div className="flex justify-end gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleParsePastedJson}
                  className="px-4 py-2 text-xs font-bold text-white bg-kai rounded-lg hover:bg-[#d97318]"
                >
                  Muat ke Editor
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}