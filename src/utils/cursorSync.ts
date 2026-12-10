import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, firebaseConfigDetails, hasConfig } from '../lib/firebase';
import {
  CURSOR_PACKS,
  CursorStyleId,
  MacOsCursorVariant,
  normalizeCursorStyle,
} from '../components/special/MacOsCursorSvg';
import { detectClientEnvironment } from './deviceInfo';
import {
  PointerBlockAnchor,
  SelectionAnchor,
  sanitizePointerAnchor,
  sanitizeSelectionAnchor,
} from './domAnchor';
import { getOrCreateVisitorId } from './telemetry';

export type CursorVariant = MacOsCursorVariant;
export type { CursorStyleId };
export const CURSOR_PACK_META = CURSOR_PACKS;
export { normalizeCursorStyle };

export interface CursorsGlobalConfig {
  enabled: boolean;
  showClickRipples: boolean;
  showTrails: boolean;
  cursorSize: number;
  globalCursorStyleEnabled?: boolean;
  globalCursorStyle?: CursorStyleId;
  globalTrailColorEnabled?: boolean;
  globalTrailColor?: string;
  updatedBy: string;
  updatedAt: number;
}

export interface SelectionRect {
  dx: number;
  y: number;
  w: number;
  h: number;
}

export interface RemoteCursorData {
  sessionId: string;
  visitorId: string;
  color: string;
  os: string;
  browser: string;
  deviceType: string;
  slug: string;
  dx: number;
  y: number;
  mw: number;
  clicking: boolean;
  clickSeq: number;
  variant: CursorVariant;
  cursorStyle?: CursorStyleId;
  drawingTrail?: boolean;
  trailColor?: string;
  ap?: string;
  ax?: number;
  ay?: number;
  selRects?: SelectionRect[];
  selText?: string;
  selAnchor?: SelectionAnchor;
  ts: number;
  active: boolean;
  leaving?: boolean;
}

export interface TransportStatus {
  wsConnected: boolean;
  firestoreConnected: boolean;
  broadcastConnected: boolean;
}

export interface GlobalRefreshSignal {
  nonce: string;
  initiatedBy: string;
  issuedAt: number;
  reason?: string;
}

export const DEFAULT_CURSORS_CONFIG: CursorsGlobalConfig = {
  enabled: true,
  showClickRipples: true,
  showTrails: true,
  cursorSize: 16.5,
  updatedBy: 'SYSTEM',
  updatedAt: 0,
};

const CURSOR_PALETTE = [
  '#d4b06a',
  '#34d399',
  '#38bdf8',
  '#f472b6',
  '#a78bfa',
  '#fb7185',
  '#2dd4bf',
  '#fb923c',
];

const LOCAL_HIDE_STORAGE_KEY = 'wiki_cursors_local_hide';
const LOCAL_STYLE_STORAGE_KEY = 'wiki_cursor_style_v1';
const LOCAL_TRAIL_COLOR_KEY = 'wiki_cursor_trail_color_v1';
const LOCAL_STEALTH_STORAGE_KEY = 'wiki_cursor_stealth_v1';
const CONFIG_CACHE_KEY = 'wiki_cursors_config_cache';
const HANDLED_REFRESH_NONCES_KEY = 'wiki_handled_refresh_nonces_v1';

const HEARTBEAT_INTERVAL_MS = 7000;
const STALE_CURSOR_MS = 22000;
const LEAVE_FADEOUT_MS = 340;
const WS_THROTTLE_MS = 45;
const FIRESTORE_THROTTLE_MS = 450;
const WS_PING_INTERVAL_MS = 25000;
const PROBE_TIMEOUT_MS = 2500;

export function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
}

export function getVisitorColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return CURSOR_PALETTE[hash % CURSOR_PALETTE.length];
}

const cachedVisitorId = getOrCreateVisitorId();
const cachedShortVisitorId = cachedVisitorId.substring(0, 12);
const cachedColor = getVisitorColor(cachedShortVisitorId);
const cachedClientEnv = detectClientEnvironment();

const cachedIsDesktop = (() => {
  if (typeof window === 'undefined') return false;
  if (cachedClientEnv.deviceType !== 'Desktop') return false;
  if (typeof window.matchMedia === 'function') {
    return (
      window.matchMedia('(pointer: fine)').matches ||
      window.matchMedia('(any-pointer: fine)').matches
    );
  }
  return true;
})();

export function getLocalVisitorId(): string {
  return cachedVisitorId;
}

export function getLocalVisitorColor(): string {
  return cachedColor;
}

export const LOCAL_SESSION_ID =
  'c_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36).slice(-4);

export function isDesktopPointerCapable(): boolean {
  return cachedIsDesktop;
}

function sanitizeSlug(slug: string): string {
  return (slug || 'overview').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'overview';
}

let currentConfig: CursorsGlobalConfig = (() => {
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(CONFIG_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (typeof parsed?.enabled === 'boolean') {
          const cachedSize =
            typeof parsed?.cursorSize === 'number' && Number.isFinite(parsed.cursorSize)
              ? Math.max(5, Math.min(42, Math.round(parsed.cursorSize * 10) / 10))
              : DEFAULT_CURSORS_CONFIG.cursorSize;
          return { ...DEFAULT_CURSORS_CONFIG, ...parsed, cursorSize: cachedSize };
        }
      }
    } catch {}
  }
  return { ...DEFAULT_CURSORS_CONFIG };
})();

let localHide = (() => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(LOCAL_HIDE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
})();

let localCursorStyle: CursorStyleId = (() => {
  try {
    const saved = localStorage.getItem(LOCAL_STYLE_STORAGE_KEY);
    return normalizeCursorStyle(saved);
  } catch {
    return 'macos';
  }
})();

let localTrailColor: string = (() => {
  try {
    const saved = localStorage.getItem(LOCAL_TRAIL_COLOR_KEY);
    if (isValidHexColor(saved)) return saved;
  } catch {}
  return cachedColor;
})();

