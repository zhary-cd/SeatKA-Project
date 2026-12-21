import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AtSign,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  ImageOff,
  Loader2,
  Train,
  X,
  XCircle,
} from 'lucide-react';
import { formatCarLabel, normalizeSensusStatus } from '../sheets';
import type { SensusData } from '../sheets';
import { formatKelasRingkas, isEksekutifClass } from '../data';

export interface PhotoEvidenceItem {
  originalUrl: string;
  previewUrl: string;
}

export function extractDriveFileId(url: string): string | null {
  const trimmed = url.trim();
  const byPath = trimmed.match(/\/file\/d\/([-\w]{20,})/);
  if (byPath) return byPath[1];
  const byParam = trimmed.match(/[?&]id=([-\w]{20,})/);
  if (byParam) return byParam[1];
  return null;
}

export function parsePhotoEvidenceList(raw: string): PhotoEvidenceItem[] {
  const urls = raw
    .split(/[\s,;\n]+/)
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u));

  return urls.map((originalUrl) => {
    const driveId = extractDriveFileId(originalUrl);
    return {
      originalUrl,
      previewUrl: driveId
        ? `https://drive.google.com/thumbnail?id=${driveId}&sz=w1600`
        : originalUrl,
    };
  });
}

export function getSensusStatusUI(status?: string) {
  switch (normalizeSensusStatus(status)) {
    case 'Disetujui':
      return {
        badge: 'bg-emerald-100 text-emerald-700',
        icon: <CheckCircle2 size={14} />,
        text: 'Disetujui',
        color: 'bg-emerald-500',
      };
    case 'Ditolak':
      return {
        badge: 'bg-red-100 text-red-700',
        icon: <XCircle size={14} />,
        text: 'Ditolak',
        color: 'bg-red-500',
      };
    default:
      return {
        badge: 'bg-amber-100 text-amber-700',
        icon: <Clock size={14} />,
        text: 'Menunggu',
        color: 'bg-amber-500',
      };
  }
}

interface SensusDetailModalProps {
  report: SensusData | null;
  onClose: () => void;
  showSeatMapLink?: boolean;
}

