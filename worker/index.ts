import { DurableObject } from 'cloudflare:workers';

interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
}

interface AssetsBindingLike {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: AssetsBindingLike;
  CURSOR_ROOM: DurableObjectNamespaceLike;
}

interface CursorsGlobalConfig {
  enabled: boolean;
  showClickRipples: boolean;
  showTrails: boolean;
  cursorSize: number;
  globalCursorStyleEnabled?: boolean;
  globalCursorStyle?: string;
  globalTrailColorEnabled?: boolean;
  globalTrailColor?: string;
  updatedBy: string;
  updatedAt: number;
}

interface RemoteCursorPayload {
  sessionId: string;
  visitorId?: string;
  color?: string;
  os?: string;
  browser?: string;
  deviceType?: string;
  slug: string;
  dx?: number;
  y?: number;
  mw?: number;
  clicking?: boolean;
  clickSeq?: number;
  variant?: string;
  cursorStyle?: string;
  drawingTrail?: boolean;
  trailColor?: string;
  ap?: string;
  ax?: number;
  ay?: number;
  selRects?: unknown[];
  selText?: string;
  selAnchor?: unknown;
  ts: number;
  active: boolean;
}

interface SessionAttachment {
  sessionId: string;
  slug: string;
  subscribeAll: boolean;
  cursor: RemoteCursorPayload | null;
  updatedAt: number;
}

const DEFAULT_CONFIG: CursorsGlobalConfig = {
  enabled: true,
  showClickRipples: true,
  showTrails: true,
  cursorSize: 16.5,
  updatedBy: 'SYSTEM',
  updatedAt: 0,
};

const STALE_PEER_MS = 28_000;
const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function sanitizeSlug(slug: unknown): string {
  if (typeof slug !== 'string') return 'overview';
  return slug.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'overview';
}

function readAttachment(ws: WebSocket): SessionAttachment {
  try {
    const raw = ws.deserializeAttachment() as Partial<SessionAttachment> | null;
    if (raw && typeof raw === 'object') {
      return {
        sessionId: typeof raw.sessionId === 'string' ? raw.sessionId : '',
        slug: sanitizeSlug(raw.slug),
        subscribeAll: Boolean(raw.subscribeAll),
        cursor: raw.cursor && typeof raw.cursor === 'object' ? raw.cursor : null,
        updatedAt: Number(raw.updatedAt) || Date.now(),
      };
    }
  } catch {}
  return {
    sessionId: '',
    slug: 'overview',
    subscribeAll: false,
    cursor: null,
    updatedAt: Date.now(),
  };
}

function writeAttachment(ws: WebSocket, att: SessionAttachment) {
  try {
    ws.serializeAttachment(att);
  } catch {}
}

function safeSend(ws: WebSocket, payload: unknown) {
  try {
    ws.send(JSON.stringify(payload));
  } catch {}
}

export class CursorRoom extends DurableObject {
  private cachedConfig: CursorsGlobalConfig | null = null;

  private async getConfig(): Promise<CursorsGlobalConfig> {
    if (this.cachedConfig) return this.cachedConfig;
    try {
      const stored = await this.ctx.storage.get<CursorsGlobalConfig>('cursors_config');
      if (stored && typeof stored.enabled === 'boolean') {
        this.cachedConfig = { ...DEFAULT_CONFIG, ...stored };
        return this.cachedConfig;
      }
    } catch {}
    this.cachedConfig = { ...DEFAULT_CONFIG };
    return this.cachedConfig;
  }

  private collectActivePeers(targetSlug?: string, excludeSessionId?: string): RemoteCursorPayload[] {
    const now = Date.now();
    const list: RemoteCursorPayload[] = [];
    for (const sock of this.ctx.getWebSockets()) {
      const att = readAttachment(sock);
      if (!att.sessionId || att.sessionId === excludeSessionId) continue;
      if (!att.cursor || !att.cursor.active) continue;
      if (now - Number(att.updatedAt || att.cursor.ts || 0) > STALE_PEER_MS) continue;
      if (targetSlug && att.slug !== targetSlug) continue;
      list.push(att.cursor);
    }
    return list;
  }

