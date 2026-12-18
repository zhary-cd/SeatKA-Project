import { useEffect } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  HelpCircle,
  LayoutGrid,
  MessageSquare,
  Send,
  ShieldCheck,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';

interface SensusHowItWorksModalProps {
  open: boolean;
  onClose: () => void;
  onGoContribute?: () => void;
  showContributeShortcut?: boolean;
}

const STEPS = [
  {
    num: '01',
    title: 'Kirim Laporan dari Perjalanan',
    desc: 'Buka tab Kontribusi lalu isi Form Sensus saat atau setelah naik kereta. Catat nomor KA, kereta/gerbong, nomor kursi, kondisi jendela, arah hadap, serta sisi kolom A/D. Tambah foto dokumentasi agar verifikasi makin akurat.',
    icon: Send,
    accent: 'text-kai bg-orange-50 border-orange-200',
  },
  {
    num: '02',
    title: 'Tampil Terbuka di Forum',
    desc: 'Laporan yang masuk langsung muncul di tab Forum dengan status awal Menunggu. Pengguna lain bisa mengklik kartu laporan untuk melihat detail kursi maupun bukti fotonya.',
    icon: MessageSquare,
    accent: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  {
    num: '03',
    title: 'Tinjauan & Moderasi Data',
    desc: 'Moderator mengecek kecocokan seri rangkaian, nomor kursi, dan bukti foto. Laporan valid ditandai Disetujui, sedangkan laporan keliru atau kurang jelas diberi status Ditolak beserta catatan moderasi.',
    icon: ShieldCheck,
    accent: 'text-blue-700 bg-blue-50 border-blue-200',
  },
  {
    num: '04',
    title: 'Update Denah & Leaderboard',
    desc: 'Data yang Disetujui dipakai untuk melengkapi atau merevisi denah kursi SeatKA, dicatat di tab Update, dan dihitung sebagai kontribusi pada Leaderboard Statistik (untuk laporan non-anonim).',
    icon: Trophy,
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
];

export function SensusHowItWorksModal({
  open,
  onClose,
  onGoContribute,
  showContributeShortcut = true,
}: SensusHowItWorksModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-70 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sensus-how-title"
    >
      <div
        className="bg-white rounded-2xl max-w-xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-100 bg-slate-50 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <HelpCircle size={18} className="text-kai" />
            </div>
            <div className="min-w-0">
              <h2
                id="sensus-how-title"
                className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight truncate"
              >
                Cara Kerja Sensus SeatKA
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                Dari laporan penumpang hingga masuk ke denah kursi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
            aria-label="Tutup panduan sensus"
          >
            <X size={18} />
          </button>
        </div>

        {/* Isi Panduan */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* 4 Langkah Alur Sensus */}
          <div className="space-y-3">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80"
                >
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${step.accent}`}
                  >
                    <Icon size={17} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                      <span className="font-mono tabular-nums text-slate-400 mr-1.5">
                        {step.num}.
                      </span>
                      {step.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Arti Status Laporan */}
          <div className="border-t border-slate-100 pt-3.5">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-2.5">
              Arti Status di Forum
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 mb-0.5">
                  <Clock size={13} className="shrink-0" />
                  <span>Menunggu</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">
                  Baru masuk &amp; sedang antre dicek moderator.
                </p>
              </div>
              <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 mb-0.5">
                  <CheckCircle2 size={13} className="shrink-0" />
                  <span>Disetujui</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">
                  Terverifikasi &amp; siap diterapkan ke denah.
                </p>
              </div>
              <div className="bg-red-50/70 border border-red-200/80 rounded-xl px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-red-800 mb-0.5">
                  <XCircle size={13} className="shrink-0" />
                  <span>Ditolak</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">
                  Data kurang cocok / butuh bukti tambahan.
                </p>
              </div>
            </div>
          </div>

          {/* Tips singkat foto */}
          <div className="flex items-start gap-2.5 bg-slate-900 text-slate-200 rounded-xl px-3.5 py-3 text-xs leading-relaxed">
            <Camera size={15} className="text-kai shrink-0 mt-0.5" />
            <p>
              <span className="font-bold text-white">Tips dokumentasi:</span>{' '}
              Foto menyamping agar nomor kursi sekaligus posisi jendela (atau sekat pilarnya) terlihat jelas dalam satu frame.
            </p>
          </div>
        </div>

        {/* Footer Modal */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-100 shrink-0">
          <div>
            {showContributeShortcut && onGoContribute && (
              <button
                type="button"
                onClick={onGoContribute}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-kai hover:underline cursor-pointer"
              >
                <LayoutGrid size={13} />
                Buka Tab Kontribusi
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 px-4 py-2 rounded-lg transition-colors cursor-pointer"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
