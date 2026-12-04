// src/sheets.ts
import Papa from 'papaparse';
import type { TrainLayout } from './types';
import { decodeTrainLayout } from './utils/seatLayoutCodec';

const URL_DAFTAR_KA =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=0&single=true&output=csv';
const URL_STASIUN =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=1459772046&single=true&output=csv';
const URL_SENSUS =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=758591430&single=true&output=csv';
const URL_UPDATE_LOG =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=440686723&single=true&output=csv';
const URL_DENAH_KURSI =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=627367925&single=true&output=csv';

const OPTIONAL_GAS_API_URL = (import.meta.env.VITE_GAS_API_URL || '').trim();

export interface KeretaData {
  Nama_KA: string;
  Nomor_KA: string;
  Tipe_Kursi: string;
  Tipe_Rangkaian?: string;
  Kode_Keberangkatan: string;
  Kode_Tujuan: string;
  Rute_Stasiun: string;
}

export interface StasiunData {
  Nama_Stasiun: string;
  Kode_Stasiun: string;
}

export interface SensusData {
  Timestamp: string;
  Nama_Kereta: string;
  Nomor_Perjalanan: string;
  Nomor_Kursi: string;
  Huruf_Kursi: string;
  Gerbong: string;
  Keadaan_Jendela: string;
  Arah_Hadap: string;
  Sisi_AD: string;
  Catatan: string;
  Dokumentasi: string;
  Username_Instagram: string;
  Status_Review?: 'Pending' | 'Disetujui' | 'Ditolak';
}

export interface UpdateLogData {
  Tanggal: string;
  Nama_KA: string;
  Nomor_KA: string;
  Tipe_Rangkaian: string;
  Keterangan: string;
}

interface DenahRow {
  Nomor_KA: string;
  JSON_Denah: string;
}

interface CacheEntry<T> {
  ts: number;
  data: T;
}

const CACHE_PREFIX = 'seatka_cache_v1_';
const memoryCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