function readPersistedStealth(): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      const val = localStorage.getItem(LOCAL_STEALTH_STORAGE_KEY);
      if (val === 'true') return true;
      if (val === 'false') return false;
    }
  } catch {}
  try {
    if (typeof sessionStorage !== 'undefined') {
      const val = sessionStorage.getItem(LOCAL_STEALTH_STORAGE_KEY);
      if (val === 'true') return true;
      if (val === 'false') return false;
    }
  } catch {}
  try {
    if (typeof document !== 'undefined' && document.cookie) {
      const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${LOCAL_STEALTH_STORAGE_KEY}=(true|false)`));
      if (m) return m[1] === 'true';
    }
  } catch {}
  return false;
}

let stealthInspection = readPersistedStealth();

let activeSlug = 'overview';
const remoteCursors = new Map<string, RemoteCursorData>();
const globalPeers = new Map<string, RemoteCursorData>();
let telemetryWatcherCount = 0;
let followedSessionId: string | null = null;

const transportStatus: TransportStatus = {
  wsConnected: false,
  firestoreConnected: false,
  broadcastConnected: false,
};

let broadcastChannel: BroadcastChannel | null = null;
let unsubscribeConfigSnap: (() => void) | null = null;
let unsubscribeWikiControlSnap: (() => void) | null = null;
let unsubscribeRoomSnap: (() => void) | null = null;
let unsubscribeGlobalRoomsSnap: (() => void) | null = null;
let staleSweepTimer: ReturnType<typeof setInterval> | null = null;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let isEngineStarted = false;

let wsSocket: WebSocket | null = null;
let wsPingTimer: ReturnType<typeof setInterval> | null = null;
let wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
let wsReconnectAttempt = 0;
let wsConfirmedOrigin: string | null = null;
let wsFallbackEnabled = false;
let wsSessionToken = 0;

const handledRefreshNonces = new Set<string>();
let activeRefreshSignal: GlobalRefreshSignal | null = null;
let wikiControlInitialized = false;
let wikiControlBaselineNonce: string | null = null;

let lastLocalCursor: {
  dx: number;
  y: number;
  mw: number;
  clicking: boolean;
  clickSeq: number;
  variant: CursorVariant;
  drawingTrail: boolean;
  ap?: string;
  ax?: number;
  ay?: number;
  selRects: SelectionRect[];
  selText: string;
  selAnchor?: SelectionAnchor;
  ts: number;
} | null = null;

let lastWsSentAt = 0;
let wsThrottleTimer: ReturnType<typeof setTimeout> | null = null;
let lastFirestoreSentAt = 0;
let firestoreThrottleTimer: ReturnType<typeof setTimeout> | null = null;

const configListeners = new Set<(cfg: CursorsGlobalConfig) => void>();
const localHideListeners = new Set<(hidden: boolean) => void>();
const localStyleListeners = new Set<(style: CursorStyleId) => void>();
const localTrailColorListeners = new Set<(color: string) => void>();
const rosterListeners = new Set<(list: RemoteCursorData[]) => void>();
const frameListeners = new Set<() => void>();
const transportListeners = new Set<(status: TransportStatus) => void>();
const globalPresenceListeners = new Set<() => void>();
const followListeners = new Set<(sessionId: string | null) => void>();
const stealthListeners = new Set<(stealth: boolean) => void>();
const globalRefreshListeners = new Set<(signal: GlobalRefreshSignal | null) => void>();

function notifyConfigListeners() {
  configListeners.forEach((cb) => {
    try {
      cb(currentConfig);
    } catch {}
  });
}

function notifyTransportListeners() {
  const snapshot = { ...transportStatus };
  transportListeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {}
  });
}

function notifyFrameListeners() {
  frameListeners.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

let rosterThrottleTimer: ReturnType<typeof setTimeout> | null = null;
function notifyRosterListeners(immediate = false) {
  const emit = () => {
    const list = Array.from(remoteCursors.values()).sort((a, b) => b.ts - a.ts);
    rosterListeners.forEach((cb) => {
      try {
        cb(list);
      } catch {}
    });
  };
  if (immediate) {
    if (rosterThrottleTimer) {
      clearTimeout(rosterThrottleTimer);
      rosterThrottleTimer = null;
    }
    emit();
    return;
  }
  if (!rosterThrottleTimer) {
    rosterThrottleTimer = setTimeout(() => {
      rosterThrottleTimer = null;
      emit();
    }, 250);
  }
}

let globalPresenceThrottleTimer: ReturnType<typeof setTimeout> | null = null;
function notifyGlobalPresenceListeners(immediate = false) {
  const emit = () => {
    globalPresenceListeners.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  };
  if (immediate) {
    if (globalPresenceThrottleTimer) {
      clearTimeout(globalPresenceThrottleTimer);
      globalPresenceThrottleTimer = null;
    }
    emit();
    return;
  }
  if (!globalPresenceThrottleTimer) {
    globalPresenceThrottleTimer = setTimeout(() => {
      globalPresenceThrottleTimer = null;
      emit();
    }, 250);
  }
}

const leaveCleanupTimers = new Map<string, ReturnType<typeof setTimeout>>();

function clearLeaveTimer(sessionId: string) {
  const t = leaveCleanupTimers.get(sessionId);
  if (t) {
    clearTimeout(t);
    leaveCleanupTimers.delete(sessionId);
  }
}

function scheduleCursorFadeOut(sessionId: string) {
  const existing = remoteCursors.get(sessionId);
  if (!existing || existing.leaving) return;
  remoteCursors.set(sessionId, { ...existing, active: false, leaving: true });
  notifyFrameListeners();
  notifyRosterListeners(true);
  clearLeaveTimer(sessionId);
  const timer = setTimeout(() => {
    leaveCleanupTimers.delete(sessionId);
    const cur = remoteCursors.get(sessionId);
    if (cur?.leaving) {
      remoteCursors.delete(sessionId);
      notifyFrameListeners();
      notifyRosterListeners(true);
    }
  }, LEAVE_FADEOUT_MS);
  leaveCleanupTimers.set(sessionId, timer);
}

function removeRemoteCursor(sessionId: string, expectedSlug?: string) {
  const existing = remoteCursors.get(sessionId);
  if (!existing) return;
  if (expectedSlug && existing.slug !== expectedSlug) return;
  scheduleCursorFadeOut(sessionId);
}

function ingestRemoteCursor(c: RemoteCursorData, source: 'firestore' | 'broadcast' | 'ws') {
  if (!c || !c.sessionId || c.sessionId === LOCAL_SESSION_ID) return;
  if (!c.active) {
    removeRemoteCursor(c.sessionId, c.slug);
    return;
  }
  if (c.slug !== activeSlug) return;

  const existing = remoteCursors.get(c.sessionId);
  if (existing && existing.ts > c.ts && source !== 'broadcast' && !existing.leaving) return;

  clearLeaveTimer(c.sessionId);

  const sanitizedAnchor = sanitizePointerAnchor({ ap: c.ap, ax: c.ax, ay: c.ay });
  const sanitizedSelAnchor = sanitizeSelectionAnchor(c.selAnchor);

  const normalized: RemoteCursorData = {
    sessionId: c.sessionId,
    visitorId: c.visitorId || 'wiz_peer',
    color: c.color || getVisitorColor(c.visitorId || c.sessionId),
    os: c.os || 'Unknown',
    browser: c.browser || 'Unknown',
    deviceType: c.deviceType || 'Desktop',
    slug: c.slug || activeSlug,
    dx: Number(c.dx) || 0,
    y: Number(c.y) || 0,
    mw: Number(c.mw) || 0,
    clicking: Boolean(c.clicking),
    clickSeq: Number(c.clickSeq) || 0,
    variant: c.variant || 'default',
    cursorStyle: normalizeCursorStyle(c.cursorStyle),
    drawingTrail: Boolean(c.drawingTrail),
    trailColor: isValidHexColor(c.trailColor) ? c.trailColor : c.color,
    ...(sanitizedAnchor ? sanitizedAnchor : {}),
    selRects: Array.isArray(c.selRects) ? c.selRects.slice(0, 32) : undefined,
    selText: typeof c.selText === 'string' ? c.selText.slice(0, 120) : undefined,
    ...(sanitizedSelAnchor ? { selAnchor: sanitizedSelAnchor } : {}),
    ts: source === 'ws' ? Date.now() : Number(c.ts) || Date.now(),
    active: true,
    leaving: false,
  };

  remoteCursors.set(c.sessionId, normalized);
  notifyFrameListeners();
  notifyRosterListeners();
}

function applyConfigLocally(incoming: Partial<CursorsGlobalConfig>, relayToBroadcast = true) {
  if (
    typeof incoming.updatedAt === 'number' &&
    incoming.updatedAt > 0 &&
    currentConfig.updatedAt > 0 &&
    incoming.updatedAt < currentConfig.updatedAt
  ) {
    return;
  }

  const clampedSize =
    typeof incoming.cursorSize === 'number' && Number.isFinite(incoming.cursorSize)
      ? Math.max(5, Math.min(42, Math.round(incoming.cursorSize * 10) / 10))
      : currentConfig.cursorSize;

  currentConfig = {
    ...currentConfig,
    ...incoming,
    cursorSize: clampedSize,
  };

  try {
    localStorage.setItem(CONFIG_CACHE_KEY, JSON.stringify(currentConfig));
  } catch {}

  if (!currentConfig.enabled) {
    remoteCursors.clear();
    notifyRosterListeners(true);
    notifyFrameListeners();
  }
  notifyConfigListeners();

  if (relayToBroadcast && broadcastChannel) {
    try {
      broadcastChannel.postMessage({
        type: 'cursors:config',
        config: currentConfig,
        origin: LOCAL_SESSION_ID,
      });
    } catch {}
  }
}

function hasHandledRefreshNonce(nonce: string): boolean {
  if (!nonce) return true;
  if (handledRefreshNonces.has(nonce)) return true;
  try {
    const raw = sessionStorage.getItem(HANDLED_REFRESH_NONCES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.includes(nonce)) {
        handledRefreshNonces.add(nonce);
        return true;
      }
    }
  } catch {}
  return false;
}

function markRefreshNonceHandled(nonce: string) {
  if (!nonce) return;
  handledRefreshNonces.add(nonce);
  try {
    const raw = sessionStorage.getItem(HANDLED_REFRESH_NONCES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const list: string[] = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
    if (!list.includes(nonce)) list.push(nonce);
    sessionStorage.setItem(HANDLED_REFRESH_NONCES_KEY, JSON.stringify(list.slice(-24)));
  } catch {}
}

function handleIncomingGlobalRefresh(signal: GlobalRefreshSignal | null | undefined) {
  if (!signal || typeof signal.nonce !== 'string' || !signal.nonce) return;
  if (hasHandledRefreshNonce(signal.nonce)) return;
  markRefreshNonceHandled(signal.nonce);
  activeRefreshSignal = {
    nonce: signal.nonce,
    initiatedBy: String(signal.initiatedBy || 'ADMIN'),
    issuedAt: Number(signal.issuedAt) || Date.now(),
    ...(typeof signal.reason === 'string' && signal.reason.trim()
      ? { reason: signal.reason.trim().slice(0, 120) }
      : {}),
  };
  globalRefreshListeners.forEach((cb) => {
    try {
      cb(activeRefreshSignal);
    } catch {}
  });
}

function subscribeFirestoreConfig() {
  if (!hasConfig || !db || unsubscribeConfigSnap) return;
  try {
    const configRef = doc(db, 'stats', 'cursors_config');
    unsubscribeConfigSnap = onSnapshot(
      configRef,
      (snap) => {
        transportStatus.firestoreConnected = true;
        notifyTransportListeners();
        if (snap.exists()) {
          applyConfigLocally(snap.data() as Partial<CursorsGlobalConfig>, true);
        }
      },
      () => {}
    );
  } catch {}
}

function subscribeFirestoreWikiControl() {
  if (!hasConfig || !db || unsubscribeWikiControlSnap) return;
  wikiControlInitialized = false;
  wikiControlBaselineNonce = null;
  try {
    const controlRef = doc(db, 'stats', 'wiki_control');
    unsubscribeWikiControlSnap = onSnapshot(
      controlRef,
      (snap) => {
        transportStatus.firestoreConnected = true;
        notifyTransportListeners();
        const data = snap.exists()
          ? (snap.data() as {
              refreshNonce?: string;
              nonce?: string;
              initiatedBy?: string;
              issuedAt?: number;
              initiatedAt?: number;
              reason?: string;
            })
          : null;
        const incomingNonce =
          typeof data?.refreshNonce === 'string' && data.refreshNonce
            ? data.refreshNonce
            : typeof data?.nonce === 'string' && data.nonce
              ? data.nonce
              : null;

        if (!wikiControlInitialized) {
          wikiControlInitialized = true;
          wikiControlBaselineNonce = incomingNonce;
          if (incomingNonce) markRefreshNonceHandled(incomingNonce);
          return;
        }

        if (!incomingNonce || incomingNonce === wikiControlBaselineNonce) return;
        wikiControlBaselineNonce = incomingNonce;

        const issuedAt = Number(data?.issuedAt || data?.initiatedAt || Date.now());
        if (Date.now() - issuedAt > 120_000) {
          markRefreshNonceHandled(incomingNonce);
          return;
        }

        handleIncomingGlobalRefresh({
          nonce: incomingNonce,
          initiatedBy: String(data?.initiatedBy || 'ADMIN'),
          issuedAt,
          reason: typeof data?.reason === 'string' && data.reason ? data.reason : undefined,
        });
      },
      () => {}
    );
  } catch {}
}

function unsubscribeFirestoreRoom() {
  if (unsubscribeRoomSnap) {
    unsubscribeRoomSnap();
    unsubscribeRoomSnap = null;
  }
}

function unsubscribeFirestoreGlobalRooms() {
  if (unsubscribeGlobalRoomsSnap) {
    unsubscribeGlobalRoomsSnap();
    unsubscribeGlobalRoomsSnap = null;
  }
}

function subscribeFirestoreRoom(slug: string) {
  unsubscribeFirestoreRoom();
  if (!wsFallbackEnabled || transportStatus.wsConnected) return;
  if (!hasConfig || !db) return;
  try {
    const roomDocId = `cursors_room_${sanitizeSlug(slug)}`;
    const roomRef = doc(db, 'stats', roomDocId);
    unsubscribeRoomSnap = onSnapshot(
      roomRef,
      (snap) => {
        transportStatus.firestoreConnected = true;
        notifyTransportListeners();
        if (!snap.exists()) return;
        const data = snap.data() as { cursors?: Record<string, RemoteCursorData> };
        const cursorsMap = data?.cursors;
        if (!cursorsMap || typeof cursorsMap !== 'object') return;
        const now = Date.now();
        const activeIds = new Set<string>();
        for (const [sid, c] of Object.entries(cursorsMap)) {
          if (!c || typeof c !== 'object' || sid === LOCAL_SESSION_ID) continue;
          if (!c.active || now - Number(c.ts || 0) > STALE_CURSOR_MS) {
            removeRemoteCursor(sid, slug);
          } else {
            activeIds.add(sid);
            ingestRemoteCursor({ ...c, sessionId: sid, slug }, 'firestore');
          }
        }
        for (const [sid, existing] of remoteCursors.entries()) {
          if (
            existing.slug === slug &&
            !existing.leaving &&
            !activeIds.has(sid) &&
            now - existing.ts > 2000
          ) {
            scheduleCursorFadeOut(sid);
          }
        }
        notifyFrameListeners();
        notifyRosterListeners();
      },
      () => {}
    );
  } catch {}
}

function buildLocalPayload(
  coords: {
    dx: number;
    y: number;
    mw: number;
    clicking: boolean;
    clickSeq: number;
    variant: CursorVariant;
    drawingTrail?: boolean;
    ap?: string;
    ax?: number;
    ay?: number;
    selRects: SelectionRect[];
    selText: string;
    selAnchor?: SelectionAnchor;
    ts: number;
  },
  active: boolean
): RemoteCursorData {
  const validAnchor = sanitizePointerAnchor({ ap: coords.ap, ax: coords.ax, ay: coords.ay });
  const validSelAnchor = sanitizeSelectionAnchor(coords.selAnchor);
  return {
    sessionId: LOCAL_SESSION_ID,
    visitorId: cachedShortVisitorId,
    color: cachedColor,
    os: cachedClientEnv.os,
    browser: cachedClientEnv.browser,
    deviceType: cachedClientEnv.deviceType,
    slug: activeSlug,
    dx: Math.round(coords.dx * 10) / 10,
    y: Math.round(coords.y * 10) / 10,
    mw: Math.round(coords.mw),
    clicking: coords.clicking,
    clickSeq: coords.clickSeq,
    variant: coords.variant,
    cursorStyle: localCursorStyle,
    drawingTrail: Boolean(coords.drawingTrail),
    trailColor: localTrailColor,
    ...(validAnchor ? validAnchor : {}),
    selRects: coords.selRects,
    selText: coords.selText,
    ...(validSelAnchor ? { selAnchor: validSelAnchor } : {}),
    ts: coords.ts,
    active,
  };
}

function normalizePeerRecord(c: RemoteCursorData, fallbackSlug = activeSlug): RemoteCursorData {
  const sanitizedAnchor = sanitizePointerAnchor({ ap: c.ap, ax: c.ax, ay: c.ay });
  const sanitizedSelAnchor = sanitizeSelectionAnchor(c.selAnchor);
  return {
    ...c,
    sessionId: c.sessionId,
    visitorId: c.visitorId || 'wiz_peer',
    color: c.color || getVisitorColor(c.visitorId || c.sessionId),
    os: c.os || 'Unknown',
    browser: c.browser || 'Unknown',
    deviceType: c.deviceType || 'Desktop',
    slug: c.slug || fallbackSlug,
    ts: Number(c.ts) || Date.now(),
    active: true,
    leaving: false,
    ...(sanitizedAnchor ? sanitizedAnchor : {}),
    ...(sanitizedSelAnchor ? { selAnchor: sanitizedSelAnchor } : {}),
  };
}

function sendWsMessage(payload: unknown): boolean {
  if (!wsSocket || wsSocket.readyState !== WebSocket.OPEN) return false;
  try {
    wsSocket.send(JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

function sendFirestoreCursorPayload(payload: RemoteCursorData, targetSlug = payload.slug) {
  if (transportStatus.wsConnected || !wsFallbackEnabled) return;
  if (!hasConfig || !db) return;
  try {
    const roomDocId = `cursors_room_${sanitizeSlug(targetSlug)}`;
    const roomRef = doc(db, 'stats', roomDocId);
    void setDoc(
      roomRef,
      {
        cursors: {
          [LOCAL_SESSION_ID]: payload,
        },
        updatedAt: Date.now(),
      },
      { merge: true }
    ).catch(() => {});
  } catch {}
}

function sendActiveCursorPayload(payload: RemoteCursorData, targetSlug = payload.slug) {
  if (transportStatus.wsConnected && sendWsMessage({ type: 'cursor:update', cursor: payload })) {
    return;
  }
  if (wsFallbackEnabled) {
    sendFirestoreCursorPayload(payload, targetSlug);
  }
}

function flushLeaveBeacon(targetSlug: string) {
  if (!targetSlug) return;
  if (
    transportStatus.wsConnected &&
    sendWsMessage({ type: 'cursor:leave', sessionId: LOCAL_SESSION_ID, slug: targetSlug })
  ) {
    return;
  }
  if (!wsFallbackEnabled || !hasConfig) return;
  try {
    const roomDocId = `cursors_room_${sanitizeSlug(targetSlug)}`;
    const projectId = firebaseConfigDetails.projectId;
    const databaseId = firebaseConfigDetails.databaseId || '(default)';
    const keyParam = firebaseConfigDetails.apiKey
      ? `&key=${encodeURIComponent(firebaseConfigDetails.apiKey)}`
      : '';
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(databaseId)}/documents/stats/${encodeURIComponent(
      roomDocId
    )}?updateMask.fieldPaths=cursors.${encodeURIComponent(LOCAL_SESSION_ID)}${keyParam}`;
    const body = JSON.stringify({
      fields: {
        cursors: {
          mapValue: {
            fields: {
              [LOCAL_SESSION_ID]: {
                mapValue: {
                  fields: {
                    active: { booleanValue: false },
                    ts: { integerValue: String(Date.now()) },
                  },
                },
              },
            },
          },
        },
      },
    });
    void fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

function initBroadcastChannel() {
  if (typeof BroadcastChannel === 'undefined' || broadcastChannel) return;
  try {
    broadcastChannel = new BroadcastChannel('canon_wand_live_cursors_v1');
    transportStatus.broadcastConnected = true;
    notifyTransportListeners();
    broadcastChannel.onmessage = (ev: MessageEvent) => {
      const msg = ev.data;
      if (!msg || msg.origin === LOCAL_SESSION_ID) return;
      if (msg.type === 'cursor:update' && msg.cursor) {
        ingestRemoteCursor(msg.cursor as RemoteCursorData, 'broadcast');
      } else if (msg.type === 'cursor:leave' && msg.sessionId) {
        removeRemoteCursor(msg.sessionId, msg.slug);
      } else if (msg.type === 'cursors:config' && msg.config) {
        applyConfigLocally(msg.config as Partial<CursorsGlobalConfig>, false);
      } else if (msg.type === 'wiki:force_refresh' && msg.signal) {
        handleIncomingGlobalRefresh(msg.signal as GlobalRefreshSignal);
      }
    };
  } catch {}
}

const DEFAULT_CLOUDFLARE_WORKER_ORIGIN = 'https://canon-wand-stats-wiki.honeypie.workers.dev';

function normalizeOriginCandidate(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getCandidateWorkerOrigins(): string[] {
  const candidates: string[] = [];
  if (typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol)) {
    candidates.push(window.location.origin);
  }
  const configured = normalizeOriginCandidate(
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_CLOUDFLARE_WORKER_HOST
  );
  if (configured && !candidates.includes(configured)) {
    candidates.push(configured);
  }
  if (!candidates.includes(DEFAULT_CLOUDFLARE_WORKER_ORIGIN)) {
    candidates.push(DEFAULT_CLOUDFLARE_WORKER_ORIGIN);
  }
  return candidates;
}

async function probeWorkerOrigin(origin: string): Promise<boolean> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS) : null;
  try {
    const res = await fetch(`${origin}/api/cursors/probe`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (!res.ok) return false;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return false;
    const data = (await res.json()) as { ok?: boolean; ws?: boolean; provider?: string };
    return (
      data?.ok === true &&
      data?.ws === true &&
      data?.provider === 'cloudflare-durable-objects'
    );
  } catch {
    return false;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function enableFirestoreFallback() {
  if (!isEngineStarted || transportStatus.wsConnected) return;
  if (!wsFallbackEnabled) {
    wsFallbackEnabled = true;
  }
  subscribeFirestoreRoom(activeSlug);
  if (telemetryWatcherCount > 0) {
    startTelemetryPresenceStream();
  }
}

function stopWsPing() {
  if (wsPingTimer) {
    clearInterval(wsPingTimer);
    wsPingTimer = null;
  }
}

function closeWebSocketCleanly() {
  stopWsPing();
  if (wsReconnectTimer) {
    clearTimeout(wsReconnectTimer);
    wsReconnectTimer = null;
  }
  if (wsSocket) {
    try {
      wsSocket.onopen = null;
      wsSocket.onmessage = null;
      wsSocket.onclose = null;
      wsSocket.onerror = null;
      wsSocket.close();
    } catch {}
    wsSocket = null;
  }
  if (transportStatus.wsConnected) {
    transportStatus.wsConnected = false;
    notifyTransportListeners();
  }
}

function handleIncomingWsMessage(raw: string) {
  let msg: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;
    msg = parsed as Record<string, unknown>;
  } catch {
    return;
  }

  const type = typeof msg.type === 'string' ? msg.type : '';
  if (type === 'pong') return;

  if (type === 'cursor:init' && Array.isArray(msg.cursors)) {
    if (typeof msg.slug === 'string' && msg.slug !== activeSlug) return;
    for (const c of msg.cursors) {
      if (c && typeof c === 'object') {
        ingestRemoteCursor(c as RemoteCursorData, 'ws');
      }
    }
    notifyFrameListeners();
    notifyRosterListeners(true);
    return;
  }

  if (type === 'cursor:update' && msg.cursor) {
    ingestRemoteCursor(msg.cursor as RemoteCursorData, 'ws');
    return;
  }

  if (type === 'cursor:leave' && typeof msg.sessionId === 'string') {
    removeRemoteCursor(msg.sessionId, typeof msg.slug === 'string' ? msg.slug : undefined);
    return;
  }

  if (type === 'cursor:presence_snapshot' && Array.isArray(msg.peers)) {
    if (telemetryWatcherCount <= 0) return;
    const now = Date.now();
    globalPeers.clear();
    for (const item of msg.peers) {
      if (!item || typeof item !== 'object') continue;
      const peer = item as RemoteCursorData;
      if (!peer.sessionId || peer.sessionId === LOCAL_SESSION_ID || !peer.active) continue;
      globalPeers.set(peer.sessionId, normalizePeerRecord({ ...peer, ts: now }));
    }
    notifyGlobalPresenceListeners(true);
    return;
  }

  if (type === 'cursor:presence_update' && msg.cursor && typeof msg.cursor === 'object') {
    if (telemetryWatcherCount <= 0) return;
    const peer = msg.cursor as RemoteCursorData;
    if (!peer.sessionId || peer.sessionId === LOCAL_SESSION_ID) return;
    if (!peer.active) {
      globalPeers.delete(peer.sessionId);
    } else {
      globalPeers.set(peer.sessionId, normalizePeerRecord({ ...peer, ts: Date.now() }));
    }
    notifyGlobalPresenceListeners();
    return;
  }

  if (type === 'cursor:presence_leave' && typeof msg.sessionId === 'string') {
    if (globalPeers.delete(msg.sessionId)) {
      notifyGlobalPresenceListeners();
    }
    return;
  }

  if (type === 'cursors:config' && msg.config) {
    applyConfigLocally(msg.config as Partial<CursorsGlobalConfig>, true);
    return;
  }

  if (type === 'wiki:force_refresh' && msg.signal) {
    handleIncomingGlobalRefresh(msg.signal as GlobalRefreshSignal);
  }
}

function openWebSocketConnection(origin: string, token: number) {
  if (!isEngineStarted || token !== wsSessionToken || typeof WebSocket === 'undefined') return;
  const wsUrl = `${origin.replace(/^http/i, 'ws')}/ws/cursors`;
  let socket: WebSocket;
  try {
    socket = new WebSocket(wsUrl);
  } catch {
    enableFirestoreFallback();
    return;
  }
  wsSocket = socket;

  socket.onopen = () => {
    if (!isEngineStarted || token !== wsSessionToken || wsSocket !== socket) {
      try {
        socket.close();
      } catch {}
      return;
    }
    wsReconnectAttempt = 0;
    wsFallbackEnabled = false;
    transportStatus.wsConnected = true;
    unsubscribeFirestoreRoom();
    unsubscribeFirestoreGlobalRooms();
    notifyTransportListeners();

    sendWsMessage({
      type: 'cursor:subscribe',
      sessionId: LOCAL_SESSION_ID,
      slug: activeSlug,
      subscribeAll: telemetryWatcherCount > 0,
    });

    if (lastLocalCursor && currentConfig.enabled && !stealthInspection) {
      sendWsMessage({
        type: 'cursor:update',
        cursor: buildLocalPayload({ ...lastLocalCursor, ts: Date.now() }, true),
      });
    }

    stopWsPing();
    wsPingTimer = setInterval(() => {
      sendWsMessage({ type: 'ping' });
    }, WS_PING_INTERVAL_MS);
  };

  socket.onmessage = (ev: MessageEvent) => {
    if (typeof ev.data === 'string') {
      handleIncomingWsMessage(ev.data);
    }
  };

  const handleCloseOrError = () => {
    if (wsSocket !== socket) return;
    stopWsPing();
    wsSocket = null;
    if (transportStatus.wsConnected) {
      transportStatus.wsConnected = false;
      notifyTransportListeners();
    }
    if (!isEngineStarted || token !== wsSessionToken) return;

    enableFirestoreFallback();

    if (wsConfirmedOrigin && !wsReconnectTimer) {
      const delay = Math.min(15000, Math.round(1500 * Math.pow(1.6, wsReconnectAttempt)));
      wsReconnectAttempt += 1;
      wsReconnectTimer = setTimeout(() => {
        wsReconnectTimer = null;
        if (wsConfirmedOrigin) {
          openWebSocketConnection(wsConfirmedOrigin, token);
        }
      }, delay);
    }
  };

  socket.onclose = handleCloseOrError;
  socket.onerror = () => {
    try {
      socket.close();
    } catch {}
  };
}

async function startWebSocketTransport(token: number) {
  const candidates = getCandidateWorkerOrigins();
  for (const origin of candidates) {
    if (!isEngineStarted || token !== wsSessionToken) return;
    const ok = await probeWorkerOrigin(origin);
    if (!isEngineStarted || token !== wsSessionToken) return;
    if (ok) {
      wsConfirmedOrigin = origin;
      openWebSocketConnection(origin, token);
      return;
    }
  }
  enableFirestoreFallback();
}

export function initCursorSync(initialSlug: string): () => void {
  activeSlug = initialSlug || 'overview';
  if (isEngineStarted) {
    if (transportStatus.wsConnected) {
      sendWsMessage({
        type: 'cursor:subscribe',
        sessionId: LOCAL_SESSION_ID,
        slug: activeSlug,
        subscribeAll: telemetryWatcherCount > 0,
      });
    } else if (wsFallbackEnabled) {
      subscribeFirestoreRoom(activeSlug);
    }
    return () => {};
  }

  isEngineStarted = true;
  wsSessionToken += 1;
  const token = wsSessionToken;
  wsFallbackEnabled = false;
  wsConfirmedOrigin = null;
  wsReconnectAttempt = 0;

  initBroadcastChannel();
  subscribeFirestoreConfig();
  subscribeFirestoreWikiControl();
  void startWebSocketTransport(token);

  staleSweepTimer = setInterval(() => {
    const now = Date.now();
    let swept = false;
    for (const [sid, c] of remoteCursors.entries()) {
      if (!c.leaving && now - c.ts > STALE_CURSOR_MS) {
        scheduleCursorFadeOut(sid);
        swept = true;
      }
    }
    if (swept) {
      notifyFrameListeners();
      notifyRosterListeners(true);
    }
  }, 4000);

  heartbeatTimer = setInterval(() => {
    if (!currentConfig.enabled || stealthInspection || !lastLocalCursor) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const payload = buildLocalPayload({ ...lastLocalCursor, ts: Date.now() }, true);
    if (broadcastChannel) {
      try {
        broadcastChannel.postMessage({
          type: 'cursor:update',
          cursor: payload,
          origin: LOCAL_SESSION_ID,
        });
      } catch {}
    }
    sendActiveCursorPayload(payload);
  }, HEARTBEAT_INTERVAL_MS);

  const handleUnload = () => {
    if (broadcastChannel) {
      try {
        broadcastChannel.postMessage({
          type: 'cursor:leave',
          sessionId: LOCAL_SESSION_ID,
          slug: activeSlug,
          origin: LOCAL_SESSION_ID,
        });
      } catch {}
    }
    flushLeaveBeacon(activeSlug);
  };

  const handleVisibility = () => {
    if (document.visibilityState === 'hidden') {
      flushLeaveBeacon(activeSlug);
    } else if (lastLocalCursor && currentConfig.enabled && !stealthInspection) {
      const payload = buildLocalPayload({ ...lastLocalCursor, ts: Date.now() }, true);
      sendActiveCursorPayload(payload);
    }
  };

  window.addEventListener('pagehide', handleUnload);
  window.addEventListener('beforeunload', handleUnload);
  document.addEventListener('visibilitychange', handleVisibility);

  return () => {
    window.removeEventListener('pagehide', handleUnload);
    window.removeEventListener('beforeunload', handleUnload);
    document.removeEventListener('visibilitychange', handleVisibility);
    if (staleSweepTimer) {
      clearInterval(staleSweepTimer);
      staleSweepTimer = null;
    }
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (wsThrottleTimer) {
      clearTimeout(wsThrottleTimer);
      wsThrottleTimer = null;
    }
    if (firestoreThrottleTimer) {
      clearTimeout(firestoreThrottleTimer);
      firestoreThrottleTimer = null;
    }
    if (unsubscribeConfigSnap) {
      unsubscribeConfigSnap();
      unsubscribeConfigSnap = null;
    }
    if (unsubscribeWikiControlSnap) {
      unsubscribeWikiControlSnap();
      unsubscribeWikiControlSnap = null;
    }
    wikiControlInitialized = false;
    wikiControlBaselineNonce = null;
    unsubscribeFirestoreRoom();
    unsubscribeFirestoreGlobalRooms();
    closeWebSocketCleanly();
    wsSessionToken += 1;
    wsFallbackEnabled = false;
    wsConfirmedOrigin = null;
    if (broadcastChannel) {
      broadcastChannel.close();
      broadcastChannel = null;
    }
    isEngineStarted = false;
  };
}

export function setActiveCursorSlug(nextSlug: string) {
  const clean = nextSlug || 'overview';
  if (clean === activeSlug) return;
  const oldSlug = activeSlug;
  activeSlug = clean;

  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({
        type: 'cursor:leave',
        sessionId: LOCAL_SESSION_ID,
        slug: oldSlug,
        origin: LOCAL_SESSION_ID,
      });
    } catch {}
  }
  flushLeaveBeacon(oldSlug);

  remoteCursors.clear();
  notifyFrameListeners();
  notifyRosterListeners(true);

  if (transportStatus.wsConnected) {
    sendWsMessage({
      type: 'cursor:subscribe',
      sessionId: LOCAL_SESSION_ID,
      slug: activeSlug,
      subscribeAll: telemetryWatcherCount > 0,
    });
  } else if (wsFallbackEnabled) {
    subscribeFirestoreRoom(activeSlug);
  }

  if (lastLocalCursor && currentConfig.enabled && !stealthInspection) {
    const payload = buildLocalPayload({ ...lastLocalCursor, ts: Date.now() }, true);
    sendActiveCursorPayload(payload, activeSlug);
  }
}

