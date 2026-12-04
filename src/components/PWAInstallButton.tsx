import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'hero' | 'navbar' | 'compact';
}

export function PWAInstallButton({ variant = 'navbar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonClasses =
    variant === 'hero'
      ? 'inline-flex items-center gap-2 bg-slate-800/90 text-white border border-slate-700 font-semibold px-5 py-2.5 rounded-lg text-xs md:text-sm hover:border-[#F58220] hover:text-[#F58220] transition-colors shadow-sm'
      : variant === 'compact'
      ? 'inline-flex items-center gap-1.5 bg-[#F58220] text-white font-semibold px-3 py-1.5 rounded-md text-[11px] hover:bg-[#d97318] transition-colors shadow-sm'
      : 'inline-flex items-center gap-2 bg-[#F58220] text-white px-3.5 py-2 rounded-md text-sm font-semibold hover:bg-[#d97318] transition-colors shadow-sm';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClasses}>
        <Download size={variant === 'compact' ? 13 : 15} />
        <span>Install Aplikasi</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={buttonClasses}
        >
          <Download size={variant === 'compact' ? 13 : 15} />
          <span>Install di iPhone</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-sm">
            <div className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 text-left">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-slate-900">
                  Install SeatKA di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="text-slate-400 hover:text-slate-700 p-1"
                  aria-label="Tutup panduan"
                >
                  <X size={18} />
                </button>
              </div>
              <ol className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#F58220]">1.</span>
                  <span>
                    Tekan tombol <strong className="inline-flex items-center gap-1 text-slate-900">Share <Share size={12} /></strong> di bilah Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#F58220]">2.</span>
                  <span>
                    Gulir ke bawah lalu pilih <strong className="text-slate-900">Add to Home Screen</strong> (Tambahkan ke Layar Utama).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#F58220]">3.</span>
                  <span>
                    Tekan <strong className="text-slate-900">Add</strong>, maka ikon SeatKA siap dipakai seperti aplikasi native.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
