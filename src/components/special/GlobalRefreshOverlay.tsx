import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGlobalRefreshSignal } from '../../utils/cursorSync';

const COUNTDOWN_SECONDS = 3;

function clearTransientWikiCaches() {
  try {
    localStorage.removeItem('local_wiki_stats');
    localStorage.removeItem('cached_telemetry_stats');
  } catch {}
}

export default function GlobalRefreshOverlay() {
  const signal = useGlobalRefreshSignal();
  const [msLeft, setMsLeft] = useState(COUNTDOWN_SECONDS * 1000);
  const reloadedRef = useRef(false);

  const performReload = useCallback(() => {
    if (reloadedRef.current) return;
    reloadedRef.current = true;
    clearTransientWikiCaches();
    window.location.reload();
  }, []);

  useEffect(() => {
    if (!signal) return;
    reloadedRef.current = false;
    const totalMs = COUNTDOWN_SECONDS * 1000;
    const deadline = Date.now() + totalMs;
    setMsLeft(totalMs);

    const timer = setInterval(() => {
      const remaining = Math.max(0, deadline - Date.now());
      setMsLeft(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        performReload();
      }
    }, 50);

    return () => clearInterval(timer);
  }, [signal, performReload]);

  if (!signal) return null;

  const secondsLeft = Math.max(1, Math.ceil(msLeft / 1000));
  const progressPct = Math.max(0, Math.min(100, (msLeft / (COUNTDOWN_SECONDS * 1000)) * 100));

  return (
    <div
      id="global-refresh-overlay"
      role="status"
      aria-live="assertive"
      className="fixed right-4 bottom-4 z-[100] w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-xl border border-accent-border bg-surface text-ink shadow-2xl"
    >
      <div className="flex items-start gap-3 p-4">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent-border bg-accent-soft text-accent">
          <RefreshCw className="h-4 w-4 animate-spin" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-semibold text-ink">
            Wiki update pushed · Reloading in{' '}
            <span className="font-mono-tabular text-accent">{secondsLeft}s</span>
          </p>
          {signal.reason && (
            <p className="break-words text-xs text-ink-muted">{signal.reason}</p>
          )}
          <div className="pt-1">
            <button
              type="button"
              onClick={performReload}
              className="rounded-md bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-ink transition-colors hover:bg-accent-hover"
            >
              Refresh now
            </button>
          </div>
        </div>
      </div>

      <div className="h-1 w-full bg-canvas">
        <div
          className="h-full bg-accent transition-[width] duration-75 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}
