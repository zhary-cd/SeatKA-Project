import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Info,
  ArrowUp,
  ArrowDown,
  Map,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Navigation,
  X,
  CheckCircle2,
  Clock,
  Star,
  Zap,
  Utensils,
  Package,
  HelpCircle,
  ArrowRight,
  AlertCircle,
  Loader2,
  RotateCw,
  AtSign,
  CalendarDays,
  Camera,
} from 'lucide-react';
import {
  fetchDenahByNomor,
  fetchSensusData,
  fetchUpdateLogData,
  normalizeSensusStatus,
  parseTipeRangkaianList,
  parseNomorKaList,
  formatCarLabel,
  isAlwaysForwardClass,
  SEATKA_REFRESH_EVENT,
} from '../sheets';
import type { SensusData, UpdateLogData } from '../sheets';
import { formatKelasRingkas, isEksekutifClass, getAisleSplitIndex } from '../data';
import type { SeatItem, TrainLayout, TrainsetItem } from '../types';
import { getFavorites, isTrainFavorite, toggleTrainFavorite } from '../utils/favorites';
import type { FavoriteTrain } from '../utils/favorites';
import {
  SensusDetailModal,
  parsePhotoEvidenceList,
} from '../components/SensusDetailModal';
import {
  formatShortIndoDate,
  resolveCarCensusStatus,
} from '../utils/carStatus';

function getSeatSideLabel(seatId: string, displayCols: string[]): string {
  const col = seatId.replace(/[0-9]/g, '').toUpperCase();
  if (!col || displayCols.length === 0) return `Kolom ${col || '-'}`;
  const idx = displayCols.indexOf(col);
  if (idx === 0) return `Kolom ${col} · Sisi Kiri (Jendela)`;
  if (idx === displayCols.length - 1) return `Kolom ${col} · Sisi Kanan (Jendela)`;
  return `Kolom ${col} · Dekat Lorong`;
}

function isCarRevolving(carName: string, tipeRangkaian?: string): boolean {
  const carLow = carName.toLowerCase();
  if (/\b(luxury|panoramic|compartment|priority|suite)\b/.test(carLow)) {
    return true;
  }

  const kelasList = parseTipeRangkaianList(tipeRangkaian);

  if (/\b(eks|ekse|eksekutif|k1)\b/.test(carLow)) {
    const matchedEks = kelasList.find((k) =>
      /\b(eks|ekse|eksekutif|k1)\b/i.test(k)
    );
    return isAlwaysForwardClass(matchedEks || carName);
  }

  if (/\b(eko|ekonomi|k3|pso|premium)\b/.test(carLow)) {
    const matchedEko = kelasList.find((k) =>
      /\b(eko|ekonomi|k3|pso|premium)\b/i.test(k)
    );
    return isAlwaysForwardClass(matchedEko || carName);
  }

  if (kelasList.length === 1) {
    return isAlwaysForwardClass(kelasList[0]);
  }
  return false;
}

function getEffectiveFacing(
  facing: SeatItem['facing'],
  isReversedOrientation: boolean,
  revolving: boolean
): SeatItem['facing'] {
  if (facing === 'Belum Pasti') return 'Belum Pasti';
  if (!isReversedOrientation) return facing;
  if (revolving) return 'Depan';
  return facing === 'Depan' ? 'Belakang' : 'Depan';
}

function doesSensusMatchCar(
  sensusGerbong: string,
  carName: string,
  carIndex: number
): boolean {
  const g = sensusGerbong.trim().toLowerCase();
  const c = carName.trim().toLowerCase();
  if (!g || !c) return false;
  if (g === c) return true;
  const gNumMatch = g.match(/\d+/);
  const cNumMatch = c.match(/\d+/);
  if (/^\d+$/.test(g)) {
    return cNumMatch ? cNumMatch[0] === g : Number(g) === carIndex + 1;
  }
  if (gNumMatch && cNumMatch && gNumMatch[0] === cNumMatch[0]) {
    const gClass = g.includes('eks') ? 'eks' : g.includes('eko') ? 'eko' : '';
    const cClass = c.includes('eks') ? 'eks' : c.includes('eko') ? 'eko' : '';
    if (!gClass || !cClass || gClass === cClass) return true;
  }
  return false;
}

function getDisplayedTrainset(
  trainset: TrainsetItem[],
  isReversed: boolean
): TrainsetItem[] {
  if (!isReversed || trainset.length <= 1) return trainset;

  let leadingLocoCount = 0;
  while (
    leadingLocoCount < trainset.length &&
    trainset[leadingLocoCount].type === 'Loko'
  ) {
    leadingLocoCount += 1;
  }
  if (leadingLocoCount > 0 && leadingLocoCount < trainset.length) {
    return [
      ...trainset.slice(0, leadingLocoCount),
      ...trainset.slice(leadingLocoCount).reverse(),
    ];
  }

  let trailingLocoStart = trainset.length;
  while (
    trailingLocoStart > 0 &&
    trainset[trailingLocoStart - 1].type === 'Loko'
  ) {
    trailingLocoStart -= 1;
  }
  if (trailingLocoStart > 0 && trailingLocoStart < trainset.length) {
    return [
      ...trainset.slice(0, trailingLocoStart).reverse(),
      ...trainset.slice(trailingLocoStart),
    ];
  }

  return [...trainset].reverse();
}

function getTrainsetDisplayLabel(ts: TrainsetItem): string {
  const rawName = (ts.name || '').trim();
  const rawNameLow = rawName.toLowerCase();
  if (ts.type === 'Loko' && (!rawName || rawNameLow === 'loko')) {
    return 'Lokomotif';
  }
  if (ts.type === 'Bagasi' && (!rawName || rawNameLow === 'bagasi')) {
    return 'Kargo';
  }
  if (
    ts.type === 'Makan' &&
    (!rawName || rawNameLow === 'kereta makan' || rawNameLow === 'makan')
  ) {
    return 'Restorasi';
  }
  if (
    ts.type === 'MakanPembangkit' &&
    (!rawName ||
      rawNameLow === 'kmp' ||
      rawNameLow === 'kmp3' ||
      rawNameLow === 'makan pembangkit' ||
      rawNameLow === 'restorasi pembangkit' ||
      rawNameLow === 'restorasi + pembangkit')
  ) {
    return 'Restorasi & Pembangkit';
  }
  return rawName;
}

