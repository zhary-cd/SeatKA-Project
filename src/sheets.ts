// src/sheets.ts
import Papa from 'papaparse';
import type { TrainLayout } from './types';
import { decodeTrainLayout } from './utils/seatLayoutCodec';

const URL_DAFTAR_KA =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=0&single=true&output=csv';
const URL_STASIUN =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=1459772046&single=true&output=csv';
const URL_SENSUS =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=256183008&single=true&output=csv';
const URL_UPDATE_LOG =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=440686723&single=true&output=csv';
const URL_DENAH_KURSI =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=627367925&single=true&output=csv';

const DEFAULT_GAS_API_URL =
  'https://script.google.com/macros/s/AKfycbxZKPBUunhhXuJ_gR7P8B0OwHPQrt5hBai2IRu7_ZIJRJrndOoh2bxZYMxLMLtCgxgiAw/exec';
const OPTIONAL_GAS_API_URL = (
  import.meta.env.VITE_GAS_API_URL || DEFAULT_GAS_API_URL
).trim();

export interface KeretaData {
  Nama_KA: string;
  Nomor_KA: string;
  Tipe_Kursi: string;
  Tipe_Rangkaian?: string;
  Rangkaian_Ekonomi?: string;
  Rangkaian_Eksekutif?: string;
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
  Tanggal_Perjalanan?: string;
  Jenis_Rangkaian?: string;
  Nomor_Seri?: string;
  Konfigurasi_Rangkaian?: string;
  Nomor_Kursi: string;
  Huruf_Kursi: string;
  Gerbong: string;
  Keadaan_Jendela: string;
  Arah_Hadap: string;
  Sisi_AD: string;
  Posisi_Baris_1?: string;
  Catatan: string;
  Dokumentasi: string;
  Username_Instagram: string;
  Status_Review?: 'Pending' | 'Disetujui' | 'Ditolak' | 'Banned';
  Note_Moderasi?: string;
}

