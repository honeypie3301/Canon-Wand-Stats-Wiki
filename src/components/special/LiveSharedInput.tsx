import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { db, hasConfig } from '../../lib/firebase';
import { LOCAL_SESSION_ID } from '../../utils/cursorSync';

const LIVE_TEXT_STORAGE_KEY = 'wiki_live_text_v1';
const LIVE_TEXT_CHANNEL = 'canon_wand_live_text_v1';
const MAX_LIVE_TEXT_LENGTH = 300;
const WRITE_DEBOUNCE_MS = 160;

interface LiveSharedInputProps {
  canEdit: boolean;
}

interface StoredLiveText {
  text: string;
  updatedAt: number;
}

function readLocalLiveText(): StoredLiveText {
  try {
    const raw = localStorage.getItem(LIVE_TEXT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredLiveText>;
      if (typeof parsed.text === 'string') {
        return {
          text: parsed.text.slice(0, MAX_LIVE_TEXT_LENGTH),
          updatedAt: Number(parsed.updatedAt) || 0,
        };
      }
    }
  } catch {}
  return { text: '', updatedAt: 0 };
}

function saveLocalLiveText(text: string, updatedAt: number) {
  try {
    localStorage.setItem(
      LIVE_TEXT_STORAGE_KEY,
      JSON.stringify({ text: text.slice(0, MAX_LIVE_TEXT_LENGTH), updatedAt })
    );
  } catch {}
}

