/**
 * SeatKA - Google Apps Script Helper
 * 1. Otomatis membuka izin publik ("Anyone with the link - Viewer") untuk foto bukti sensus dari Google Form.
 * 2. Endpoint JSON anti-jebol menggunakan CacheService + LockService + Chunking (>100KB aman).
 *
 * Cara pasang:
 * Google Sheets -> Ekstensi -> Apps Script -> Tempel semua kode ini -> Simpan.
 */

// ============================================================
// KONFIGURASI NAMA TAB & KOLOM (Sesuaikan jika nama tab beda)
// ============================================================
const SHEET_CONFIG = {
  SENSUS_TAB_NAME: 'Data Sensus',       // Nama tab hasil Google Form Sensus
  FOTO_COLUMN_NAME: 'Dokumentasi',      // Nama header kolom link foto
  CACHE_TTL_SECONDS: 600,               // 10 menit cache RAM Google
  CHUNK_SIZE: 85000,                    // Aman di bawah limit 100KB per key CacheService
};

const SHEET_TABS = {
  daftar_ka: 'Database Kereta',
  stasiun: 'Daftar Stasiun',
  denah_kursi: 'Denah Kursi',
  update_log: 'Update Kursi',
  sensus: 'Data Sensus',
};

// ============================================================
// 1. OTOMATIS BUKA IZIN FOTO SAAT FORM MASUK (Trigger: On form submit)
// ============================================================
function bukaIzinFoto(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet =
      (e && e.range && e.range.getSheet()) ||
      ss.getSheetByName(SHEET_CONFIG.SENSUS_TAB_NAME);
    if (!sheet) return;

    const row = e && e.range ? e.range.getRow() : sheet.getLastRow();
    if (row < 2) return;

    const lastCol = sheet.getLastColumn();
    const headers = sheet
      .getRange(1, 1, 1, lastCol)
      .getValues()[0]
      .map((h) => String(h).trim().toLowerCase());

    const colIdx = headers.indexOf(SHEET_CONFIG.FOTO_COLUMN_NAME.toLowerCase()) + 1;
    if (colIdx < 1) return;

    const cellValue = String(sheet.getRange(row, colIdx).getValue() || '');
    unlockDriveLinksFromText_(cellValue);

    // Sekalian segarkan cache API kalau ada laporan baru
    clearSeatKACache();
  } catch (err) {
    console.error('Gagal bukaIzinFoto:', err);
  }
}

// ============================================================
// 2. BUKA SEMUA FOTO LAMA SEKALI KLIK (Jalankan manual 1x di Editor)
// ============================================================
function bukaSemuaFotoLama() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_CONFIG.SENSUS_TAB_NAME);
  if (!sheet) {
    throw new Error('Tab "' + SHEET_CONFIG.SENSUS_TAB_NAME + '" tidak ditemukan.');
  }

  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2) return;

  const headers = sheet
    .getRange(1, 1, 1, lastCol)
    .getValues()[0]
    .map((h) => String(h).trim().toLowerCase());
  const colIdx = headers.indexOf(SHEET_CONFIG.FOTO_COLUMN_NAME.toLowerCase()) + 1;
  if (colIdx < 1) {
    throw new Error('Kolom "' + SHEET_CONFIG.FOTO_COLUMN_NAME + '" tidak ditemukan.');
  }

  const values = sheet.getRange(2, colIdx, lastRow - 1, 1).getValues();
  let successCount = 0;

  for (let i = 0; i < values.length; i++) {
    const text = String(values[i][0] || '').trim();
    if (text) {
      successCount += unlockDriveLinksFromText_(text);
    }
  }

  Logger.log('Selesai! Total file Drive yang dibuka izinnya: ' + successCount);
}

function unlockDriveLinksFromText_(rawText) {
  if (!rawText) return 0;
  // Mendukung multiple URL (dipisah koma/spasi/baris baru) dari GForm
  const ids = rawText.match(/[-\w]{25,}/g);
  if (!ids) return 0;

  let unlocked = 0;
  const seen = {};
  for (let i = 0; i < ids.length; i++) {
    const fileId = ids[i];
    if (seen[fileId]) continue;
    seen[fileId] = true;
    try {
      const file = DriveApp.getFileById(fileId);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      unlocked++;
    } catch (err) {
      console.warn('Lewati ID ' + fileId + ': ' + err.message);
    }
  }
  return unlocked;
}

