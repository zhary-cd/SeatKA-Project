import type {
  CarCensusStatus,
  CarLayout,
  FacingStatus,
  SeatItem,
  TrainLayout,
  WindowStatus,
} from '../types';
import { normalizeIsoDate } from './carStatus';

export interface CompactCarLayout {
  id: string;
  name: string;
  unmapped?: boolean;
  status?: CarCensusStatus;
  verifiedAt?: string;
  nomorSeri?: string;
  cols: string;
  splitAt?: number;
  reverse?: boolean;
  grid: string[];
  censused?: string[];
}

export interface CompactTrainLayout {
  v: 2;
  nomorKa: string;
  namaKa: string;
  relasi: string;
  stations: string[];
  balikArahDi?: string;
  tipeRangkaian: string;
  trainset?: TrainLayout['trainset'];
  cars: CompactCarLayout[];
}

const WINDOW_ENCODE: Record<WindowStatus, string> = {
  Full: 'F',
  Partial: 'P',
  Blank: 'B',
  'Belum Pasti': 'U',
};

const WINDOW_DECODE: Record<string, WindowStatus> = {
  F: 'Full',
  P: 'Partial',
  B: 'Blank',
  U: 'Belum Pasti',
};

const FACING_ENCODE: Record<FacingStatus, string> = {
  Depan: 'D',
  Belakang: 'B',
  'Belum Pasti': 'U',
};

const FACING_DECODE: Record<string, FacingStatus> = {
  D: 'Depan',
  B: 'Belakang',
  R: 'Depan',
  U: 'Belum Pasti',
};

export function normalizeFacing(value: unknown): FacingStatus {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'belakang' || raw === 'mundur') return 'Belakang';
  if (
    raw === 'belum pasti' ||
    raw === 'belum bisa dipastikan' ||
    raw === 'uncertain' ||
    raw === 'unknown' ||
    raw === '?'
  ) {
    return 'Belum Pasti';
  }
  return 'Depan';
}

export function normalizeWindow(value: unknown): WindowStatus {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'partial' || raw === 'sebagian' || raw.includes('setengah')) return 'Partial';
  if (raw === 'blank' || raw === 'tanpa jendela' || raw === 'tembok') return 'Blank';
  if (
    raw === 'belum pasti' ||
    raw === 'belum bisa dipastikan' ||
    raw === 'uncertain' ||
    raw === 'unknown' ||
    raw === '?'
  ) {
    return 'Belum Pasti';
  }
  return 'Full';
}

function normalizeCarStatus(value: unknown): CarCensusStatus | undefined {
  if (value === 'estimated') return 'estimated';
  if (value === 'verified') return 'verified';
  return undefined;
}

