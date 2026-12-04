export interface PointerBlockAnchor {
  ap: string;
  ax: number;
  ay: number;
}

export interface SelectionAnchor {
  ap: string;
  so: number;
  eo: number;
  sp: string;
}

export interface ContentMetrics {
  center: number;
  width: number;
}

const MAX_PATH_LEN = 128;
const MAX_SNIPPET_LEN = 48;

const SEMANTIC_LEAF_BLOCKS = new Set([
  'P',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'LI',
  'DT',
  'DD',
  'BLOCKQUOTE',
  'PRE',
  'TR',
  'FIGCAPTION',
  'SUMMARY',
  'CAPTION',
  'ARTICLE',
]);

const CONTAINER_BLOCKS = new Set([
  'SECTION',
  'TABLE',
  'THEAD',
  'TBODY',
  'UL',
  'OL',
  'DL',
  'FIGURE',
  'DETAILS',
  'HEADER',
  'FOOTER',
  'ASIDE',
  'DIV',
]);

function roundCoord(n: number, precision = 10000): number {
  return Math.round(n * precision) / precision;
}

function clampAnchorRatio(n: number): number {
  if (!Number.isFinite(n)) return 0.5;
  return Math.max(-2, Math.min(3, roundCoord(n)));
}

export function sanitizePointerAnchor(raw: unknown): PointerBlockAnchor | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const ap = typeof obj.ap === 'string' ? obj.ap.trim().slice(0, MAX_PATH_LEN) : '';
  const ax = Number(obj.ax);
  const ay = Number(obj.ay);
  if (!ap || !Number.isFinite(ax) || !Number.isFinite(ay)) return undefined;
  return {
    ap,
    ax: clampAnchorRatio(ax),
    ay: clampAnchorRatio(ay),
  };
}

export function sanitizeSelectionAnchor(raw: unknown): SelectionAnchor | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const ap = typeof obj.ap === 'string' ? obj.ap.trim().slice(0, MAX_PATH_LEN) : '';
  const so = Math.floor(Number(obj.so));
  const eo = Math.floor(Number(obj.eo));
  const sp =
    typeof obj.sp === 'string'
      ? obj.sp.replace(/\s+/g, ' ').trim().slice(0, MAX_SNIPPET_LEN)
      : '';
  if (!ap || !Number.isFinite(so) || !Number.isFinite(eo) || so < 0 || eo <= so) return undefined;
  return { ap, so, eo, sp };
}

export function getMainElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  return document.querySelector('main');
}

export function getContentMetrics(mainEl: HTMLElement | null): ContentMetrics {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  if (!mainEl) return { center: vw / 2, width: vw };
  const firstChild = mainEl.firstElementChild as HTMLElement | null;
  const target =
    firstChild && firstChild.getBoundingClientRect().width > 200 ? firstChild : mainEl;
  const rect = target.getBoundingClientRect();
  const width = rect.width > 0 ? rect.width : vw;
  const center = rect.width > 0 ? rect.left + rect.width / 2 : vw / 2;
  return { center, width };
}

function isUniqueIdInside(id: string, root: HTMLElement): boolean {
  if (!id || id.length > 64 || /[:/\s]/.test(id)) return false;
  try {
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(id) : id;
    return root.querySelectorAll(`#${escaped}`).length === 1;
  } catch {
    return false;
  }
}

function encodeDomPath(el: Element, root: HTMLElement): string | null {
  if (!root.contains(el) || el === root) return null;
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur !== root) {
    const htmlCur = cur as HTMLElement;
    const anchorId = htmlCur.dataset?.anchorId;
    if (anchorId && !/[:/\s]/.test(anchorId)) {
      parts.unshift(`@${anchorId}`);
      break;
    }
    if (cur.id && isUniqueIdInside(cur.id, root)) {
      parts.unshift(`#${cur.id}`);
      break;
    }
    const parent: Element | null = cur.parentElement;
    if (!parent) return null;
    const idx = Array.prototype.indexOf.call(parent.children, cur);
    if (idx < 0) return null;
    parts.unshift(String(idx));
    cur = parent;
  }
  const encoded = parts.join('/');
  return encoded.length <= MAX_PATH_LEN ? encoded : null;
}

function resolveDomPath(path: string, root: HTMLElement): HTMLElement | null {
  if (!path) return null;
  const segments = path.split('/');
  if (segments.length === 0) return null;

  let cur: HTMLElement | null = root;
  let startIdx = 0;

  if (segments[0].startsWith('#')) {
    const id = segments[0].slice(1);
    const found = root.querySelector(`[id="${id.replace(/"/g, '\\"')}"]`);
    if (!(found instanceof HTMLElement)) return null;
    cur = found;
    startIdx = 1;
  } else if (segments[0].startsWith('@')) {
    const aid = segments[0].slice(1);
    const found = root.querySelector(`[data-anchor-id="${aid.replace(/"/g, '\\"')}"]`);
    if (!(found instanceof HTMLElement)) return null;
    cur = found;
    startIdx = 1;
  }

  for (let i = startIdx; i < segments.length; i++) {
    const idx = Number(segments[i]);
    if (!cur || !Number.isInteger(idx) || idx < 0 || idx >= cur.children.length) {
      return null;
    }
    const child: Element | undefined = cur.children[idx];
    if (!(child instanceof HTMLElement)) return null;
    cur = child;
  }
  return cur;
}