export function SensusDetailModal({
  report,
  onClose,
  showSeatMapLink = true,
}: SensusDetailModalProps) {
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  const detailPhotos = report ? parsePhotoEvidenceList(report.Dokumentasi || '') : [];

  useEffect(() => {
    if (!report) return;
    const photos = parsePhotoEvidenceList(report.Dokumentasi || '');
    setSelectedPhotoIndex(0);
    setPhotoError(false);
    setPhotoLoading(photos.length > 0);
  }, [report]);

  useEffect(() => {
    if (!report) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [report, onClose]);

  if (!report) return null;

  const ui = getSensusStatusUI(report.Status_Review);
  const isRejected = normalizeSensusStatus(report.Status_Review) === 'Ditolak';
  const cleanUsername = (report.Username_Instagram || '').replace(/^@+/, '');
  const initial = cleanUsername ? cleanUsername.charAt(0).toUpperCase() : '?';
  const currentPhoto = detailPhotos[selectedPhotoIndex];

  return (
    <div
      className="fixed inset-0 z-70 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Pelapor & Status */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-100 bg-slate-50 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center font-bold text-sm text-slate-700 shrink-0">
              {initial}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-sm font-bold text-slate-900 truncate">
                <AtSign size={13} className="text-pink-500 shrink-0" />
                <span className="truncate">{cleanUsername || 'anonim'}</span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">{report.Timestamp}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1 ${ui.badge}`}
            >
              {ui.icon} {ui.text}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
              aria-label="Tutup detail"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Isi Detail Laporan */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Identitas KA */}
          <div className="flex items-start gap-2.5">
            <Train size={18} className="text-kai shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-base sm:text-lg leading-snug">
                {report.Nama_Kereta || 'Kereta'}{' '}
                {report.Nomor_Perjalanan && (
                  <span className="text-sm font-normal text-slate-500">
                    (KA {report.Nomor_Perjalanan})
                  </span>
                )}
              </h3>
              {(report.Jenis_Rangkaian || report.Tanggal_Perjalanan) && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                  {report.Jenis_Rangkaian && (
                    <span
                      className={`font-semibold ${
                        isEksekutifClass(report.Jenis_Rangkaian) ? 'text-blue-600' : 'text-kai'
                      }`}
                    >
                      {formatKelasRingkas(report.Jenis_Rangkaian)}
                    </span>
                  )}
                  {report.Jenis_Rangkaian && report.Tanggal_Perjalanan && (
                    <span aria-hidden="true">·</span>
                  )}
                  {report.Tanggal_Perjalanan && <span>Naik {report.Tanggal_Perjalanan}</span>}
                </div>
              )}
            </div>
          </div>

          {/* Detail Kursi & Sarana */}
          <div className="flex flex-wrap gap-2">
            <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
              <span className="text-xs text-slate-500">Kursi</span>
              <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                {report.Nomor_Kursi}
                {report.Huruf_Kursi}
              </span>
            </div>
            <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
              <span className="text-xs text-slate-500">Gerbong</span>
              <span className="font-bold text-slate-900">
                {formatCarLabel(report.Gerbong).replace(/^(?:kereta|gerbong)\s+/i, '')}
              </span>
            </div>
            {report.Nomor_Seri?.trim() && report.Nomor_Seri.trim() !== '-' && (
              <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                <span className="text-xs text-slate-500">Nomor Seri Rangkaian</span>
                <span className="font-mono text-xs font-bold text-slate-900">
                  {report.Nomor_Seri.trim()}
                </span>
              </div>
            )}
            <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
              <span className="text-xs text-slate-500">Jendela</span>
              <span className="text-sm font-bold text-slate-800">
                {report.Keadaan_Jendela || '-'}
              </span>
            </div>
            <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
              <span className="text-xs text-slate-500">Hadap</span>
              <span className="text-sm font-bold text-slate-800">
                {report.Arah_Hadap || '-'}
              </span>
            </div>
            <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
              <span className="text-xs text-slate-500">Sisi</span>
              <span className="text-sm font-bold text-slate-800">{report.Sisi_AD || '-'}</span>
            </div>
            {report.Posisi_Baris_1?.trim() && report.Posisi_Baris_1.trim() !== '-' && (
              <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                <span className="text-xs text-slate-500">Urutan</span>
                <span className="text-sm font-bold text-slate-800">
                  {report.Posisi_Baris_1.trim()}
                </span>
              </div>
            )}
          </div>

          {/* Deskripsi Trainset */}
          {report.Konfigurasi_Rangkaian?.trim() &&
            report.Konfigurasi_Rangkaian.trim() !== '-' && (
              <div className="bg-orange-50/70 border border-orange-200/80 px-3.5 py-2.5 rounded-xl">
                <span className="block text-[11px] font-bold text-slate-500 mb-0.5">
                  Deskripsi Trainset
                </span>
                <p className="text-xs sm:text-sm font-medium text-slate-800 leading-relaxed">
                  {report.Konfigurasi_Rangkaian.trim()}
                </p>
              </div>
            )}

          {/* Catatan Pelapor */}
          {report.Catatan && (
            <div className="bg-slate-50 p-3 rounded-xl rounded-tl-none border border-slate-100">
              <p className="text-sm text-slate-600 italic">&quot;{report.Catatan}&quot;</p>
            </div>
          )}

          {/* Catatan Moderator */}
          {report.Note_Moderasi?.trim() && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs leading-relaxed ${
                isRejected
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <span className="font-bold block mb-0.5">
                {isRejected ? 'Catatan Penolakan / Moderasi' : 'Catatan Moderator'}
              </span>
              <p>{report.Note_Moderasi.trim()}</p>
            </div>
          )}

          {/* Bukti Foto Langsung Render */}
          {currentPhoto && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                  <Camera size={14} className="text-kai" />
                  Bukti Foto
                  {detailPhotos.length > 1 && (
                    <span className="font-normal text-slate-400">
                      ({selectedPhotoIndex + 1}/{detailPhotos.length})
                    </span>
                  )}
                </span>
                <a
                  href={currentPhoto.originalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900"
                >
                  Buka Asli <ExternalLink size={11} />
                </a>
              </div>

              <div className="relative bg-slate-950 rounded-xl min-h-52 max-h-[50vh] flex items-center justify-center overflow-hidden border border-slate-200">
                {photoLoading && !photoError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 z-10 pointer-events-none">
                    <Loader2 className="animate-spin text-kai mb-2" size={26} />
                    <span className="text-xs font-medium">Memuat bukti foto...</span>
                  </div>
                )}

                {photoError ? (
                  <div className="p-6 text-center text-slate-300 max-w-sm">
                    <ImageOff className="mx-auto text-slate-500 mb-2.5" size={32} />
                    <p className="text-sm font-bold text-white mb-1">
                      Pratinjau tidak dapat dimuat
                    </p>
                    <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                      File mungkin masih diset pribadi di Google Drive atau formatnya bukan gambar langsung.
                    </p>
                    <a
                      href={currentPhoto.originalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 bg-kai text-white text-xs font-bold px-4 py-2 rounded-lg hover:bg-[#d97318] transition-colors"
                    >
                      Buka di Google Drive <ExternalLink size={13} />
                    </a>
                  </div>
                ) : (
                  <img
                    key={currentPhoto.previewUrl}
                    src={currentPhoto.previewUrl}
                    alt={`Bukti foto ${report.Nama_Kereta || 'Kereta'} Kursi ${report.Nomor_Kursi}${report.Huruf_Kursi}`}
                    onLoad={() => setPhotoLoading(false)}
                    onError={() => {
                      setPhotoLoading(false);
                      setPhotoError(true);
                    }}
                    className={`max-h-[50vh] w-full object-contain transition-opacity duration-200 ${
                      photoLoading ? 'opacity-0' : 'opacity-100'
                    }`}
                  />
                )}

                {detailPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoError(false);
                        setPhotoLoading(true);
                        setSelectedPhotoIndex(
                          (prev) => (prev - 1 + detailPhotos.length) % detailPhotos.length
                        );
                      }}
                      className="absolute left-2 top-1/2 -translate-y-1/2 bg-slate-900/80 text-white p-1.5 rounded-full hover:bg-slate-900 transition-colors"
                      aria-label="Foto sebelumnya"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoError(false);
                        setPhotoLoading(true);
                        setSelectedPhotoIndex((prev) => (prev + 1) % detailPhotos.length);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 bg-slate-900/80 text-white p-1.5 rounded-full hover:bg-slate-900 transition-colors"
                      aria-label="Foto berikutnya"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Modal */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-50 border-t border-slate-100 shrink-0">
          <div>
            {showSeatMapLink && report.Nomor_Perjalanan && (
              <Link
                to={`/seatmap/${encodeURIComponent(
                  report.Nomor_Perjalanan.replace(/^ka\s*/i, '').trim()
                )}`}
                onClick={onClose}
                className="inline-flex items-center gap-1 text-xs font-bold text-kai hover:underline"
              >
                Lihat Denah KA {report.Nomor_Perjalanan.replace(/^ka\s*/i, '').trim()}{' '}
                <ArrowUpRight size={13} />
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 px-4 py-2 rounded-lg transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