export function publishLocalCursor(input: {
  dx: number;
  y: number;
  mw: number;
  clicking: boolean;
  clickSeq: number;
  variant: CursorVariant;
  drawingTrail?: boolean;
  ap?: string;
  ax?: number;
  ay?: number;
  selRects: SelectionRect[];
  selText: string;
  selAnchor?: SelectionAnchor;
  immediate?: boolean;
}) {
  const now = Date.now();
  lastLocalCursor = {
    dx: input.dx,
    y: input.y,
    mw: input.mw,
    clicking: input.clicking,
    clickSeq: input.clickSeq,
    variant: input.variant,
    drawingTrail: Boolean(input.drawingTrail),
    ap: input.ap,
    ax: input.ax,
    ay: input.ay,
    selRects: input.selRects,
    selText: input.selText,
    selAnchor: input.selAnchor,
    ts: now,
  };

  if (!currentConfig.enabled || stealthInspection) return;

  const payload = buildLocalPayload(lastLocalCursor, true);

  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({
        type: 'cursor:update',
        cursor: payload,
        origin: LOCAL_SESSION_ID,
      });
    } catch {}
  }

  if (transportStatus.wsConnected) {
    const wsElapsed = now - lastWsSentAt;
    if (input.immediate || wsElapsed >= WS_THROTTLE_MS) {
      if (wsThrottleTimer) {
        clearTimeout(wsThrottleTimer);
        wsThrottleTimer = null;
      }
      lastWsSentAt = now;
      sendWsMessage({ type: 'cursor:update', cursor: payload });
    } else if (!wsThrottleTimer) {
      wsThrottleTimer = setTimeout(() => {
        wsThrottleTimer = null;
        if (!lastLocalCursor || !currentConfig.enabled || stealthInspection || !transportStatus.wsConnected) {
          return;
        }
        lastWsSentAt = Date.now();
        sendWsMessage({
          type: 'cursor:update',
          cursor: buildLocalPayload({ ...lastLocalCursor, ts: lastWsSentAt }, true),
        });
      }, WS_THROTTLE_MS - wsElapsed);
    }
    return;
  }

  if (!wsFallbackEnabled) return;

  const elapsed = now - lastFirestoreSentAt;
  if (input.immediate || elapsed >= FIRESTORE_THROTTLE_MS) {
    if (firestoreThrottleTimer) {
      clearTimeout(firestoreThrottleTimer);
      firestoreThrottleTimer = null;
    }
    lastFirestoreSentAt = now;
    sendFirestoreCursorPayload(payload);
  } else if (!firestoreThrottleTimer) {
    firestoreThrottleTimer = setTimeout(() => {
      firestoreThrottleTimer = null;
      if (!lastLocalCursor || !currentConfig.enabled || stealthInspection) return;
      if (transportStatus.wsConnected || !wsFallbackEnabled) return;
      lastFirestoreSentAt = Date.now();
      sendFirestoreCursorPayload(buildLocalPayload({ ...lastLocalCursor, ts: lastFirestoreSentAt }, true));
    }, FIRESTORE_THROTTLE_MS - elapsed);
  }
}

