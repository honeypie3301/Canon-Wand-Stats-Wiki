import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CursorVariant,
  RemoteCursorData,
  SelectionRect,
  getRemoteCursorsMap,
  initCursorSync,
  isDesktopPointerCapable,
  isValidHexColor,
  normalizeCursorStyle,
  publishLocalCursor,
  setActiveCursorSlug,
  subscribeCursorFrames,
  useAllRemotePeers,
  useCursorsConfig,
  useFollowedSessionId,
  useLocalCursorHide,
  useLocalCursorStyle,
  useLocalTrailColor,
  useRemoteCursors,
} from '../../utils/cursorSync';
import {
  PointerBlockAnchor,
  SelectionAnchor,
  capturePointerAnchor,
  captureSelectionAnchor,
  getContentMetrics,
  getMainElement,
  resolveAnchorToScreen,
  resolveSelectionAnchorToRects,
} from '../../utils/domAnchor';
import MacOsCursorSvg, {
  buildMacOsCursorCssValue,
  getCursorDimensions,
} from './MacOsCursorSvg';

interface LiveCursorsOverlayProps {
  activeSlug: string;
  isTelemetryUnlocked: boolean;
  onNavigateSlug?: (slug: string) => void;
}

interface SmoothRemotePos {
  x: number;
  y: number;
  tx: number;
  ty: number;
  visible: boolean;
  initialized: boolean;
}

interface TrailPoint {
  dx: number;
  y: number;
  mw: number;
  ap?: string;
  ax?: number;
  ay?: number;
  t: number;
  breakBefore?: boolean;
}

interface RemoteTrailTrack {
  color: string;
  points: TrailPoint[];
  wasDrawing: boolean;
}

const TRAIL_TTL_MS = 1600;

function detectCursorVariant(el: HTMLElement | null): CursorVariant {
  if (!el) return 'default';
  if (el.closest('.cursor-grabbing')) return 'grabbing';
  if (el.closest('.cursor-grab')) return 'grab';
  if (el.closest('button, a, [role="button"], [role="tab"], select, summary, .cursor-pointer')) return 'pointer';
  if (el.closest('input, textarea, p, h1, h2, h3, li, td, th')) return 'text';
  return 'default';
}