function findAnchorBlock(
  start: Element | null,
  mainEl: HTMLElement,
  preferTextContainer: boolean
): HTMLElement | null {
  let cur: Element | null = start;
  let fallbackBlock: HTMLElement | null = null;
  while (cur && cur !== mainEl) {
    if (!(cur instanceof HTMLElement)) {
      cur = cur.parentElement;
      continue;
    }
    if (cur.dataset.noCursorAnchor === 'true') return null;
    const tag = cur.tagName;
    const rect = cur.getBoundingClientRect();
    if (rect.width >= 12 && rect.height >= 12) {
      if (preferTextContainer) {
        if (
          SEMANTIC_LEAF_BLOCKS.has(tag) ||
          (CONTAINER_BLOCKS.has(tag) && rect.height <= 900)
        ) {
          return cur;
        }
      } else {
        if (SEMANTIC_LEAF_BLOCKS.has(tag) && rect.height <= 640) {
          return cur;
        }
        if (
          !fallbackBlock &&
          (cur.dataset.anchorId ||
            (CONTAINER_BLOCKS.has(tag) && rect.height <= 420 && rect.width <= 1100))
        ) {
          fallbackBlock = cur;
        }
      }
    }
    cur = cur.parentElement;
  }
  return fallbackBlock;
}

export function capturePointerAnchor(
  clientX: number,
  clientY: number,
  eventTarget: HTMLElement | null,
  mainEl: HTMLElement | null
): PointerBlockAnchor | undefined {
  if (!mainEl) return undefined;
  let candidate: Element | null = eventTarget;
  if (!candidate || !mainEl.contains(candidate)) {
    const hit =
      typeof document !== 'undefined' ? document.elementFromPoint(clientX, clientY) : null;
    if (hit && mainEl.contains(hit)) candidate = hit;
  }
  const block = findAnchorBlock(candidate, mainEl, false);
  if (!block) return undefined;
  const rect = block.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return undefined;
  const ap = encodeDomPath(block, mainEl);
  if (!ap) return undefined;
  return {
    ap,
    ax: clampAnchorRatio((clientX - rect.left) / rect.width),
    ay: clampAnchorRatio((clientY - rect.top) / rect.height),
  };
}

export function resolveAnchorRect(
  ap: string,
  mainEl: HTMLElement | null,
  cache?: Map<string, DOMRect | null>
): DOMRect | null {
  if (!ap || !mainEl) return null;
  if (cache && cache.has(ap)) return cache.get(ap) || null;
  const el = resolveDomPath(ap, mainEl);
  let rect: DOMRect | null = null;
  if (el) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) rect = r;
  }
  if (cache) cache.set(ap, rect);
  return rect;
}

export function resolveAnchorToScreen(
  anchor: { ap?: string; ax?: number; ay?: number },
  mainEl: HTMLElement | null,
  cache?: Map<string, DOMRect | null>
): { x: number; y: number; rect: DOMRect } | null {
  if (!anchor.ap || typeof anchor.ax !== 'number' || typeof anchor.ay !== 'number') {
    return null;
  }
  const rect = resolveAnchorRect(anchor.ap, mainEl, cache);
  if (!rect) return null;
  return {
    x: rect.left + anchor.ax * rect.width,
    y: rect.top + anchor.ay * rect.height,
    rect,
  };
}

function collectTextNodes(root: HTMLElement): Text[] {
  const nodes: Text[] = [];
  if (typeof document === 'undefined') return nodes;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (node.nodeValue && node.nodeValue.length > 0) {
      nodes.push(node as Text);
    }
    node = walker.nextNode();
  }
  return nodes;
}

