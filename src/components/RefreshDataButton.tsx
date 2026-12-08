import { useState, useRef, useEffect } from 'react';
import { RefreshCw, Check } from 'lucide-react';
import { triggerGlobalRefresh } from '../sheets';

interface RefreshDataButtonProps {
  variant?: 'navbar' | 'floating';
}

export function RefreshDataButton({ variant = 'navbar' }: RefreshDataButtonProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [done, setDone] = useState(false);
  const timerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (doneTimerRef.current) window.clearTimeout(doneTimerRef.current);
    };
  }, []);

  const handleRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setDone(false);
    triggerGlobalRefresh();

    timerRef.current = window.setTimeout(() => {
      setRefreshing(false);
      setDone(true);
      doneTimerRef.current = window.setTimeout(() => setDone(false), 1800);
    }, 650);
  };

  if (variant === 'floating') {
    return (
      <div className="md:hidden fixed bottom-21 right-4 z-30 flex items-center gap-2">
        {(refreshing || done) && (
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-md border whitespace-nowrap ${
              done
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            {done ? 'Data terbaru' : 'Memuat data...'}
          </span>
        )}
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          aria-label="Muat ulang data terbaru"
          title="Muat ulang data terbaru"
          className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition-all active:scale-95 ${
            done
              ? 'bg-emerald-600 border-emerald-500 text-white shadow-emerald-600/25'
              : refreshing
              ? 'bg-slate-900 border-slate-700 text-white shadow-slate-900/25'
              : 'bg-white/95 backdrop-blur-md border-slate-300 text-slate-700 hover:border-slate-900 hover:text-slate-900 shadow-slate-900/15'
          }`}
        >
          {done ? (
            <Check size={19} strokeWidth={2.5} />
          ) : (
            <RefreshCw
              size={18}
              strokeWidth={2.1}
              className={refreshing ? 'animate-spin text-kai' : ''}
            />
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2">
      {done && (
        <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
          Data terbaru
        </span>
      )}
      <button
        type="button"
        onClick={handleRefresh}
        disabled={refreshing}
        aria-label="Muat ulang data terbaru"
        title="Muat ulang data terbaru dari database"
        className={`w-9 h-9 rounded-full inline-flex items-center justify-center border transition-all ${
          done
            ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
            : refreshing
            ? 'bg-slate-900 border-slate-900 text-white'
            : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-900 hover:border-slate-900 hover:text-white'
        }`}
      >
        {done ? (
          <Check size={16} strokeWidth={2.4} />
        ) : (
          <RefreshCw
            size={15}
            strokeWidth={2.1}
            className={refreshing ? 'animate-spin text-kai' : ''}
          />
        )}
      </button>
    </div>
  );
}
