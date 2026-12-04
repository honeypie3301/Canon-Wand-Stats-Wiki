import {
  addDoc,
  collection,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, firebaseConfigDetails, hasConfig } from '../lib/firebase';
import { detectClientEnvironment } from './deviceInfo';

const recentClicks = new Map<string, number>();

export interface ClickTrackingOptions {
  page: string;
  target: string;
  category?: string;
}

export function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'wiz_server';
  let visitorId = localStorage.getItem('wiki_visitor_id');
  if (!visitorId) {
    visitorId =
      'wiz_' +
      Math.random().toString(36).substring(2, 11) +
      Math.random().toString(36).substring(2, 11);
    try {
      localStorage.setItem('wiki_visitor_id', visitorId);
    } catch {}
  }
  return visitorId;
}

function updateLocalStatsCache(entry: {
  type: string;
  slug: string;
  visitorId: string;
  os: string;
  browser: string;
  target?: string;
  page?: string;
  isUniqueVisit?: boolean;
}) {
  try {
    const raw = localStorage.getItem('local_wiki_stats');
    const stats = raw
      ? JSON.parse(raw)
      : {
          uniqueCount: 0,
          repeatCount: 0,
          totalCount: 0,
          pageViews: {} as Record<string, number>,
          logs: [] as Array<Record<string, unknown>>,
        };

    if (entry.type === 'unique' || entry.type === 'repeat' || entry.type === 'click') {
      stats.totalCount = (stats.totalCount || 0) + 1;
      if (entry.type === 'unique') stats.uniqueCount = (stats.uniqueCount || 0) + 1;
      if (entry.type === 'repeat') stats.repeatCount = (stats.repeatCount || 0) + 1;
      if (!stats.pageViews) stats.pageViews = {};
      stats.pageViews[entry.slug] = (stats.pageViews[entry.slug] || 0) + 1;
    }

    if (!stats.logs) stats.logs = [];
    stats.logs.unshift({
      timestamp: new Date().toISOString(),
      type: entry.type,
      slug: entry.slug,
      target: entry.target,
      page: entry.page,
      visitorId: entry.visitorId,
      os: entry.os,
      browser: entry.browser,
    });
    if (stats.logs.length > 80) stats.logs = stats.logs.slice(0, 80);
    localStorage.setItem('local_wiki_stats', JSON.stringify(stats));
  } catch {}
}

export async function recordPageVisit(slug: string): Promise<void> {
  try {
    if (typeof window === 'undefined') return;
    if (localStorage.getItem('wiki_telemetry_ignore_device') === 'true') return;

    const visitorId = getOrCreateVisitorId();
    const shortVisitorId = visitorId.substring(0, 12);
    const clientEnv = detectClientEnvironment();

    try {
      if (hasConfig && db) {
        const visitorDocRef = doc(db, 'visitors', visitorId);
        const isKnownLocally = localStorage.getItem('wiki_visitor_established') === 'true';
        let isUnique = false;

        if (!isKnownLocally) {
          const visitorSnapshot = await getDoc(visitorDocRef);
          isUnique = !visitorSnapshot.exists();
          localStorage.setItem('wiki_visitor_established', 'true');
        }

        const visitorWrite = isUnique
          ? setDoc(visitorDocRef, {
              firstVisit: serverTimestamp(),
              lastVisit: serverTimestamp(),
              os: clientEnv.os,
              browser: clientEnv.browser,
              deviceType: clientEnv.deviceType,
            })
          : setDoc(
              visitorDocRef,
              {
                lastVisit: serverTimestamp(),
                os: clientEnv.os,
                browser: clientEnv.browser,
                deviceType: clientEnv.deviceType,
              },
              { merge: true }
            );

        const statsDocRef = doc(db, 'stats', 'global');
        const statsWrite = setDoc(
          statsDocRef,
          {
            totalCount: increment(1),
            uniqueCount: isUnique ? increment(1) : increment(0),
            repeatCount: !isUnique ? increment(1) : increment(0),
            [`pageViews.${slug}`]: increment(1),
          },
          { merge: true }
        );

        const logWrite = addDoc(collection(db, 'telemetry_logs'), {
          timestamp: serverTimestamp(),
          type: isUnique ? 'unique' : 'repeat',
          slug,
          visitorId: shortVisitorId,
          os: clientEnv.os,
          browser: clientEnv.browser,
        });

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Firebase timeout')), 3500)
        );
        await Promise.race([Promise.all([visitorWrite, statsWrite, logWrite]), timeoutPromise]);

        updateLocalStatsCache({
          type: isUnique ? 'unique' : 'repeat',
          slug,
          visitorId: shortVisitorId,
          os: clientEnv.os,
          browser: clientEnv.browser,
          isUniqueVisit: isUnique,
        });
        return;
      }
    } catch {}

    const hasVisitedBefore = localStorage.getItem('wiki_visitor_established') === 'true';
    localStorage.setItem('wiki_visitor_established', 'true');
    updateLocalStatsCache({
      type: hasVisitedBefore ? 'repeat' : 'unique',
      slug,
      visitorId: shortVisitorId,
      os: clientEnv.os,
      browser: clientEnv.browser,
    });
  } catch {}
}

