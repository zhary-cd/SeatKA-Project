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
  ArrowRight,
  ArrowLeftRight,
  Layers,
  Minus,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Clock,
  ArrowUpDown,
} from 'lucide-react';
import type {
  CarCensusStatus,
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
import {
  formatShortIndoDate,
  normalizeIsoDate,
  resolveCarCensusStatus,
} from '../utils/carStatus';

type BrushAction =
  | { kind: 'window'; value: WindowStatus }
  | { kind: 'facing'; value: FacingStatus }
  | { kind: 'censused'; value: boolean }
  | { kind: 'remove' }
  | { kind: 'restore' };

type CarClass = 'Ekonomi' | 'Eksekutif';

interface CarTemplateSpec {
  id: string;
  kelas: CarClass;
  label: string;
  cols: string[];
  rows: number;
  facingMode: 'split-half' | 'pso-serayu' | 'forward';
}

const CAR_TEMPLATES: CarTemplateSpec[] = [
  {
    id: 'ekonomi-pso',
    kelas: 'Ekonomi',
    label: 'Ekonomi PSO (106 Kursi · 24 Baris)',
    cols: ['E', 'D', 'C', 'B', 'A'],
    rows: 24,
    facingMode: 'pso-serayu',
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

function getPsoSerayuAllowedCols(rowNum: number): Set<string> {
  if (rowNum === 1 || rowNum === 2) return new Set(['A', 'B']);
  if (rowNum === 3 || rowNum === 22) return new Set(['A', 'B', 'D', 'E']);
  if (rowNum === 23 || rowNum === 24) return new Set(['D', 'E']);
  return new Set(['A', 'B', 'C', 'D', 'E']);
}

function buildTemplateSeats(tpl: CarTemplateSpec, reverse = false): Record<string, SeatItem> {
  const items: Record<string, SeatItem> = {};
  for (let visualIdx = 0; visualIdx < tpl.rows; visualIdx += 1) {
    const rowNum = reverse ? tpl.rows - visualIdx : visualIdx + 1;
    let facing: FacingStatus = 'Depan';
    if (tpl.facingMode === 'split-half') {
      facing = rowNum <= Math.ceil(tpl.rows / 2) ? 'Depan' : 'Belakang';
    } else if (tpl.facingMode === 'pso-serayu') {
      facing = visualIdx % 2 === 0 ? 'Belakang' : 'Depan';
    }
    const allowedCols =
      tpl.facingMode === 'pso-serayu' ? getPsoSerayuAllowedCols(rowNum) : null;
    tpl.cols.forEach((col) => {
      if (allowedCols && !allowedCols.has(col)) return;
      const id = `${rowNum}${col}`;
      items[id] = { id, window: 'Full', facing };
    });
  }
  return items;
}

function inferTemplateIdFromTipe(
  rawTipe: string,
  preferredClass?: CarClass
): string {
  const tipeLower = rawTipe.toLowerCase();
  if (preferredClass === 'Eksekutif') {
    return tipeLower.includes('ssng') ? 'eksekutif-ssng' : 'eksekutif-biru-muda';
  }
  if (preferredClass === 'Ekonomi') {
    if (tipeLower.includes('pso')) return 'ekonomi-pso';
    if (tipeLower.includes('premium')) return 'ekonomi-premium';
    if (tipeLower.includes('modifikasi') || tipeLower.includes('retrofit')) {
      return 'ekonomi-new-gen-modifikasi';
    }
    if (tipeLower.includes('ssng')) return 'ekonomi-ssng';
    return 'ekonomi-pso';
  }

  if (tipeLower.includes('pso')) return 'ekonomi-pso';
  if (tipeLower.includes('premium')) return 'ekonomi-premium';
  if (tipeLower.includes('modifikasi') || tipeLower.includes('retrofit')) {
    return 'ekonomi-new-gen-modifikasi';
  }
  if (
    (tipeLower.includes('ekonomi') || /\beko\b/.test(tipeLower)) &&
    tipeLower.includes('ssng')
  ) {
    return 'ekonomi-ssng';
  }
  if (
    tipeLower.includes('eksekutif') ||
    /\beks\b/.test(tipeLower) ||
    tipeLower.includes('ekse')
  ) {
    return tipeLower.includes('ssng') ? 'eksekutif-ssng' : 'eksekutif-biru-muda';
  }
  return 'ekonomi-pso';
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
            Masukkan PIN admin untuk membuka Editor Denah SeatKA.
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
  const [showInfoDetails, setShowInfoDetails] = useState(true);

  const [trainset, setTrainset] = useState<TrainsetItem[]>([]);
  const [includeTrainset, setIncludeTrainset] = useState(false);
  const [cars, setCars] = useState<CarLayout[]>([]);

  const [activeCarId, setActiveCarId] = useState<string>('');
  const activeCar = cars.find((c) => c.id === activeCarId) || cars[0];

  const [colsInput, setColsInput] = useState('ABCD');
  const [rowsInput, setRowsInput] = useState(20);
  const [isReverse, setIsReverse] = useState(false);
  const [showCustomGrid, setShowCustomGrid] = useState(false);
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const [editorMode, setEditorMode] = useState<'select' | 'paint'>('select');
  const [brush, setBrush] = useState<BrushAction>({ kind: 'facing', value: 'Belakang' });
  const [batchTargetRow, setBatchTargetRow] = useState<number>(1);

  const [showImportModal, setShowImportModal] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState(CAR_TEMPLATES[0].id);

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
    if (layout.nomorKa || layout.namaKa) {
      setShowInfoDetails(false);
    }
    if (layout.tipeRangkaian) {
      setSelectedTemplateId(inferTemplateIdFromTipe(layout.tipeRangkaian));
    }
  };

  const handleImportKA = (nomor: string) => {
    setSelectedKA(nomor);
    const ka = daftarKA.find((k) => k.Nomor_KA === nomor);
    if (ka) {
      const ruteStasiun = ka.Rute_Stasiun
        ? ka.Rute_Stasiun.split(',').map((s) => s.trim()).join(', ')
        : '';
      const rawTipe = ka.Tipe_Rangkaian || ka.Tipe_Kursi || '';

      setTrainMeta({
        nomorKa: ka.Nomor_KA,
        namaKa: ka.Nama_KA,
        relasi: `${ka.Kode_Keberangkatan} - ${ka.Kode_Tujuan}`,
        stations: ruteStasiun,
        balikArahDi: '',
        tipeRangkaian: rawTipe,
      });
      setShowInfoDetails(false);
      setSelectedTemplateId(inferTemplateIdFromTipe(rawTipe));
      setTrainset([]);
      setIncludeTrainset(false);
      setCars([]);
      setActiveCarId('');
      setSelectedSeatId(null);
    } else {
      setShowInfoDetails(true);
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
        showToast(`Denah KA ${targetNomor} dimuat.`);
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
      showToast(`Info KA ${ka.Nomor_KA} disinkronkan dari Sheet.`);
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
      showToast('JSON berhasil diimpor.');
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
        const colsUpper = colsArr.join('');
        const isFixedPsoCols = colsUpper === 'ABCDE' || colsUpper === 'EDCBA';
        const nextSplit =
          !isFixedPsoCols && c.splitAt && c.splitAt >= 1 && c.splitAt < colsArr.length
            ? c.splitAt
            : undefined;
        return {
          ...c,
          unmapped: undefined,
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

  const handleSeatClick = (seatId: string) => {
    if (!activeCar) return;

    if (editorMode === 'select') {
      setSelectedSeatId(seatId);
      return;
    }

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
        } else if (brush.kind === 'censused') {
          if (nextItems[seatId]) {
            nextItems[seatId] = {
              ...nextItems[seatId],
              censused: brush.value ? true : undefined,
            };
          }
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

  const addCar = (kelas: CarClass, unmapped = false) => {
    const newId = getNextCarId(cars);
    const newName = getNextClassCarName(kelas, cars, trainset);
    if (unmapped) {
      const newCar: CarLayout = {
        id: newId,
        name: newName,
        unmapped: true,
        rows: 0,
        cols: [],
        reverse: false,
        items: {},
      };
      setCars((prev) => [...prev, newCar]);
      if (includeTrainset) {
        setTrainset((prev) => [...prev, { type: 'Kursi', name: newName, carId: newId }]);
      }
      setActiveCarId(newId);
      setSelectedSeatId(null);
      showToast(`${newName} ditambahkan (belum ada sensus).`);
      return;
    }

    const tplId = inferTemplateIdFromTipe(trainMeta.tipeRangkaian, kelas);
    const tpl = CAR_TEMPLATES.find((t) => t.id === tplId);
    const defaultRows = tpl ? tpl.rows : kelas === 'Eksekutif' ? 13 : 20;
    const defaultCols = tpl ? [...tpl.cols] : ['A', 'B', 'C', 'D'];
    const newCar: CarLayout = {
      id: newId,
      name: newName,
      status: 'verified',
      rows: defaultRows,
      cols: defaultCols,
      reverse: false,
      items: tpl ? buildTemplateSeats(tpl, false) : {},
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
      const { censused: _stripCensused, ...rest } = v;
      clonedItems[k] = { ...rest };
    });
    const clonedCar: CarLayout = {
      ...activeCar,
      id: newId,
      name: newName,
      status: activeCar.unmapped ? undefined : 'estimated',
      verifiedAt: undefined,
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
    showToast(
      activeCar.unmapped
        ? `${activeCar.name} diduplikasi menjadi ${newName}.`
        : `${activeCar.name} diduplikasi menjadi ${newName} (Estimasi).`
    );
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

  const moveActiveCar = (direction: 'left' | 'right') => {
    if (!activeCar || cars.length < 2) return;
    const idx = cars.findIndex((c) => c.id === activeCar.id);
    if (idx === -1) return;
    const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= cars.length) return;
    setCars((prev) => {
      const next = [...prev];
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      return next;
    });
  };

  const sortCarsNaturally = () => {
    if (cars.length < 2) return;
    setCars((prev) =>
      [...prev].sort((a, b) =>
        a.name.localeCompare(b.name, 'id', { numeric: true, sensitivity: 'base' })
      )
    );
    showToast('Urutan tab gerbong dirapikan (1, 2, 3, ...).');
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

  const setActiveCarStatus = (nextStatus: CarCensusStatus) => {
    if (!activeCar || activeCar.unmapped) return;
    setCars((prev) =>
      prev.map((c) =>
        c.id === activeCar.id
          ? {
              ...c,
              status: nextStatus,
              verifiedAt: nextStatus === 'verified' ? c.verifiedAt : undefined,
            }
          : c
      )
    );
    showToast(
      nextStatus === 'verified'
        ? `${activeCar.name} ditandai Terverifikasi.`
        : `${activeCar.name} ditandai Estimasi / Prediksi.`
    );
  };

  const setActiveCarVerifiedAt = (nextDate: string) => {
    if (!activeCar || activeCar.unmapped) return;
    const cleanIso = normalizeIsoDate(nextDate) || undefined;
    setCars((prev) =>
      prev.map((c) =>
        c.id === activeCar.id
          ? {
              ...c,
              verifiedAt: cleanIso,
            }
          : c
      )
    );
  };

  const toggleActiveCarReverse = () => {
    if (!activeCar || activeCar.unmapped) return;
    const nextReverse = !activeCar.reverse;
    const nextCols = [...activeCar.cols].reverse();
    setCars((prev) =>
      prev.map((c) => {
        if (c.id !== activeCar.id) return c;
        const flippedItems: Record<string, SeatItem> = {};
        Object.entries(c.items).forEach(([k, seat]) => {
          flippedItems[k] = {
            ...seat,
            facing:
              seat.facing === 'Depan'
                ? 'Belakang'
                : seat.facing === 'Belakang'
                ? 'Depan'
                : 'Belum Pasti',
          };
        });
        return {
          ...c,
          reverse: nextReverse,
          cols: [...c.cols].reverse(),
          splitAt:
            typeof c.splitAt === 'number'
              ? c.cols.length - c.splitAt
              : undefined,
          items: flippedItems,
        };
      })
    );
    setColsInput(nextCols.join(''));
    setIsReverse(nextReverse);
    showToast(
      `${activeCar.name}: diputar 180° (${nextReverse ? `${activeCar.rows}–1` : `1–${activeCar.rows}`} · ${nextCols.join('')}).`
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
    showToast('Susunan rangkaian disinkronkan.');
  };

  const addNonPassenger = (type: TrainsetType, placeholderClass: CarClass = 'Eksekutif') => {
    let name = '';
    if (type === 'Loko') name = 'Lokomotif';
    if (type === 'Pembangkit') name = 'Pembangkit';
    if (type === 'Makan') name = 'Restorasi';
    if (type === 'MakanPembangkit') name = 'Restorasi & Pembangkit';
    if (type === 'Bagasi') name = 'Kargo';
    if (type === 'BelumTersedia') {
      name = getNextClassCarName(placeholderClass, cars, trainset);
    }
    setIncludeTrainset(true);
    setTrainset((prev) => {
      if (!includeTrainset && prev.length === 0 && cars.length > 0) {
        const syncedCars = cars.map((c) => ({
          type: 'Kursi' as const,
          name: c.name,
          carId: c.id,
        }));
        return [...syncedCars, { type, name }];
      }
      return [...prev, { type, name }];
    });
  };

  const convertPlaceholderToCar = (index: number) => {
    const target = trainset[index];
    if (!target || target.type !== 'BelumTersedia') return;

    const detected = detectCarClass(target.name) || 'Eksekutif';
    const currentTpl = CAR_TEMPLATES.find((t) => t.id === selectedTemplateId);
    const tplId =
      currentTpl && currentTpl.kelas === detected
        ? currentTpl.id
        : inferTemplateIdFromTipe(trainMeta.tipeRangkaian, detected);
    const tpl =
      CAR_TEMPLATES.find((t) => t.id === tplId) ||
      (detected === 'Eksekutif' ? EKSEKUTIF_TEMPLATES[0] : EKONOMI_TEMPLATES[0]);

    const newId = getNextCarId(cars);
    const cleanName = target.name.trim() || getNextClassCarName(detected, cars, trainset);
    const newCar: CarLayout = {
      id: newId,
      name: cleanName,
      status: 'verified',
      rows: tpl.rows,
      cols: [...tpl.cols],
      reverse: false,
      items: buildTemplateSeats(tpl, false),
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
    showToast(`"${cleanName}" dibuat dengan ${tpl.label}.`);
  };

  const renameTrainsetItem = (index: number, nextName: string) => {
    setTrainset((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, name: nextName } : item))
    );
  };

  const applyCarTemplate = (templateId: string, createNew = false) => {
    const tpl = CAR_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;

    if (!activeCar || createNew) {
      const newItems = buildTemplateSeats(tpl, false);
      const newId = getNextCarId(cars);
      const newName = getNextClassCarName(tpl.kelas, cars, trainset);
      const newCar: CarLayout = {
        id: newId,
        name: newName,
        status: 'verified',
        rows: tpl.rows,
        cols: [...tpl.cols],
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
      showToast(`${newName} ditambahkan (${tpl.label}).`);
      return;
    }

    const preserveReverse =
      tpl.facingMode === 'pso-serayu' && !activeCar.unmapped
        ? Boolean(activeCar.reverse)
        : false;
    const targetCols =
      tpl.facingMode === 'pso-serayu' && preserveReverse
        ? [...tpl.cols].reverse()
        : [...tpl.cols];
    const newItems = buildTemplateSeats(tpl, preserveReverse);

    setCars((prev) =>
      prev.map((c) =>
        c.id === activeCar.id
          ? {
              ...c,
              unmapped: undefined,
              status: c.unmapped ? 'verified' : c.status || 'verified',
              verifiedAt:
                c.unmapped || c.status === 'estimated'
                  ? undefined
                  : c.verifiedAt,
              rows: tpl.rows,
              cols: targetCols,
              splitAt: undefined,
              reverse: preserveReverse,
              items: newItems,
            }
          : c
      )
    );
    setColsInput(targetCols.join(''));
    setRowsInput(tpl.rows);
    setIsReverse(preserveReverse);
    setSelectedSeatId(null);
    showToast(`Template diterapkan ke ${activeCar.name}.`);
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
    showToast(`File ${trainMeta.nomorKa.trim()}.json diunduh.`);
  };

  const getTsIcon = (type: string) => {
    if (type === 'Loko') return <Train size={12} />;
    if (type === 'Makan') return <Utensils size={12} className="text-emerald-600" />;
    if (type === 'Pembangkit') return <Zap size={12} className="text-amber-600" />;
    if (type === 'MakanPembangkit') {
      return (
        <span className="inline-flex items-center gap-0.5 shrink-0">
          <Utensils size={11} className="text-emerald-600" />
          <Zap size={11} className="text-amber-600" />
        </span>
      );
    }
    if (type === 'Bagasi') return <Package size={12} className="text-sky-600" />;
    if (type === 'BelumTersedia') return <HelpCircle size={12} className="text-amber-500" />;
    return <Box size={12} className="text-kai" />;
  };

  const stationCount = useMemo(
    () =>
      trainMeta.stations
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean).length,
    [trainMeta.stations]
  );

  return (
    <div className="w-full bg-slate-50 min-h-screen pt-18 md:pt-24 pb-20 px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        {statusMessage && (
          <div className="mb-3 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-md flex items-center justify-between">
            <span>{statusMessage}</span>
            <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-white">
              <X size={14} />
            </button>
          </div>
        )}

        {/* HEADER BAR */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-4 gap-3 bg-white px-4 py-3 rounded-2xl shadow-sm border border-slate-200">
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Settings size={18} className="text-kai shrink-0" />
              <span>Editor Denah Kursi</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
              <span>
                Format v2:{' '}
                <strong className="font-mono text-slate-800">
                  {compactJsonMinified.length.toLocaleString('id-ID')} karakter
                </strong>
              </span>
              {cars.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-600 font-semibold">hemat ~{savingsPct}%</span>
                </>
              )}
              {isDevWithoutPin && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-medium">Mode Dev tanpa PIN</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canLock && (
              <button
                type="button"
                onClick={onLock}
                className="bg-red-50 text-red-700 border border-red-200 font-bold px-3 py-2 rounded-lg flex items-center gap-1.5 hover:bg-red-100 transition-colors text-xs whitespace-nowrap"
                title="Kunci kembali akses Editor"
              >
                <Lock size={14} /> Kunci
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="bg-slate-100 text-slate-700 border border-slate-200 font-bold px-3 py-2 rounded-lg flex items-center gap-1.5 hover:bg-slate-200 transition-colors text-xs whitespace-nowrap"
            >
              <FileJson size={14} /> Tempel JSON
            </button>
            <button
              type="button"
              onClick={handleDownloadJsonFile}
              className="bg-slate-900 text-white font-bold px-3.5 py-2 rounded-lg flex items-center gap-1.5 hover:bg-slate-800 transition-colors text-xs whitespace-nowrap"
              title="Simpan sebagai file statis public/denah/{nomorKa}.json"
            >
              <Download size={14} /> Download .json
            </button>
            <button
              type="button"
              onClick={handleCopyCompactJson}
              className="bg-emerald-600 text-white font-bold px-4 py-2 rounded-lg flex items-center gap-1.5 hover:bg-emerald-700 transition-colors shadow-sm text-xs whitespace-nowrap"
            >
              {isExporting ? <Check size={14} /> : <Save size={14} />}
              {isExporting ? 'Tersalin!' : 'Copy JSON Sheet'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* PANEL KIRI: PILIH KA & RANGKAIAN */}
          <div className="xl:col-span-3 space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <DownloadCloud size={15} className="text-kai" /> Pilih Kereta
                </h3>
                <button
                  type="button"
                  onClick={handleSyncMetaFromSheet}
                  disabled={syncingMeta}
                  className="text-[11px] font-bold px-2 py-1 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 inline-flex items-center gap-1 disabled:opacity-50"
                  title="Tarik ulang nama KA, tipe, relasi & rute terbaru dari Sheet"
                >
                  <RefreshCw size={11} className={syncingMeta ? 'animate-spin' : ''} />
                  {syncingMeta ? 'Sync...' : 'Sync'}
                </button>
              </div>

              <select
                value={selectedKA}
                onChange={(e) => handleImportKA(e.target.value)}
                className="w-full border border-slate-300 bg-white px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-kai outline-none"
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
                className="mt-2 w-full bg-orange-50 border border-orange-200 text-kai hover:bg-orange-100 text-xs font-bold py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw size={13} className={loadingExisting ? 'animate-spin' : ''} />
                {loadingExisting ? 'Memuat denah...' : 'Muat Denah Tersimpan'}
              </button>

              <div className="mt-3 pt-3 border-t border-slate-100">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {trainMeta.nomorKa || trainMeta.namaKa
                        ? `KA ${trainMeta.nomorKa || '—'} · ${trainMeta.namaKa || 'Tanpa Nama'}`
                        : 'Metadata Kereta'}
                    </p>
                    {(trainMeta.relasi || stationCount > 0 || trainMeta.balikArahDi) && (
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate tabular-nums">
                        {trainMeta.relasi || 'Relasi belum diisi'}
                        {stationCount > 0 ? ` · ${stationCount} stasiun` : ''}
                        {trainMeta.balikArahDi ? ` · Balik: ${trainMeta.balikArahDi}` : ''}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowInfoDetails((prev) => !prev)}
                    className="text-[11px] font-bold text-slate-600 hover:text-kai inline-flex items-center gap-0.5 shrink-0 py-0.5"
                  >
                    {showInfoDetails ? 'Tutup' : 'Edit Info'}
                    {showInfoDetails ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                </div>

                {showInfoDetails && (
                  <div className="mt-3 space-y-2 pt-2 border-t border-slate-100">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Nomor KA
                        </label>
                        <input
                          type="text"
                          value={trainMeta.nomorKa}
                          onChange={(e) => setTrainMeta({ ...trainMeta, nomorKa: e.target.value })}
                          className="w-full border border-slate-200 bg-slate-50 px-2 py-1.5 rounded text-xs font-mono focus:border-kai outline-none"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Nama KA
                        </label>
                        <input
                          type="text"
                          value={trainMeta.namaKa}
                          onChange={(e) => setTrainMeta({ ...trainMeta, namaKa: e.target.value })}
                          className="w-full border border-slate-200 bg-slate-50 px-2 py-1.5 rounded text-xs focus:border-kai outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Tipe Rangkaian
                      </label>
                      <input
                        type="text"
                        placeholder="mis. Ekonomi PSO"
                        value={trainMeta.tipeRangkaian}
                        onChange={(e) => setTrainMeta({ ...trainMeta, tipeRangkaian: e.target.value })}
                        className="w-full border border-slate-200 bg-slate-50 px-2 py-1.5 rounded text-xs focus:border-kai outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Relasi
                        </label>
                        <input
                          type="text"
                          placeholder="PSE - PWT"
                          value={trainMeta.relasi}
                          onChange={(e) => setTrainMeta({ ...trainMeta, relasi: e.target.value })}
                          className="w-full border border-slate-200 bg-slate-50 px-2 py-1.5 rounded text-xs font-mono focus:border-kai outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Balik Arah Di
                        </label>
                        <input
                          type="text"
                          placeholder="opsional (KYA)"
                          value={trainMeta.balikArahDi}
                          onChange={(e) => setTrainMeta({ ...trainMeta, balikArahDi: e.target.value })}
                          className="w-full border border-slate-200 bg-slate-50 px-2 py-1.5 rounded text-xs font-mono focus:border-kai outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Rute Stasiun (Pisah Koma)
                      </label>
                      <textarea
                        placeholder="PSE, JNG, BKS, ..."
                        value={trainMeta.stations}
                        onChange={(e) => setTrainMeta({ ...trainMeta, stations: e.target.value })}
                        className="w-full border border-slate-200 bg-slate-50 px-2 py-1.5 rounded text-xs font-mono resize-none focus:border-kai outline-none"
                        rows={2}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* SUSUNAN RANGKAIAN */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                  Susunan Rangkaian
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
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-md border transition-colors ${
                    includeTrainset
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {includeTrainset ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              {!includeTrainset ? (
                <div className="mt-2.5 space-y-2">
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Opsional — aktifkan hanya jika tahu urutan lokomotif, restorasi, atau pembangkit.
                  </p>
                  <button
                    type="button"
                    onClick={syncTrainsetFromCars}
                    className="w-full text-[11px] font-bold bg-slate-50 border border-slate-200 text-slate-700 hover:border-kai hover:text-kai py-1.5 px-2.5 rounded-lg transition-colors"
                  >
                    + Aktifkan Susunan Rangkaian
                  </button>
                </div>
              ) : (
                <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => addNonPassenger('Loko')}
                      className="text-[11px] bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 px-2 py-1 rounded font-medium inline-flex items-center gap-1"
                    >
                      <Train size={11} /> Lokomotif
                    </button>
                    <button
                      type="button"
                      onClick={() => addNonPassenger('Pembangkit')}
                      className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 px-2 py-1 rounded font-medium inline-flex items-center gap-1"
                    >
                      <Zap size={11} /> Pembangkit
                    </button>
                    <button
                      type="button"
                      onClick={() => addNonPassenger('Makan')}
                      className="text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 px-2 py-1 rounded font-medium inline-flex items-center gap-1"
                    >
                      <Utensils size={11} /> Restorasi
                    </button>
                    <button
                      type="button"
                      onClick={() => addNonPassenger('MakanPembangkit')}
                      className="text-[11px] bg-linear-to-r from-emerald-50 to-amber-50 border border-emerald-300 text-slate-800 hover:border-emerald-500 px-2 py-1 rounded font-medium inline-flex items-center gap-1"
                      title="Kereta Makan & Pembangkit dalam 1 gerbong (KMP / KMP3)"
                    >
                      <Utensils size={10} className="text-emerald-600" />
                      <Zap size={10} className="text-amber-600" />
                      <span>Restorasi + Pembangkit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addNonPassenger('Bagasi')}
                      className="text-[11px] bg-sky-50 border border-sky-200 text-sky-800 hover:bg-sky-100 px-2 py-1 rounded font-medium inline-flex items-center gap-1"
                    >
                      <Package size={11} /> Kargo
                    </button>
                    <button
                      type="button"
                      onClick={syncTrainsetFromCars}
                      className="text-[11px] bg-orange-50 border border-orange-200 text-kai hover:bg-orange-100 px-2 py-1 rounded font-bold inline-flex items-center gap-1"
                    >
                      <RefreshCw size={10} /> Sinkron
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => addNonPassenger('BelumTersedia', 'Ekonomi')}
                      className="text-[11px] bg-white border border-dashed border-orange-300 text-kai hover:bg-orange-50 px-2 py-1 rounded font-semibold inline-flex items-center gap-1"
                    >
                      <Plus size={11} /> Eko Belum Sensus
                    </button>
                    <button
                      type="button"
                      onClick={() => addNonPassenger('BelumTersedia', 'Eksekutif')}
                      className="text-[11px] bg-white border border-dashed border-blue-300 text-blue-700 hover:bg-blue-50 px-2 py-1 rounded font-semibold inline-flex items-center gap-1"
                    >
                      <Plus size={11} /> Eks Belum Sensus
                    </button>
                  </div>

                  {trainset.length === 0 ? (
                    <p className="text-center py-4 text-slate-400 text-xs italic border border-dashed border-slate-200 rounded-xl">
                      Rangkaian masih kosong.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {trainset.map((ts, i) => (
                        <div
                          key={i}
                          onClick={() => {
                            if (ts.type === 'Kursi' && ts.carId) {
                              setActiveCarId(ts.carId);
                              setSelectedSeatId(null);
                            }
                          }}
                          className={`text-xs flex items-center justify-between gap-1.5 p-2 rounded-lg border ${
                            ts.type === 'Kursi'
                              ? ts.carId === activeCar?.id
                                ? 'bg-orange-50 border-orange-300 cursor-pointer'
                                : 'bg-white border-slate-200 cursor-pointer hover:border-slate-300'
                              : ts.type === 'BelumTersedia'
                              ? 'bg-amber-50/40 border-dashed border-amber-300'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <span className="font-bold flex items-center gap-1.5 min-w-0 flex-1">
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

                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {ts.type === 'BelumTersedia' && (
                              <button
                                type="button"
                                onClick={() => convertPlaceholderToCar(i)}
                                className="px-1.5 py-0.5 text-[10px] font-bold bg-slate-900 text-white hover:bg-slate-800 rounded mr-0.5"
                                title="Ubah placeholder ini menjadi gerbong berdenah kursi"
                              >
                                Denah
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => moveTrainset(i, 'up')}
                              disabled={i === 0}
                              className="p-1 hover:bg-white rounded text-slate-500 disabled:opacity-30"
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveTrainset(i, 'down')}
                              disabled={i === trainset.length - 1}
                              className="p-1 hover:bg-white rounded text-slate-500 disabled:opacity-30"
                            >
                              <ArrowDown size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeTrainset(i)}
                              className="p-1 hover:bg-red-100 text-slate-400 hover:text-red-600 rounded"
                              title="Hapus dari urutan rangkaian"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* PANEL TENGAH: GRID KURSI */}
          <div className="xl:col-span-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              {!activeCar ? (
                <div className="min-h-96 flex flex-col items-center justify-center text-slate-500 text-center px-4 py-8">
                  <Box size={40} className="mb-3 text-slate-300" />
                  <p className="font-bold text-slate-800 text-sm">Belum ada gerbong penumpang</p>
                  <p className="text-xs text-slate-500 mt-1 mb-5 max-w-sm">
                    Buat gerbong pertama dari template sarana di bawah, atau klik Muat Denah Tersimpan di panel kiri.
                  </p>

                  <div className="w-full max-w-md flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-4">
                    <select
                      value={selectedTemplateId}
                      onChange={(e) => setSelectedTemplateId(e.target.value)}
                      className="flex-1 border border-slate-300 bg-white px-3 py-2 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:border-kai"
                    >
                      <optgroup label="Kelas Ekonomi">
                        {EKONOMI_TEMPLATES.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.label}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Kelas Eksekutif">
                        {EKSEKUTIF_TEMPLATES.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.label}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    <button
                      type="button"
                      onClick={() => applyCarTemplate(selectedTemplateId, true)}
                      className="bg-kai text-white text-xs font-bold px-4 py-2 rounded-lg hover:bg-[#d97318] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Layers size={14} /> Buat Gerbong
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => addCar('Ekonomi')}
                      className="bg-white border border-slate-200 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg hover:border-kai hover:text-kai transition-colors inline-flex items-center gap-1"
                    >
                      <Plus size={13} /> Ekonomi Cepat
                    </button>
                    <button
                      type="button"
                      onClick={() => addCar('Eksekutif')}
                      className="bg-white border border-slate-200 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg hover:border-blue-600 hover:text-blue-700 transition-colors inline-flex items-center gap-1"
                    >
                      <Plus size={13} /> Eksekutif Cepat
                    </button>
                    <button
                      type="button"
                      onClick={() => addCar('Ekonomi', true)}
                      className="bg-orange-50/70 border border-dashed border-orange-300 text-kai text-xs font-semibold px-3 py-1.5 rounded-lg hover:bg-orange-50 transition-colors inline-flex items-center gap-1"
                    >
                      <HelpCircle size={13} /> Eko Belum Sensus
                    </button>
                    <button
                      type="button"
                      onClick={() => addCar('Eksekutif', true)}
                      className="bg-blue-50/70 border border-dashed border-blue-300 text-blue-700 text-xs font-semibold px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors inline-flex items-center gap-1"
                    >
                      <HelpCircle size={13} /> Eks Belum Sensus
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* DAFTAR KERETA & KONTROL AKTIF */}
                  <div className="pb-3 mb-3 border-b border-slate-100 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-1">
                        {cars.map((c) => {
                          const isEks = detectCarClass(c.name) === 'Eksekutif';
                          const isCurrent = activeCar.id === c.id;
                          const cState = resolveCarCensusStatus(c);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setActiveCarId(c.id);
                                setSelectedSeatId(null);
                              }}
                              className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1 ${
                                isCurrent
                                  ? isEks
                                    ? 'bg-blue-600 text-white shadow-xs'
                                    : 'bg-kai text-white shadow-xs'
                                  : isEks
                                  ? `bg-blue-50/70 text-blue-700 border hover:bg-blue-100 ${
                                      c.unmapped ? 'border-dashed border-blue-300' : 'border-blue-200'
                                    }`
                                  : `bg-orange-50/70 text-kai border hover:bg-orange-100 ${
                                      c.unmapped ? 'border-dashed border-orange-300' : 'border-orange-200'
                                    }`
                              }`}
                            >
                              {c.unmapped && <HelpCircle size={11} className="shrink-0" />}
                              {!c.unmapped && cState.state === 'estimated' && (
                                <span className="text-[10px] opacity-80" title="Status Estimasi">
                                  ~
                                </span>
                              )}
                              {!c.unmapped && cState.state === 'expired' && (
                                <span title="Outdated (>30 hari)" className="inline-flex shrink-0">
                                  <Clock
                                    size={11}
                                    className={isCurrent ? 'text-amber-200' : 'text-amber-600'}
                                  />
                                </span>
                              )}
                              <span>{c.name}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => addCar('Ekonomi')}
                          className="px-2 py-1.5 text-[11px] font-bold rounded-lg bg-orange-50 text-kai border border-orange-200 hover:bg-orange-100 inline-flex items-center gap-0.5 whitespace-nowrap"
                          title="Tambah gerbong Ekonomi berdenah"
                        >
                          <Plus size={12} /> Eko
                        </button>
                        <button
                          type="button"
                          onClick={() => addCar('Eksekutif')}
                          className="px-2 py-1.5 text-[11px] font-bold rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 inline-flex items-center gap-0.5 whitespace-nowrap"
                          title="Tambah gerbong Eksekutif berdenah"
                        >
                          <Plus size={12} /> Eks
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <div className="flex items-center gap-2">
                        <span>Tambah belum sensus:</span>
                        <button
                          type="button"
                          onClick={() => addCar('Ekonomi', true)}
                          className="font-bold text-kai hover:underline inline-flex items-center gap-0.5"
                        >
                          + Eko Kosongan
                        </button>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => addCar('Eksekutif', true)}
                          className="font-bold text-blue-700 hover:underline inline-flex items-center gap-0.5"
                        >
                          + Eks Kosongan
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={activeCar.name}
                          onChange={(e) => renameActiveCar(e.target.value)}
                          className={`w-32 border px-2.5 py-1 rounded-md text-xs font-bold outline-none ${
                            detectCarClass(activeCar.name) === 'Eksekutif'
                              ? 'border-blue-200 bg-blue-50/40 text-blue-700 focus:border-blue-600'
                              : 'border-orange-200 bg-orange-50/40 text-kai focus:border-kai'
                          }`}
                          title="Nama gerbong aktif"
                        />
                        <input
                          type="text"
                          value={activeCar.nomorSeri || ''}
                          onChange={(e) => setActiveCarNomorSeri(e.target.value)}
                          placeholder="No. Seri (mis. K3 0 18 05)"
                          className="w-36 border border-slate-200 bg-slate-50 px-2.5 py-1 rounded-md text-xs font-mono text-slate-800 outline-none focus:border-kai"
                          title="Nomor seri unit gerbong ini (opsional)"
                        />
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {cars.length > 1 && (() => {
                          const activeIdx = cars.findIndex((c) => c.id === activeCar.id);
                          return (
                            <div className="inline-flex items-center border border-slate-200 bg-slate-50 rounded-md overflow-hidden">
                              <button
                                type="button"
                                onClick={() => moveActiveCar('left')}
                                disabled={activeIdx <= 0}
                                className="p-1.5 text-slate-600 hover:bg-slate-200 disabled:opacity-30 transition-colors"
                                title="Geser posisi tab gerbong ini ke kiri"
                                aria-label="Geser tab gerbong ke kiri"
                              >
                                <ArrowLeft size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveActiveCar('right')}
                                disabled={activeIdx === -1 || activeIdx >= cars.length - 1}
                                className="p-1.5 text-slate-600 hover:bg-slate-200 disabled:opacity-30 border-l border-slate-200 transition-colors"
                                title="Geser posisi tab gerbong ini ke kanan"
                                aria-label="Geser tab gerbong ke kanan"
                              >
                                <ArrowRight size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={sortCarsNaturally}
                                className="px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 border-l border-slate-200 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                                title="Urutkan otomatis semua tab gerbong berdasarkan nama & nomor"
                              >
                                <ArrowLeftRight size={11} />
                                <span>Urutkan</span>
                              </button>
                            </div>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={duplicateActiveCar}
                          className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                          title="Duplikat gerbong ini menjadi gerbong baru berstatus Estimasi"
                        >
                          <Copy size={12} /> Duplikat (Estimasi)
                        </button>
                        <button
                          type="button"
                          onClick={deleteActiveCar}
                          className="text-xs font-semibold bg-red-50 hover:bg-red-100 text-red-600 p-1.5 rounded-md"
                          title="Hapus gerbong ini"
                          aria-label="Hapus gerbong ini"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {!activeCar.unmapped &&
                      (() => {
                        const activeState = resolveCarCensusStatus(activeCar);
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="flex bg-slate-200/70 p-0.5 rounded-lg">
                                <button
                                  type="button"
                                  onClick={() => setActiveCarStatus('verified')}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                                    activeState.state === 'verified'
                                      ? 'bg-emerald-600 text-white shadow-xs'
                                      : activeState.state === 'expired'
                                      ? 'bg-amber-500 text-white shadow-xs'
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                  title="Tandai terverifikasi (atur tanggal cek secara manual di sebelahnya)"
                                >
                                  <CheckCircle2 size={11} />
                                  {activeState.state === 'expired'
                                    ? 'Outdated'
                                    : 'Terverifikasi'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActiveCarStatus('estimated')}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                                    activeState.state === 'estimated'
                                      ? 'bg-amber-500 text-white shadow-xs'
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                  title="Tandai masih prediksi/estimasi mengikuti pola gerbong lain"
                                >
                                  Estimasi
                                </button>
                              </div>

                              {activeState.state === 'estimated' ? (
                                <span className="text-[11px] text-slate-500">
                                  Prediksi · belum sensus langsung
                                </span>
                              ) : (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <input
                                    type="date"
                                    value={activeCar.verifiedAt || ''}
                                    onChange={(e) => setActiveCarVerifiedAt(e.target.value)}
                                    className="border border-slate-200 bg-white px-2 py-1 rounded-md text-[11px] font-semibold text-slate-700 outline-none focus:border-kai"
                                    title="Input manual tanggal sensus / verifikasi gerbong ini"
                                    aria-label="Tanggal verifikasi gerbong"
                                  />
                                  {activeCar.verifiedAt && (
                                    <button
                                      type="button"
                                      onClick={() => setActiveCarVerifiedAt('')}
                                      className="p-1 text-slate-400 hover:text-red-500 rounded"
                                      title="Kosongkan tanggal"
                                      aria-label="Kosongkan tanggal verifikasi"
                                    >
                                      <X size={12} />
                                    </button>
                                  )}
                                  <span
                                    className={`text-[11px] tabular-nums ${
                                      activeState.state === 'expired'
                                        ? 'text-amber-700 font-semibold'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {activeState.state === 'expired' && activeState.verifiedAt
                                      ? `${formatShortIndoDate(activeState.verifiedAt)} (${activeState.ageDays} hr · >30 hr)`
                                      : activeState.verifiedAt
                                      ? `${formatShortIndoDate(activeState.verifiedAt)}${
                                          activeState.ageDays !== null
                                            ? ` (${activeState.ageDays} hr)`
                                            : ''
                                        }`
                                      : 'Tanggal cek belum diisi'}
                                  </span>
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={toggleActiveCarReverse}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                                activeCar.reverse
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                              }`}
                              title="Putar gerbong 180° (balik urutan baris 1–N ⇄ N–1, balik kolom, dan balik arah hadap tanpa menghapus editan jendela)"
                            >
                              <ArrowUpDown size={11} />
                              {activeCar.reverse
                                ? `Urutan ${activeCar.rows}–1`
                                : `Urutan 1–${activeCar.rows}`}
                            </button>
                          </div>
                        );
                      })()}
                  </div>

                  {/* TOOLBAR RINGKAS: TEMPLATE + KUAS + KUSTOM GRID */}
                  <div className="mb-3 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={selectedTemplateId}
                        onChange={(e) => setSelectedTemplateId(e.target.value)}
                        className="flex-1 min-w-44 border border-slate-200 bg-slate-50 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-kai"
                      >
                        <optgroup label="Template Ekonomi">
                          {EKONOMI_TEMPLATES.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.label}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Template Eksekutif">
                          {EKSEKUTIF_TEMPLATES.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.label}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                      <button
                        type="button"
                        onClick={() => applyCarTemplate(selectedTemplateId, false)}
                        className="bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        Terapkan
                      </button>
                      <button
                        type="button"
                        onClick={() => applyCarTemplate(selectedTemplateId, true)}
                        className="bg-orange-50 text-kai border border-orange-200 px-2.5 py-1.5 rounded-lg text-xs font-bold hover:bg-orange-100 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                        title="Buat gerbong baru dari template yang dipilih"
                      >
                        <Plus size={12} /> Baru
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCustomGrid((prev) => !prev)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                          showCustomGrid
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                        }`}
                        title="Atur kolom atau jumlah baris secara manual"
                      >
                        <SlidersHorizontal size={12} /> Kustom
                      </button>
                    </div>

                    {showCustomGrid && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-wrap items-end gap-2">
                        <div className="flex-1 min-w-24">
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                            Kolom
                          </label>
                          <input
                            type="text"
                            value={colsInput}
                            onChange={(e) => setColsInput(e.target.value)}
                            className="w-full border border-slate-300 bg-white px-2 py-1 rounded text-xs uppercase font-mono font-bold text-center"
                            placeholder="ABCD / ABCDE"
                          />
                        </div>
                        <div className="w-16">
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                            Baris
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={rowsInput}
                            onChange={(e) => setRowsInput(parseInt(e.target.value, 10) || 1)}
                            className="w-full border border-slate-300 bg-white px-2 py-1 rounded text-xs font-mono font-bold text-center tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                            Urutan
                          </label>
                          <div className="flex bg-slate-200 p-0.5 rounded">
                            <button
                              type="button"
                              onClick={() => setIsReverse(false)}
                              className={`px-2 py-1 text-[11px] font-bold rounded ${
                                !isReverse ? 'bg-white shadow-xs text-slate-800' : 'text-slate-500'
                              }`}
                            >
                              1-N
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsReverse(true)}
                              className={`px-2 py-1 text-[11px] font-bold rounded ${
                                isReverse ? 'bg-white shadow-xs text-slate-800' : 'text-slate-500'
                              }`}
                            >
                              N-1
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            generateSeats(activeCar.id, colsInput, rowsInput, isReverse)
                          }
                          className="bg-slate-800 text-white px-3 py-1.5 rounded text-xs font-bold inline-flex items-center gap-1 hover:bg-slate-700 whitespace-nowrap"
                        >
                          <RefreshCw size={12} /> Generate
                        </button>
                      </div>
                    )}

                    {!activeCar.unmapped && (
                      <>
                        {/* MODE EDIT & KUAS */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1.5">
                            <Paintbrush size={13} className="text-kai" />
                            <span className="text-xs font-bold text-slate-700">Mode Klik:</span>
                          </div>
                          <div className="flex bg-slate-100 border border-slate-200 p-0.5 rounded-lg">
                            <button
                              type="button"
                              onClick={() => setEditorMode('select')}
                              className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                                editorMode === 'select'
                                  ? 'bg-white text-slate-900 shadow-xs'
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
                                  ? 'bg-kai text-white shadow-xs'
                                  : 'text-slate-500 hover:text-slate-800'
                              }`}
                            >
                              Kuas Cepat
                            </button>
                          </div>
                        </div>

                        {editorMode === 'paint' && (
                          <div className="flex flex-wrap gap-1.5 bg-orange-50/70 border border-orange-200 rounded-xl p-2">
                            {(
                              [
                                { label: 'Jendela Full', action: { kind: 'window', value: 'Full' } },
                                { label: 'Setengah', action: { kind: 'window', value: 'Partial' } },
                                { label: 'Blank', action: { kind: 'window', value: 'Blank' } },
                                { label: '? Jendela Pasti', action: { kind: 'window', value: 'Belum Pasti' } },
                                { label: '↑ Depan', action: { kind: 'facing', value: 'Depan' } },
                                { label: '↓ Belakang', action: { kind: 'facing', value: 'Belakang' } },
                                { label: '? Arah Pasti', action: { kind: 'facing', value: 'Belum Pasti' } },
                                { label: '✓ Tanda Sensus', action: { kind: 'censused', value: true } },
                                { label: 'Hapus Tanda Sensus', action: { kind: 'censused', value: false } },
                                { label: 'Hapus', action: { kind: 'remove' } },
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
                      </>
                    )}
                  </div>

                  {/* DENAH KURSI INTERAKTIF */}
                  {activeCar.unmapped ? (
                    <div className="bg-amber-50/50 border-2 border-dashed border-amber-300 rounded-2xl p-8 text-center min-h-72 flex flex-col items-center justify-center">
                      <HelpCircle size={32} className="text-amber-500 mb-2.5" />
                      <h3 className="text-sm font-extrabold text-slate-900 mb-1">
                        {activeCar.name} · Belum Ada Sensus
                      </h3>
                      <p className="text-xs text-slate-600 max-w-sm leading-relaxed mb-4">
                        Gerbong ini akan tampil di halaman SeatMap sebagai kelas yang belum disensus (tanpa perlu mengaktifkan Susunan Rangkaian). Pilih template lalu klik <strong>Terapkan</strong> jika siap mengisi denah kursinya.
                      </p>
                      <button
                        type="button"
                        onClick={() => applyCarTemplate(selectedTemplateId, false)}
                        className="bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
                      >
                        <Layers size={13} /> Isi Denah dari Template
                      </button>
                    </div>
                  ) : (
                  <div className="bg-slate-100 border-2 border-slate-300 rounded-2xl p-3.5 overflow-x-auto flex justify-center min-h-72">
                    {(() => {
                      const cols = activeCar.cols?.length
                        ? activeCar.cols
                        : ['A', 'B', 'C', 'D'];
                      const splitIdx = getAisleSplitIndex(cols, activeCar.splitAt);

                      return (
                        <div className="flex flex-col gap-1.5">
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
                                <span className="w-5 text-[10px] font-mono font-bold text-slate-400 text-right tabular-nums">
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
                                            title={`Slot kosong ${seatId}`}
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
                                              : seat.window === 'Belum Pasti'
                                              ? 'bg-amber-50 border-amber-400 border-dotted'
                                              : 'bg-slate-300 border-slate-400'
                                          }`}
                                        >
                                          <span className="font-bold text-slate-800">{seat.id}</span>
                                          {seat.censused && (
                                            <span
                                              className="w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white absolute top-1 left-1"
                                              title="Kursi pernah diduduki pen-sensus yang disetujui"
                                              aria-hidden="true"
                                            />
                                          )}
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
                                          {seat.window === 'Belum Pasti' && (
                                            <span
                                              className="absolute top-0.5 right-0.5 text-[8px] font-extrabold text-amber-700 leading-none"
                                              aria-hidden="true"
                                            >
                                              ?
                                            </span>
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
                  )}
                </>
              )}
            </div>
          </div>

          {/* PANEL KANAN: KURSI SATUAN & AKSI MASSAL (TERPADU) */}
          <div className="xl:col-span-3">
            <div className="sticky top-24 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                    Kursi Satuan
                  </h3>
                  {selectedSeatId && activeCar && (
                    <span className="text-xs font-mono font-bold text-slate-700">
                      {selectedSeatId} ·{' '}
                      <span
                        className={
                          detectCarClass(activeCar.name) === 'Eksekutif'
                            ? 'text-blue-600'
                            : 'text-kai'
                        }
                      >
                        {activeCar.name}
                      </span>
                    </span>
                  )}
                </div>

                {!activeCar ? (
                  <p className="text-center text-slate-400 text-xs py-5 px-2 border border-dashed border-slate-200 rounded-xl">
                    Pilih atau buat gerbong terlebih dahulu.
                  </p>
                ) : activeCar.unmapped ? (
                  <p className="text-center text-amber-700 bg-amber-50/60 text-xs py-5 px-3 border border-dashed border-amber-300 rounded-xl">
                    Gerbong ini ditandai Belum Ada Sensus.
                  </p>
                ) : !selectedSeatId ? (
                  <p className="text-center text-slate-400 text-xs py-5 px-2 border border-dashed border-slate-200 rounded-xl">
                    {editorMode === 'paint'
                      ? 'Mode Kuas Cepat aktif — langsung klik kursi di denah.'
                      : 'Klik kursi atau slot kosong di denah untuk ubah statusnya.'}
                  </p>
                ) : !activeCar.items[selectedSeatId] ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Slot <strong className="text-slate-800">{selectedSeatId}</strong> dikosongkan pada {activeCar.name}.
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
                  <div className="space-y-3">
                    <div>
                      <span className="block text-[11px] font-bold text-slate-500 mb-1.5">
                        Status Jendela
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { val: 'Full', label: 'Full' },
                            { val: 'Partial', label: 'Setengah' },
                            { val: 'Blank', label: 'Blank' },
                            { val: 'Belum Pasti', label: '? Belum Pasti' },
                          ] as { val: WindowStatus; label: string }[]
                        ).map((opt) => {
                          const isSelected = activeCar.items[selectedSeatId].window === opt.val;
                          return (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => updateSeat('window', opt.val)}
                              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                                isSelected
                                  ? opt.val === 'Belum Pasti'
                                    ? 'bg-amber-500 text-white border-amber-500'
                                    : 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold text-slate-500 mb-1.5">
                        Arah Hadap
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { val: 'Depan', label: '↑ Depan' },
                            { val: 'Belakang', label: '↓ Blkng' },
                            { val: 'Belum Pasti', label: '? Pasti' },
                          ] as { val: FacingStatus; label: string }[]
                        ).map((opt) => {
                          const isSelected = activeCar.items[selectedSeatId].facing === opt.val;
                          return (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => updateSeat('facing', opt.val)}
                              className={`py-1.5 px-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                                isSelected
                                  ? opt.val === 'Belakang'
                                    ? 'bg-red-600 text-white border-red-600'
                                    : opt.val === 'Belum Pasti'
                                    ? 'bg-amber-500 text-white border-amber-500'
                                    : 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold text-slate-500 mb-1.5">
                        Penanda Sensus Lapangan
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSeat(
                            'censused',
                            activeCar.items[selectedSeatId].censused ? undefined : true
                          )
                        }
                        className={`w-full py-2 px-3 rounded-lg text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 ${
                          activeCar.items[selectedSeatId].censused
                            ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                            : 'bg-emerald-50/60 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        <CheckCircle2 size={14} />
                        {activeCar.items[selectedSeatId].censused
                          ? 'Pernah Disensus (Aktif)'
                          : 'Tandai Pernah Disensus'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeOrRestoreSeat(selectedSeatId)}
                      className="w-full py-1.5 px-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Eraser size={13} /> Hapus Kursi {selectedSeatId}
                    </button>
                  </div>
                )}
              </div>

              {activeCar && !activeCar.unmapped && (
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                    Aksi Massal (
                    <span
                      className={
                        detectCarClass(activeCar.name) === 'Eksekutif'
                          ? 'text-blue-600'
                          : 'text-kai'
                      }
                    >
                      {activeCar.name}
                    </span>
                    )
                  </h3>

                  <div>
                    <span className="block text-[11px] font-bold text-slate-500 mb-1.5">
                      Arah per Baris
                    </span>
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center border border-slate-200 bg-slate-50 rounded-lg overflow-hidden shrink-0">
                        <button
                          type="button"
                          onClick={() => setBatchTargetRow((r) => Math.max(1, r - 1))}
                          disabled={batchTargetRow <= 1}
                          className="px-2 py-1.5 text-slate-600 hover:bg-slate-200 disabled:opacity-35"
                          aria-label="Kurangi nomor baris"
                        >
                          <Minus size={12} />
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
                          className="w-9 bg-transparent py-1 text-xs font-mono font-bold text-center text-slate-900 outline-none tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setBatchTargetRow((r) => Math.min(activeCar.rows, r + 1))
                          }
                          disabled={batchTargetRow >= activeCar.rows}
                          className="px-2 py-1.5 text-slate-600 hover:bg-slate-200 disabled:opacity-35"
                          aria-label="Tambah nomor baris"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('row', 'facing', 'Depan')}
                        className="flex-1 py-1.5 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 rounded-md"
                      >
                        ↑ Dpn
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('row', 'facing', 'Belakang')}
                        className="flex-1 py-1.5 text-[11px] font-bold bg-red-50 text-red-700 hover:bg-red-100 rounded-md"
                      >
                        ↓ Blk
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('row', 'facing', 'Belum Pasti')}
                        className="px-2 py-1.5 text-[11px] font-bold bg-amber-50 text-amber-800 hover:bg-amber-100 rounded-md"
                        title="Tandai arah baris belum pasti"
                      >
                        ?
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="block text-[11px] font-bold text-slate-500 mb-1.5">
                      Seluruh Gerbong (Arah Hadap)
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('all', 'facing', 'Depan')}
                        className="py-1.5 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 rounded-md"
                      >
                        Semua Depan
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('all', 'facing', 'Belakang')}
                        className="py-1.5 text-[11px] font-bold bg-red-50 text-red-700 hover:bg-red-100 rounded-md"
                      >
                        Belakang
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('all', 'facing', 'Belum Pasti')}
                        className="py-1.5 text-[11px] font-bold bg-amber-50 text-amber-800 hover:bg-amber-100 rounded-md"
                      >
                        Belum Pasti
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="block text-[11px] font-bold text-slate-500 mb-1.5">
                      Seluruh Gerbong (Jendela)
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('all', 'window', 'Full')}
                        className="py-1.5 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 rounded-md"
                      >
                        Full
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('all', 'window', 'Partial')}
                        className="py-1.5 text-[11px] font-bold bg-orange-50 text-kai hover:bg-orange-100 rounded-md"
                      >
                        1/2
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('all', 'window', 'Blank')}
                        className="py-1.5 text-[11px] font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 rounded-md"
                      >
                        Blank
                      </button>
                      <button
                        type="button"
                        onClick={() => applyBatchToCar('all', 'window', 'Belum Pasti')}
                        className="py-1.5 text-[11px] font-bold bg-amber-50 text-amber-800 hover:bg-amber-100 rounded-md"
                        title="Tandai semua jendela belum pasti"
                      >
                        ? Pasti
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