export default function LiveSharedInput({ canEdit }: LiveSharedInputProps) {
  const initial = readLocalLiveText();
  const [text, setText] = useState<string>(initial.text);
  const [updatedAt, setUpdatedAt] = useState<number>(initial.updatedAt);

  const canEditRef = useRef(canEdit);
  canEditRef.current = canEdit;
  const channelRef = useRef<BroadcastChannel | null>(null);
  const writeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLocalEditAtRef = useRef<number>(0);
  const dirtyTextRef = useRef<string | null>(null);
  const pendingAtRef = useRef<number>(0);

  const commitFirestore = useCallback((nextText: string, ts: number) => {
    dirtyTextRef.current = null;
    if (!hasConfig || !db) return;
    try {
      void setDoc(
        doc(db, 'stats', 'live_text'),
        {
          text: nextText,
          updatedAt: ts,
          originSessionId: LOCAL_SESSION_ID,
        },
        { merge: true }
      ).catch(() => {});
    } catch {}
  }, []);

  const flushPendingWrite = useCallback(() => {
    if (writeTimerRef.current) {
      clearTimeout(writeTimerRef.current);
      writeTimerRef.current = null;
    }
    if (dirtyTextRef.current !== null && canEditRef.current) {
      commitFirestore(dirtyTextRef.current, pendingAtRef.current || Date.now());
    }
  }, [commitFirestore]);

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel(LIVE_TEXT_CHANNEL);
        channelRef.current = ch;
        ch.onmessage = (ev: MessageEvent) => {
          const msg = ev.data as {
            type?: string;
            text?: string;
            updatedAt?: number;
            origin?: string;
          } | null;
          if (!msg || msg.origin === LOCAL_SESSION_ID || msg.type !== 'live_text:update') return;
          if (typeof msg.text !== 'string') return;
          if (canEditRef.current && Date.now() - lastLocalEditAtRef.current < 900) return;

          const nextText = msg.text.slice(0, MAX_LIVE_TEXT_LENGTH);
          const nextTs = Number(msg.updatedAt) || Date.now();
          setText(nextText);
          setUpdatedAt(nextTs);
          saveLocalLiveText(nextText, nextTs);
        };
      } catch {}
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key !== LIVE_TEXT_STORAGE_KEY || !e.newValue) return;
      if (canEditRef.current && Date.now() - lastLocalEditAtRef.current < 900) return;
      try {
        const parsed = JSON.parse(e.newValue) as Partial<StoredLiveText>;
        if (typeof parsed.text === 'string') {
          setText(parsed.text.slice(0, MAX_LIVE_TEXT_LENGTH));
          setUpdatedAt(Number(parsed.updatedAt) || Date.now());
        }
      } catch {}
    };
    window.addEventListener('storage', onStorage);

    let unsubFirestore: (() => void) | null = null;
    if (hasConfig && db) {
      try {
        unsubFirestore = onSnapshot(
          doc(db, 'stats', 'live_text'),
          (snap) => {
            if (!snap.exists()) return;
            const data = snap.data() as {
              text?: string;
              updatedAt?: number;
              originSessionId?: string;
            };
            if (data.originSessionId === LOCAL_SESSION_ID) return;
            if (typeof data.text !== 'string') return;
            if (canEditRef.current && Date.now() - lastLocalEditAtRef.current < 900) return;

            const nextText = data.text.slice(0, MAX_LIVE_TEXT_LENGTH);
            const nextTs = Number(data.updatedAt) || Date.now();
            setText(nextText);
            setUpdatedAt(nextTs);
            saveLocalLiveText(nextText, nextTs);
          },
          () => {}
        );
      } catch {}
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      unsubFirestore?.();
      flushPendingWrite();
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
    };
  }, [flushPendingWrite]);

  const handleChange = (raw: string) => {
    if (!canEdit) return;
    const nextText = raw.slice(0, MAX_LIVE_TEXT_LENGTH);
    const now = Date.now();
    lastLocalEditAtRef.current = now;
    dirtyTextRef.current = nextText;
    pendingAtRef.current = now;

    setText(nextText);
    setUpdatedAt(now);
    saveLocalLiveText(nextText, now);

    if (channelRef.current) {
      try {
        channelRef.current.postMessage({
          type: 'live_text:update',
          text: nextText,
          updatedAt: now,
          origin: LOCAL_SESSION_ID,
        });
      } catch {}
    }

    if (writeTimerRef.current) {
      clearTimeout(writeTimerRef.current);
    }
    writeTimerRef.current = setTimeout(() => {
      writeTimerRef.current = null;
      if (dirtyTextRef.current !== null && canEditRef.current) {
        commitFirestore(dirtyTextRef.current, pendingAtRef.current);
      }
    }, WRITE_DEBOUNCE_MS);
  };

  const handleClear = () => {
    if (!canEdit) return;
    const now = Date.now();
    lastLocalEditAtRef.current = now;
    dirtyTextRef.current = null;
    if (writeTimerRef.current) {
      clearTimeout(writeTimerRef.current);
      writeTimerRef.current = null;
    }
    setText('');
    setUpdatedAt(now);
    saveLocalLiveText('', now);

    if (channelRef.current) {
      try {
        channelRef.current.postMessage({
          type: 'live_text:update',
          text: '',
          updatedAt: now,
          origin: LOCAL_SESSION_ID,
        });
      } catch {}
    }

    commitFirestore('', now);
  };

  if (!canEdit) {
    if (!text.trim()) return null;
    return (
      <div className="space-y-1.5 border-t border-line-soft pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-accent">Live Note</span>
          {updatedAt > 0 && (
            <span className="font-mono-tabular text-[11px] text-ink-subtle">
              Updated {new Date(updatedAt).toLocaleTimeString()}
            </span>
          )}
        </div>
        <p className="rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm leading-relaxed break-words text-ink">
          {text}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2 border-t border-line-soft pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="combat-live-input" className="text-xs font-semibold text-ink-muted">
          Live Shared Input
        </label>
        <span className="font-mono-tabular text-[11px] text-ink-subtle">
          {updatedAt > 0
            ? `Synced · ${new Date(updatedAt).toLocaleTimeString()}`
            : 'Live across active viewers'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <input
          id="combat-live-input"
          type="text"
          maxLength={MAX_LIVE_TEXT_LENGTH}
          value={text}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={flushPendingWrite}
          placeholder="Type live text visible to everyone on this page..."
          aria-label="Live shared text input"
          className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-canvas px-3 text-sm text-ink placeholder:text-ink-subtle transition-colors duration-150 focus:border-accent/60 focus:outline-none"
        />
        {text.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="h-10 shrink-0 rounded-lg border border-line bg-canvas px-3 text-xs font-medium text-ink-muted transition-colors duration-150 hover:border-accent/60 hover:text-ink"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