export async function trackTelemetryClick(
  options: ClickTrackingOptions | string,
  targetName?: string
) {
  try {
    if (typeof window !== 'undefined' && localStorage.getItem('wiki_telemetry_ignore_device') === 'true') {
      return;
    }

    const page = typeof options === 'string' ? options : options.page;
    const target = typeof options === 'string' ? targetName || '' : options.target;
    const category = typeof options === 'object' ? options.category : undefined;

    const cleanTarget = target.trim();
    if (!cleanTarget) return;

    const dedupKey = `${page}::${cleanTarget}`;
    const now = Date.now();
    const lastTime = recentClicks.get(dedupKey) || 0;
    if (now - lastTime < 600) return;
    recentClicks.set(dedupKey, now);

    if (recentClicks.size > 80) {
      const expiry = now - 5000;
      for (const [k, v] of recentClicks.entries()) {
        if (v < expiry) recentClicks.delete(k);
      }
    }

    const visitorId = getOrCreateVisitorId();
    const shortVisitorId = visitorId.substring(0, 12);
    const clientEnv = detectClientEnvironment();

    const normalizedTarget = cleanTarget
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .slice(0, 48);
    const slug = `${page}:${normalizedTarget}`;

    updateLocalStatsCache({
      type: 'click',
      slug,
      target: cleanTarget,
      page,
      visitorId: shortVisitorId,
      os: clientEnv.os,
      browser: clientEnv.browser,
    });

    try {
      if (hasConfig && db) {
        const statsDocRef = doc(db, 'stats', 'global');
        const statsWrite = setDoc(
          statsDocRef,
          {
            totalCount: increment(1),
            [`pageViews.${slug}`]: increment(1),
          },
          { merge: true }
        );

        const logWrite = addDoc(collection(db, 'telemetry_logs'), {
          timestamp: serverTimestamp(),
          type: 'click',
          slug,
          target: cleanTarget,
          page,
          category: category || null,
          visitorId: shortVisitorId,
          os: clientEnv.os,
          browser: clientEnv.browser,
        });

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Telemetry write timeout')), 2500)
        );
        await Promise.race([Promise.all([statsWrite, logWrite]), timeoutPromise]);
      }
    } catch {}
  } catch {}
}

export async function trackHoneyProbe(details: {
  page: string;
  reason: string;
  target: string;
  selector?: string;
}) {
  try {
    const visitorId = getOrCreateVisitorId();
    const shortVisitorId = visitorId.substring(0, 12);
    if (hasConfig && db) {
      await addDoc(collection(db, 'honey_logs'), {
        timestamp: serverTimestamp(),
        visitorId: shortVisitorId,
        page: (details.page || 'overview').slice(0, 64),
        reason: (details.reason || 'unauthorized_probe').slice(0, 64),
        target: (details.target || 'unknown').slice(0, 128),
        selector: (details.selector || '').slice(0, 160),
      }).catch(() => {});
    }
  } catch {}
}

export function trackTabClose(activeSlug: string) {
  try {
    if (typeof window === 'undefined') return;
    if (localStorage.getItem('wiki_telemetry_ignore_device') === 'true') return;

    const visitorId = localStorage.getItem('wiki_visitor_id');
    if (!visitorId) return;

    if (!hasConfig || !firebaseConfigDetails.projectId || !firebaseConfigDetails.apiKey) return;

    const shortVisitorId = visitorId.substring(0, 12);
    const clientEnv = detectClientEnvironment();

    const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfigDetails.projectId
    )}/databases/${encodeURIComponent(
      firebaseConfigDetails.databaseId || '(default)'
    )}/documents/telemetry_logs?key=${encodeURIComponent(firebaseConfigDetails.apiKey)}`;

    const firestoreBody = JSON.stringify({
      fields: {
        type: { stringValue: 'leave' },
        slug: { stringValue: activeSlug || 'overview' },
        target: { stringValue: 'Tab Closed' },
        page: { stringValue: activeSlug || 'overview' },
        category: { stringValue: 'session' },
        visitorId: { stringValue: shortVisitorId },
        os: { stringValue: clientEnv.os || 'Unknown' },
        browser: { stringValue: clientEnv.browser || 'Unknown' },
        timestamp: { timestampValue: new Date().toISOString() },
      },
    });

    void fetch(firestoreUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: firestoreBody,
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

let lastVisibilityState: 'visible' | 'hidden' | null = null;
let lastVisibilityLogTime = 0;

export async function trackTabVisibility(isVisible: boolean, activeSlug: string) {
  try {
    if (typeof window === 'undefined') return;
    if (localStorage.getItem('wiki_telemetry_ignore_device') === 'true') return;

    const state = isVisible ? 'visible' : 'hidden';
    if (lastVisibilityState === state) return;

    const now = Date.now();
    if (now - lastVisibilityLogTime < 4000) return;

    lastVisibilityState = state;
    lastVisibilityLogTime = now;

    const visitorId = getOrCreateVisitorId();
    const shortVisitorId = visitorId.substring(0, 12);
    const clientEnv = detectClientEnvironment();
    const target = isVisible ? 'Tab Focused' : 'Tab Backgrounded';
    const type = isVisible ? 'focus' : 'blur';

    updateLocalStatsCache({
      type,
      slug: activeSlug || 'overview',
      target,
      page: activeSlug || 'overview',
      visitorId: shortVisitorId,
      os: clientEnv.os,
      browser: clientEnv.browser,
    });

    if (hasConfig && db) {
      await addDoc(collection(db, 'telemetry_logs'), {
        timestamp: serverTimestamp(),
        type,
        slug: activeSlug || 'overview',
        target,
        page: activeSlug || 'overview',
        category: 'visibility',
        visitorId: shortVisitorId,
        os: clientEnv.os,
        browser: clientEnv.browser,
      }).catch(() => {});
    }
  } catch {}
}