export function broadcastCursorConfigUpdate(
  patch: Partial<CursorsGlobalConfig>,
  updatedBy = cachedShortVisitorId
) {
  const next: CursorsGlobalConfig = {
    ...currentConfig,
    ...patch,
    updatedBy,
    updatedAt: Date.now(),
  };
  applyConfigLocally(next, true);
  if (transportStatus.wsConnected) {
    sendWsMessage({ type: 'cursors:config', config: next });
  }
  if (hasConfig && db) {
    try {
      void setDoc(doc(db, 'stats', 'cursors_config'), next, { merge: true }).catch(() => {});
    } catch {}
  }
}

export async function broadcastGlobalWikiRefresh(options?: {
  reason?: string;
  reloadSelf?: boolean;
  initiatedBy?: string;
}): Promise<{ signal: GlobalRefreshSignal; firestoreSent: boolean }> {
  const nonce = `rf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const cleanReason =
    typeof options?.reason === 'string' ? options.reason.trim().slice(0, 120) : '';
  const signal: GlobalRefreshSignal = {
    nonce,
    initiatedBy: options?.initiatedBy || cachedShortVisitorId,
    issuedAt: Date.now(),
    ...(cleanReason ? { reason: cleanReason } : {}),
  };

  wikiControlBaselineNonce = nonce;

  if (options?.reloadSelf) {
    handleIncomingGlobalRefresh(signal);
  } else {
    markRefreshNonceHandled(nonce);
  }

  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({
        type: 'wiki:force_refresh',
        signal,
        origin: LOCAL_SESSION_ID,
      });
    } catch {}
  }

  if (transportStatus.wsConnected) {
    sendWsMessage({ type: 'wiki:force_refresh', signal });
  }

  let firestoreSent = false;
  if (hasConfig && db) {
    try {
      await setDoc(
        doc(db, 'stats', 'wiki_control'),
        {
          refreshNonce: signal.nonce,
          initiatedBy: signal.initiatedBy,
          issuedAt: signal.issuedAt,
          reason: signal.reason || '',
        },
        { merge: true }
      );
      firestoreSent = true;
    } catch {}
  }

  return { signal, firestoreSent };
}

export function useGlobalRefreshSignal(): GlobalRefreshSignal | null {
  const [signal, setSignal] = useState<GlobalRefreshSignal | null>(activeRefreshSignal);
  useEffect(() => {
    globalRefreshListeners.add(setSignal);
    setSignal(activeRefreshSignal);
    return () => {
      globalRefreshListeners.delete(setSignal);
    };
  }, []);
  return signal;
}

export function getRemoteCursorsMap(): Map<string, RemoteCursorData> {
  return remoteCursors;
}

export function subscribeCursorFrames(cb: () => void): () => void {
  frameListeners.add(cb);
  return () => {
    frameListeners.delete(cb);
  };
}

export function useCursorsConfig(): CursorsGlobalConfig {
  const [cfg, setCfg] = useState<CursorsGlobalConfig>(currentConfig);
  useEffect(() => {
    configListeners.add(setCfg);
    setCfg(currentConfig);
    return () => {
      configListeners.delete(setCfg);
    };
  }, []);
  return cfg;
}

export function setLocalCursorHide(hidden: boolean) {
  localHide = hidden;
  try {
    localStorage.setItem(LOCAL_HIDE_STORAGE_KEY, hidden ? 'true' : 'false');
  } catch {}
  localHideListeners.forEach((cb) => cb(localHide));
}

export function useLocalCursorHide(): [boolean, (hidden: boolean) => void] {
  const [hidden, setHidden] = useState<boolean>(localHide);
  useEffect(() => {
    localHideListeners.add(setHidden);
    return () => {
      localHideListeners.delete(setHidden);
    };
  }, []);
  return [hidden, setLocalCursorHide];
}

export function setLocalCursorStyle(style: CursorStyleId) {
  localCursorStyle = normalizeCursorStyle(style);
  try {
    localStorage.setItem(LOCAL_STYLE_STORAGE_KEY, localCursorStyle);
  } catch {}
  localStyleListeners.forEach((cb) => cb(localCursorStyle));
}

export function useLocalCursorStyle(): [CursorStyleId, (style: CursorStyleId) => void] {
  const [style, setStyle] = useState<CursorStyleId>(localCursorStyle);
  useEffect(() => {
    localStyleListeners.add(setStyle);
    return () => {
      localStyleListeners.delete(setStyle);
    };
  }, []);
  return [style, setLocalCursorStyle];
}

export function setLocalTrailColor(color: string) {
  if (!isValidHexColor(color)) return;
  localTrailColor = color;
  try {
    localStorage.setItem(LOCAL_TRAIL_COLOR_KEY, color);
  } catch {}
  localTrailColorListeners.forEach((cb) => cb(localTrailColor));
}

export function useLocalTrailColor(): [string, (color: string) => void] {
  const [color, setColor] = useState<string>(localTrailColor);
  useEffect(() => {
    localTrailColorListeners.add(setColor);
    return () => {
      localTrailColorListeners.delete(setColor);
    };
  }, []);
  return [color, setLocalTrailColor];
}

export function setStealthInspection(stealth: boolean) {
  stealthInspection = stealth;
  const serialized = stealth ? 'true' : 'false';
  try {
    localStorage.setItem(LOCAL_STEALTH_STORAGE_KEY, serialized);
  } catch {}
  try {
    sessionStorage.setItem(LOCAL_STEALTH_STORAGE_KEY, serialized);
  } catch {}
  try {
    document.cookie = `${LOCAL_STEALTH_STORAGE_KEY}=${serialized}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {}
  if (stealth) {
    flushLeaveBeacon(activeSlug);
    if (broadcastChannel) {
      try {
        broadcastChannel.postMessage({
          type: 'cursor:leave',
          sessionId: LOCAL_SESSION_ID,
          slug: activeSlug,
          origin: LOCAL_SESSION_ID,
        });
      } catch {}
    }
  } else if (lastLocalCursor && currentConfig.enabled) {
    sendActiveCursorPayload(buildLocalPayload({ ...lastLocalCursor, ts: Date.now() }, true));
  }
  stealthListeners.forEach((cb) => cb(stealthInspection));
}

