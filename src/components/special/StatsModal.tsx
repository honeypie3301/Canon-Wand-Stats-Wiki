import { RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db, hasConfig } from '../../lib/firebase';
import { CategoryId } from '../../data/wandData';
import {
  CURSOR_PACK_META,
  CursorStyleId,
  GlobalRefreshSignal,
  broadcastCursorConfigUpdate,
  broadcastGlobalWikiRefresh,
  getLocalVisitorColor,
  getVisitorColor,
  useAllRemotePeers,
  useCursorTransportStatus,
  useCursorsConfig,
  useFollowedSessionId,
  useLocalCursorHide,
  useLocalCursorStyle,
  useLocalTrailColor,
  useStealthInspection,
} from '../../utils/cursorSync';
import { getOrCreateVisitorId } from '../../utils/telemetry';
import {
  VALID_KEY_HASHES,
  clearPersistedAdminToken,
  computeClearanceHash,
  computeStaticSessionProof,
  getPersistedAdminToken,
  persistAdminToken,
  validatePersistedAdminToken,
} from '../../utils/telemetryAuth';

interface TelemetryLog {
  id?: string;
  timestamp: string;
  type: string;
  slug: string;
  visitorId: string;
  os?: string;
  browser?: string;
  target?: string;
  page?: string;
}

interface StatsData {
  uniqueCount: number;
  repeatCount: number;
  totalCount: number;
  pageViews: Record<string, number>;
  logs: TelemetryLog[];
}

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSlug: CategoryId;
  onAuthStateSync?: (authorized: boolean) => void;
  onJumpToSlug?: (slug: CategoryId) => void;
}

const TRAIL_SWATCHES = [
  '#d4b06a',
  '#34d399',
  '#38bdf8',
  '#f472b6',
  '#a78bfa',
  '#fb7185',
  '#fb923c',
  '#e4e4e7',
];

const SIZE_PRESETS = [
  { label: 'Micro', size: 6 },
  { label: 'Compact', size: 11 },
  { label: 'Default', size: 16.5 },
  { label: 'Large', size: 22 },
];

function formatTimestamp(ts: unknown): string {
  if (!ts) return '';
  if (typeof ts === 'string') return ts;
  if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof (ts as { seconds?: number }).seconds === 'number') {
    const s = (ts as { seconds: number }).seconds;
    return new Date(s * 1000).toISOString();
  }
  return String(ts);
}