// ============================================================
// 3. API JSON ANTI-STAMPEDE (CacheService + LockService)
//    Opsional jika ingin endpoint Web App selain Publish-to-Web CSV
// ============================================================
function doGet(e) {
  const key = ((e && e.parameter && e.parameter.sheet) || 'all').toLowerCase();
  const validKeys = ['daftar_ka', 'stasiun', 'denah_kursi', 'update_log', 'sensus', 'all'];
  const target = validKeys.indexOf(key) !== -1 ? key : 'all';

  // 1. Cek RAM Cache dulu (tanpa menyentuh Spreadsheet -> super cepat!)
  let cachedJson = readChunkedCache_('seatka_v1_' + target);
  if (cachedJson) {
    return jsonResponse_(cachedJson);
  }

  // 2. Kalau cache kosong, kunci dengan LockService agar 1000 request bersamaan
  //    tidak menumpuk baca Spreadsheet berbarengan (anti-stampede)
  const lock = LockService.getScriptLock();
  const hasLock = lock.tryLock(10000);

  try {
    // Double-check cache setelah antri lock
    cachedJson = readChunkedCache_('seatka_v1_' + target);
    if (cachedJson) {
      return jsonResponse_(cachedJson);
    }

    const payload = buildPayload_(target);
    const serialized = JSON.stringify(payload);
    writeChunkedCache_('seatka_v1_' + target, serialized, SHEET_CONFIG.CACHE_TTL_SECONDS);

    return jsonResponse_(serialized);
  } finally {
    if (hasLock) lock.releaseLock();
  }
}

// Trigger opsional: On edit -> bersihkan cache agar perubahan sheet cepat tayang
function clearSeatKACache() {
  const cache = CacheService.getScriptCache();
  const keys = ['daftar_ka', 'stasiun', 'denah_kursi', 'update_log', 'sensus', 'all'];
  const toRemove = [];
  keys.forEach((k) => {
    const prefix = 'seatka_v1_' + k;
    toRemove.push(prefix + '_meta');
    for (let i = 0; i < 15; i++) {
      toRemove.push(prefix + '_' + i);
    }
  });
  cache.removeAll(toRemove);
}

function buildPayload_(target) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (target === 'all') {
    const result = {};
    Object.keys(SHEET_TABS).forEach((k) => {
      result[k] = sheetToObjects_(ss.getSheetByName(SHEET_TABS[k]));
    });
    return { updatedAt: new Date().toISOString(), data: result };
  }
  return {
    updatedAt: new Date().toISOString(),
    data: sheetToObjects_(ss.getSheetByName(SHEET_TABS[target])),
  };
}

function sheetToObjects_(sheet) {
  if (!sheet) return [];
  const rows = sheet.getDataRange().getValues();
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => String(h).trim());
  const out = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    let hasValue = false;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const header = headers[c];
      if (!header) continue;
      const val = row[c];
      if (val !== '' && val !== null && val !== undefined) {
        hasValue = true;
      }
      obj[header] = val instanceof Date ? Utilities.formatDate(val, Session.getScriptTimeZone(), 'dd/MM/yyyy HH.mm.ss') : String(val ?? '');
    }
    if (hasValue) out.push(obj);
  }
  return out;
}

function writeChunkedCache_(prefix, str, ttlSeconds) {
  const cache = CacheService.getScriptCache();
  const totalChunks = Math.ceil(str.length / SHEET_CONFIG.CHUNK_SIZE);
  const entries = {};
  entries[prefix + '_meta'] = String(totalChunks);
  for (let i = 0; i < totalChunks; i++) {
    entries[prefix + '_' + i] = str.slice(
      i * SHEET_CONFIG.CHUNK_SIZE,
      (i + 1) * SHEET_CONFIG.CHUNK_SIZE
    );
  }
  cache.putAll(entries, ttlSeconds);
}

function readChunkedCache_(prefix) {
  const cache = CacheService.getScriptCache();
  const meta = cache.get(prefix + '_meta');
  if (!meta) return null;

  const totalChunks = parseInt(meta, 10);
  if (!totalChunks || totalChunks < 1) return null;

  const chunkKeys = [];
  for (let i = 0; i < totalChunks; i++) {
    chunkKeys.push(prefix + '_' + i);
  }
  const chunks = cache.getAll(chunkKeys);
  let combined = '';
  for (let i = 0; i < totalChunks; i++) {
    const part = chunks[prefix + '_' + i];
    if (typeof part !== 'string') return null;
    combined += part;
  }
  return combined;
}

function jsonResponse_(jsonText) {
  return ContentService.createTextOutput(jsonText).setMimeType(
    ContentService.MimeType.JSON
  );
}