const FIVE_MIN_MS = 5 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function readStorageCache<T>(key: string): CacheEntry<T> | null {
  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (parsed && typeof parsed.ts === 'number' && parsed.data !== undefined) {
      memoryCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeStorageCache<T>(key: string, data: T): void {
  const entry: CacheEntry<T> = { ts: Date.now(), data };
  memoryCache.set(key, entry);
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Ignore quota/private mode errors
  }
}

async function fetchCsvWithTimeout<T>(url: string, timeoutMs = 9000): Promise<T[]> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const text = await res.text();
    const parsed = Papa.parse<T>(text, {
      header: true,
      skipEmptyLines: true,
    });
    return parsed.data || [];
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchGasSheetIfConfigured<T>(sheetKey: string, timeoutMs = 8000): Promise<T[] | null> {
  if (!OPTIONAL_GAS_API_URL) return null;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const sep = OPTIONAL_GAS_API_URL.includes('?') ? '&' : '?';
    const res = await fetch(`${OPTIONAL_GAS_API_URL}${sep}sheet=${encodeURIComponent(sheetKey)}`, {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json && Array.isArray(json.data)) {
      return json.data as T[];
    }
    return null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchCachedResource<T>(
  key: string,
  freshTtlMs: number,
  staleTtlMs: number,
  loader: () => Promise<T>,
  forceRefresh = false
): Promise<T> {
  const cached = forceRefresh ? null : readStorageCache<T>(key);
  const age = cached ? Date.now() - cached.ts : Infinity;

  if (cached && age < freshTtlMs) {
    return cached.data;
  }

  const existingInflight = inflightRequests.get(key) as Promise<T> | undefined;
  if (existingInflight && !forceRefresh) {
    return existingInflight;
  }

  const promise = (async () => {
    try {
      const freshData = await loader();
      writeStorageCache(key, freshData);
      return freshData;
    } catch (err) {
      // Fallback ke stale cache kalau Google rate-limit / offline
      const stale = readStorageCache<T>(key);
      if (stale && Date.now() - stale.ts < staleTtlMs) {
        return stale.data;
      }
      throw err;
    } finally {
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, promise);
  return promise;
}

export const buildStationMap = (stations: StasiunData[]): Record<string, string> => {
  const map: Record<string, string> = {};
  stations.forEach((st) => {
    const kode = st.Kode_Stasiun?.trim().toUpperCase();
    const nama = st.Nama_Stasiun?.trim();
    if (kode && nama) {
      map[kode] = nama;
    }
  });
  return map;
};

export const resolveStationName = (codeOrName: string, stationMap: Record<string, string>): string => {
  const trimmed = codeOrName?.trim() || '';
  if (!trimmed) return '';
  return stationMap[trimmed.toUpperCase()] || trimmed;
};

export const resolveRelasi = (relasi: string, stationMap: Record<string, string>): string => {
  if (!relasi) return '';
  const parts = relasi.split(/\s*[-–→]\s*/);
  if (parts.length >= 2) {
    return parts.map((p) => resolveStationName(p, stationMap)).join(' - ');
  }
  return resolveStationName(relasi, stationMap);
};

export const fetchKeretaData = async (forceRefresh = false): Promise<KeretaData[]> => {
  return fetchCachedResource(
    'daftar_ka',
    FIVE_MIN_MS,
    ONE_DAY_MS,
    async () => {
      const rows =
        (await fetchGasSheetIfConfigured<any>('daftar_ka')) ??
        (await fetchCsvWithTimeout<any>(URL_DAFTAR_KA));
      return rows.map((row) => {
        const tipe = String(row.Tipe_Rangkaian || row.Tipe_Kursi || '').trim();
        return {
          ...row,
          Nama_KA: String(row.Nama_KA || '').trim(),
          Nomor_KA: String(row.Nomor_KA || '').trim(),
          Kode_Keberangkatan: String(row.Kode_Keberangkatan || '').trim(),
          Kode_Tujuan: String(row.Kode_Tujuan || '').trim(),
          Rute_Stasiun: String(row.Rute_Stasiun || '').trim(),
          Tipe_Rangkaian: tipe,
          Tipe_Kursi: tipe,
        } as KeretaData;
      });
    },
    forceRefresh
  );
};

export const fetchStasiunData = async (forceRefresh = false): Promise<StasiunData[]> => {
  return fetchCachedResource(
    'stasiun',
    ONE_HOUR_MS,
    ONE_DAY_MS * 7,
    async () => {
      const rows =
        (await fetchGasSheetIfConfigured<StasiunData>('stasiun')) ??
        (await fetchCsvWithTimeout<StasiunData>(URL_STASIUN));
      return rows.map((st) => ({
        Nama_Stasiun: String(st.Nama_Stasiun || '').trim(),
        Kode_Stasiun: String(st.Kode_Stasiun || '').trim(),
      }));
    },
    forceRefresh
  );
};

export const fetchSensusData = async (forceRefresh = false): Promise<SensusData[]> => {
  return fetchCachedResource(
    'sensus',
    FIVE_MIN_MS,
    ONE_DAY_MS,
    async () => {
      const rows =
        (await fetchGasSheetIfConfigured<SensusData>('sensus')) ??
        (await fetchCsvWithTimeout<SensusData>(URL_SENSUS));

      const parseDate = (dateStr: string) => {
        if (!dateStr) return 0;
        try {
          const [datePart, timePart] = String(dateStr).split(' ');
          if (!datePart || !timePart) return 0;
          const [day, month, year] = datePart.split('/');
          const [hour, minute, second] = timePart.split('.');
          return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}`).getTime() || 0;
        } catch {
          return 0;
        }
      };

      return [...rows].sort((a, b) => parseDate(b.Timestamp) - parseDate(a.Timestamp));
    },
    forceRefresh
  );
};

export const fetchUpdateLogData = async (forceRefresh = false): Promise<UpdateLogData[]> => {
  return fetchCachedResource(
    'update_log',
    FIVE_MIN_MS,
    ONE_DAY_MS,
    async () => {
      const rows =
        (await fetchGasSheetIfConfigured<UpdateLogData>('update_log')) ??
        (await fetchCsvWithTimeout<UpdateLogData>(URL_UPDATE_LOG));
      return [...rows].reverse();
    },
    forceRefresh
  );
};

const fetchDenahRows = async (forceRefresh = false): Promise<DenahRow[]> => {
  return fetchCachedResource(
    'denah_kursi',
    FIVE_MIN_MS,
    ONE_DAY_MS,
    async () => {
      return (
        (await fetchGasSheetIfConfigured<DenahRow>('denah_kursi')) ??
        (await fetchCsvWithTimeout<DenahRow>(URL_DENAH_KURSI))
      );
    },
    forceRefresh
  );
};

const fetchStaticDenahByNomor = async (nomorKa: string): Promise<TrainLayout | null> => {
  try {
    const res = await fetch(`/denah/${encodeURIComponent(nomorKa.trim())}.json`);
    if (!res.ok) return null;
    const json = await res.json();
    return decodeTrainLayout(json);
  } catch {
    return null;
  }
};

export const fetchDenahByNomor = async (
  nomorKa: string,
  options?: { forceRefresh?: boolean }
): Promise<TrainLayout | null> => {
  const cleanNomor = String(nomorKa).trim();
  const force = Boolean(options?.forceRefresh);

  const [stationsList, keretaList, denahRows] = await Promise.all([
    fetchStasiunData(force).catch(() => [] as StasiunData[]),
    fetchKeretaData(force).catch(() => [] as KeretaData[]),
    fetchDenahRows(force).catch(() => [] as DenahRow[]),
  ]);

  let sheetDenah: TrainLayout | null = null;
  const row = denahRows.find((r) => String(r.Nomor_KA).trim() === cleanNomor);
  if (row && row.JSON_Denah) {
    try {
      sheetDenah = decodeTrainLayout(JSON.parse(row.JSON_Denah));
    } catch (e) {
      console.error('Gagal parse JSON', e);
    }
  }

  const denahRaw = sheetDenah || (await fetchStaticDenahByNomor(cleanNomor));
  if (!denahRaw) return null;

  const stationMap = buildStationMap(stationsList);
  const resolvedStations = (denahRaw.stations || []).map((st) =>
    resolveStationName(st, stationMap)
  );
  const fallbackRelasi =
    resolvedStations.length >= 2
      ? `${resolvedStations[0]} - ${resolvedStations[resolvedStations.length - 1]}`
      : '';

  const matchingKA = keretaList.find((k) => k.Nomor_KA === cleanNomor);
  const fallbackTipe = matchingKA?.Tipe_Rangkaian || matchingKA?.Tipe_Kursi || '';

  return {
    ...denahRaw,
    relasi: resolveRelasi(denahRaw.relasi, stationMap) || fallbackRelasi,
    stations: resolvedStations,
    tipeRangkaian: denahRaw.tipeRangkaian || fallbackTipe,
  };
};