export default function StatsModal({
  isOpen,
  onClose,
  activeSlug,
  onAuthStateSync,
  onJumpToSlug,
}: StatsModalProps) {
  const [activeTab, setActiveTab] = useState<'telemetry' | 'cursors' | 'system'>('telemetry');
  const [adminToken, setAdminToken] = useState<string | null>(() => getPersistedAdminToken());
  const [tokenVerified, setTokenVerified] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [logFilter, setLogFilter] = useState<'all' | 'unique' | 'repeat' | 'click' | 'visibility'>('all');
  const [visitorFilter, setVisitorFilter] = useState('');
  const [refreshReason, setRefreshReason] = useState('');
  const [reloadSelfOnPush, setReloadSelfOnPush] = useState(false);
  const [pushingRefresh, setPushingRefresh] = useState(false);
  const [refreshCooldown, setRefreshCooldown] = useState(0);
  const [lastRefreshBroadcast, setLastRefreshBroadcast] = useState<{
    signal: GlobalRefreshSignal;
    firestoreSent: boolean;
  } | null>(null);
  const [isDeviceIgnored, setIsDeviceIgnored] = useState<boolean>(
    () => typeof localStorage !== 'undefined' && localStorage.getItem('wiki_telemetry_ignore_device') === 'true'
  );
  const [hideOwnLogs, setHideOwnLogs] = useState<boolean>(() => {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem('wiki_telemetry_hide_own_logs') === 'true') {
        return true;
      }
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('wiki_telemetry_hide_own_logs') === 'true') {
        return true;
      }
      if (typeof document !== 'undefined' && /(?:^|;\s*)wiki_telemetry_hide_own_logs=true/.test(document.cookie)) {
        return true;
      }
    } catch {}
    return false;
  });
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const visitorId = useMemo(() => getOrCreateVisitorId(), []);
  const shortVisitorId = visitorId.substring(0, 12);
  const isAuthorized = tokenVerified;

  useEffect(() => {
    onAuthStateSync?.(isAuthorized);
  }, [isAuthorized, onAuthStateSync]);

  useEffect(() => {
    let cancelled = false;
    const validate = async () => {
      if (!adminToken) {
        setTokenVerified(false);
        return;
      }
      const { valid, definitive } = await validatePersistedAdminToken(adminToken);
      if (cancelled) return;
      if (valid) {
        persistAdminToken(adminToken);
        setTokenVerified(true);
      } else if (definitive) {
        clearPersistedAdminToken();
        setAdminToken(null);
        setTokenVerified(false);
      }
    };
    void validate();
    return () => {
      cancelled = true;
    };
  }, [adminToken]);

  const readLocalStatsFallback = useCallback((): StatsData => {
    try {
      const localRaw = localStorage.getItem('local_wiki_stats');
      if (localRaw) {
        return JSON.parse(localRaw) as StatsData;
      }
    } catch {}
    return { uniqueCount: 0, repeatCount: 0, totalCount: 0, pageViews: {}, logs: [] };
  }, []);

  const handleManualRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    const minSpin = new Promise<void>((resolve) => setTimeout(resolve, 320));
    try {
      if (hasConfig && db) {
        const [globalSnap, logsSnap] = await Promise.all([
          getDoc(doc(db, 'stats', 'global')),
          getDocs(query(collection(db, 'telemetry_logs'), orderBy('timestamp', 'desc'), limit(200))),
        ]);
        const gData = globalSnap.exists() ? globalSnap.data() : {};
        const logs: TelemetryLog[] = [];
        logsSnap.forEach((d) => {
          const raw = d.data();
          logs.push({
            id: d.id,
            timestamp: formatTimestamp(raw.timestamp),
            type: raw.type || 'repeat',
            slug: raw.slug || 'overview',
            visitorId: raw.visitorId || 'unknown',
            os: raw.os,
            browser: raw.browser,
            target: raw.target,
            page: raw.page,
          });
        });
        await minSpin;
        if (!mountedRef.current) return;
        setStats({
          uniqueCount: Number(gData.uniqueCount || 0),
          repeatCount: Number(gData.repeatCount || 0),
          totalCount: Number(gData.totalCount || 0),
          pageViews: (gData.pageViews as Record<string, number>) || {},
          logs,
        });
        setLastSyncedAt(Date.now());
        setLoading(false);
        setRefreshing(false);
        return;
      }
    } catch {}

    await minSpin;
    if (!mountedRef.current) return;
    setStats(readLocalStatsFallback());
    setLastSyncedAt(Date.now());
    setLoading(false);
    setRefreshing(false);
  }, [refreshing, readLocalStatsFallback]);

  useEffect(() => {
    if (!isOpen || !isAuthorized) return;

    if (!hasConfig || !db) {
      setStats(readLocalStatsFallback());
      setLastSyncedAt(Date.now());
      const onStorage = (e: StorageEvent) => {
        if (e.key === 'local_wiki_stats') {
          setStats(readLocalStatsFallback());
          setLastSyncedAt(Date.now());
        }
      };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    }

    setLoading(true);
    let settled = false;
    const markSettled = () => {
      if (!settled) {
        settled = true;
        setLoading(false);
      }
    };

    const unsubGlobal = onSnapshot(
      doc(db, 'stats', 'global'),
      (globalSnap) => {
        const gData = globalSnap.exists() ? globalSnap.data() : {};
        setStats((prev) => ({
          uniqueCount: Number(gData.uniqueCount || 0),
          repeatCount: Number(gData.repeatCount || 0),
          totalCount: Number(gData.totalCount || 0),
          pageViews: (gData.pageViews as Record<string, number>) || {},
          logs: prev?.logs ?? [],
        }));
        setLastSyncedAt(Date.now());
        markSettled();
      },
      () => {
        setStats((prev) => prev ?? readLocalStatsFallback());
        markSettled();
      }
    );

    const logsQuery = query(
      collection(db, 'telemetry_logs'),
      orderBy('timestamp', 'desc'),
      limit(200)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (logsSnap) => {
        const logs: TelemetryLog[] = [];
        logsSnap.forEach((d) => {
          const raw = d.data();
          logs.push({
            id: d.id,
            timestamp: formatTimestamp(raw.timestamp),
            type: raw.type || 'repeat',
            slug: raw.slug || 'overview',
            visitorId: raw.visitorId || 'unknown',
            os: raw.os,
            browser: raw.browser,
            target: raw.target,
            page: raw.page,
          });
        });
        setStats((prev) => ({
          uniqueCount: prev?.uniqueCount ?? 0,
          repeatCount: prev?.repeatCount ?? 0,
          totalCount: prev?.totalCount ?? 0,
          pageViews: prev?.pageViews ?? {},
          logs,
        }));
        setLastSyncedAt(Date.now());
        markSettled();
      },
      () => {
        setStats((prev) => prev ?? readLocalStatsFallback());
        markSettled();
      }
    );

    return () => {
      unsubGlobal();
      unsubLogs();
    };
  }, [isOpen, isAuthorized, readLocalStatsFallback]);

  useEffect(() => {
    if (refreshCooldown <= 0) return;
    const t = setInterval(() => {
      setRefreshCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [refreshCooldown]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmed = passwordInput.trim();
    if (!trimmed) return;
    try {
      const hash = await computeClearanceHash(trimmed);
      if (VALID_KEY_HASHES.includes(hash)) {
        const proof = await computeStaticSessionProof(hash);
        persistAdminToken(proof);
        setAdminToken(proof);
        setTokenVerified(true);
        setPasswordInput('');
      } else {
        setAuthError('Invalid password.');
      }
    } catch {
      setAuthError('Verification failed.');
    }
  };

  const handleLock = () => {
    clearPersistedAdminToken();
    setAdminToken(null);
    setTokenVerified(false);
  };

  const handlePushGlobalRefresh = async () => {
    if (pushingRefresh || refreshCooldown > 0) return;
    setPushingRefresh(true);
    try {
      const res = await broadcastGlobalWikiRefresh({
        reason: refreshReason,
        reloadSelf: reloadSelfOnPush,
        initiatedBy: shortVisitorId,
      });
      if (!mountedRef.current) return;
      setLastRefreshBroadcast(res);
      setRefreshCooldown(3);
    } finally {
      if (mountedRef.current) setPushingRefresh(false);
    }
  };

  const toggleIgnoreDevice = () => {
    if (isDeviceIgnored) {
      localStorage.removeItem('wiki_telemetry_ignore_device');
      setIsDeviceIgnored(false);
    } else {
      localStorage.setItem('wiki_telemetry_ignore_device', 'true');
      setIsDeviceIgnored(true);
    }
  };

  const toggleHideOwnLogs = () => {
    const next = !hideOwnLogs;
    const serialized = next ? 'true' : 'false';
    try {
      localStorage.setItem('wiki_telemetry_hide_own_logs', serialized);
    } catch {}
    try {
      sessionStorage.setItem('wiki_telemetry_hide_own_logs', serialized);
    } catch {}
    try {
      document.cookie = `wiki_telemetry_hide_own_logs=${serialized}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {}
    setHideOwnLogs(next);
  };

  const filteredLogs = useMemo(() => {
    if (!stats?.logs) return [];
    const q = visitorFilter.trim().toLowerCase();
    return stats.logs.filter((log) => {
      if (hideOwnLogs && log.visitorId === shortVisitorId) return false;
      if (logFilter === 'unique' && log.type !== 'unique') return false;
      if (logFilter === 'repeat' && log.type !== 'repeat') return false;
      if (logFilter === 'click' && log.type !== 'click') return false;
      if (
        logFilter === 'visibility' &&
        log.type !== 'focus' &&
        log.type !== 'blur' &&
        log.type !== 'leave'
      ) {
        return false;
      }
      if (q) {
        const hay = `${log.visitorId} ${log.slug} ${log.target || ''} ${log.os || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stats, hideOwnLogs, shortVisitorId, logFilter, visitorFilter]);

  const sortedPageViews = useMemo(() => {
    if (!stats?.pageViews) return [];
    return Object.entries(stats.pageViews)
      .filter(([key]) => !key.includes(':'))
      .sort((a, b) => b[1] - a[1]);
  }, [stats]);

  const config = useCursorsConfig();
  const [localHide, setLocalHide] = useLocalCursorHide();
  const [localCursorStyle, setLocalCursorStyle] = useLocalCursorStyle();
  const [localTrailColor, setLocalTrailColor] = useLocalTrailColor();
  const [stealthMode, setStealthMode] = useStealthInspection();
  const allPeers = useAllRemotePeers(isOpen && isAuthorized);
  const [followedId, setFollowedId] = useFollowedSessionId();
  const transport = useCursorTransportStatus();

  if (!isOpen) return null;

  return (
    <div
      id="stats-modal-backdrop"
      className="fixed inset-0 z-50 flex bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label="Telemetry Panel"
      onClick={onClose}
    >
      <div
        id="stats-modal-container"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full flex-col overflow-hidden bg-surface text-ink"
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <span className="font-display text-sm font-bold tracking-wide text-ink">
              Telemetry
            </span>
            {isAuthorized && (
              <div className="flex items-center gap-1 rounded-lg border border-line bg-canvas p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('telemetry')}
                  className={`rounded-md px-3 py-1 font-medium transition-colors ${
                    activeTab === 'telemetry'
                      ? 'bg-accent-soft text-accent-text'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Activity
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('cursors')}
                  className={`rounded-md px-3 py-1 font-medium transition-colors ${
                    activeTab === 'cursors'
                      ? 'bg-accent-soft text-accent-text'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Live Cursors ({allPeers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('system')}
                  className={`rounded-md px-3 py-1 font-medium transition-colors ${
                    activeTab === 'system'
                      ? 'bg-accent-soft text-accent-text'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  System
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close telemetry window"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-ink-muted transition-colors hover:border-accent/60 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-8">
          {!isAuthorized ? (
            <div className="flex min-h-full items-center justify-center">
              <form onSubmit={handlePasswordSubmit} className="w-full max-w-sm space-y-4 py-8">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-semibold text-ink">Access Locked</h2>
                  <p className="text-xs text-ink-muted">
                    Enter the telemetry password to view visitor activity and live cursors.
                  </p>
                </div>

                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Password"
                  autoFocus
                  className="h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-accent/60 focus:outline-none"
                />

                {authError && <p className="text-xs text-red-400">{authError}</p>}

                <button
                  type="submit"
                  className="h-10 w-full rounded-lg bg-accent px-4 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-hover"
                >
                  Unlock
                </button>
              </form>
            </div>
          ) : activeTab === 'telemetry' ? (
            <div className="mx-auto w-full max-w-7xl space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-ink-subtle font-mono-tabular">
                  Device ID: {shortVisitorId} · {isDeviceIgnored ? 'Ignored' : 'Tracking Active'}
                  {lastSyncedAt && (
                    <span className="ml-2 text-ink-subtle">
                      · Live {new Date(lastSyncedAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    id="stats-refresh-btn"
                    type="button"
                    onClick={() => void handleManualRefresh()}
                    disabled={loading || refreshing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 font-medium text-ink transition-colors hover:border-accent/60 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading || refreshing ? 'animate-spin' : ''}`} />
                    <span>{refreshing ? 'Syncing...' : loading ? 'Loading...' : 'Refresh'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleIgnoreDevice}
                    className="rounded-lg border border-line bg-canvas px-3 py-1.5 font-medium text-ink transition-colors hover:border-accent/60"
                  >
                    {isDeviceIgnored ? 'Resume This Device' : 'Ignore This Device'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleHideOwnLogs}
                    className={`rounded-lg border px-3 py-1.5 font-medium transition-colors ${
                      hideOwnLogs
                        ? 'border-accent-border bg-accent-soft text-accent-text'
                        : 'border-line bg-canvas text-ink hover:border-accent/60'
                    }`}
                  >
                    {hideOwnLogs ? 'Showing Others Only' : 'Hide My Logs'}
                  </button>
                  <button
                    type="button"
                    onClick={handleLock}
                    className="rounded-lg border border-line bg-canvas px-3 py-1.5 font-medium text-ink-muted transition-colors hover:text-ink"
                  >
                    Lock
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-line bg-canvas p-3.5">
                  <p className="text-xs text-ink-subtle">Total Events</p>
                  <p className="font-mono-tabular mt-1 text-xl font-bold text-ink">
                    {stats?.totalCount ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-line bg-canvas p-3.5">
                  <p className="text-xs text-ink-subtle">Unique Visitors</p>
                  <p className="font-mono-tabular mt-1 text-xl font-bold text-ink">
                    {stats?.uniqueCount ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-line bg-canvas p-3.5">
                  <p className="text-xs text-ink-subtle">Repeat Visits</p>
                  <p className="font-mono-tabular mt-1 text-xl font-bold text-ink">
                    {stats?.repeatCount ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-line bg-canvas p-3.5">
                  <p className="text-xs text-ink-subtle">Live Cursors</p>
                  <p className="font-mono-tabular mt-1 text-xl font-bold text-accent">
                    {allPeers.length}
                  </p>
                </div>
              </div>

              {sortedPageViews.length > 0 && (
                <div className="rounded-lg border border-line bg-canvas p-4">
                  <p className="mb-2.5 text-xs font-semibold text-ink-muted">Category Views</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                    {sortedPageViews.map(([slug, count]) => (
                      <div
                        key={slug}
                        className="flex items-center justify-between rounded border border-line-soft bg-surface px-3 py-1.5 text-xs"
                      >
                        <span className="truncate text-ink-muted">{slug}</span>
                        <span className="font-mono-tabular font-semibold text-ink">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-canvas p-1 text-xs">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'unique', label: 'Unique' },
                        { id: 'repeat', label: 'Repeat' },
                        { id: 'click', label: 'Actions' },
                        { id: 'visibility', label: 'Tab / Leave' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setLogFilter(f.id)}
                        className={`rounded px-2.5 py-1 font-medium transition-colors ${
                          logFilter === f.id
                            ? 'bg-accent-soft text-accent-text'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={visitorFilter}
                    onChange={(e) => setVisitorFilter(e.target.value)}
                    placeholder="Filter ID, page, OS..."
                    className="h-8 w-full rounded-lg border border-line bg-canvas px-3 text-xs text-ink placeholder:text-ink-subtle focus:border-accent/60 focus:outline-none sm:w-52"
                  />
                </div>

                <div className="max-h-[55vh] min-h-[320px] overflow-auto rounded-lg border border-line bg-canvas">
                  {filteredLogs.length === 0 ? (
                    <p className="p-6 text-center text-xs text-ink-subtle">No matching events yet.</p>
                  ) : (
                    <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                      <thead className="sticky top-0 border-b border-line bg-surface text-ink-subtle">
                        <tr>
                          <th className="px-3.5 py-2.5 font-medium">Type</th>
                          <th className="px-3.5 py-2.5 font-medium">Target / Page</th>
                          <th className="px-3.5 py-2.5 font-medium">Visitor</th>
                          <th className="px-3.5 py-2.5 font-medium">Client</th>
                          <th className="px-3.5 py-2.5 text-right font-medium">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-soft font-mono-tabular">
                        {filteredLogs.map((log, idx) => (
                          <tr key={log.id || `${log.timestamp}-${idx}`} className="hover:bg-surface-alt">
                            <td className="whitespace-nowrap px-3.5 py-2 text-accent">{log.type}</td>
                            <td className="max-w-md truncate px-3.5 py-2 text-ink">
                              {log.target ? `${log.target} (${log.page || log.slug})` : log.slug}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2 text-ink-muted">
                              {log.visitorId}
                              {log.visitorId === shortVisitorId && (
                                <span className="ml-1.5 text-[10px] text-accent">(you)</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2 text-ink-subtle">
                              {log.os || '—'} · {log.browser || '—'}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2 text-right text-ink-subtle">
                              {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          ) : activeTab === 'cursors' ? (
            <div className="mx-auto w-full max-w-7xl space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <span>
                  Transport:{' '}
                  <strong className="text-ink">
                    {transport.wsConnected
                      ? 'Cloudflare Live WS'
                      : transport.firestoreConnected
                        ? 'Firestore Live'
                        : transport.broadcastConnected
                          ? 'Local Tab Sync'
                          : 'Connecting'}
                  </strong>
                </span>
                <span className="font-mono-tabular">
                  Your Color:{' '}
                  <span style={{ color: getLocalVisitorColor() }}>{shortVisitorId}</span>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-3 rounded-lg border border-line bg-canvas p-4">
                  <p className="text-xs font-semibold text-ink-muted">Personal Cursor Settings</p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setLocalHide(!localHide)}
                      className={`rounded-lg border px-3 py-1.5 font-medium ${
                        localHide
                          ? 'border-accent-border bg-accent-soft text-accent-text'
                          : 'border-line bg-surface text-ink-muted'
                      }`}
                    >
                      {localHide ? 'Remote Cursors Hidden' : 'Hide Remote Cursors'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStealthMode(!stealthMode)}
                      className={`rounded-lg border px-3 py-1.5 font-medium ${
                        stealthMode
                          ? 'border-accent-border bg-accent-soft text-accent-text'
                          : 'border-line bg-surface text-ink-muted'
                      }`}
                    >
                      {stealthMode ? 'Stealth Active' : 'Stealth Mode'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs text-ink-subtle">Cursor Pack</p>
                    <div className="flex flex-wrap gap-1.5">
                      {CURSOR_PACK_META.map((pack) => (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => setLocalCursorStyle(pack.id as CursorStyleId)}
                          className={`rounded border px-2.5 py-1 text-xs ${
                            localCursorStyle === pack.id
                              ? 'border-accent-border bg-accent-soft text-accent-text'
                              : 'border-line bg-surface text-ink-muted hover:text-ink'
                          }`}
                        >
                          {pack.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs text-ink-subtle">Alt-Hold Trail Color</p>
                    <div className="flex flex-wrap gap-2">
                      {TRAIL_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setLocalTrailColor(hex)}
                          aria-label={`Trail color ${hex}`}
                          className={`h-6 w-6 rounded border ${
                            localTrailColor === hex ? 'border-white scale-110' : 'border-line'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-3 rounded-lg border border-line bg-canvas p-4">
                  <p className="text-xs font-semibold text-ink-muted">Global Room Controls</p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        broadcastCursorConfigUpdate({ enabled: !config.enabled }, shortVisitorId)
                      }
                      className={`rounded-lg border px-3 py-1.5 font-medium ${
                        config.enabled
                          ? 'border-accent-border bg-accent-soft text-accent-text'
                          : 'border-line bg-surface text-ink-muted'
                      }`}
                    >
                      Cursors: {config.enabled ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        broadcastCursorConfigUpdate(
                          { showClickRipples: !config.showClickRipples },
                          shortVisitorId
                        )
                      }
                      className={`rounded-lg border px-3 py-1.5 font-medium ${
                        config.showClickRipples
                          ? 'border-accent-border bg-accent-soft text-accent-text'
                          : 'border-line bg-surface text-ink-muted'
                      }`}
                    >
                      Ripples: {config.showClickRipples ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        broadcastCursorConfigUpdate(
                          { showTrails: config.showTrails === false },
                          shortVisitorId
                        )
                      }
                      className={`rounded-lg border px-3 py-1.5 font-medium ${
                        config.showTrails !== false
                          ? 'border-accent-border bg-accent-soft text-accent-text'
                          : 'border-line bg-surface text-ink-muted'
                      }`}
                    >
                      Alt Trails: {config.showTrails !== false ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs text-ink-subtle">
                      Cursor Size ({config.cursorSize.toFixed(1)}px)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SIZE_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            broadcastCursorConfigUpdate({ cursorSize: preset.size }, shortVisitorId)
                          }
                          className={`rounded border px-2.5 py-1 text-xs ${
                            Math.abs(config.cursorSize - preset.size) < 0.6
                              ? 'border-accent-border bg-accent-soft text-accent-text'
                              : 'border-line bg-surface text-ink-muted hover:text-ink'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-muted">
                  Active Visitors ({allPeers.length})
                </p>
                {allPeers.length === 0 ? (
                  <p className="rounded-lg border border-line bg-canvas p-5 text-center text-xs text-ink-subtle">
                    No other active cursors detected right now.
                  </p>
                ) : (
                  <div className="divide-y divide-line-soft rounded-lg border border-line bg-canvas">
                    {allPeers.map((peer) => {
                      const isFollowed = followedId === peer.sessionId;
                      return (
                        <div
                          key={peer.sessionId}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-mono-tabular font-semibold text-ink">
                              <span style={{ color: peer.color || getVisitorColor(peer.visitorId) }}>
                                {peer.visitorId}
                              </span>{' '}
                              <span className="font-normal text-ink-subtle">
                                · {peer.slug || activeSlug}
                              </span>
                            </p>
                            <p className="text-ink-subtle">
                              {peer.os} · {peer.browser} · {peer.deviceType}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {peer.slug && peer.slug !== activeSlug && onJumpToSlug && (
                              <button
                                type="button"
                                onClick={() => onJumpToSlug(peer.slug as CategoryId)}
                                className="rounded border border-line bg-surface px-2.5 py-1 text-xs text-ink hover:border-accent/60"
                              >
                                Jump
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setFollowedId(isFollowed ? null : peer.sessionId)
                              }
                              className={`rounded border px-2.5 py-1 text-xs ${
                                isFollowed
                                  ? 'border-accent-border bg-accent-soft text-accent-text'
                                  : 'border-line bg-surface text-ink-muted hover:text-ink'
                              }`}
                            >
                              {isFollowed ? 'Following' : 'Follow'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-4xl space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <span>
                  Control Channel:{' '}
                  <strong className="text-ink">
                    {transport.wsConnected && transport.firestoreConnected
                      ? 'Cloudflare WS + Firestore'
                      : transport.wsConnected
                        ? 'Cloudflare WS'
                        : transport.firestoreConnected
                          ? 'Firestore Live'
                          : transport.broadcastConnected
                            ? 'Local Tab Sync'
                            : 'Connecting'}
                  </strong>
                </span>
                <span className="font-mono-tabular text-ink-subtle">
                  Active Visitors: {allPeers.length}
                </span>
              </div>

              <div className="space-y-4 rounded-lg border border-line bg-canvas p-5">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink">Global Wiki Refresh</p>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    Broadcast a reload prompt with a 3-second countdown to all open visitor tabs.
                    Visitors receive a toast notice, clear transient stats caches, and reload
                    automatically.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="global-refresh-reason" className="block text-xs text-ink-subtle">
                    Visitor Notice (optional)
                  </label>
                  <input
                    id="global-refresh-reason"
                    type="text"
                    maxLength={120}
                    value={refreshReason}
                    onChange={(e) => setRefreshReason(e.target.value)}
                    placeholder="e.g. Updated wand table data"
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink placeholder:text-ink-subtle focus:border-accent/60 focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 text-xs text-ink-muted select-none transition-colors hover:text-ink">
                  <input
                    type="checkbox"
                    checked={reloadSelfOnPush}
                    onChange={(e) => setReloadSelfOnPush(e.target.checked)}
                    className="h-4 w-4 shrink-0"
                  />
                  <span>Also reload this tab</span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => void handlePushGlobalRefresh()}
                    disabled={pushingRefresh || refreshCooldown > 0}
                    className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${pushingRefresh ? 'animate-spin' : ''}`} />
                    <span>
                      {pushingRefresh
                        ? 'Pushing Refresh...'
                        : refreshCooldown > 0
                          ? `Sent (${refreshCooldown}s)`
                          : 'Push Global Refresh'}
                    </span>
                  </button>

                  {lastRefreshBroadcast && (
                    <span className="font-mono-tabular text-[11px] text-ink-subtle">
                      Last pushed {new Date(lastRefreshBroadcast.signal.issuedAt).toLocaleTimeString()} ·{' '}
                      {lastRefreshBroadcast.firestoreSent ? 'Firestore + Local' : 'Local Tabs Only'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
