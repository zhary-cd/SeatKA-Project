import { useState, useRef, useEffect } from 'react';
import { RefreshCw, Check } from 'lucide-react';
import { triggerGlobalRefresh } from '../sheets';

interface RefreshDataButtonProps {
  variant?: 'navbar' | 'mobile-nav';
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

  if (variant === 'mobile-nav') {
    return (
      <button
        type="button"
        onClick={handleRefresh}
        disabled={refreshing}
        aria-label="Muat ulang data terbaru"
        title="Muat ulang data terbaru"
        className={`flex flex-col items-center gap-1.5 px-3 py-2 rounded-md transition-all text-sm font-medium ${
          done
            ? 'text-emerald-600'
            : refreshing
            ? 'text-slate-900'
            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
        }`}
      >
        {done ? (
          <Check size={22} strokeWidth={2.3} />
        ) : (
          <RefreshCw
            size={22}
            strokeWidth={2}
            className={refreshing ? 'animate-spin text-kai' : ''}
          />
        )}
        <span className="text-[11px]">{done ? 'Terbaru' : 'Refresh'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleRefresh}
      disabled={refreshing}
      aria-label="Muat ulang data terbaru"
      title="Muat ulang data terbaru dari database"
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold border transition-colors ${
        done
          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-900 hover:text-slate-900'
      }`}
    >
      {done ? (
        <Check size={14} className="shrink-0" />
      ) : (
        <RefreshCw
          size={14}
          className={`shrink-0 ${refreshing ? 'animate-spin text-kai' : ''}`}
        />
      )}
      <span>{done ? 'Terbaru' : 'Refresh'}</span>
    </button>
  );
}