export function useStealthInspection(): [boolean, (stealth: boolean) => void] {
  const [stealth, setStealth] = useState<boolean>(stealthInspection);
  useEffect(() => {
    stealthListeners.add(setStealth);
    setStealth(stealthInspection);
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STEALTH_STORAGE_KEY) {
        stealthInspection = e.newValue === 'true';
        setStealth(stealthInspection);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      stealthListeners.delete(setStealth);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return [stealth, setStealthInspection];
}

export function useRemoteCursors(): RemoteCursorData[] {
  const [list, setList] = useState<RemoteCursorData[]>(() =>
    Array.from(remoteCursors.values()).sort((a, b) => b.ts - a.ts)
  );
  useEffect(() => {
    rosterListeners.add(setList);
    setList(Array.from(remoteCursors.values()).sort((a, b) => b.ts - a.ts));
    return () => {
      rosterListeners.delete(setList);
    };
  }, []);
  return list;
}

export function useCursorTransportStatus(): TransportStatus {
  const [status, setStatus] = useState<TransportStatus>(transportStatus);
  useEffect(() => {
    transportListeners.add(setStatus);
    setStatus({ ...transportStatus });
    return () => {
      transportListeners.delete(setStatus);
    };
  }, []);
  return status;
}

function startTelemetryPresenceStream() {
  if (transportStatus.wsConnected) {
    sendWsMessage({ type: 'cursor:subscribe_all', enabled: true });
    return;
  }
  if (!wsFallbackEnabled) return;
  if (hasConfig && db && !unsubscribeGlobalRoomsSnap) {
    try {
      unsubscribeGlobalRoomsSnap = onSnapshot(
        collection(db, 'stats'),
        (querySnap) => {
          if (telemetryWatcherCount <= 0 || transportStatus.wsConnected) return;
          const now = Date.now();
          const nextMap = new Map<string, RemoteCursorData>();
          querySnap.forEach((docSnap) => {
            if (!docSnap.id.startsWith('cursors_room_')) return;
            const slug = docSnap.id.slice('cursors_room_'.length) || 'overview';
            const data = docSnap.data() as { cursors?: Record<string, RemoteCursorData> };
            const cursorsMap = data?.cursors;
            if (!cursorsMap || typeof cursorsMap !== 'object') return;
            for (const [sid, c] of Object.entries(cursorsMap)) {
              if (!c || typeof c !== 'object' || sid === LOCAL_SESSION_ID) continue;
              if (c.active && now - Number(c.ts || 0) <= STALE_CURSOR_MS) {
                nextMap.set(sid, {
                  ...c,
                  sessionId: sid,
                  slug: c.slug || slug,
                  leaving: false,
                  color: c.color || getVisitorColor(c.visitorId || sid),
                });
              }
            }
          });
          globalPeers.clear();
          nextMap.forEach((v, k) => globalPeers.set(k, v));
          notifyGlobalPresenceListeners(true);
        },
        () => {}
      );
    } catch {}
  }
}

function stopTelemetryPresenceStream() {
  if (transportStatus.wsConnected) {
    sendWsMessage({ type: 'cursor:subscribe_all', enabled: false });
  }
  unsubscribeFirestoreGlobalRooms();
  globalPeers.clear();
}

function retainTelemetryPresence(): () => void {
  telemetryWatcherCount += 1;
  if (telemetryWatcherCount === 1) startTelemetryPresenceStream();
  return () => {
    telemetryWatcherCount = Math.max(0, telemetryWatcherCount - 1);
    if (telemetryWatcherCount === 0) stopTelemetryPresenceStream();
  };
}

export function setFollowedSessionId(sessionId: string | null) {
  if (followedSessionId === sessionId) return;
  followedSessionId = sessionId;
  followListeners.forEach((cb) => {
    try {
      cb(followedSessionId);
    } catch {}
  });
}

export function useFollowedSessionId(): [string | null, (sessionId: string | null) => void] {
  const [sid, setSid] = useState<string | null>(followedSessionId);
  useEffect(() => {
    followListeners.add(setSid);
    setSid(followedSessionId);
    return () => {
      followListeners.delete(setSid);
    };
  }, []);
  return [sid, setFollowedSessionId];
}

function snapshotAllRemotePeers(): RemoteCursorData[] {
  const merged = new Map<string, RemoteCursorData>();
  globalPeers.forEach((c, sid) => {
    if (c.active && !c.leaving) merged.set(sid, c);
  });
  remoteCursors.forEach((c, sid) => {
    if (c.active && !c.leaving) merged.set(sid, c);
  });
  return Array.from(merged.values()).sort((a, b) => b.ts - a.ts);
}

export function useAllRemotePeers(enabled: boolean): RemoteCursorData[] {
  const [peers, setPeers] = useState<RemoteCursorData[]>(() =>
    enabled ? snapshotAllRemotePeers() : []
  );
  useEffect(() => {
    if (!enabled) {
      setPeers([]);
      return;
    }
    const release = retainTelemetryPresence();
    const sync = () => setPeers(snapshotAllRemotePeers());
    globalPresenceListeners.add(sync);
    rosterListeners.add(sync);
    sync();
    return () => {
      globalPresenceListeners.delete(sync);
      rosterListeners.delete(sync);
      release();
    };
  }, [enabled]);
  return peers;
}

export function usePageOccupancy(enabled: boolean): Record<string, number> {
  const peers = useAllRemotePeers(enabled);
  const [occupancy, setOccupancy] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!enabled) {
      setOccupancy({});
      return;
    }
    const next: Record<string, number> = {};
    for (const p of peers) {
      const slug = p.slug || 'overview';
      next[slug] = (next[slug] || 0) + 1;
    }
    setOccupancy(next);
  }, [enabled, peers]);
  return occupancy;
}