  private broadcastToRoom(slug: string, payload: unknown, excludeWs?: WebSocket) {
    const serialized = JSON.stringify(payload);
    for (const sock of this.ctx.getWebSockets()) {
      if (excludeWs && sock === excludeWs) continue;
      const att = readAttachment(sock);
      if (att.slug !== slug) continue;
      try {
        sock.send(serialized);
      } catch {}
    }
  }

  private broadcastToWatchers(payload: unknown, excludeWs?: WebSocket) {
    const serialized = JSON.stringify(payload);
    for (const sock of this.ctx.getWebSockets()) {
      if (excludeWs && sock === excludeWs) continue;
      const att = readAttachment(sock);
      if (!att.subscribeAll) continue;
      try {
        sock.send(serialized);
      } catch {}
    }
  }

  private broadcastToAll(payload: unknown, excludeWs?: WebSocket) {
    const serialized = JSON.stringify(payload);
    for (const sock of this.ctx.getWebSockets()) {
      if (excludeWs && sock === excludeWs) continue;
      try {
        sock.send(serialized);
      } catch {}
    }
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];

    this.ctx.acceptWebSocket(server);
    writeAttachment(server, {
      sessionId: '',
      slug: 'overview',
      subscribeAll: false,
      cursor: null,
      updatedAt: Date.now(),
    });