export default function LiveCursorsOverlay({
  activeSlug,
  isTelemetryUnlocked,
  onNavigateSlug,
}: LiveCursorsOverlayProps) {
  const config = useCursorsConfig();
  const [localHide] = useLocalCursorHide();
  const [localCursorStyle] = useLocalCursorStyle();
  const [localTrailColor] = useLocalTrailColor();
  const cursors = useRemoteCursors();
  const allPeers = useAllRemotePeers(isTelemetryUnlocked);
  const [followedId, setFollowedId] = useFollowedSessionId();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pulseMap, setPulseMap] = useState<Record<string, number>>({});

  const followedPeer =
    isTelemetryUnlocked && followedId
      ? allPeers.find((p) => p.sessionId === followedId) || null
      : null;

  const followedTargetYRef = useRef<number | null>(null);
  const lastNavTargetRef = useRef<string>('');
  const cursorRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const trailCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const remoteSmoothRef = useRef<Map<string, SmoothRemotePos>>(new Map());
  const localTrailRef = useRef<TrailPoint[]>([]);
  const remoteTrailsRef = useRef<Map<string, RemoteTrailTrack>>(new Map());
  const wasLocalAltRef = useRef(false);
  const lastBroadcastedAltRef = useRef(false);
  const trailRafRef = useRef<number | null>(null);
  const remoteRafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef(0);
  const clickSeqRef = useRef(0);
  const isClickingRef = useRef(false);
  const prevClickSeqRef = useRef<Map<string, number>>(new Map());
  const lastSelectionSigRef = useRef('');

  const lastLocalSampleRef = useRef<{
    dx: number;
    y: number;
    variant: CursorVariant;
    clicking: boolean;
    anchor?: PointerBlockAnchor;
  } | null>(null);

  const effectiveCursorStyle =
    config.globalCursorStyleEnabled && config.globalCursorStyle
      ? config.globalCursorStyle
      : localCursorStyle;

  const effectiveTrailColor =
    config.globalTrailColorEnabled && config.globalTrailColor
      ? config.globalTrailColor
      : localTrailColor;

  const localTrailColorRef = useRef(effectiveTrailColor);
  localTrailColorRef.current = effectiveTrailColor;

  const trailsEnabledRef = useRef(true);
  trailsEnabledRef.current = config.enabled && config.showTrails !== false && !localHide;

  const cursorSize =
    typeof config.cursorSize === 'number' && Number.isFinite(config.cursorSize)
      ? config.cursorSize
      : 16.5;

  const shouldOverrideLocalCursor = config.enabled && !localHide && isDesktopPointerCapable();

  const layoutCacheRef = useRef({
    mainCenter: typeof window !== 'undefined' ? window.innerWidth / 2 : 512,
    mainWidth: typeof window !== 'undefined' ? window.innerWidth : 1024,
    vw: typeof window !== 'undefined' ? window.innerWidth : 1024,
    vh: typeof window !== 'undefined' ? window.innerHeight : 768,
    scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (shouldOverrideLocalCursor) {
      root.style.setProperty('--bw-cursor-default', buildMacOsCursorCssValue(cursorSize, 'default', effectiveCursorStyle));
      root.style.setProperty('--bw-cursor-pointer', buildMacOsCursorCssValue(cursorSize, 'pointer', effectiveCursorStyle));
      root.style.setProperty('--bw-cursor-text', buildMacOsCursorCssValue(cursorSize, 'text', effectiveCursorStyle));
      root.style.setProperty('--bw-cursor-grab', buildMacOsCursorCssValue(cursorSize, 'grab', effectiveCursorStyle));
      root.style.setProperty('--bw-cursor-grabbing', buildMacOsCursorCssValue(cursorSize, 'grabbing', effectiveCursorStyle));
      root.classList.add('bw-custom-cursor-active');
    } else {
      root.classList.remove('bw-custom-cursor-active');
      root.style.removeProperty('--bw-cursor-default');
      root.style.removeProperty('--bw-cursor-pointer');
      root.style.removeProperty('--bw-cursor-text');
      root.style.removeProperty('--bw-cursor-grab');
      root.style.removeProperty('--bw-cursor-grabbing');
    }
    return () => {
      root.classList.remove('bw-custom-cursor-active');
      root.style.removeProperty('--bw-cursor-default');
      root.style.removeProperty('--bw-cursor-pointer');
      root.style.removeProperty('--bw-cursor-text');
      root.style.removeProperty('--bw-cursor-grab');
      root.style.removeProperty('--bw-cursor-grabbing');
    };
  }, [shouldOverrideLocalCursor, cursorSize, effectiveCursorStyle]);

  useEffect(() => {
    return initCursorSync(activeSlug);
  }, []);

  useEffect(() => {
    setActiveCursorSlug(activeSlug);
    remoteSmoothRef.current.clear();
    remoteTrailsRef.current.clear();
    localTrailRef.current = [];
    wasLocalAltRef.current = false;
    lastSelectionSigRef.current = '';
    setHoveredId(null);
  }, [activeSlug]);

  useEffect(() => {
    if (!isTelemetryUnlocked) {
      setHoveredId(null);
      if (followedId) setFollowedId(null);
    }
  }, [isTelemetryUnlocked, followedId, setFollowedId]);

  useEffect(() => {
    if (!isTelemetryUnlocked || !followedPeer) {
      lastNavTargetRef.current = '';
      followedTargetYRef.current = null;
      return;
    }
    const targetSlug = followedPeer.slug || 'overview';
    if (targetSlug !== activeSlug) {
      followedTargetYRef.current = null;
      if (lastNavTargetRef.current !== targetSlug) {
        lastNavTargetRef.current = targetSlug;
        onNavigateSlug?.(targetSlug);
      }
      return;
    }
    lastNavTargetRef.current = '';
    const resolved = resolveAnchorToScreen(followedPeer, getMainElement());
    followedTargetYRef.current = resolved ? resolved.y + window.scrollY : followedPeer.y;
  }, [isTelemetryUnlocked, followedPeer, activeSlug, onNavigateSlug]);

  useEffect(() => {
    if (!isTelemetryUnlocked || !followedId) return;
    const unlock = () => setFollowedId(null);
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape'].includes(e.key)) {
        unlock();
      }
    };
    window.addEventListener('wheel', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', onKey, { passive: true });

    let rafId: number | null = null;
    let lastTs = 0;
    const step = (now: number) => {
      const targetY = followedTargetYRef.current;
      if (targetY !== null) {
        const dt = lastTs > 0 ? Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000)) : 1 / 60;
        lastTs = now;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        const desired = Math.max(0, Math.min(maxScroll, targetY - window.innerHeight * 0.42));
        const diff = desired - window.scrollY;
        if (Math.abs(diff) > 1.5) {
          window.scrollTo({ top: window.scrollY + diff * (1 - Math.exp(-8 * dt)) });
        }
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    return () => {
      window.removeEventListener('wheel', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', onKey);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [isTelemetryUnlocked, followedId, setFollowedId]);

  const computeRemoteTarget = useCallback(
    (c: RemoteCursorData, mainEl: HTMLElement | null, rectCache?: Map<string, DOMRect | null>) => {
      const { mainCenter, mainWidth, vw, vh, scrollY } = layoutCacheRef.current;
      const resolved = resolveAnchorToScreen(c, mainEl, rectCache);
      let screenX: number;
      let screenY: number;
      if (resolved) {
        screenX = resolved.x;
        screenY = resolved.y;
      } else {
        const scale = c.mw > 0 ? Math.max(0.45, Math.min(1.4, mainWidth / c.mw)) : 1;
        screenX = Math.max(6, Math.min(vw - 18, mainCenter + c.dx * scale));
        screenY = c.y - scrollY;
      }
      const visible = screenX >= -48 && screenX <= vw + 48 && screenY >= -48 && screenY <= vh + 48;
      return { tx: screenX, ty: screenY, visible, resolvedRect: resolved?.rect || null };
    },
    []
  );

  const drawTrailTrack = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      points: TrailPoint[],
      color: string,
      now: number,
      mainEl: HTMLElement | null,
      mainCenter: number,
      mainWidth: number,
      scrollY: number,
      rectCache: Map<string, DOMRect | null>
    ) => {
      if (points.length < 2) return;
      const toScreen = (p: TrailPoint) => {
        const resolved = resolveAnchorToScreen(p, mainEl, rectCache);
        if (resolved) return { x: resolved.x, y: resolved.y, t: p.t };
        const scale = p.mw > 0 ? Math.max(0.45, Math.min(1.4, mainWidth / p.mw)) : 1;
        return { x: mainCenter + p.dx * scale, y: p.y - scrollY, t: p.t };
      };
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      let segStart = 0;
      for (let i = 1; i <= points.length; i++) {
        const isEnd =
          i === points.length ||
          points[i].breakBefore ||
          points[i].t - points[i - 1].t > 160;
        if (!isEnd) continue;
        if (i - segStart >= 2) {
          const pts = points.slice(segStart, i).map(toScreen);
          for (let j = 0; j < pts.length - 1; j++) {
            const p0 = j > 0 ? pts[j - 1] : pts[j];
            const p1 = pts[j];
            const p2 = pts[j + 1];
            const startX = j === 0 ? p1.x : (p0.x + p1.x) * 0.5;
            const startY = j === 0 ? p1.y : (p0.y + p1.y) * 0.5;
            const endX = j === pts.length - 2 ? p2.x : (p1.x + p2.x) * 0.5;
            const endY = j === pts.length - 2 ? p2.y : (p1.y + p2.y) * 0.5;
            const age = now - p2.t;
            const life = Math.max(0, Math.min(1, 1 - age / TRAIL_TTL_MS));
            if (life <= 0.005) continue;
            const coreWidth = 0.85 + Math.pow(life, 0.75) * 3.8;
            const coreAlpha = Math.pow(life, 1.45) * 0.88;
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.quadraticCurveTo(p1.x, p1.y, endX, endY);
            ctx.strokeStyle = color;
            ctx.globalAlpha = coreAlpha * 0.22;
            ctx.lineWidth = coreWidth * 2.2;
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.quadraticCurveTo(p1.x, p1.y, endX, endY);
            ctx.strokeStyle = color;
            ctx.globalAlpha = coreAlpha;
            ctx.lineWidth = coreWidth;
            ctx.stroke();
          }
        }
        segStart = i;
      }
      ctx.globalAlpha = 1;
    },
    []
  );

  const stepTrailFrame = useCallback(() => {
    trailRafRef.current = null;
    const canvas = trailCanvasRef.current;
    if (!canvas) return;
    if (!trailsEnabledRef.current) {
      localTrailRef.current = [];
      remoteTrailsRef.current.clear();
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const now = performance.now();
    const cutoff = now - TRAIL_TTL_MS;
    if (localTrailRef.current.length > 0) {
      localTrailRef.current = localTrailRef.current.filter((p) => p.t >= cutoff);
    }
    remoteTrailsRef.current.forEach((track, sid) => {
      track.points = track.points.filter((p) => p.t >= cutoff);
      if (track.points.length === 0 && !track.wasDrawing) {
        remoteTrailsRef.current.delete(sid);
      }
    });

    const rect = canvas.getBoundingClientRect();
    const cssW = rect.width || window.innerWidth;
    const cssH = rect.height || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const mainEl = getMainElement();
    const { center: mainCenter, width: mainWidth } = getContentMetrics(mainEl);
    const scrollY = window.scrollY;
    const rectCache = new Map<string, DOMRect | null>();

    ctx.setTransform(dpr, 0, 0, dpr, -rect.left * dpr, -rect.top * dpr);
    ctx.clearRect(rect.left, rect.top, cssW, cssH);

    if (localTrailRef.current.length >= 2) {
      drawTrailTrack(
        ctx,
        localTrailRef.current,
        localTrailColorRef.current,
        now,
        mainEl,
        mainCenter,
        mainWidth,
        scrollY,
        rectCache
      );
    }
    remoteTrailsRef.current.forEach((track) => {
      if (track.points.length >= 2) {
        drawTrailTrack(
          ctx,
          track.points,
          track.color,
          now,
          mainEl,
          mainCenter,
          mainWidth,
          scrollY,
          rectCache
        );
      }
    });

    const hasRemaining =
      localTrailRef.current.length > 0 ||
      Array.from(remoteTrailsRef.current.values()).some((t) => t.points.length > 0);
    if (hasRemaining) {
      trailRafRef.current = requestAnimationFrame(stepTrailFrame);
    }
  }, [drawTrailTrack]);

  const startTrailLoop = useCallback(() => {
    if (trailRafRef.current === null) {
      trailRafRef.current = requestAnimationFrame(stepTrailFrame);
    }
  }, [stepTrailFrame]);

  const stepRemoteInterpolation = useCallback(
    (now: number) => {
      remoteRafRef.current = null;
      const dt =
        lastFrameTsRef.current > 0
          ? Math.min(0.05, Math.max(0.001, (now - lastFrameTsRef.current) / 1000))
          : 1 / 60;
      lastFrameTsRef.current = now;
      const alpha = 1 - Math.exp(-32 * dt);

      const map = getRemoteCursorsMap();
      const mainEl = getMainElement();
      const rectCache = new Map<string, DOMRect | null>();
      const { mainCenter, mainWidth } = layoutCacheRef.current;
      const liveScrollY = window.scrollY;
      const perfNow = performance.now();
      let needsAnotherFrame = false;

      map.forEach((c: RemoteCursorData, sid: string) => {
        const el = cursorRefs.current.get(sid);
        if (!el) return;
        const { tx, ty, visible, resolvedRect } = computeRemoteTarget(c, mainEl, rectCache);
        let state = remoteSmoothRef.current.get(sid);
        if (!state || !state.initialized) {
          state = { x: tx, y: ty, tx, ty, visible, initialized: true };
          remoteSmoothRef.current.set(sid, state);
        } else {
          state.tx = tx;
          state.ty = ty;
          state.visible = visible;
          const dx = state.tx - state.x;
          const dy = state.ty - state.y;
          if (Math.hypot(dx, dy) > 650 || (Math.abs(dx) < 0.12 && Math.abs(dy) < 0.12)) {
            state.x = state.tx;
            state.y = state.ty;
          } else {
            state.x += dx * alpha;
            state.y += dy * alpha;
            needsAnotherFrame = true;
          }
        }

        if (trailsEnabledRef.current && c.drawingTrail && !c.leaving) {
          const scale = c.mw > 0 ? Math.max(0.45, Math.min(1.4, mainWidth / c.mw)) : 1;
          const docDx = (state.x - mainCenter) / scale;
          const docY = state.y + liveScrollY;
          const hasBlockAnchor = Boolean(
            c.ap && resolvedRect && resolvedRect.width > 0 && resolvedRect.height > 0
          );
          const ax =
            hasBlockAnchor && resolvedRect
              ? (state.x - resolvedRect.left) / resolvedRect.width
              : undefined;
          const ay =
            hasBlockAnchor && resolvedRect
              ? (state.y - resolvedRect.top) / resolvedRect.height
              : undefined;
          const peerTrailColor = isValidHexColor(c.trailColor) ? c.trailColor : c.color;
          let track = remoteTrailsRef.current.get(sid);
          if (!track) {
            track = { color: peerTrailColor, points: [], wasDrawing: false };
            remoteTrailsRef.current.set(sid, track);
          } else {
            track.color = peerTrailColor;
          }
          const lastPt = track.points[track.points.length - 1];
          const moved =
            !lastPt ||
            Math.hypot(docDx - lastPt.dx, docY - lastPt.y) > 2 ||
            perfNow - lastPt.t > 24;
          if (!track.wasDrawing || moved) {
            track.points.push({
              dx: docDx,
              y: docY,
              mw: mainWidth,
              ap: hasBlockAnchor ? c.ap : undefined,
              ax,
              ay,
              t: perfNow,
              breakBefore: !track.wasDrawing,
            });
            track.wasDrawing = true;
            startTrailLoop();
          }
        } else {
          const track = remoteTrailsRef.current.get(sid);
          if (track) track.wasDrawing = false;
        }

        el.style.transform = `translate3d(${state.x}px, ${state.y}px, 0)`;
        el.style.opacity = !state.visible ? '0' : c.leaving ? '0' : '1';
      });

      remoteSmoothRef.current.forEach((_, sid) => {
        if (!map.has(sid)) remoteSmoothRef.current.delete(sid);
      });

      if (needsAnotherFrame) {
        remoteRafRef.current = requestAnimationFrame(stepRemoteInterpolation);
      }
    },
    [computeRemoteTarget, startTrailLoop]
  );

  const scheduleRemoteFrame = useCallback(() => {
    if (remoteRafRef.current === null) {
      remoteRafRef.current = requestAnimationFrame(stepRemoteInterpolation);
    }
  }, [stepRemoteInterpolation]);

  useEffect(() => {
    const updateMetrics = () => {
      const mainEl = getMainElement();
      const { center, width } = getContentMetrics(mainEl);
      layoutCacheRef.current = {
        mainCenter: center,
        mainWidth: width,
        vw: window.innerWidth,
        vh: window.innerHeight,
        scrollY: window.scrollY,
      };
      scheduleRemoteFrame();
    };
    updateMetrics();
    window.addEventListener('resize', updateMetrics, { passive: true });
    window.addEventListener('scroll', updateMetrics, { passive: true });
    return () => {
      window.removeEventListener('resize', updateMetrics);
      window.removeEventListener('scroll', updateMetrics);
    };
  }, [scheduleRemoteFrame]);

  useEffect(() => {
    const unsub = subscribeCursorFrames(() => {
      const map = getRemoteCursorsMap();
      if (config.showClickRipples) {
        map.forEach((c, sid) => {
          const prevSeq = prevClickSeqRef.current.get(sid) ?? c.clickSeq;
          if (c.clickSeq > prevSeq) {
            setPulseMap((prev) => ({ ...prev, [sid]: c.clickSeq }));
          }
          prevClickSeqRef.current.set(sid, c.clickSeq);
        });
      }
      scheduleRemoteFrame();
    });
    return () => {
      unsub();
      if (remoteRafRef.current !== null) {
        cancelAnimationFrame(remoteRafRef.current);
        remoteRafRef.current = null;
      }
    };
  }, [config.showClickRipples, scheduleRemoteFrame]);

  useEffect(() => {
    if (!isDesktopPointerCapable()) return;

    const getSelectionState = (): {
      selRects: SelectionRect[];
      selText: string;
      selAnchor?: SelectionAnchor;
    } => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        return { selRects: [], selText: '' };
      }
      const text = sel.toString().trim().slice(0, 120);
      if (!text) return { selRects: [], selText: '' };
      const range = sel.getRangeAt(0);
      const mainEl = getMainElement();
      const { center, width } = getContentMetrics(mainEl);
      const scrollY = window.scrollY;
      const rawRects = Array.from(range.getClientRects()).filter(
        (r) => r.width >= 2 && r.height >= 2
      );
      const selRects: SelectionRect[] = rawRects.slice(0, 20).map((r) => ({
        dx: Math.round((r.left - center) * 10) / 10,
        y: Math.round((r.top + scrollY) * 10) / 10,
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
      }));
      const selAnchor = captureSelectionAnchor(range, text, mainEl);
      void width;
      return { selRects, selText: text, selAnchor };
    };

    const emitMove = (
      clientX: number,
      clientY: number,
      target: HTMLElement | null,
      altKey: boolean,
      immediate = false
    ) => {
      const mainEl = getMainElement();
      const { center, width } = getContentMetrics(mainEl);
      const dx = clientX - center;
      const y = clientY + window.scrollY;
      const variant = detectCursorVariant(target);
      const anchor = capturePointerAnchor(clientX, clientY, target, mainEl);
      const drawingTrail = Boolean(altKey && trailsEnabledRef.current);

      if (drawingTrail) {
        const last = localTrailRef.current[localTrailRef.current.length - 1];
        const perfNow = performance.now();
        if (!wasLocalAltRef.current || !last || Math.hypot(dx - last.dx, y - last.y) > 2) {
          localTrailRef.current.push({
            dx,
            y,
            mw: width,
            ap: anchor?.ap,
            ax: anchor?.ax,
            ay: anchor?.ay,
            t: perfNow,
            breakBefore: !wasLocalAltRef.current,
          });
          startTrailLoop();
        }
      }
      wasLocalAltRef.current = drawingTrail;
      lastLocalSampleRef.current = {
        dx,
        y,
        variant,
        clicking: isClickingRef.current,
        anchor,
      };

      const sel = getSelectionState();
      publishLocalCursor({
        dx,
        y,
        mw: width,
        clicking: isClickingRef.current,
        clickSeq: clickSeqRef.current,
        variant,
        drawingTrail,
        ap: anchor?.ap,
        ax: anchor?.ax,
        ay: anchor?.ay,
        selRects: sel.selRects,
        selText: sel.selText,
        selAnchor: sel.selAnchor,
        immediate: immediate || drawingTrail !== lastBroadcastedAltRef.current,
      });
      lastBroadcastedAltRef.current = drawingTrail;
    };

    const handlePointerMove = (e: PointerEvent) => {
      emitMove(e.clientX, e.clientY, e.target as HTMLElement | null, e.altKey);
    };

    const handlePointerDown = (e: PointerEvent) => {
      isClickingRef.current = true;
      clickSeqRef.current += 1;
      emitMove(e.clientX, e.clientY, e.target as HTMLElement | null, e.altKey, true);
    };

    const handlePointerUp = (e: PointerEvent) => {
      isClickingRef.current = false;
      emitMove(e.clientX, e.clientY, e.target as HTMLElement | null, e.altKey, true);
    };

    const handleKeyChange = (e: KeyboardEvent) => {
      if (e.key !== 'Alt') return;
      const sample = lastLocalSampleRef.current;
      if (!sample) return;
      const drawingTrail = Boolean(e.altKey && trailsEnabledRef.current);
      if (drawingTrail && !wasLocalAltRef.current) {
        localTrailRef.current.push({
          dx: sample.dx,
          y: sample.y,
          mw: getContentMetrics(getMainElement()).width,
          ap: sample.anchor?.ap,
          ax: sample.anchor?.ax,
          ay: sample.anchor?.ay,
          t: performance.now(),
          breakBefore: true,
        });
        startTrailLoop();
      }
      wasLocalAltRef.current = drawingTrail;
      if (drawingTrail !== lastBroadcastedAltRef.current) {
        lastBroadcastedAltRef.current = drawingTrail;
        const sel = getSelectionState();
        publishLocalCursor({
          dx: sample.dx,
          y: sample.y,
          mw: getContentMetrics(getMainElement()).width,
          clicking: sample.clicking,
          clickSeq: clickSeqRef.current,
          variant: sample.variant,
          drawingTrail,
          ap: sample.anchor?.ap,
          ax: sample.anchor?.ax,
          ay: sample.anchor?.ay,
          selRects: sel.selRects,
          selText: sel.selText,
          selAnchor: sel.selAnchor,
          immediate: true,
        });
      }
    };

    const handleSelectionChange = () => {
      const sample = lastLocalSampleRef.current;
      if (!sample) return;
      const sel = getSelectionState();
      const sig = `${sel.selText}::${sel.selRects.length}`;
      if (sig === lastSelectionSigRef.current) return;
      lastSelectionSigRef.current = sig;
      publishLocalCursor({
        dx: sample.dx,
        y: sample.y,
        mw: getContentMetrics(getMainElement()).width,
        clicking: sample.clicking,
        clickSeq: clickSeqRef.current,
        variant: sample.variant,
        drawingTrail: wasLocalAltRef.current,
        ap: sample.anchor?.ap,
        ax: sample.anchor?.ax,
        ay: sample.anchor?.ay,
        selRects: sel.selRects,
        selText: sel.selText,
        selAnchor: sel.selAnchor,
        immediate: true,
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('keydown', handleKeyChange);
    window.addEventListener('keyup', handleKeyChange);
    document.addEventListener('selectionchange', handleSelectionChange);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('keydown', handleKeyChange);
      window.removeEventListener('keyup', handleKeyChange);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [startTrailLoop]);

  const showRemote = config.enabled && !localHide;
  const mainEl = typeof document !== 'undefined' ? getMainElement() : null;
  const { center: mainCenter, width: mainWidth } = getContentMetrics(mainEl);
  const scrollY = typeof window !== 'undefined' ? window.scrollY : 0;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      <canvas
        ref={trailCanvasRef}
        className="pointer-events-none fixed inset-0 h-full w-full"
      />

      {showRemote &&
        cursors.map((c) => {
          const resolvedRects = resolveSelectionAnchorToRects(
            c.selAnchor,
            c.selText,
            mainEl,
            scrollY
          );
          if (resolvedRects && resolvedRects.length > 0) {
            return resolvedRects.map((r, idx) => (
              <div
                key={`sel-${c.sessionId}-${idx}`}
                className="pointer-events-none fixed rounded-xs"
                style={{
                  left: r.left,
                  top: r.docTop - scrollY,
                  width: r.w,
                  height: r.h,
                  backgroundColor: `${c.color}2e`,
                  borderBottom: `1px solid ${c.color}70`,
                }}
              />
            ));
          }
          if (c.selRects && c.selRects.length > 0) {
            const scale = c.mw > 0 ? Math.max(0.45, Math.min(1.4, mainWidth / c.mw)) : 1;
            return c.selRects.map((r, idx) => (
              <div
                key={`sel-fb-${c.sessionId}-${idx}`}
                className="pointer-events-none fixed rounded-xs"
                style={{
                  left: mainCenter + r.dx * scale,
                  top: r.y - scrollY,
                  width: r.w * scale,
                  height: r.h,
                  backgroundColor: `${c.color}2e`,
                  borderBottom: `1px solid ${c.color}70`,
                }}
              />
            ));
          }
          return null;
        })}

      {showRemote &&
        cursors.map((c) => {
          const peerStyle =
            config.globalCursorStyleEnabled && config.globalCursorStyle
              ? config.globalCursorStyle
              : normalizeCursorStyle(c.cursorStyle || effectiveCursorStyle);
          const { tipOffsetX, tipOffsetY } = getCursorDimensions(cursorSize, c.variant, peerStyle);
          const pulseSeq = pulseMap[c.sessionId];
          const isHovered = isTelemetryUnlocked && hoveredId === c.sessionId;
          return (
            <div
              key={c.sessionId}
              ref={(el) => {
                if (el) cursorRefs.current.set(c.sessionId, el);
                else cursorRefs.current.delete(c.sessionId);
              }}
              className="pointer-events-none fixed top-0 left-0 will-change-transform"
              style={{
                opacity: 0,
                backfaceVisibility: 'hidden',
                transition: 'opacity 300ms ease',
              }}
            >
              {config.showClickRipples && pulseSeq !== undefined && (
                <span
                  key={pulseSeq}
                  className="pointer-events-none absolute -top-3 -left-3 h-6 w-6 rounded-full opacity-0"
                  style={{
                    border: `1.5px solid ${c.color}`,
                    animation: 'cursor-ripple 320ms cubic-bezier(0, 0, 0.2, 1) 1',
                  }}
                />
              )}

              <div
                style={{ transform: `translate(${tipOffsetX}px, ${tipOffsetY}px)` }}
                className={
                  isTelemetryUnlocked
                    ? 'pointer-events-auto relative inline-block'
                    : 'pointer-events-none relative inline-block'
                }
                onMouseEnter={() => isTelemetryUnlocked && setHoveredId(c.sessionId)}
                onMouseLeave={() => hoveredId === c.sessionId && setHoveredId(null)}
              >
                <div
                  className={`transition-[opacity,transform] duration-300 ease-out ${
                    c.leaving
                      ? 'opacity-0 scale-75'
                      : c.clicking
                        ? 'opacity-100 scale-90'
                        : 'opacity-100 scale-100'
                  }`}
                >
                  <MacOsCursorSvg size={cursorSize} variant={c.variant} style={peerStyle} />
                </div>

                {isHovered && (
                  <div className="pointer-events-none mt-1 ml-3 rounded border border-line bg-surface px-2 py-1 text-[11px] font-mono-tabular whitespace-nowrap text-ink shadow-md">
                    {c.visitorId} · {c.os} · {c.browser}
                  </div>
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}