export function encodeTrainLayout(layout: TrainLayout): CompactTrainLayout {
  const compactCars: CompactCarLayout[] = (layout.cars || []).map((car) => {
    const cleanSeri = car.nomorSeri?.trim() || '';

    if (car.unmapped) {
      return {
        id: car.id,
        name: car.name,
        unmapped: true,
        ...(cleanSeri ? { nomorSeri: cleanSeri } : {}),
        cols: '',
        grid: [],
      };
    }

    const colsArr = car.cols || [];
    const colsStr = colsArr.join('');
    const rowCount = car.rows || 0;
    const isReverse = Boolean(car.reverse);
    const grid: string[] = [];
    const censusedIds: string[] = [];

    for (let visualIdx = 0; visualIdx < rowCount; visualIdx++) {
      const rowNum = isReverse ? rowCount - visualIdx : visualIdx + 1;
      let rowCode = '';
      for (const col of colsArr) {
        const seatId = `${rowNum}${col}`;
        const seat = car.items?.[seatId];
        if (!seat) {
          rowCode += '--';
        } else {
          const w = WINDOW_ENCODE[normalizeWindow(seat.window)] || 'F';
          const f = FACING_ENCODE[normalizeFacing(seat.facing)] || 'D';
          rowCode += `${w}${f}`;
          if (seat.censused) {
            censusedIds.push(seatId);
          }
        }
      }
      grid.push(rowCode);
    }

    const colsUpper = colsStr.toUpperCase();
    const defaultSplit =
      colsArr.length >= 5
        ? (colsArr[0] || '').toUpperCase() === 'E' ||
          (colsArr[colsArr.length - 1] || '').toUpperCase() === 'A'
          ? 2
          : 3
        : Math.ceil(colsArr.length / 2);

    const isFixedPsoCols = colsUpper === 'ABCDE' || colsUpper === 'EDCBA';
    const hasCustomSplit =
      !isFixedPsoCols &&
      typeof car.splitAt === 'number' &&
      Number.isInteger(car.splitAt) &&
      car.splitAt >= 1 &&
      car.splitAt < colsArr.length &&
      car.splitAt !== defaultSplit;

    const cleanStatus = normalizeCarStatus(car.status);
    const cleanVerifiedAt =
      cleanStatus !== 'estimated' ? normalizeIsoDate(car.verifiedAt) : null;

    return {
      id: car.id,
      name: car.name,
      ...(cleanStatus ? { status: cleanStatus } : {}),
      ...(cleanVerifiedAt ? { verifiedAt: cleanVerifiedAt } : {}),
      ...(cleanSeri ? { nomorSeri: cleanSeri } : {}),
      cols: colsStr,
      ...(hasCustomSplit ? { splitAt: car.splitAt } : {}),
      ...(isReverse ? { reverse: true } : {}),
      grid,
      ...(censusedIds.length > 0 ? { censused: censusedIds } : {}),
    };
  });

  const cleanBalikArah = layout.balikArahDi?.trim() || '';

  return {
    v: 2,
    nomorKa: layout.nomorKa,
    namaKa: layout.namaKa,
    relasi: layout.relasi,
    stations: layout.stations,
    ...(cleanBalikArah ? { balikArahDi: cleanBalikArah } : {}),
    tipeRangkaian: layout.tipeRangkaian,
    ...(layout.trainset && layout.trainset.length > 0 ? { trainset: layout.trainset } : {}),
    cars: compactCars,
  };
}