    const config = await this.getConfig();
    if (config.updatedAt > 0) {
      safeSend(server, { type: 'cursors:config', config });
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, rawMessage: string | ArrayBuffer) {
    if (typeof rawMessage !== 'string') return;
    let msg: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawMessage);
      if (!parsed || typeof parsed !== 'object') return;
      msg = parsed as Record<string, unknown>;
    } catch {
      return;
    }

    const type = typeof msg.type === 'string' ? msg.type : '';
    const att = readAttachment(ws);

    if (type === 'ping') {
      safeSend(ws, { type: 'pong', ts: Date.now() });
      return;
    }

    if (type === 'cursor:subscribe') {
      const nextSessionId = typeof msg.sessionId === 'string' ? msg.sessionId.slice(0, 64) : att.sessionId;
      const nextSlug = sanitizeSlug(msg.slug);
      const prevSlug = att.slug;

      if (att.sessionId && prevSlug !== nextSlug) {
        this.broadcastToRoom(
          prevSlug,
          { type: 'cursor:leave', sessionId: att.sessionId, slug: prevSlug },
          ws
        );
      }

      att.sessionId = nextSessionId;
      att.slug = nextSlug;
      if (typeof msg.subscribeAll === 'boolean') {
        att.subscribeAll = msg.subscribeAll;
      }
      if (att.cursor && att.cursor.slug !== nextSlug) {
        att.cursor = null;
      }
      att.updatedAt = Date.now();
      writeAttachment(ws, att);

      const roomCursors = this.collectActivePeers(nextSlug, nextSessionId);
      safeSend(ws, { type: 'cursor:init', slug: nextSlug, cursors: roomCursors });

      const config = await this.getConfig();
      if (config.updatedAt > 0) {
        safeSend(ws, { type: 'cursors:config', config });
      }

      if (att.subscribeAll) {
        safeSend(ws, {
          type: 'cursor:presence_snapshot',
          peers: this.collectActivePeers(undefined, nextSessionId),
        });
      }
      return;
    }

    if (type === 'cursor:subscribe_all') {
      att.subscribeAll = Boolean(msg.enabled);
      att.updatedAt = Date.now();
      writeAttachment(ws, att);
      if (att.subscribeAll) {
        safeSend(ws, {
          type: 'cursor:presence_snapshot',
          peers: this.collectActivePeers(undefined, att.sessionId),
        });
      }
      return;
    }

    if (type === 'cursor:update') {
      const cursor = msg.cursor as RemoteCursorPayload | undefined;
      if (!cursor || typeof cursor !== 'object' || typeof cursor.sessionId !== 'string') return;

      const cleanSlug = sanitizeSlug(cursor.slug || att.slug);
      const prevSlug = att.slug;
      const serverNow = Date.now();
      const normalizedCursor: RemoteCursorPayload = {
        ...cursor,
        sessionId: cursor.sessionId.slice(0, 64),
        slug: cleanSlug,
        ts: serverNow,
        active: Boolean(cursor.active),
      };

      if (att.sessionId && prevSlug !== cleanSlug) {
        this.broadcastToRoom(
          prevSlug,
          { type: 'cursor:leave', sessionId: normalizedCursor.sessionId, slug: prevSlug },
          ws
        );
      }

      att.sessionId = normalizedCursor.sessionId;
      att.slug = cleanSlug;
      att.updatedAt = Date.now();
      att.cursor = normalizedCursor.active ? normalizedCursor : null;
      writeAttachment(ws, att);

      if (!normalizedCursor.active) {
        this.broadcastToRoom(
          cleanSlug,
          { type: 'cursor:leave', sessionId: normalizedCursor.sessionId, slug: cleanSlug },
          ws
        );
        this.broadcastToWatchers(
          { type: 'cursor:presence_leave', sessionId: normalizedCursor.sessionId },
          ws
        );
      } else {
        this.broadcastToRoom(cleanSlug, { type: 'cursor:update', cursor: normalizedCursor }, ws);
        this.broadcastToWatchers(
          { type: 'cursor:presence_update', cursor: normalizedCursor },
          ws
        );
      }
      return;
    }

    if (type === 'cursor:leave') {
      const sid = typeof msg.sessionId === 'string' && msg.sessionId ? msg.sessionId : att.sessionId;
      const leaveSlug = sanitizeSlug(msg.slug || att.slug);
      att.cursor = null;
      att.updatedAt = Date.now();
      writeAttachment(ws, att);
      if (sid) {
        this.broadcastToRoom(leaveSlug, { type: 'cursor:leave', sessionId: sid, slug: leaveSlug }, ws);
        this.broadcastToWatchers({ type: 'cursor:presence_leave', sessionId: sid }, ws);
      }
      return;
    }

    if (type === 'cursors:config') {
      const incoming = msg.config as Partial<CursorsGlobalConfig> | undefined;
      if (!incoming || typeof incoming !== 'object') return;
      const current = await this.getConfig();
      const incomingUpdatedAt = Number(incoming.updatedAt) || Date.now();
      if (current.updatedAt > 0 && incomingUpdatedAt < current.updatedAt) return;

      const clampedSize =
        typeof incoming.cursorSize === 'number' && Number.isFinite(incoming.cursorSize)
          ? Math.max(5, Math.min(42, Math.round(incoming.cursorSize * 10) / 10))
          : current.cursorSize;

      const nextConfig: CursorsGlobalConfig = {
        ...current,
        ...incoming,
        cursorSize: clampedSize,
        updatedAt: incomingUpdatedAt,
      };
      this.cachedConfig = nextConfig;
      try {
        await this.ctx.storage.put('cursors_config', nextConfig);
      } catch {}
      this.broadcastToAll({ type: 'cursors:config', config: nextConfig }, ws);
      return;
    }

    if (type === 'wiki:force_refresh' && msg.signal && typeof msg.signal === 'object') {
      this.broadcastToAll({ type: 'wiki:force_refresh', signal: msg.signal }, ws);
    }
  }

  private handleDisconnect(ws: WebSocket) {
    const att = readAttachment(ws);
    if (!att.sessionId) return;
    this.broadcastToRoom(
      att.slug,
      { type: 'cursor:leave', sessionId: att.sessionId, slug: att.slug },
      ws
    );
    this.broadcastToWatchers({ type: 'cursor:presence_leave', sessionId: att.sessionId }, ws);
  }

  async webSocketClose(ws: WebSocket) {
    this.handleDisconnect(ws);
  }

  async webSocketError(ws: WebSocket) {
    this.handleDisconnect(ws);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/api/cursors/probe') {
      return new Response(
        JSON.stringify({
          ok: true,
          ws: true,
          provider: 'cloudflare-durable-objects',
          ts: Date.now(),
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            ...CORS_HEADERS,
          },
        }
      );
    }

    if (url.pathname === '/ws/cursors') {
      const id = env.CURSOR_ROOM.idFromName('canon-wand-stats-room');
      const stub = env.CURSOR_ROOM.get(id);
      return stub.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
