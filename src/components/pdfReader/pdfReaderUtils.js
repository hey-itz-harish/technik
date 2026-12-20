export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 3.0;
export const THEME_STORAGE_KEY = 'technik_pdf_reader_theme';
export const RECENT_FILES_STORAGE_KEY = 'technik_pdf_recent_files';
const MAX_RECENT_FILES = 10;

export function clampPage(page, numPages) {
  const total = Math.max(1, Number(numPages) || 1);
  const parsed = Math.floor(Number(page) || 1);
  if (parsed < 1) return 1;
  if (parsed > total) return total;
  return parsed;
}

export function clampZoom(scale) {
  const num = Number(scale);
  if (!Number.isFinite(num) || num <= 0) return 1.0;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(num.toFixed(2))));
}

export function normalizeRotation(deg) {
  const raw = Math.round(Number(deg) || 0);
  const mod = ((raw % 360) + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

export function computeFitScale(mode, pageWidth, pageHeight, containerWidth, containerHeight) {
  if (mode === 'actual') return 1.0;
  const pw = Math.max(1, Number(pageWidth) || 1);
  const ph = Math.max(1, Number(pageHeight) || 1);
  const cw = Math.max(120, (Number(containerWidth) || 800) - 48);
  const ch = Math.max(120, (Number(containerHeight) || 600) - 48);

  if (mode === 'fit-width') {
    return clampZoom(cw / pw);
  }
  if (mode === 'fit-page') {
    return clampZoom(Math.min(cw / pw, ch / ph));
  }
  return 1.25;
}

/**
 * Searches extracted page text strings case-insensitively and returns ordered matches.
 */
export function searchPagesText(pagesText, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q || !Array.isArray(pagesText)) {
    return { matches: [], total: 0 };
  }

  const matches = [];
  for (let pIdx = 0; pIdx < pagesText.length; pIdx++) {
    const pageEntry = pagesText[pIdx];
    const pageNum = pageEntry?.pageNum || pIdx + 1;
    const text = String(pageEntry?.text || '');
    const lower = text.toLowerCase();
    let offset = 0;
    let occurrence = 0;
    while (offset <= lower.length - q.length) {
      const idx = lower.indexOf(q, offset);
      if (idx === -1) break;
      const start = Math.max(0, idx - 24);
      const end = Math.min(text.length, idx + q.length + 24);
      matches.push({
        id: `${pageNum}-${occurrence}`,
        pageNum,
        charIndex: idx,
        occurrenceOnPage: occurrence,
        snippet: text.slice(start, end).trim()
      });
      occurrence += 1;
      offset = idx + Math.max(1, q.length);
    }
  }
  return { matches, total: matches.length };
}

export function sanitizeOutlineItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.map((item, idx) => ({
    id: `${item?.title || 'section'}-${idx}`,
    title: String(item?.title || 'Untitled Section'),
    dest: item?.dest ?? null,
    url: typeof item?.url === 'string' ? item.url : '',
    items: sanitizeOutlineItems(item?.items)
  }));
}

export function buildDocumentProps(meta, numPages) {
  const info = meta?.info || {};
  return {
    title: info.Title || 'Untitled Document',
    author: info.Author || 'Not specified',
    subject: info.Subject || 'Not specified',
    creator: info.Creator || 'Not specified',
    producer: info.Producer || 'Not specified',
    pdfVersion: info.PDFFormatVersion || 'Standard PDF',
    pageCount: Number(numPages) || 0
  };
}

export function readThemePref(storage) {
  try {
    const val = storage?.getItem(THEME_STORAGE_KEY);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function writeThemePref(storage, theme) {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme === 'light' ? 'light' : 'dark');
  } catch {
    // Ignore storage quota / privacy errors
  }
}

/**
 * Stores ONLY document names/metadata and last-opened page in localStorage.
 * Explicitly excludes raw bytes, data URLs, buffers, or blob strings.
 */
export function readRecentFiles(storage) {
  try {
    const raw = storage?.getItem(RECENT_FILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.title === 'string' && x.key)
      .slice(0, MAX_RECENT_FILES);
  } catch {
    return [];
  }
}