export function captureSelectionAnchor(
  range: Range,
  selectedText: string,
  mainEl: HTMLElement | null
): SelectionAnchor | undefined {
  if (!mainEl || !mainEl.contains(range.commonAncestorContainer)) return undefined;
  const commonEl =
    range.commonAncestorContainer instanceof HTMLElement
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentElement;
  const block = findAnchorBlock(commonEl, mainEl, true) || commonEl;
  if (!block || !mainEl.contains(block) || block === mainEl) return undefined;
  const ap = encodeDomPath(block, mainEl);
  if (!ap) return undefined;
  const textNodes = collectTextNodes(block);
  if (textNodes.length === 0) return undefined;

  let so = -1;
  let eo = -1;
  let cursor = 0;
  for (const tn of textNodes) {
    const len = tn.nodeValue?.length || 0;
    if (tn === range.startContainer) so = cursor + Math.min(len, Math.max(0, range.startOffset));
    if (tn === range.endContainer) eo = cursor + Math.min(len, Math.max(0, range.endOffset));
    cursor += len;
  }
  if (so < 0 || eo < 0) {
    try {
      const preRange = document.createRange();
      preRange.selectNodeContents(block);
      preRange.setEnd(range.startContainer, range.startOffset);
      so = preRange.toString().length;
      const endRange = document.createRange();
      endRange.selectNodeContents(block);
      endRange.setEnd(range.endContainer, range.endOffset);
      eo = endRange.toString().length;
    } catch {
      return undefined;
    }
  }
  if (so < 0 || eo <= so) return undefined;
  return {
    ap,
    so,
    eo,
    sp: selectedText.replace(/\s+/g, ' ').trim().slice(0, MAX_SNIPPET_LEN),
  };
}

export interface ResolvedHighlightRect {
  left: number;
  docTop: number;
  w: number;
  h: number;
}

function mergeClientRects(rawRects: DOMRect[], scrollY: number): ResolvedHighlightRect[] {
  const filtered = rawRects.filter((r) => r.width >= 2 && r.height >= 2);
  if (filtered.length === 0) return [];
  const merged: Array<{ left: number; top: number; right: number; bottom: number }> = [];
  for (const r of filtered) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      Math.abs(prev.top - r.top) < 4 &&
      Math.abs(prev.bottom - r.bottom) < 6 &&
      r.left <= prev.right + 4 &&
      r.right >= prev.left - 4
    ) {
      prev.left = Math.min(prev.left, r.left);
      prev.top = Math.min(prev.top, r.top);
      prev.right = Math.max(prev.right, r.right);
      prev.bottom = Math.max(prev.bottom, r.bottom);
    } else {
      merged.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    }
  }
  return merged.slice(0, 32).map((m) => ({
    left: Math.round(m.left * 10) / 10,
    docTop: Math.round((m.top + scrollY) * 10) / 10,
    w: Math.round((m.right - m.left) * 10) / 10,
    h: Math.round((m.bottom - m.top) * 10) / 10,
  }));
}

function buildRangeFromOffsets(textNodes: Text[], so: number, eo: number): Range | null {
  if (typeof document === 'undefined' || textNodes.length === 0 || eo <= so) return null;
  let startNode: Text | null = null;
  let startOff = 0;
  let endNode: Text | null = null;
  let endOff = 0;
  let cursor = 0;
  for (const tn of textNodes) {
    const len = tn.nodeValue?.length || 0;
    const nextCursor = cursor + len;
    if (!startNode && so <= nextCursor && so >= cursor) {
      startNode = tn;
      startOff = so - cursor;
    }
    if (!endNode && eo <= nextCursor && eo >= cursor) {
      endNode = tn;
      endOff = eo - cursor;
    }
    cursor = nextCursor;
    if (startNode && endNode) break;
  }
  if (!startNode || !endNode) return null;
  try {
    const r = document.createRange();
    r.setStart(startNode, startOff);
    r.setEnd(endNode, endOff);
    return r;
  } catch {
    return null;
  }
}

export function resolveSelectionAnchorToRects(
  anchor: SelectionAnchor | undefined,
  selText: string | undefined,
  mainEl: HTMLElement | null,
  scrollY: number
): ResolvedHighlightRect[] | null {
  if (!anchor || !mainEl) return null;
  const block = resolveDomPath(anchor.ap, mainEl);
  if (!block) return null;
  const textNodes = collectTextNodes(block);
  if (textNodes.length === 0) return null;

  const directRange = buildRangeFromOffsets(textNodes, anchor.so, anchor.eo);
  if (directRange) {
    const extracted = directRange.toString().replace(/\s+/g, ' ').trim();
    const expected = (anchor.sp || selText || '').replace(/\s+/g, ' ').trim();
    if (
      !expected ||
      extracted.startsWith(expected.slice(0, 12)) ||
      expected.startsWith(extracted.slice(0, 12))
    ) {
      const rects = mergeClientRects(Array.from(directRange.getClientRects()), scrollY);
      if (rects.length > 0) return rects;
    }
  }

  const query = (selText || anchor.sp || '').replace(/\s+/g, ' ').trim();
  if (query.length >= 2) {
    const fullText = textNodes.map((n) => n.nodeValue || '').join('');
    const idx = fullText.indexOf(query);
    if (idx >= 0) {
      const matchedRange = buildRangeFromOffsets(textNodes, idx, idx + query.length);
      if (matchedRange) {
        const rects = mergeClientRects(Array.from(matchedRange.getClientRects()), scrollY);
        if (rects.length > 0) return rects;
      }
    }
  }
  return null;
}