export function decodeTrainLayout(raw: unknown): TrainLayout | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, any>;

  if (obj.v === 2 && Array.isArray(obj.cars)) {
    const cars: CarLayout[] = obj.cars.map((car: CompactCarLayout) => {
      const cleanSeri = typeof car.nomorSeri === 'string' ? car.nomorSeri.trim() : '';

      if (car.unmapped) {
        return {
          id: car.id,
          name: car.name,
          unmapped: true,
          ...(cleanSeri ? { nomorSeri: cleanSeri } : {}),
          rows: 0,
          cols: [],
          reverse: false,
          items: {},
        };
      }

      const colsArr = String(car.cols || 'ABCD').split('').filter(Boolean);
      const grid = Array.isArray(car.grid) ? car.grid : [];
      const rowCount = grid.length;
      const isReverse = Boolean(car.reverse);
      const items: Record<string, SeatItem> = {};
      const censusedSet = new Set(
        Array.isArray(car.censused)
          ? car.censused.map((id) => String(id).trim().toUpperCase())
          : []
      );

      grid.forEach((rowStr, visualIdx) => {
        const rowNum = isReverse ? rowCount - visualIdx : visualIdx + 1;
        colsArr.forEach((col, colIdx) => {
          const pair = String(rowStr || '').slice(colIdx * 2, colIdx * 2 + 2);
          if (!pair || pair === '--' || pair.length < 2) return;
          const id = `${rowNum}${col}`;
          const isCensused = censusedSet.has(id.toUpperCase());
          items[id] = {
            id,
            window: WINDOW_DECODE[pair[0]] || 'Full',
            facing: FACING_DECODE[pair[1]] || 'Depan',
            ...(isCensused ? { censused: true } : {}),
          };
        });
      });

      const colsUpper = colsArr.join('').toUpperCase();
      const isFixedPsoCols = colsUpper === 'ABCDE' || colsUpper === 'EDCBA';
      const validSplitAt =
        !isFixedPsoCols &&
        typeof car.splitAt === 'number' &&
        Number.isInteger(car.splitAt) &&
        car.splitAt >= 1 &&
        car.splitAt < colsArr.length
          ? car.splitAt
          : undefined;

      const cleanStatus = normalizeCarStatus(car.status);
      const cleanVerifiedAt =
        cleanStatus !== 'estimated' ? normalizeIsoDate(car.verifiedAt) : null;

      return {
        id: car.id,
        name: car.name,
        ...(cleanStatus ? { status: cleanStatus } : {}),
        ...(cleanVerifiedAt ? { verifiedAt: cleanVerifiedAt } : {}),
        ...(cleanSeri ? { nomorSeri: cleanSeri } : {}),
        rows: rowCount,
        cols: colsArr,
        ...(validSplitAt !== undefined ? { splitAt: validSplitAt } : {}),
        reverse: isReverse,
        items,
      };
    });

    const cleanBalikArah =
      typeof obj.balikArahDi === 'string' ? obj.balikArahDi.trim() : '';

    return {
      nomorKa: String(obj.nomorKa || '').trim(),
      namaKa: String(obj.namaKa || '').trim(),
      relasi: String(obj.relasi || '').trim(),
      stations: Array.isArray(obj.stations) ? obj.stations : [],
      ...(cleanBalikArah ? { balikArahDi: cleanBalikArah } : {}),
      tipeRangkaian: String(obj.tipeRangkaian || '').trim(),
      trainset: Array.isArray(obj.trainset) ? obj.trainset : [],
      cars,
    };
  }

  // Legacy v1 TrainLayout
  if (Array.isArray(obj.cars)) {
    const cars: CarLayout[] = obj.cars.map((car: any) => {
      const cleanSeri = typeof car.nomorSeri === 'string' ? car.nomorSeri.trim() : '';
      if (car.unmapped) {
        return {
          id: car.id,
          name: car.name,
          unmapped: true,
          ...(cleanSeri ? { nomorSeri: cleanSeri } : {}),
          rows: 0,
          cols: [],
          reverse: false,
          items: {},
        };
      }

      const normalizedItems: Record<string, SeatItem> = {};
      if (car.items && typeof car.items === 'object') {
        Object.entries(car.items).forEach(([key, val]: [string, any]) => {
          if (!val) return;
          normalizedItems[key] = {
            id: val.id || key,
            window: normalizeWindow(val.window),
            facing: normalizeFacing(val.facing),
            ...(val.censused ? { censused: true } : {}),
          };
        });
      }
      const legacyCols = Array.isArray(car.cols) ? car.cols : ['A', 'B', 'C', 'D'];
      const legacyColsUpper = legacyCols.join('').toUpperCase();
      const isFixedPsoCols = legacyColsUpper === 'ABCDE' || legacyColsUpper === 'EDCBA';
      const validSplitAt =
        !isFixedPsoCols &&
        typeof car.splitAt === 'number' &&
        Number.isInteger(car.splitAt) &&
        car.splitAt >= 1 &&
        car.splitAt < legacyCols.length
          ? car.splitAt
          : undefined;

      const cleanStatus = normalizeCarStatus(car.status);
      const cleanVerifiedAt =
        cleanStatus !== 'estimated' ? normalizeIsoDate(car.verifiedAt) : null;

      return {
        id: car.id,
        name: car.name,
        ...(cleanStatus ? { status: cleanStatus } : {}),
        ...(cleanVerifiedAt ? { verifiedAt: cleanVerifiedAt } : {}),
        ...(cleanSeri ? { nomorSeri: cleanSeri } : {}),
        rows: Number(car.rows) || 0,
        cols: legacyCols,
        ...(validSplitAt !== undefined ? { splitAt: validSplitAt } : {}),
        reverse: Boolean(car.reverse),
        items: normalizedItems,
      };
    });

    const cleanBalikArah =
      typeof obj.balikArahDi === 'string' ? obj.balikArahDi.trim() : '';

    return {
      nomorKa: String(obj.nomorKa || '').trim(),
      namaKa: String(obj.namaKa || '').trim(),
      relasi: String(obj.relasi || '').trim(),
      stations: Array.isArray(obj.stations) ? obj.stations : [],
      ...(cleanBalikArah ? { balikArahDi: cleanBalikArah } : {}),
      tipeRangkaian: String(obj.tipeRangkaian || '').trim(),
      trainset: Array.isArray(obj.trainset) ? obj.trainset : [],
      cars,
    };
  }

  return null;
}