export default function SeatMap() {
  const { nomorKa } = useParams();

  const [trainData, setTrainData] = useState<TrainLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCarIndex, setActiveCarIndex] = useState(0);
  const [isReversedOrientation, setIsReversedOrientation] = useState(false);
  const [selectedSeat, setSelectedSeat] = useState<SeatItem | null>(null);
  const [selectedSensusReport, setSelectedSensusReport] = useState<SensusData | null>(null);
  const [unmappedNoticeCar, setUnmappedNoticeCar] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<FavoriteTrain[]>(() => getFavorites());

  const [sensusHistory, setSensusHistory] = useState<SensusData[]>([]);
  const [updateHistory, setUpdateHistory] = useState<UpdateLogData[]>([]);
  const [showTrainsetLegend, setShowTrainsetLegend] = useState(false);
  const [showSeatLegend, setShowSeatLegend] = useState(false);

  useEffect(() => {
    let active = true;
    const loadData = async (force = false) => {
      if (!nomorKa) return;
      setLoading(true);
      if (!force) {
        setActiveCarIndex(0);
        setIsReversedOrientation(false);
        setSelectedSeat(null);
        setSelectedSensusReport(null);
        setUnmappedNoticeCar(null);
      }

      try {
        const denah = await fetchDenahByNomor(nomorKa, { forceRefresh: force });
        if (!active) return;
        setTrainData(denah);

        if (denah) {
          const [allSensus, allUpdates] = await Promise.all([
            fetchSensusData(force),
            fetchUpdateLogData(force),
          ]);
          if (!active) return;

          const cleanNomor = String(nomorKa).trim();
          const cleanNama = denah.namaKa.toLowerCase().replace(/^ka\s+/, '').trim();

          setSensusHistory(
            allSensus.filter((s) => {
              if (normalizeSensusStatus(s.Status_Review) !== 'Disetujui') return false;
              const sensusNomor = String(s.Nomor_Perjalanan || '')
                .replace(/^ka\s*/i, '')
                .trim();
              if (sensusNomor) {
                return sensusNomor === cleanNomor;
              }
              return cleanNama
                ? s.Nama_Kereta.toLowerCase().replace(/^ka\s+/, '').trim() === cleanNama
                : false;
            })
          );

          setUpdateHistory(
            allUpdates.filter((u) => {
              const nomorList = parseNomorKaList(u.Nomor_KA);
              return nomorList.includes(cleanNomor);
            })
          );
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData(false);
    const onRefresh = () => loadData(true);
    window.addEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    return () => {
      active = false;
      window.removeEventListener(SEATKA_REFRESH_EVENT, onRefresh);
    };
  }, [nomorKa]);

  const activeCar = trainData?.cars[activeCarIndex];
  const activeCarCols = useMemo(() => {
    if (!activeCar) return ['A', 'B', 'C', 'D'];
    return activeCar.cols?.length ? activeCar.cols : ['A', 'B', 'C', 'D'];
  }, [activeCar]);

  const activeCarSerials = useMemo(() => {
    if (!activeCar) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    const pushSerial = (val?: string) => {
      const cleaned = String(val || '').trim();
      if (!cleaned || cleaned === '-') return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(cleaned);
      }
    };
    pushSerial(activeCar.nomorSeri);
    sensusHistory.forEach((s) => {
      if (s.Nomor_Seri && doesSensusMatchCar(s.Gerbong || '', activeCar.name, activeCarIndex)) {
        pushSerial(s.Nomor_Seri);
      }
    });
    return list;
  }, [activeCar, activeCarIndex, sensusHistory]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <Loader2 className="animate-spin text-kai mb-3" size={32} />
        <p className="font-semibold text-sm text-slate-500">Memuat denah kursi...</p>
      </div>
    );
  }

  if (!trainData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 py-20 text-center">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-200 text-kai flex items-center justify-center mx-auto mb-4">
            <Map size={22} />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">
            Denah Belum Tersedia
          </h1>
          <p className="text-slate-500 mb-4 text-sm leading-relaxed">
            Belum ada data sensus dan pemetaan denah untuk KA {nomorKa}. Kalau kamu baru atau akan naik kereta ini, bantu kami memetakannya lewat menu Sensus.
          </p>
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-3 mb-6 flex items-start gap-2.5 text-left">
            <Clock size={15} className="text-slate-400 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 leading-relaxed">
              Silakan kembali lagi di lain waktu dan nantikan informasi pembaruan denah berikutnya.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Link
              to="/sensus"
              className="inline-flex items-center gap-2 bg-kai text-white font-bold px-5 py-2.5 rounded-lg hover:bg-[#d97318] transition-colors text-sm shadow-sm"
            >
              Kirim Sensus <ArrowRight size={15} />
            </Link>
            <Link
              to="/search"
              className="text-slate-700 font-bold bg-white border border-slate-200 px-5 py-2.5 rounded-lg hover:bg-slate-100 transition-colors text-sm shadow-sm"
            >
              Kembali ke Pencarian
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const trainsetList = trainData.trainset || [];
  const hasTrainset = trainsetList.length > 0;
  const kelasList = parseTipeRangkaianList(trainData.tipeRangkaian);
  const isFavorited = isTrainFavorite(favorites, trainData.nomorKa);

  const relasiParts = trainData.relasi
    ? trainData.relasi
        .split(/\s*[-–→]\s*/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const firstStation = trainData.stations[0] || relasiParts[0] || '';
  const lastStation =
    trainData.stations[trainData.stations.length - 1] ||
    relasiParts[relasiParts.length - 1] ||
    '';
  const balikArahStation = (trainData.balikArahDi || '').trim();
  const effectiveReversed = Boolean(balikArahStation) && isReversedOrientation;
  const normalTargetStation = balikArahStation || lastStation;
  const reversedTargetStation = balikArahStation
    ? lastStation || balikArahStation
    : lastStation || firstStation;
  const activeTargetStation = effectiveReversed
    ? reversedTargetStation
    : normalTargetStation;

  const activeCarRevolving = activeCar
    ? isCarRevolving(activeCar.name, trainData.tipeRangkaian)
    : false;
  const isActiveCarEks = activeCar ? isEksekutifClass(activeCar.name) : false;
  const activeCarCensusStatus = activeCar
    ? resolveCarCensusStatus(activeCar)
    : null;
  const censusedSeatsCount =
    activeCar && !activeCar.unmapped
      ? Object.values(activeCar.items).filter((s) => s.censused).length
      : 0;

  const getSeatStyle = (seat: SeatItem, isSelected: boolean) => {
    const borderColor = isSelected ? 'border-slate-900' : '';
    if (seat.window === 'Full') {
      return `bg-white border-2 ${borderColor || 'border-kai'} text-slate-900 hover:bg-orange-50/40`;
    }
    if (seat.window === 'Partial') {
      return `bg-orange-50/30 border-2 ${borderColor || 'border-orange-300'} border-dashed text-slate-700 hover:bg-orange-50/60`;
    }
    if (seat.window === 'Belum Pasti') {
      return `bg-amber-50/60 border-2 ${borderColor || 'border-amber-400'} border-dotted text-amber-900 hover:bg-amber-100/60`;
    }
    return `bg-slate-100 border-2 ${borderColor || 'border-slate-300'} text-slate-400 hover:bg-slate-200/70`;
  };

  const renderFacingIcon = (facing: SeatItem['facing']) => {
    const effective = getEffectiveFacing(
      facing,
      effectiveReversed,
      activeCarRevolving
    );
    if (effective === 'Depan') {
      return <ArrowUp size={9} className="opacity-65 absolute top-0.5 text-slate-700" />;
    }
    if (effective === 'Belakang') {
      return <ArrowDown size={9} className="opacity-75 absolute bottom-0.5 text-red-500" />;
    }
    return <HelpCircle size={9} className="opacity-85 absolute top-0.5 text-amber-500" />;
  };

  const displayedTrainset = getDisplayedTrainset(trainsetList, effectiveReversed);
  const firstNonLokoCar = displayedTrainset.find((ts) => ts.type !== 'Loko');
  const lastNonLokoCar = [...displayedTrainset]
    .reverse()
    .find((ts) => ts.type !== 'Loko');
  const hasLeadingLoko = displayedTrainset[0]?.type === 'Loko';

  const renderTrainsetUI = () => {
    return displayedTrainset.map((ts, idx) => {
      const mappedCarIdx = ts.carId
        ? trainData.cars.findIndex((c) => c.id === ts.carId)
        : -1;
      const mappedCar = mappedCarIdx !== -1 ? trainData.cars[mappedCarIdx] : null;
      const mappedCarStatus = mappedCar ? resolveCarCensusStatus(mappedCar) : null;
      const isMappedPassenger = ts.type === 'Kursi' && Boolean(mappedCar) && !mappedCar?.unmapped;
      const isEstimatedOrExpired =
        mappedCarStatus?.state === 'estimated' || mappedCarStatus?.state === 'expired';
      const isUnmappedPassenger =
        ts.type === 'BelumTersedia' || !mappedCar || Boolean(mappedCar?.unmapped);
      const isActive = ts.type === 'Kursi' && Boolean(mappedCar) && ts.carId === activeCar?.id;

      const isCarEks = isEksekutifClass(ts.name);
      const isTrailingLoko =
        ts.type === 'Loko' && idx === displayedTrainset.length - 1 && !hasLeadingLoko;
      let carBox;

      if (ts.type === 'Loko') {
        carBox = (
          <div
            className="w-16 h-9 bg-slate-800 flex items-center justify-center shadow-sm"
            style={{
              clipPath: isTrailingLoko
                ? 'polygon(0 0, 78% 0, 100% 50%, 78% 100%, 0 100%)'
                : 'polygon(22% 0, 100% 0, 100% 100%, 22% 100%, 0 50%)',
            }}
          />
        );
      } else if (ts.type === 'Pembangkit') {
        carBox = (
          <div className="w-16 h-9 rounded-md border-2 border-amber-400 bg-amber-50 text-amber-700 flex items-center justify-center shadow-sm">
            <Zap size={16} className="text-amber-600" />
          </div>
        );
      } else if (ts.type === 'Makan') {
        carBox = (
          <div className="w-16 h-9 rounded-md border-2 border-emerald-400 bg-emerald-50 text-emerald-700 flex items-center justify-center shadow-sm">
            <Utensils size={16} className="text-emerald-600" />
          </div>
        );
      } else if (ts.type === 'MakanPembangkit') {
        carBox = (
          <div
            className="w-16 h-9 rounded-md border-2 border-emerald-500 overflow-hidden flex items-stretch shadow-sm bg-white"
            title={`${ts.name} — Kereta Makan & Pembangkit (KMP)`}
          >
            <div className="flex-1 bg-emerald-50 flex items-center justify-center border-r border-slate-200/80">
              <Utensils size={13} className="text-emerald-600" />
            </div>
            <div className="flex-1 bg-amber-50 flex items-center justify-center">
              <Zap size={13} className="text-amber-600" />
            </div>
          </div>
        );
      } else if (ts.type === 'Bagasi') {
        carBox = (
          <div className="w-16 h-9 rounded-md border-2 border-sky-400 bg-sky-50 text-sky-700 flex items-center justify-center shadow-sm">
            <Package size={16} className="text-sky-600" />
          </div>
        );
      } else if (isUnmappedPassenger) {
        const isSelectedNotice = !mappedCar && unmappedNoticeCar === ts.name;
        carBox = (
          <button
            type="button"
            onClick={() => {
              if (mappedCarIdx !== -1) {
                setActiveCarIndex(mappedCarIdx);
                setSelectedSeat(null);
                setUnmappedNoticeCar(null);
              } else {
                setUnmappedNoticeCar(isSelectedNotice ? null : ts.name);
              }
            }}
            className={`w-16 h-9 rounded-md border-2 border-dashed flex items-center justify-center transition-colors cursor-pointer ${
              isActive || isSelectedNotice
                ? isCarEks
                  ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-200'
                  : 'border-kai bg-orange-50 text-kai ring-2 ring-orange-200'
                : isCarEks
                ? 'border-blue-300 bg-blue-50/50 text-blue-500 hover:border-blue-500 hover:text-blue-700'
                : 'border-orange-300 bg-orange-50/50 text-orange-500 hover:border-kai hover:text-kai'
            }`}
            title={`${ts.name} — Belum ada sensus`}
          >
            <HelpCircle size={14} />
          </button>
        );
      } else {
        carBox = (
          <button
            type="button"
            onClick={() => {
              if (mappedCarIdx !== -1) {
                setActiveCarIndex(mappedCarIdx);
                setSelectedSeat(null);
                setUnmappedNoticeCar(null);
              }
            }}
            title={
              mappedCarStatus?.state === 'estimated'
                ? `${ts.name} — Estimasi (belum disensus langsung)`
                : mappedCarStatus?.state === 'expired'
                ? `${ts.name} — Data > 30 hari (butuh konfirmasi ulang)`
                : `${ts.name} — Terverifikasi sensus`
            }
            className={`relative w-16 h-9 rounded-md border-2 flex items-center justify-center transition-all cursor-pointer ${
              isEstimatedOrExpired ? 'border-dashed' : ''
            } ${
              isActive
                ? isCarEks
                  ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-200'
                  : 'border-kai bg-orange-50 ring-2 ring-orange-200'
                : isCarEks
                ? 'border-blue-300 bg-white hover:border-blue-600'
                : 'border-orange-300 bg-white hover:border-kai'
            }`}
          >
            {isEstimatedOrExpired && (
              <span
                className="w-2 h-2 rounded-full bg-amber-400 ring-1 ring-white absolute -top-1 -right-1"
                aria-hidden="true"
              />
            )}
            <div className="flex gap-0.5">
              <div className="w-2 h-4 rounded-sm bg-slate-200"></div>
              <div
                className={`w-2.5 h-4 rounded-sm ${
                  isActive
                    ? isCarEks
                      ? 'bg-blue-600'
                      : 'bg-kai'
                    : isCarEks
                    ? 'bg-blue-200'
                    : 'bg-orange-200'
                }`}
              ></div>
              <div className="w-2 h-4 rounded-sm bg-slate-200"></div>
            </div>
          </button>
        );
      }

      const displayName = getTrainsetDisplayLabel(ts);

      return (
        <div key={idx} className="flex items-start shrink-0">
          <div className="flex flex-col items-center">
            {carBox}
            <span
              className={`mt-1.5 text-[10px] font-bold text-slate-900 text-center leading-tight ${
                ts.type === 'MakanPembangkit' ? 'max-w-20 whitespace-normal' : 'whitespace-nowrap'
              }`}
            >
              {displayName}
            </span>
          </div>
          {idx !== displayedTrainset.length - 1 && (
            <div className="w-2.5 h-1 bg-slate-300 mx-0.5 mt-4 rounded-full"></div>
          )}
        </div>
      );
    });
  };

  const baseSplitIdx = getAisleSplitIndex(activeCarCols, activeCar?.splitAt);
  const displayCols = effectiveReversed
    ? [...activeCarCols].reverse()
    : activeCarCols;
  const displaySplitIdx = effectiveReversed
    ? activeCarCols.length - baseSplitIdx
    : baseSplitIdx;
  const leftCols = displayCols.slice(0, displaySplitIdx);
  const rightCols = displayCols.slice(displaySplitIdx);

  const baseRowNums = activeCar
    ? Array.from({ length: activeCar.rows }, (_, i) =>
        activeCar.reverse ? activeCar.rows - i : i + 1
      )
    : [];
  const displayRowNums = effectiveReversed
    ? [...baseRowNums].reverse()
    : baseRowNums;

  const seatBtnSize =
    displayCols.length >= 5
      ? 'w-8.5 h-9 md:w-10 md:h-10'
      : 'w-10 h-10 md:w-11 md:h-11';

  const getFacingBadgeInfo = (facing: SeatItem['facing']) => {
    const effective = getEffectiveFacing(
      facing,
      effectiveReversed,
      activeCarRevolving
    );
    if (effective === 'Depan') {
      return {
        label: 'Searah Laju (Depan)',
        short: 'Hadap Depan',
        icon: <ArrowUp size={15} className="text-slate-800 shrink-0" />,
      };
    }
    if (effective === 'Belakang') {
      return {
        label: 'Berlawanan Laju (Belakang)',
        short: 'Hadap Belakang',
        icon: <ArrowDown size={15} className="text-red-500 shrink-0" />,
      };
    }
    return {
      label: 'Belum Bisa Dipastikan',
      short: 'Belum Pasti',
      icon: <HelpCircle size={15} className="text-amber-500 shrink-0" />,
    };
  };

  return (
    <div className="w-full bg-slate-50 min-h-screen pt-16 md:pt-24 pb-24 lg:pb-14 px-4 md:px-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* HEADER KERETA */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-6 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 md:gap-4 min-w-0">
              <Link
                to="/search"
                className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 hover:border-slate-400 transition-colors shrink-0 mt-0.5"
                aria-label="Kembali ke pencarian"
              >
                <ArrowLeft size={18} className="text-slate-700" />
              </Link>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-slate-500 mb-1">
                  <span className="font-mono font-bold text-slate-700">
                    KA {trainData.nomorKa}
                  </span>
                  {kelasList.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold">
                        {kelasList.map((kelas, i) => (
                          <span key={i}>
                            {i > 0 && <span className="text-slate-300 mx-1">·</span>}
                            <span className={isEksekutifClass(kelas) ? 'text-blue-600' : 'text-kai'}>
                              {formatKelasRingkas(kelas)}
                            </span>
                          </span>
                        ))}
                      </span>
                    </>
                  )}
                </div>
                <h1 className="text-xl md:text-2xl font-extrabold text-slate-900 leading-tight truncate">
                  {trainData.namaKa}
                </h1>
                {trainData.relasi && (
                  <p className="text-xs md:text-sm font-semibold text-slate-600 mt-1">
                    {trainData.relasi}
                  </p>
                )}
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
              className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                isFavorited
                  ? 'bg-orange-50 border-orange-200 text-kai'
                  : 'bg-white border-slate-200 text-slate-400 hover:border-kai hover:text-kai'
              }`}
              title={isFavorited ? 'Hapus dari favorit' : 'Simpan ke favorit'}
              aria-label={isFavorited ? 'Hapus dari favorit' : 'Simpan ke favorit'}
            >
              <Star size={19} className={isFavorited ? 'fill-kai' : ''} />
            </button>
          </div>

          {/* RUTE PERJALANAN */}
          {trainData.stations.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h2 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Map size={13} /> Rute Perjalanan
                </h2>
                <div className="flex items-center gap-2 text-[11px] text-slate-400 font-medium">
                  {trainData.stations.length > 3 && (
                    <span className="inline-flex items-center gap-0.5 text-slate-500">
                      <ChevronLeft size={12} className="opacity-70" />
                      Geser kanan/kiri
                      <ChevronRight size={12} className="opacity-70" />
                    </span>
                  )}
                  <span className="tabular-nums">{trainData.stations.length} Stasiun</span>
                </div>
              </div>
              <div className="flex overflow-x-auto pb-1 no-scrollbar items-start pt-1">
                {trainData.stations.map((station, idx) => {
                  const isEdge = idx === 0 || idx === trainData.stations.length - 1;
                  const isTurnaround =
                    Boolean(balikArahStation) &&
                    station.trim().toLowerCase() === balikArahStation.toLowerCase();
                  return (
                    <div key={idx} className="flex items-start shrink-0">
                      <div className="flex flex-col items-center min-w-19.5 px-1">
                        <div
                          className={`w-3 h-3 rounded-full border-2 border-white ring-1 z-10 ${
                            isTurnaround
                              ? 'bg-amber-500 ring-amber-500'
                              : isEdge
                              ? 'bg-kai ring-kai'
                              : 'bg-slate-700 ring-slate-700'
                          }`}
                        ></div>
                        <span
                          className={`text-[11px] mt-1.5 text-center leading-tight ${
                            isEdge || isTurnaround
                              ? 'font-extrabold text-slate-900'
                              : 'font-semibold text-slate-600'
                          }`}
                        >
                          {station}
                        </span>
                        {isTurnaround && (
                          <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded mt-1 whitespace-nowrap">
                            Balik Arah
                          </span>
                        )}
                      </div>
                      {idx !== trainData.stations.length - 1 && (
                        <div className="w-8 md:w-12 h-0.5 border-t-2 border-dashed border-slate-300 mt-1.5"></div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* KONFIGURASI RANGKAIAN */}
        {hasTrainset && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5 shadow-sm">
            <div className="mb-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                  <Navigation size={14} className="text-kai" /> Konfigurasi Rangkaian
                </h2>
                <button
                  type="button"
                  onClick={() => setShowTrainsetLegend((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                  aria-expanded={showTrainsetLegend}
                >
                  <Info size={12} className="shrink-0" />
                  <span>Keterangan</span>
                  {showTrainsetLegend ? (
                    <ChevronUp size={13} className="shrink-0" />
                  ) : (
                    <ChevronDown size={13} className="shrink-0" />
                  )}
                </button>
              </div>
              {showTrainsetLegend && (
                <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block"></span>
                    Pembangkit
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 inline-block"></span>
                    Restorasi
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-2.5 rounded-xs overflow-hidden inline-flex border border-emerald-500">
                      <span className="flex-1 bg-emerald-100"></span>
                      <span className="flex-1 bg-amber-100"></span>
                    </span>
                    Restorasi &amp; Pembangkit (KMP)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-sky-400 inline-block"></span>
                    Kargo
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-kai inline-block"></span>
                    Terverifikasi
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block"></span>
                    Estimasi / &gt;30 Hari
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block"></span>
                    Belum Ada Sensus
                  </span>
                </div>
              )}
            </div>

            {balikArahStation && (
              <div className="mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-xl p-1.5 sm:px-2.5">
                <div className="grid grid-cols-2 gap-1 bg-slate-200/70 p-0.5 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsReversedOrientation(false)}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      !isReversedOrientation
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Sebelum {balikArahStation}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsReversedOrientation(true)}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                      isReversedOrientation
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <RotateCw
                      size={11}
                      className={isReversedOrientation ? 'text-kai shrink-0' : 'shrink-0'}
                    />
                    <span>Setelah {balikArahStation}</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-600 px-1.5 sm:text-right leading-snug">
                  {isReversedOrientation ? (
                    <>
                      Loko langsir ke dekat{' '}
                      <strong className="text-slate-900">
                        {firstNonLokoCar ? getTrainsetDisplayLabel(firstNonLokoCar) : 'ujung belakang'}
                      </strong>
                      {lastNonLokoCar && lastNonLokoCar !== firstNonLokoCar && (
                        <>
                          {' '}·{' '}
                          <strong className="text-slate-900">
                            {getTrainsetDisplayLabel(lastNonLokoCar)}
                          </strong>{' '}
                          jadi paling belakang
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      Menuju <strong className="text-slate-900">{balikArahStation}</strong> · posisi awal sebelum langsir
                    </>
                  )}
                </p>
              </div>
            )}

            <div className="flex gap-1 overflow-x-auto no-scrollbar items-start justify-start md:justify-center pb-1">
              {renderTrainsetUI()}
            </div>

            {displayedTrainset.length > 1 && (
              <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider px-0.5">
                <span className="inline-flex items-center gap-1">
                  {hasLeadingLoko ? (
                    <>
                      <ArrowLeft size={11} className="text-kai" />
                      <span>Depan (Arah Laju)</span>
                    </>
                  ) : (
                    <span>Ujung Belakang</span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1">
                  {hasLeadingLoko ? (
                    <span>Ujung Belakang</span>
                  ) : (
                    <>
                      <span>Depan (Arah Laju)</span>
                      <ArrowRight size={11} className="text-kai" />
                    </>
                  )}
                </span>
              </div>
            )}

            {unmappedNoticeCar && (
              <div className="mt-4 bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle size={17} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Belum ada sensus terkait {unmappedNoticeCar}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      Gerbong ini termasuk dalam rangkaian KA {trainData.nomorKa}, namun posisi jendela dan kursinya belum dipetakan. Silakan kembali lagi di lain waktu untuk pembaruan denah berikutnya.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to="/sensus"
                    className="inline-flex items-center gap-1.5 bg-kai text-white text-xs font-bold px-3.5 py-2 rounded-lg hover:bg-[#d97318] transition-colors"
                  >
                    Bantu Sensus <ArrowRight size={13} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setUnmappedNoticeCar(null)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                    aria-label="Tutup pemberitahuan"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* WORKSPACE UTAMA: DENAH KURSI + DETAIL & RIWAYAT */}
        {!activeCar ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <p className="text-slate-700 font-bold text-sm mb-1.5">
              Belum ada sensus denah gerbong untuk KA ini
            </p>
            <p className="text-slate-500 text-xs max-w-md mx-auto leading-relaxed mb-4">
              Yuk bantu laporkan kondisi kursi dan jendela saat kamu naik KA {trainData.nomorKa}. Jika belum ada, silakan kembali lagi di lain waktu dan nantikan pembaruan denah berikutnya.
            </p>
            <Link
              to="/sensus"
              className="inline-flex items-center gap-1.5 bg-kai text-white text-xs font-bold px-4 py-2.5 rounded-lg hover:bg-[#d97318] transition-colors"
            >
              Kirim Sensus <ArrowRight size={14} />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* KOLOM KIRI: DENAH KERETA */}
            <div className="lg:col-span-7 xl:col-span-8 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              {/* Bar Navigasi Gerbong */}
              <div className="bg-slate-50 px-4 py-3 flex justify-between items-center border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCarIndex((prev) => Math.max(0, prev - 1));
                    setSelectedSeat(null);
                  }}
                  disabled={activeCarIndex === 0}
                  className="p-1.5 disabled:opacity-30 hover:bg-slate-200/70 rounded-lg transition-colors text-slate-700"
                  aria-label="Gerbong sebelumnya"
                >
                  <ChevronLeft size={19} />
                </button>
                <div className="text-center">
                  <div className="font-extrabold text-sm md:text-base flex items-center justify-center gap-2 flex-wrap">
                    <span className={isActiveCarEks ? 'text-blue-700' : 'text-kai'}>
                      {activeCar.name}
                    </span>
                    {activeCarSerials.length > 0 && (
                      <span
                        className="font-mono text-[11px] font-bold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md"
                        title="Nomor Seri Rangkaian"
                      >
                        {activeCarSerials.join(' / ')}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Gerbong {activeCarIndex + 1} dari {trainData.cars.length} ·{' '}
                    {activeCar.unmapped
                      ? 'Belum Ada Sensus'
                      : `${Object.keys(activeCar.items).length} Kursi`}
                    {activeCarCensusStatus?.state === 'estimated' && ' · Estimasi'}
                    {activeCarCensusStatus?.state === 'expired' && ' · Perlu Konfirmasi'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCarIndex((prev) =>
                      Math.min(trainData.cars.length - 1, prev + 1)
                    );
                    setSelectedSeat(null);
                  }}
                  disabled={activeCarIndex === trainData.cars.length - 1}
                  className="p-1.5 disabled:opacity-30 hover:bg-slate-200/70 rounded-lg transition-colors text-slate-700"
                  aria-label="Gerbong berikutnya"
                >
                  <ChevronRight size={19} />
                </button>
              </div>

              {/* Tab Cepat Pilih Kereta */}
              {trainData.cars.length > 1 && (
                <div className="flex gap-1.5 px-4 py-2.5 border-b border-slate-100 bg-white overflow-x-auto no-scrollbar">
                  {trainData.cars.map((car, idx) => {
                    const isCarEks = isEksekutifClass(car.name);
                    const isCurrent = idx === activeCarIndex;
                    const carState = resolveCarCensusStatus(car);
                    return (
                      <button
                        key={car.id}
                        type="button"
                        onClick={() => {
                          setActiveCarIndex(idx);
                          setSelectedSeat(null);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
                          isCurrent
                            ? isCarEks
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'bg-kai text-white shadow-xs'
                            : isCarEks
                            ? `bg-blue-50/70 text-blue-700 border hover:bg-blue-100 ${
                                car.unmapped ? 'border-dashed border-blue-300' : 'border-blue-200'
                              }`
                            : `bg-orange-50/70 text-kai border hover:bg-orange-100 ${
                                car.unmapped ? 'border-dashed border-orange-300' : 'border-orange-200'
                              }`
                        }`}
                      >
                        {car.unmapped && <HelpCircle size={12} className="shrink-0" />}
                        {!car.unmapped && carState.state === 'estimated' && (
                          <span className="text-[11px] opacity-80" aria-hidden="true">
                            ~
                          </span>
                        )}
                        {!car.unmapped && carState.state === 'expired' && (
                          <Clock
                            size={11}
                            className={isCurrent ? 'text-amber-200 shrink-0' : 'text-amber-600 shrink-0'}
                          />
                        )}
                        <span>{car.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeCar.unmapped ? (
                <div className="p-8 md:p-12 flex flex-col items-center justify-center text-center bg-slate-50/70 min-h-80">
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center mb-4 ${
                      isActiveCarEks
                        ? 'bg-blue-50 border-blue-200 text-blue-600'
                        : 'bg-orange-50 border-orange-200 text-kai'
                    }`}
                  >
                    <HelpCircle size={22} />
                  </div>
                  <h3 className="text-base md:text-lg font-extrabold text-slate-900 mb-1.5">
                    Denah{' '}
                    <span className={isActiveCarEks ? 'text-blue-700' : 'text-kai'}>
                      {activeCar.name}
                    </span>{' '}
                    Belum Tersedia
                  </h3>
                  <p className="text-xs md:text-sm text-slate-500 max-w-md leading-relaxed mb-5">
                    Gerbong ini beroperasi di KA {trainData.nomorKa}, namun posisi jendela dan kursinya belum dipetakan. Silakan kembali lagi di lain waktu dan nantikan pembaruan denah berikutnya.
                  </p>
                  <Link
                    to="/sensus"
                    className={`inline-flex items-center gap-1.5 text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-colors shadow-xs ${
                      isActiveCarEks
                        ? 'bg-blue-600 hover:bg-blue-700'
                        : 'bg-kai hover:bg-[#d97318]'
                    }`}
                  >
                    Bantu Sensus {activeCar.name} <ArrowRight size={14} />
                  </Link>
                </div>
              ) : (
                <>
                  {/* Banner Status Gerbong (Terverifikasi / Estimasi / Outdated >30 Hari) */}
                  {activeCarCensusStatus?.state === 'estimated' && (
                    <div className="px-4 py-3 bg-amber-50/85 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900">
                            Denah Estimasi — Arah Hadap {activeCar.name} Belum Disensus
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                            Formasi kursi mengikuti patokan kelas sejenis agar tidak kosong. Posisi baris depan/belakang (1–{activeCar.rows} atau {activeCar.rows}–1) bisa berbeda di lapangan.
                          </p>
                        </div>
                      </div>
                      <Link
                        to="/sensus"
                        className="inline-flex items-center justify-center gap-1 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Duduk di {activeCar.name}? Bantu Sensus <ArrowRight size={12} />
                      </Link>
                    </div>
                  )}

                  {activeCarCensusStatus?.state === 'expired' && (
                    <div className="px-4 py-3 bg-amber-50/85 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Clock size={16} className="text-amber-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900">
                            Data &gt; 30 Hari — Perlu Konfirmasi Ulang
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed tabular-nums">
                            Terakhir diverifikasi{' '}
                            {formatShortIndoDate(activeCarCensusStatus.verifiedAt)} (
                            {activeCarCensusStatus.ageDays} hari lalu). Status otomatis turun menjadi estimasi untuk antisipasi perubahan rangkaian.
                          </p>
                        </div>
                      </div>
                      <Link
                        to="/sensus"
                        className="inline-flex items-center justify-center gap-1 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Kirim Sensus Terbaru <ArrowRight size={12} />
                      </Link>
                    </div>
                  )}

                  {activeCarCensusStatus?.state === 'verified' &&
                    (activeCarCensusStatus.verifiedAt || censusedSeatsCount > 0) && (
                      <div className="px-4 py-2 bg-emerald-50/70 border-b border-emerald-100 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] text-emerald-900">
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                          <CheckCircle2 size={13} className="shrink-0" />
                          Terverifikasi Sensus
                        </span>
                        {activeCarCensusStatus.verifiedAt && (
                          <>
                            <span className="text-emerald-300" aria-hidden="true">·</span>
                            <span className="text-slate-600 tabular-nums">
                              Dicek {formatShortIndoDate(activeCarCensusStatus.verifiedAt)}
                            </span>
                          </>
                        )}
                        {censusedSeatsCount > 0 && (
                          <>
                            <span className="text-emerald-300" aria-hidden="true">·</span>
                            <span className="text-slate-600 tabular-nums">
                              {censusedSeatsCount} kursi bertanda hijau teruji langsung
                            </span>
                          </>
                        )}
                      </div>
                    )}

                  {/* Legenda Ringkas (Bisa Dilipat) */}
                  <div className="border-b border-slate-100 bg-white">
                    <button
                      type="button"
                      onClick={() => setShowSeatLegend((prev) => !prev)}
                      className="w-full px-4 py-2 flex items-center justify-between text-[11px] font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                      aria-expanded={showSeatLegend}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Info size={13} className="text-slate-400" />
                        Keterangan Simbol Denah
                      </span>
                      {showSeatLegend ? (
                        <ChevronUp size={14} className="text-slate-400" />
                      ) : (
                        <ChevronDown size={14} className="text-slate-400" />
                      )}
                    </button>
                    {showSeatLegend && (
                      <div className="px-3 pb-2.5 pt-1 flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-[10px] sm:text-[11px] font-semibold text-slate-600 border-t border-slate-100/80">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-3 h-3 rounded-xs bg-white border-2 border-kai inline-block"></span>
                          Jendela Full
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-3 h-3 rounded-xs bg-orange-50/40 border-2 border-orange-300 border-dashed inline-block"></span>
                          Setengah
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-3 h-3 rounded-xs bg-slate-100 border-2 border-slate-300 inline-block"></span>
                          Tanpa Jendela
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-3 h-3 rounded-xs bg-amber-50/70 border-2 border-amber-400 border-dotted inline-block"></span>
                          Jendela Belum Pasti
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                          Pernah Disensus
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-slate-500">
                          <ArrowUp size={11} className="text-slate-700" /> Searah
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-slate-500">
                          <ArrowDown size={11} className="text-red-500" /> Belakang
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-slate-500">
                          <HelpCircle size={11} className="text-amber-500" /> Arah Belum Pasti
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Kanvas Denah Kursi */}
                  <div className="p-3 md:p-6 flex justify-center bg-slate-50/70">
                <div className="relative bg-white border border-slate-300 rounded-xl shadow-sm w-full max-w-107.5 flex flex-col overflow-hidden">
                  <div className="bg-slate-900 text-white px-3 py-2 flex items-center justify-center gap-2 text-center">
                    <ArrowUp size={12} className="shrink-0 text-kai" />
                    <span className="text-[10px] font-bold uppercase tracking-wider leading-snug">
                      Arah Laju
                      {activeTargetStation
                        ? ` · Menuju ${activeTargetStation}`
                        : ''}
                    </span>
                    <ArrowUp size={12} className="shrink-0 text-kai" />
                  </div>

                  {balikArahStation && (
                    <div className="bg-slate-100 border-b border-slate-200 p-1 grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => setIsReversedOrientation(false)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-bold text-center transition-colors cursor-pointer truncate ${
                          !effectiveReversed
                            ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Sebelum {balikArahStation}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsReversedOrientation(true)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-bold text-center transition-colors cursor-pointer inline-flex items-center justify-center gap-1 truncate ${
                          effectiveReversed
                            ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        <RotateCw
                          size={11}
                          className={effectiveReversed ? 'text-kai shrink-0' : 'shrink-0'}
                        />
                        <span className="truncate">
                          Setelah {balikArahStation}
                        </span>
                      </button>
                    </div>
                  )}

                  <div className="flex flex-1">
                    {/* Dinding Jendela Kiri */}
                    <div className="w-7 md:w-9 border-r-2 border-dashed border-slate-200 flex items-center justify-center bg-slate-50/60">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest -rotate-90 whitespace-nowrap">
                        Jendela Kiri
                      </span>
                    </div>

                    {/* Grid Kursi */}
                    <div className="flex-1 py-4 px-2 md:px-4 flex flex-col gap-2">
                      {/* Header Huruf Kolom */}
                      <div className="flex justify-between items-center gap-1 pb-1.5 border-b border-slate-100">
                        <div className="flex gap-1 md:gap-1.5">
                          {leftCols.map((col) => (
                            <div
                              key={col}
                              className={`${
                                displayCols.length >= 5
                                  ? 'w-8.5 md:w-10'
                                  : 'w-10 md:w-11'
                              } text-center text-[10px] font-mono font-extrabold text-slate-400`}
                            >
                              {col}
                            </div>
                          ))}
                        </div>
                        <div className="w-4 text-center text-[9px] font-bold text-slate-300">
                          #
                        </div>
                        <div className="flex gap-1 md:gap-1.5">
                          {rightCols.map((col) => (
                            <div
                              key={col}
                              className={`${
                                displayCols.length >= 5
                                  ? 'w-8.5 md:w-10'
                                  : 'w-10 md:w-11'
                              } text-center text-[10px] font-mono font-extrabold text-slate-400`}
                            >
                              {col}
                            </div>
                          ))}
                        </div>
                      </div>

                      {displayRowNums.map((rowNum) => {
                        const renderSeat = (col: string) => {
                          const seat = activeCar.items[`${rowNum}${col}`];
                          if (!seat) return <div key={col} className={seatBtnSize}></div>;
                          const isSelected = selectedSeat?.id === seat.id;
                          return (
                            <button
                              key={col}
                              type="button"
                              onClick={() => setSelectedSeat(seat)}
                              className={`${seatBtnSize} rounded-md flex flex-col items-center justify-center relative transition-transform hover:scale-105 cursor-pointer ${getSeatStyle(
                                seat,
                                isSelected
                              )} ${
                                isSelected
                                  ? 'ring-2 ring-slate-900 ring-offset-2 z-10'
                                  : ''
                              }`}
                            >
                              <span className="text-[10px] md:text-xs font-mono font-bold">
                                {seat.id}
                              </span>
                              {seat.censused && (
                                <span
                                  className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white absolute top-1 left-1"
                                  title="Kursi pernah diduduki & dikonfirmasi pen-sensus"
                                  aria-label="Pernah disensus"
                                />
                              )}
                              {renderFacingIcon(seat.facing)}
                              {seat.window === 'Belum Pasti' && (
                                <span
                                  className="absolute top-0.5 right-0.5 text-[8px] font-extrabold text-amber-700 leading-none"
                                  aria-hidden="true"
                                >
                                  ?
                                </span>
                              )}
                            </button>
                          );
                        };

                        return (
                          <div
                            key={rowNum}
                            className="flex justify-between items-center gap-1"
                          >
                            <div className="flex gap-1 md:gap-1.5">
                              {leftCols.map(renderSeat)}
                            </div>
                            <div className="text-[10px] md:text-xs font-bold text-slate-400 font-mono w-4 text-center shrink-0">
                              {rowNum}
                            </div>
                            <div className="flex gap-1 md:gap-1.5">
                              {rightCols.map(renderSeat)}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Dinding Jendela Kanan */}
                    <div className="w-7 md:w-9 border-l-2 border-dashed border-slate-200 flex items-center justify-center bg-slate-50/60">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest rotate-90 whitespace-nowrap">
                        Jendela Kanan
                      </span>
                    </div>
                  </div>
                </div>
              </div>
                </>
              )}
            </div>

            {/* KOLOM KANAN: DETAIL KURSI & RIWAYAT */}
            <div className="lg:col-span-5 xl:col-span-4 space-y-5 lg:sticky lg:top-24">
              {/* Detail Kursi (Desktop) */}
              <div className="hidden lg:block bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-1.5 pb-3 border-b border-slate-100">
                  <Info size={15} className="text-kai" /> Detail Kursi
                </h2>

                {selectedSeat ? (
                  <div>
                    <div className="flex items-baseline justify-between mb-4">
                      <div>
                        <span
                          className={`text-xs font-bold block ${
                            isActiveCarEks ? 'text-blue-600' : 'text-kai'
                          }`}
                        >
                          {activeCar.name}
                        </span>
                        <p className="text-4xl font-mono font-extrabold text-slate-900 tracking-tight">
                          {selectedSeat.id}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          selectedSeat.window === 'Full'
                            ? 'text-kai'
                            : selectedSeat.window === 'Partial'
                            ? 'text-amber-700'
                            : selectedSeat.window === 'Belum Pasti'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {selectedSeat.window === 'Full'
                          ? 'Jendela Full'
                          : selectedSeat.window === 'Partial'
                          ? 'Jendela Setengah'
                          : selectedSeat.window === 'Belum Pasti'
                          ? 'Jendela Belum Pasti'
                          : 'Tanpa Jendela'}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100 border-t border-b border-slate-100 text-sm">
                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-500 font-medium">
                          Posisi Sisi
                        </span>
                        <span className="text-xs font-bold text-slate-800 text-right">
                          {getSeatSideLabel(selectedSeat.id, displayCols)}
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-500 font-medium">
                          Kondisi Jendela
                        </span>
                        <span className="text-xs font-bold text-slate-800 text-right">
                          {selectedSeat.window === 'Full'
                            ? 'Kaca Penuh'
                            : selectedSeat.window === 'Partial'
                            ? 'Jendela Setengah'
                            : selectedSeat.window === 'Belum Pasti'
                            ? 'Belum Bisa Dipastikan'
                            : 'Tertutup Pilar / Dinding'}
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-500 font-medium">
                          Arah Hadap
                        </span>
                        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5 text-right">
                          {getFacingBadgeInfo(selectedSeat.facing).icon}
                          {getFacingBadgeInfo(selectedSeat.facing).label}
                        </span>
                      </div>
                      {selectedSeat.censused && (
                        <div className="py-2.5 flex items-center justify-between gap-3">
                          <span className="text-xs text-slate-500 font-medium">
                            Konfirmasi Lapangan
                          </span>
                          <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1 text-right">
                            <CheckCircle2 size={13} className="shrink-0" />
                            Pernah Diduduki Pen-sensus
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 text-slate-400">
                    <Map size={34} className="mb-2.5 opacity-25" />
                    <p className="text-xs text-center max-w-52 leading-relaxed">
                      {activeCar.unmapped
                        ? 'Pilih gerbong yang sudah berdenah untuk melihat detail kursi.'
                        : 'Klik salah satu kursi di denah untuk melihat kondisi jendela, sisi kolom, dan arah hadap.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Riwayat Sensus KA Ini (Laporan Penumpang Disetujui) */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-slate-100">
                  <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-emerald-600" /> Riwayat Sensus KA Ini
                  </h2>
                  {sensusHistory.length > 0 && (
                    <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                      {sensusHistory.length} Disetujui
                    </span>
                  )}
                </div>

                {sensusHistory.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2">
                    Belum ada laporan kursi yang disetujui untuk KA ini.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-88 overflow-y-auto pr-0.5">
                    {sensusHistory.map((s, i) => {
                      const handle = (s.Username_Instagram || '').replace(/^@+/, '');
                      const photosCount = parsePhotoEvidenceList(s.Dokumentasi || '').length;
                      return (
                        <button
                          key={`s-${i}`}
                          type="button"
                          onClick={() => setSelectedSensusReport(s)}
                          className="w-full text-left bg-slate-50/70 hover:bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-3.5 py-2.5 hover:shadow-sm transition-all relative overflow-hidden group cursor-pointer"
                        >
                          <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500"></div>
                          <div className="pl-1.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0 flex items-center gap-1 text-[11px]">
                                <span className="inline-flex items-center gap-0.5 font-bold text-slate-800 truncate">
                                  <AtSign size={11} className="text-pink-500 shrink-0" />
                                  <span className="truncate">{handle || 'anonim'}</span>
                                </span>
                                {s.Timestamp && (
                                  <>
                                    <span className="text-slate-300 shrink-0" aria-hidden="true">·</span>
                                    <span className="text-[10px] text-slate-400 truncate">
                                      {s.Timestamp}
                                    </span>
                                  </>
                                )}
                              </div>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 inline-flex items-center gap-1 shrink-0">
                                <CheckCircle2 size={11} /> Disetujui
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">
                                  Kursi {s.Nomor_Kursi}
                                  {s.Huruf_Kursi} · {formatCarLabel(s.Gerbong)}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 mt-0.5">
                                  {s.Tanggal_Perjalanan && (
                                    <span className="inline-flex items-center gap-1">
                                      <CalendarDays size={11} className="text-slate-400" />
                                      Naik {s.Tanggal_Perjalanan}
                                    </span>
                                  )}
                                  {photosCount > 0 && (
                                    <span className="inline-flex items-center gap-1 text-kai font-semibold">
                                      <Camera size={11} />
                                      {photosCount} Foto
                                    </span>
                                  )}
                                </div>
                              </div>
                              <ChevronRight
                                size={15}
                                className="text-slate-300 group-hover:text-slate-600 transition-colors shrink-0"
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Log Update Denah Admin */}
              {updateHistory.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 pb-3 border-b border-slate-100 flex items-center gap-1.5">
                    <Clock size={15} className="text-kai" /> Log Update Denah
                  </h2>
                  <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto pr-1">
                    {updateHistory.slice(0, 5).map((u, i) => (
                      <div key={`u-${i}`} className="py-2.5 first:pt-0 last:pb-0 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800">
                            {u.Label || 'Update Admin'}
                          </span>
                          {u.Tanggal && (
                            <span className="text-[10px] text-slate-400">{u.Tanggal}</span>
                          )}
                        </div>
                        <p className="text-slate-500 mt-0.5">{u.Keterangan}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TIPS & CATATAN DI BAWAH AGAR DENAH LANGSUNG TERLIHAT */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5 flex items-start gap-3 shadow-sm">
          <Info size={17} className="text-kai shrink-0 mt-0.5" />
          <div>
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-1">
              Catatan Pemilihan Kursi
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Informasi denah disusun dari laporan sensus komunitas dan verifikasi admin. Susunan rangkaian KAI bersifat dinamis dan dapat berubah sewaktu-waktu mengikuti ketersediaan sarana operasional di lapangan.
            </p>
          </div>
        </div>
      </div>

      {/* MOBILE FLOATING DETAIL KURSI */}
      {selectedSeat && activeCar && (
        <div className="lg:hidden fixed bottom-20 left-3 right-3 bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl p-3.5 shadow-[0_10px_40px_rgba(0,0,0,0.18)] z-40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="bg-slate-900 text-white font-mono font-bold text-lg px-3.5 py-1.5 rounded-lg shrink-0">
              {selectedSeat.id}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {selectedSeat.window === 'Full'
                  ? 'Jendela Full'
                  : selectedSeat.window === 'Partial'
                  ? 'Jendela Setengah'
                  : selectedSeat.window === 'Belum Pasti'
                  ? 'Jendela Belum Pasti'
                  : 'Tanpa Jendela'}{' '}
                <span className="text-slate-400 font-normal">·</span>{' '}
                <span className="text-slate-600 font-semibold">
                  {getSeatSideLabel(selectedSeat.id, displayCols)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium mt-0.5">
                <span className="inline-flex items-center gap-1">
                  {getFacingBadgeInfo(selectedSeat.facing).icon}
                  <span>{getFacingBadgeInfo(selectedSeat.facing).label}</span>
                </span>
                {selectedSeat.censused && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                    <CheckCircle2 size={11} className="shrink-0" />
                    Pernah Disensus
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedSeat(null)}
            className="text-slate-400 hover:text-red-500 bg-slate-100 p-2 rounded-full transition-colors shrink-0"
            aria-label="Tutup detail kursi"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* POPUP DETAIL RIWAYAT SENSUS + FOTO DOKUMENTASI */}
      <SensusDetailModal
        report={selectedSensusReport}
        onClose={() => setSelectedSensusReport(null)}
        showSeatMapLink={false}
      />
    </div>
  );
}