export interface UpdateLogData {
  Tanggal: string;
  Nama_KA: string;
  Nomor_KA: string;
  Label: string;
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

const CACHE_PREFIX = 'seatka_cache_v2_';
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

export const SEATKA_REFRESH_EVENT = 'seatka:force-refresh';
let forceGasRefreshUntil = 0;

export function triggerGlobalRefresh(): void {
  memoryCache.clear();
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
  forceGasRefreshUntil = Date.now() + 8000;
  window.dispatchEvent(new CustomEvent(SEATKA_REFRESH_EVENT));
}

async function fetchCsvWithTimeout<T>(
  url: string,
  timeoutMs = 9000,
  forceRefresh = false
): Promise<T[]> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const targetUrl = forceRefresh
      ? `${url}${url.includes('?') ? '&' : '?'}_t=${Date.now()}`
      : url;
    const res = await fetch(targetUrl, {
      signal: controller.signal,
    });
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

interface GasFetchResult<T> {
  data: T[];
  isStaleOnRefresh: boolean;
}

async function fetchGasSheetIfConfigured<T>(
  sheetKey: string,
  forceRefresh = false,
  timeoutMs = 8000
): Promise<GasFetchResult<T> | null> {
  if (!OPTIONAL_GAS_API_URL) return null;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const sep = OPTIONAL_GAS_API_URL.includes('?') ? '&' : '?';
    const shouldRefreshGas = forceRefresh || Date.now() < forceGasRefreshUntil;
    const refreshParam = shouldRefreshGas ? `&refresh=1&_t=${Date.now()}` : '';
    const res = await fetch(
      `${OPTIONAL_GAS_API_URL}${sep}sheet=${encodeURIComponent(sheetKey)}${refreshParam}`,
      {
        signal: controller.signal,
      }
    );
    if (!res.ok) return null;
    const json = await res.json();
    let isStaleOnRefresh = false;
    if (shouldRefreshGas && json && typeof json.updatedAt === 'string') {
      const updatedMs = Date.parse(json.updatedAt);
      if (!Number.isNaN(updatedMs) && Date.now() - updatedMs > 45_000) {
        isStaleOnRefresh = true;
      }
    }
    if (json && Array.isArray(json.data)) {
      return { data: json.data as T[], isStaleOnRefresh };
    }
    return null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchSheetRowsWithFallback<T>(
  sheetKey: string,
  csvUrl: string,
  forceRefresh = false
): Promise<T[]> {
  const gasRes = await fetchGasSheetIfConfigured<T>(sheetKey, forceRefresh);
  if (gasRes && !gasRes.isStaleOnRefresh) {
    return gasRes.data;
  }
  try {
    return await fetchCsvWithTimeout<T>(csvUrl, 9000, forceRefresh);
  } catch (csvErr) {
    if (gasRes) {
      return gasRes.data;
    }
    throw csvErr;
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

export const buildReverseStationMap = (stations: StasiunData[]): Record<string, string> => {
  const map: Record<string, string> = {};
  stations.forEach((st) => {
    const kode = st.Kode_Stasiun?.trim().toUpperCase();
    const nama = st.Nama_Stasiun?.trim();
    if (kode && nama) {
      map[nama.toUpperCase()] = kode;
      const withoutPrefix = nama.replace(/^stasiun\s+/i, '').trim().toUpperCase();
      if (withoutPrefix) {
        map[withoutPrefix] = kode;
      }
    }
  });
  return map;
};

export const resolveStationName = (codeOrName: string, stationMap: Record<string, string>): string => {
  const trimmed = codeOrName?.trim() || '';
  if (!trimmed) return '';
  return stationMap[trimmed.toUpperCase()] || trimmed;
};

export const resolveStationCode = (
  codeOrName: string,
  stationMap: Record<string, string>,
  reverseStationMap: Record<string, string>
): string => {
  const trimmed = codeOrName?.trim() || '';
  if (!trimmed) return '';
  const upper = trimmed.toUpperCase();
  if (stationMap[upper]) return upper;
  const withoutPrefix = upper.replace(/^STASIUN\s+/, '').trim();
  return reverseStationMap[upper] || reverseStationMap[withoutPrefix] || trimmed;
};

const EMPTY_CLASS_TOKENS = new Set([
  'tidak ada',
  'tidak tersedia',
  'none',
  'kosong',
  'n/a',
  '-',
  '--',
]);

export const cleanRangkaianToken = (raw?: unknown): string => {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return '';
  if (EMPTY_CLASS_TOKENS.has(cleaned.toLowerCase())) return '';
  return cleaned;
};

export const parseTipeRangkaianList = (raw?: string): string[] => {
  if (!raw) return [];
  return String(raw)
    .split(/[,/+|]+/)
    .map((item) => cleanRangkaianToken(item))
    .filter(Boolean);
};

export const parseNomorKaList = (raw?: string): string[] => {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  String(raw)
    .split(/[,;/\n]+/)
    .forEach((part) => {
      const cleaned = part.replace(/^ka\s+/i, '').trim();
      if (cleaned && !seen.has(cleaned)) {
        seen.add(cleaned);
        out.push(cleaned);
      }
    });
  return out;
};

export const normalizeSensusStatus = (
  status?: string
): 'Pending' | 'Disetujui' | 'Ditolak' | 'Banned' => {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'disetujui' || s === 'valid' || s === 'approved') return 'Disetujui';
  if (s === 'ditolak' || s === 'rejected') return 'Ditolak';
  if (s === 'banned' || s === 'ban' || s === 'spam' || s === 'hidden') return 'Banned';
  return 'Pending';
};

export const formatCarLabel = (raw?: string): string => {
  const val = String(raw || '').trim();
  if (!val) return '-';
  if (/^\d+$/.test(val)) return `Gerbong ${val}`;
  return val;
};

export const isAlwaysForwardClass = (rawJenis?: string): boolean => {
  const low = String(rawJenis || '')
    .toLowerCase()
    .replace(/[()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!low) return false;

  if (
    /\b(eks|ekse|eksekutif|k1|luxury|panoramic|compartment|suite|priority)\b/.test(
      low
    )
  ) {
    return true;
  }

  if (
    /\b(eko|ekonomi|k3)\b/.test(low) &&
    (low.includes('new gen') ||
      low.includes('new generation') ||
      /\bng\b/.test(low) ||
      low.includes('ssng') ||
      low.includes('modif') ||
      low.includes('retrofit'))
  ) {
    return true;
  }

  if (
    low.includes('ssng') ||
    low.includes('new gen') ||
    low.includes('new generation')
  ) {
    return true;
  }

  return false;
};

export const resolveRelasi = (relasi: string, stationMap: Record<string, string>): string => {
  if (!relasi) return '';
  const parts = relasi.split(/\s*[-–→]\s*/);
  if (parts.length >= 2) {
    return parts.map((p) => resolveStationName(p, stationMap)).join(' - ');
  }
  return resolveStationName(relasi, stationMap);
};

export const resolveRelasiCodes = (
  relasi: string,
  stationMap: Record<string, string>,
  reverseStationMap: Record<string, string>
): string => {
  if (!relasi) return '';
  const parts = relasi.split(/\s*[-–→]\s*/);
  if (parts.length >= 2) {
    return parts
      .map((p) => resolveStationCode(p, stationMap, reverseStationMap))
      .join(' - ');
  }
  return resolveStationCode(relasi, stationMap, reverseStationMap);
};

export const fetchKeretaData = async (forceRefresh = false): Promise<KeretaData[]> => {
  return fetchCachedResource(
    'daftar_ka',
    FIVE_MIN_MS,
    ONE_DAY_MS,
    async () => {
      const rows = await fetchSheetRowsWithFallback<any>(
        'daftar_ka',
        URL_DAFTAR_KA,
        forceRefresh
      );
      return rows.map((row) => {
        const rangEkonomi = cleanRangkaianToken(row.Rangkaian_Ekonomi);
        const rangEksekutif = cleanRangkaianToken(row.Rangkaian_Eksekutif);
        const legacyTipe = parseTipeRangkaianList(
          row.Tipe_Rangkaian || row.Tipe_Kursi
        ).join(', ');
        const tipe =
          [rangEkonomi, rangEksekutif].filter(Boolean).join(', ') || legacyTipe;

        return {
          Nama_KA: String(row.Nama_KA || '').trim(),
          Nomor_KA: String(row.Nomor_KA || '').trim(),
          Rangkaian_Ekonomi: rangEkonomi,
          Rangkaian_Eksekutif: rangEksekutif,
          Tipe_Rangkaian: tipe,
          Tipe_Kursi: tipe,
          Kode_Keberangkatan: String(row.Kode_Keberangkatan || '').trim(),
          Kode_Tujuan: String(row.Kode_Tujuan || '').trim(),
          Rute_Stasiun: String(row.Rute_Stasiun || '').trim(),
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
      const rows = await fetchSheetRowsWithFallback<StasiunData>(
        'stasiun',
        URL_STASIUN,
        forceRefresh
      );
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
      const rows = await fetchSheetRowsWithFallback<Record<string, unknown>>(
        'sensus',
        URL_SENSUS,
        forceRefresh
      );

      const pick = (
        row: Record<string, unknown>,
        keys: string[],
        fuzzyMatcher?: (normalizedHeader: string) => boolean
      ): string => {
        for (const key of keys) {
          const val = row[key];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            return String(val).trim();
          }
        }
        if (fuzzyMatcher) {
          for (const [header, val] of Object.entries(row)) {
            if (val === undefined || val === null) continue;
            const trimmed = String(val).trim();
            if (!trimmed) continue;
            const normHeader = header.toLowerCase().replace(/[_-]+/g, ' ').trim();
            if (fuzzyMatcher(normHeader)) {
              return trimmed;
            }
          }
        }
        return '';
      };

      const parseDate = (dateStr: string) => {
        if (!dateStr) return 0;
        try {
          const [datePart, timePart] = String(dateStr).trim().split(' ');
          if (!datePart) return 0;
          const [day, month, year] = datePart.split('/');
          if (!day || !month || !year) return 0;
          const [hour = '00', minute = '00', second = '00'] = (timePart || '').split(/[.:]/);
          return (
            new Date(
              `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T${hour.padStart(
                2,
                '0'
              )}:${minute.padStart(2, '0')}:${second.padStart(2, '0')}`
            ).getTime() || 0
          );
        } catch {
          return 0;
        }
      };

      return [...rows]
        .map((row) => {
          const timestamp = pick(
            row,
            ['Timestamp', 'Cap waktu', 'Cap Waktu', 'Waktu'],
            (h) => h.includes('timestamp') || h.includes('cap waktu')
          );
          const namaKereta = pick(row, ['Nama Kereta', 'Nama_Kereta']);
          const nomorPerjalanan = pick(row, ['Nomor Perjalanan', 'Nomor_Perjalanan']);
          const tanggalPerjalanan = pick(row, ['Tanggal Perjalanan', 'Tanggal_Perjalanan']).replace(
            /\s+00[:.]00(?:[:.]00)?$/,
            ''
          );
          const jenisRangkaian = pick(row, [
            'Jenis Rangkaian / Kelas',
            'Jenis_Rangkaian',
            'Kelas',
          ]);
          const nomorSeri = pick(
            row,
            [
              'Nomor Seri Rangkaian',
              'Nomor_Seri_Rangkaian',
              'Nomor Seri Kereta',
              'Nomor Seri Gerbong',
              'Nomor Seri',
              'Nomor_Seri',
              'Kode Sarana',
              'Kode_Sarana',
              'Seri Rangkaian',
            ],
            (h) => h.includes('nomor seri') || h.includes('kode sarana') || h.includes('seri rangkaian')
          );
          const konfigurasiRangkaian = pick(
            row,
            [
              'Konfigurasi Rangkaian / Trainset',
              'Konfigurasi Rangkaian',
              'Konfigurasi Rangkaian (Trainset)',
              'Konfigurasi_Rangkaian',
              'Susunan Rangkaian',
              'Trainset',
              'Trainset Rangkaian',
            ],
            (h) =>
              h.includes('trainset') ||
              h.includes('konfigurasi rangkaian') ||
              h.includes('susunan rangkaian')
          );
          const usernamePelapor = pick(row, [
            'Username Pelapor',
            'Username_Instagram',
            'Username',
          ]);
          const rawArahHadap = pick(row, ['Arah Hadap Kursi', 'Arah_Hadap']);
          const arahHadap =
            rawArahHadap && rawArahHadap !== '-'
              ? rawArahHadap
              : isAlwaysForwardClass(jenisRangkaian)
              ? 'Searah laju kereta'
              : '';
          const gerbong = pick(
            row,
            [
              'Kereta',
              'Kereta / Kelas',
              'Posisi Kereta',
              'Gerbong',
              'Nomor Kereta / Gerbong',
            ],
            (h) =>
              h.includes('gerbong') ||
              (h.includes('kereta') &&
                !h.includes('nama') &&
                !h.includes('arah') &&
                !h.includes('seri') &&
                !h.includes('tanggal') &&
                !h.includes('nomor perjalanan'))
          );
          const nomorKursi = pick(row, ['Nomor Kursi', 'Nomor_Kursi']);
          const hurufKursi = pick(row, ['Huruf Kursi', 'Huruf_Kursi']);
          const keadaanJendela = pick(row, ['Keadaan Jendela', 'Keadaan_Jendela']);
          const sisiAD = pick(row, [
            'Posisi Kolom A dan D (menurut arah laju kereta)',
            'Posisi Kolom A dan D',
            'Sisi_AD',
          ]);
          const posisiBaris1 = pick(
            row,
            [
              'Posisi Baris 1 (menurut arah laju kereta)',
              'Posisi Baris 1',
              'Posisi_Baris_1',
              'Urutan Baris',
            ],
            (h) =>
              h.includes('posisi baris') ||
              h.includes('baris 1') ||
              h.includes('urutan baris')
          );
          const catatan = pick(row, ['Catatan']);
          const dokumentasi = pick(row, ['Dokumentasi Foto', 'Dokumentasi']);
          const statusReview = normalizeSensusStatus(
            pick(row, ['Status_Review', 'Status Review'])
          );
          const noteModerasi = pick(
            row,
            [
              'Note Moderasi',
              'Note_Moderasi',
              'Catatan Moderasi',
              'Catatan_Moderasi',
              'Catatan Moderator',
            ],
            (h) => h.includes('moderasi') || h.includes('moderator')
          );

          return {
            Timestamp: timestamp,
            Nama_Kereta: namaKereta,
            Nomor_Perjalanan: nomorPerjalanan,
            Tanggal_Perjalanan: tanggalPerjalanan,
            Jenis_Rangkaian: jenisRangkaian,
            Nomor_Seri: nomorSeri,
            Konfigurasi_Rangkaian: konfigurasiRangkaian,
            Nomor_Kursi: nomorKursi,
            Huruf_Kursi: hurufKursi,
            Gerbong: gerbong,
            Keadaan_Jendela: keadaanJendela,
            Arah_Hadap: arahHadap,
            Sisi_AD: sisiAD,
            Posisi_Baris_1: posisiBaris1,
            Catatan: catatan,
            Dokumentasi: dokumentasi,
            Username_Instagram: usernamePelapor,
            Status_Review: statusReview,
            Note_Moderasi: noteModerasi,
          } as SensusData;
        })
        .filter(
          (item) =>
            Boolean(
              item.Timestamp ||
                item.Nama_Kereta ||
                item.Nomor_Perjalanan ||
                item.Nomor_Kursi
            )
        )
        .sort((a, b) => parseDate(b.Timestamp) - parseDate(a.Timestamp));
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
      const rows = await fetchSheetRowsWithFallback<UpdateLogData>(
        'update_log',
        URL_UPDATE_LOG,
        forceRefresh
      );
      return [...rows]
        .map((row) => ({
          Tanggal: String(row.Tanggal || '')
            .trim()
            .replace(/\s+00[:.]00(?:[:.]00)?$/, ''),
          Nama_KA: String(row.Nama_KA || '').trim(),
          Nomor_KA: String(row.Nomor_KA || '').trim(),
          Label: String(row.Label || '').trim(),
          Tipe_Rangkaian: String(row.Tipe_Rangkaian || '').trim(),
          Keterangan: String(row.Keterangan || '').trim(),
        }))
        .filter((row) => row.Keterangan || row.Nama_KA || row.Nomor_KA || row.Label)
        .reverse();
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
      return fetchSheetRowsWithFallback<DenahRow>(
        'denah_kursi',
        URL_DENAH_KURSI,
        forceRefresh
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
  options?: { forceRefresh?: boolean; preserveStationCodes?: boolean }
): Promise<TrainLayout | null> => {
  const cleanNomor = String(nomorKa).trim();
  const force = Boolean(options?.forceRefresh);
  const preserveCodes = Boolean(options?.preserveStationCodes);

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
  const reverseStationMap = buildReverseStationMap(stationsList);
  const matchingKA = keretaList.find((k) => String(k.Nomor_KA).trim() === cleanNomor);

  const masterStations = matchingKA?.Rute_Stasiun
    ? matchingKA.Rute_Stasiun.split(',').map((s) => s.trim()).filter(Boolean)
    : [];
  const rawStations = masterStations.length > 0 ? masterStations : denahRaw.stations || [];

  const masterRelasi =
    matchingKA?.Kode_Keberangkatan && matchingKA?.Kode_Tujuan
      ? `${matchingKA.Kode_Keberangkatan} - ${matchingKA.Kode_Tujuan}`
      : '';
  const rawRelasi = masterRelasi || denahRaw.relasi || '';

  const finalStations = preserveCodes
    ? rawStations.map((st) => resolveStationCode(st, stationMap, reverseStationMap))
    : rawStations.map((st) => resolveStationName(st, stationMap));

  const fallbackRelasi =
    finalStations.length >= 2
      ? `${finalStations[0]} - ${finalStations[finalStations.length - 1]}`
      : '';

  const finalRelasi = preserveCodes
    ? resolveRelasiCodes(rawRelasi, stationMap, reverseStationMap) || fallbackRelasi
    : resolveRelasi(rawRelasi, stationMap) || fallbackRelasi;

  const masterTipe = matchingKA?.Tipe_Rangkaian || matchingKA?.Tipe_Kursi || '';
  const denahTipe = parseTipeRangkaianList(denahRaw.tipeRangkaian).join(', ');
  const rawBalikArah = String(denahRaw.balikArahDi || '').trim();
  const finalBalikArah = rawBalikArah
    ? preserveCodes
      ? resolveStationCode(rawBalikArah, stationMap, reverseStationMap)
      : resolveStationName(rawBalikArah, stationMap)
    : '';

  return {
    ...denahRaw,
    namaKa: matchingKA?.Nama_KA || denahRaw.namaKa,
    relasi: finalRelasi,
    stations: finalStations,
    ...(finalBalikArah ? { balikArahDi: finalBalikArah } : {}),
    tipeRangkaian: masterTipe || denahTipe,
  };
};