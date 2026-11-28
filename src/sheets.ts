// src/sheets.ts
import Papa from 'papaparse';
import type { TrainLayout } from './types';

// GANTI DENGAN LINK CSV KEDUA TAB LO
const URL_DAFTAR_KA = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=0&single=true&output=csv';
const URL_STASIUN = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=1459772046&single=true&output=csv';
const URL_SENSUS = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=758591430&single=true&output=csv';
const URL_UPDATE_LOG = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=440686723&single=true&output=csv';
const URL_DENAH_KURSI = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRNUX7-N755OVj8Hd-__iOCziD8SgynZGhQovSdT0aCf98TAko_cTUT15yx22qCJQQelmzIPauj-Nlc/pub?gid=627367925&single=true&output=csv';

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

export const fetchKeretaData = async (): Promise<KeretaData[]> => {
  return new Promise((resolve, reject) => {
    Papa.parse(URL_DAFTAR_KA, {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const normalized = (results.data as any[]).map((row) => ({
          ...row,
          Tipe_Rangkaian: row.Tipe_Rangkaian || row.Tipe_Kursi || '',
          Tipe_Kursi: row.Tipe_Kursi || row.Tipe_Rangkaian || '',
        })) as KeretaData[];
        resolve(normalized);
      },
      error: (error) => reject(error),
    });
  });
};

let cachedStations: StasiunData[] | null = null;

export const fetchStasiunData = async (): Promise<StasiunData[]> => {
  if (cachedStations) return cachedStations;
  return new Promise((resolve, reject) => {
    Papa.parse(URL_STASIUN, {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        cachedStations = results.data as StasiunData[];
        resolve(cachedStations);
      },
      error: (error) => reject(error),
    });
  });
};

export const fetchSensusData = async (): Promise<SensusData[]> => {
  return new Promise((resolve, reject) => {
    Papa.parse(URL_SENSUS, {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parseDate = (dateStr: string) => {
          if (!dateStr) return 0;
          try {
            const [datePart, timePart] = dateStr.split(' ');
            const [day, month, year] = datePart.split('/');
            const [hour, minute, second] = timePart.split('.');
            return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}`).getTime();
          } catch (e) { return 0; }
        };

        const sortedData = (results.data as SensusData[]).sort((a, b) => {
          return parseDate(b.Timestamp) - parseDate(a.Timestamp);
        });
        
        resolve(sortedData);
      },
      error: (error) => reject(error),
    });
  });
};

export const fetchUpdateLogData = async (): Promise<UpdateLogData[]> => {
  return new Promise((resolve, reject) => {
    Papa.parse(URL_UPDATE_LOG, {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        // Anggap aja urutannya udah dari atas ke bawah, kita balik biar yang terbaru di atas
        const data = results.data as UpdateLogData[];
        resolve(data.reverse()); 
      },
      error: (error) => reject(error),
    });
  });
};

// FUNGSI BARU: Nembak JSON dari Sheet berdasarkan Nomor KA + resolve kode stasiun ke nama lengkap
export const fetchDenahByNomor = async (nomorKa: string): Promise<TrainLayout | null> => {
  const [stationsList, denahRaw] = await Promise.all([
    fetchStasiunData().catch(() => [] as StasiunData[]),
    new Promise<TrainLayout | null>((resolve, reject) => {
      Papa.parse(URL_DENAH_KURSI, {
        download: true, header: true, skipEmptyLines: true,
        complete: (results) => {
          const row = (results.data as any[]).find(r => String(r.Nomor_KA).trim() === String(nomorKa).trim());
          if (row && row.JSON_Denah) {
            try {
              resolve(JSON.parse(row.JSON_Denah));
            } catch (e) {
              console.error("Gagal parse JSON", e);
              resolve(null);
            }
          } else {
            resolve(null);
          }
        },
        error: (err) => reject(err)
      });
    }),
  ]);

  if (!denahRaw) return null;

  const stationMap = buildStationMap(stationsList);
  const resolvedStations = (denahRaw.stations || []).map((st) => resolveStationName(st, stationMap));
  const fallbackRelasi =
    resolvedStations.length >= 2
      ? `${resolvedStations[0]} - ${resolvedStations[resolvedStations.length - 1]}`
      : '';

  return {
    ...denahRaw,
    relasi: resolveRelasi(denahRaw.relasi, stationMap) || fallbackRelasi,
    stations: resolvedStations,
  };
};