export function upsertRecentFile(storage, entry) {
  if (!entry || !entry.key || !entry.title) return [];
  const safeRecord = {
    key: String(entry.key),
    title: String(entry.title),
    className: String(entry.className || ''),
    subjectName: String(entry.subjectName || ''),
    sourceType: String(entry.sourceType || 'portal'),
    lastPage: clampPage(entry.lastPage || 1, entry.numPages || 9999),
    openedAt: new Date().toISOString()
  };

  const prev = readRecentFiles(storage).filter((r) => r.key !== safeRecord.key);
  const next = [safeRecord, ...prev].slice(0, MAX_RECENT_FILES);
  try {
    storage?.setItem(RECENT_FILES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function updateRecentFilePage(storage, key, pageNum) {
  if (!key) return [];
  const prev = readRecentFiles(storage);
  const next = prev.map((r) => (r.key === key ? { ...r, lastPage: Math.max(1, Number(pageNum) || 1) } : r));
  try {
    storage?.setItem(RECENT_FILES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

/**
 * Draws a repeating diagonal forensic watermark directly onto rendered canvas pixels
 * using the viewer's real identifier (email/ID) so cropped captures remain traceable.
 */
export function paintPdfWatermark(ctx, width, height, viewerLabel, liveStamp = '') {
  if (!ctx || width <= 0 || height <= 0) return;
  const label = String(viewerLabel || 'Authorized Viewer').trim();

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((-32 * Math.PI) / 180);

  const stepX = 320;
  const stepY = 200;
  const span = Math.max(width, height) * 1.35;

  for (let y = -span; y <= span; y += stepY) {
    for (let x = -span; x <= span; x += stepX) {
      ctx.font = '700 18px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = 'rgba(79, 70, 229, 0.16)';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y);

      if (liveStamp) {
        ctx.font = '600 10px monospace';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
        ctx.fillText(liveStamp, x, y + 16);
      }
    }
  }
  ctx.restore();
}

export const INITIAL_DETERRENCE_STATE = {
  windowBlurred: false,
  documentHidden: false,
  printScreenActive: false,
  displayMediaBlocked: false,
  obscured: false,
  reason: ''
};

/**
 * Deterministic state transitions for capture-deterrence overlays.
 * Note: Web browsers cannot prevent OS-level capture tools; these transitions
 * harden deterrence (blur on focus loss / visibility hidden / PrintScreen + 2s hold).
 */
export function reduceDeterrenceState(prev, action) {
  const next = { ...prev };
  switch (action?.type) {
    case 'WINDOW_BLUR':
      next.windowBlurred = true;
      break;
    case 'WINDOW_FOCUS':
      next.windowBlurred = false;
      break;
    case 'VISIBILITY_CHANGE':
      next.documentHidden = Boolean(action.hidden);
      break;
    case 'PRINTSCREEN_DOWN':
      next.printScreenActive = true;
      break;
    case 'PRINTSCREEN_RELEASE_EXPIRE':
      next.printScreenActive = false;
      break;
    case 'GET_DISPLAY_MEDIA_BLOCKED':
      next.displayMediaBlocked = true;
      break;
    case 'CLEAR_DISPLAY_MEDIA_BLOCK':
      next.displayMediaBlocked = false;
      break;
    case 'KEYUP_NON_RELEASE':
      // Intentionally does NOT clear obscured state on generic keyup
      return prev;
    default:
      return prev;
  }

  next.obscured = Boolean(
    next.windowBlurred || next.documentHidden || next.printScreenActive || next.displayMediaBlocked
  );

  if (next.displayMediaBlocked) {
    next.reason = 'Screen capture request blocked. Content hidden.';
  } else if (next.printScreenActive) {
    next.reason = 'Capture shortcut detected. Content hidden for protection.';
  } else if (next.windowBlurred || next.documentHidden) {
    next.reason = 'Content hidden. Return to this window to continue reading.';
  } else {
    next.reason = '';
  }
  return next;
}
