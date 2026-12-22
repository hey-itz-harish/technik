export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 3.0;
export const THEME_STORAGE_KEY = 'technik_pdf_reader_theme';
export const RECENT_FILES_STORAGE_KEY = 'technik_pdf_recent_files';
const MAX_RECENT_FILES = 10;

/**
 * ============================================================================
 * Function      : clampPage
 * Module / Part : Navigation & Geometry Utilities (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Clamps a requested page number to the valid inclusive integer range
 *                 between 1 and the document's total page count.
 * Parameters    : {number|string} page - Requested page number input
 *                 {number} numPages - Total number of pages in the PDF document
 * Returns       : {number} Clamped integer page number within [1, Math.max(1, numPages)]
 * Conditions    :
 *   - Condition 1: Normalizes numPages via Math.max(1, Number(numPages) || 1)
 *   - Condition 2: Returns 1 if floored parsed value is below 1 or non-numeric
 *   - Condition 3: Returns total when parsed page exceeds total page count
 * Side Effects  : None
 * ============================================================================
 */
export function clampPage(page, numPages) {
  const total = Math.max(1, Number(numPages) || 1);
  const parsed = Math.floor(Number(page) || 1);
  if (parsed < 1) return 1;
  if (parsed > total) return total;
  return parsed;
}

/**
 * ============================================================================
 * Function      : clampZoom
 * Module / Part : Navigation & Geometry Utilities (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Clamps a zoom scale value within [MIN_ZOOM, MAX_ZOOM] rounded to two
 *                 decimal places, falling back to 1.0 for invalid or non-positive inputs.
 * Parameters    : {number|string} scale - Requested zoom scale factor
 * Returns       : {number} Validated zoom scale within [0.4, 3.0]
 * Conditions    :
 *   - Condition 1: Returns 1.0 when !Number.isFinite(num) || num <= 0
 *   - Condition 2: Caps scale at MAX_ZOOM (3.0) using Math.min
 *   - Condition 3: Floors scale at MIN_ZOOM (0.4) using Math.max after toFixed(2) rounding
 * Side Effects  : None
 * ============================================================================
 */
export function clampZoom(scale) {
  const num = Number(scale);
  if (!Number.isFinite(num) || num <= 0) return 1.0;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(num.toFixed(2))));
}

/**
 * ============================================================================
 * Function      : normalizeRotation
 * Module / Part : Navigation & Geometry Utilities (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Normalizes any numeric rotation angle in degrees into one of the four
 *                 supported PDF orthogonal orientations (0, 90, 180, or 270).
 * Parameters    : {number|string} deg - Rotation angle in degrees (positive or negative)
 * Returns       : {number} Normalized orthogonal rotation angle (0, 90, 180, or 270)
 * Conditions    :
 *   - Condition 1: Converts negative or >360 angles via ((raw % 360) + 360) % 360
 *   - Condition 2: Returns mod directly if mod is 90, 180, or 270
 *   - Condition 3: Defaults any non-right-angle remainder back to 0
 * Side Effects  : None
 * ============================================================================
 */
export function normalizeRotation(deg) {
  const raw = Math.round(Number(deg) || 0);
  const mod = ((raw % 360) + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

/**
 * ============================================================================
 * Function      : computeFitScale
 * Module / Part : Navigation & Geometry Utilities (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Computes the zoom scale factor for 'actual', 'fit-width', or 'fit-page'
 *                 viewing modes based on page dimensions and available viewport size.
 * Parameters    : {string} mode - Fit mode identifier ('actual', 'fit-width', 'fit-page', or other)
 *                 {number} pageWidth - Unscaled page width in points/pixels
 *                 {number} pageHeight - Unscaled page height in points/pixels
 *                 {number} containerWidth - Viewer container width in pixels
 *                 {number} containerHeight - Viewer container height in pixels
 * Returns       : {number} Clamped scale factor (or 1.0 for 'actual' / 1.25 default fallback)
 * Conditions    :
 *   - Condition 1: Returns 1.0 immediately when mode === 'actual'
 *   - Condition 2: Guards against zero/small dimensions using Math.max(1, ...) and Math.max(120, ...)
 *   - Condition 3: Returns clampZoom of width ratio for 'fit-width' or min(wRatio, hRatio) for 'fit-page'
 * Side Effects  : None
 * ============================================================================
 */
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
 * ============================================================================
 * Function      : searchPagesText
 * Module / Part : Text Search Utility (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Searches extracted page text strings case-insensitively and returns
 *                 ordered match records with surrounding context snippets.
 * Parameters    : {Array<object>} pagesText - Array of { pageNum, text } entries extracted per page
 *                 {string} query - Search query string
 * Returns       : {{ matches: Array<object>, total: number }} Ordered matches array and total match count
 * Conditions    :
 *   - Condition 1: Returns empty matches and total 0 if trimmed query is empty or pagesText is not an array
 *   - Condition 2: Iterates each page and scans case-insensitively with indexOf until no more matches remain
 *   - Condition 3: Extracts a +/-24-character snippet around each match and increments occurrence index
 * Side Effects  : None
 * ============================================================================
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

/**
 * ============================================================================
 * Function      : sanitizeOutlineItems
 * Module / Part : Outline & Metadata Utilities (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Recursively normalizes raw pdf.js outline entries into predictable
 *                 objects with safe ids, string titles, destinations, URLs, and child arrays.
 * Parameters    : {Array<object>} rawItems - Raw outline array returned by pdfDoc.getOutline()
 * Returns       : {Array<object>} Sanitized hierarchical array of outline items
 * Conditions    :
 *   - Condition 1: Returns [] immediately if rawItems is not an array
 *   - Condition 2: Falls back to 'Untitled Section' and null dest when item fields are missing
 *   - Condition 3: Recursively sanitizes nested item?.items arrays and restricts url to strings
 * Side Effects  : None
 * ============================================================================
 */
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

/**
 * ============================================================================
 * Function      : buildDocumentProps
 * Module / Part : Outline & Metadata Utilities (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx)
 * Description   : Formats raw pdf.js metadata into a normalized properties object with
 *                 safe fallback labels for display in DocumentPropertiesDialog.
 * Parameters    : {object} meta - Metadata object returned by pdfDoc.getMetadata()
 *                 {number} numPages - Total number of pages in the PDF
 * Returns       : {object} Structured metadata object (title, author, subject, creator, producer, pdfVersion, pageCount)
 * Conditions    :
 *   - Condition 1: Safely accesses meta?.info with an empty object fallback
 *   - Condition 2: Substitutes 'Untitled Document', 'Not specified', or 'Standard PDF' for absent fields
 *   - Condition 3: Coerces numPages via Number(numPages) || 0
 * Side Effects  : None
 * ============================================================================
 */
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

/**
 * ============================================================================
 * Function      : readThemePref
 * Module / Part : Preferences Storage Utility (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Reads the saved PDF reader color theme from a Storage-compatible object,
 *                 defaulting to 'dark' when absent or inaccessible.
 * Parameters    : {Storage} storage - Browser Storage or memory storage mock implementing getItem
 * Returns       : {'light'|'dark'} Saved theme preference ('light' or 'dark')
 * Conditions    :
 *   - Condition 1: Returns 'light' strictly when stored value equals 'light'
 *   - Condition 2: Returns 'dark' for any other value or missing storage object
 *   - Condition 3: Catches storage access exceptions and safely falls back to 'dark'
 * Side Effects  : Reads THEME_STORAGE_KEY from provided storage
 * ============================================================================
 */
export function readThemePref(storage) {
  try {
    const val = storage?.getItem(THEME_STORAGE_KEY);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

/**
 * ============================================================================
 * Function      : writeThemePref
 * Module / Part : Preferences Storage Utility (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Persists the PDF reader color theme ('light' or 'dark') to a Storage
 *                 object while ignoring quota or privacy restrictions.
 * Parameters    : {Storage} storage - Browser Storage or memory storage mock implementing setItem
 *                 {string} theme - Desired theme ('light' or 'dark')
 * Returns       : {void}
 * Conditions    :
 *   - Condition 1: Normalizes any theme value other than 'light' to 'dark'
 *   - Condition 2: Uses optional chaining storage?.setItem in case storage is unavailable
 *   - Condition 3: Swallows storage quota or restricted-mode exceptions silently
 * Side Effects  : Writes THEME_STORAGE_KEY to provided storage
 * ============================================================================
 */
export function writeThemePref(storage, theme) {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme === 'light' ? 'light' : 'dark');
  } catch {
    // Ignore storage quota / privacy errors
  }
}

/**
 * ============================================================================
 * Function      : readRecentFiles
 * Module / Part : Recent Metadata Storage Utility (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Stores ONLY document names/metadata and last-opened page in localStorage.
 *                 Explicitly excludes raw bytes, data URLs, buffers, or blob strings.
 *                 Reads and validates persisted recent metadata entries from storage.
 * Parameters    : {Storage} storage - Browser Storage or memory storage mock implementing getItem
 * Returns       : {Array<object>} Validated list of up to MAX_RECENT_FILES metadata records
 * Conditions    :
 *   - Condition 1: Returns [] when raw storage entry is missing or JSON is not an array
 *   - Condition 2: Filters entries requiring both string title and truthy key
 *   - Condition 3: Truncates output to MAX_RECENT_FILES (10) and returns [] on parse/storage error
 * Side Effects  : Reads RECENT_FILES_STORAGE_KEY from provided storage
 * ============================================================================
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

/**
 * ============================================================================
 * Function      : upsertRecentFile
 * Module / Part : Recent Metadata Storage Utility (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Inserts or moves a sanitized document metadata record to the top of
 *                 the recent-files list in storage without persisting binary PDF data.
 * Parameters    : {Storage} storage - Browser Storage or memory storage mock
 *                 {object} entry - Metadata record containing key, title, className, subjectName, sourceType, lastPage, numPages
 * Returns       : {Array<object>} Updated array of recent metadata records (or [] if invalid)
 * Conditions    :
 *   - Condition 1: Returns [] immediately if !entry || !entry.key || !entry.title
 *   - Condition 2: Strips extra properties (bytes/buffers) by constructing an explicit safeRecord object
 *   - Condition 3: Deduplicates by key, prepends safeRecord, caps at MAX_RECENT_FILES, and catches storage errors
 * Side Effects  : Reads and writes RECENT_FILES_STORAGE_KEY in provided storage
 * ============================================================================
 */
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

/**
 * ============================================================================
 * Function      : updateRecentFilePage
 * Module / Part : Recent Metadata Storage Utility (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Updates the stored lastPage number for an existing recent-file metadata
 *                 entry identified by key and persists the updated list.
 * Parameters    : {Storage} storage - Browser Storage or memory storage mock
 *                 {string} key - Unique document key to update
 *                 {number} pageNum - Latest viewed 1-based page number
 * Returns       : {Array<object>} Updated array of recent metadata records (or [] if key is falsy)
 * Conditions    :
 *   - Condition 1: Returns [] immediately when !key is falsy
 *   - Condition 2: Clamps updated lastPage to at least 1 via Math.max(1, Number(pageNum) || 1)
 *   - Condition 3: Swallows storage write exceptions silently while returning computed array
 * Side Effects  : Reads and writes RECENT_FILES_STORAGE_KEY in provided storage
 * ============================================================================
 */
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
 * ============================================================================
 * Function      : paintPdfWatermark
 * Module / Part : Forensic Watermark Utility (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (PdfPageCanvas.jsx), pdfReader.test.mjs
 * Description   : Draws a repeating diagonal forensic watermark directly onto rendered canvas pixels
 *                 using the viewer's real identifier (email/ID) so cropped captures remain traceable.
 * Parameters    : {CanvasRenderingContext2D} ctx - Target 2D canvas drawing context
 *                 {number} width - Canvas width in device pixels
 *                 {number} height - Canvas height in device pixels
 *                 {string} viewerLabel - Viewer identifier text stamped across the page
 *                 {string} [liveStamp=''] - Optional live timestamp string painted beneath each label
 * Returns       : {void}
 * Conditions    :
 *   - Condition 1: Exits immediately if !ctx || width <= 0 || height <= 0
 *   - Condition 2: Falls back to 'Authorized Viewer' when viewerLabel is empty or falsy
 *   - Condition 3: Paints liveStamp secondary line only when liveStamp is truthy
 * Side Effects  : Mutates 2D canvas transform state (restored via ctx.save/restore) and draws tiled watermark text
 * ============================================================================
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
 * ============================================================================
 * Function      : reduceDeterrenceState
 * Module / Part : Capture Deterrence State Machine (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Deterministic state transitions for capture-deterrence overlays.
 *                 Note: Web browsers cannot prevent OS-level capture tools; these transitions
 *                 harden deterrence (blur on focus loss / visibility hidden / PrintScreen + 2s hold).
 * Parameters    : {object} prev - Previous deterrence state object
 *                 {object} action - Dispatched deterrence event ({ type, hidden })
 * Returns       : {object} Next deterrence state with updated flags, obscured boolean, and reason text
 * Conditions    :
 *   - Condition 1: Returns prev unchanged for KEYUP_NON_RELEASE and unknown action types
 *   - Condition 2: Sets obscured true whenever any of windowBlurred, documentHidden, printScreenActive, or displayMediaBlocked is true
 *   - Condition 3: Prioritizes reason message in order: displayMediaBlocked > printScreenActive > blur/hidden > empty
 * Side Effects  : None (pure state reducer)
 * ============================================================================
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
    case 'RESUME_READING':
      next.windowBlurred = false;
      next.documentHidden = false;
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

/**
 * ============================================================================
 * Function      : getVisiblePagesForMode
 * Module / Part : Navigation & Spread Layout Utility (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Computes the ordered array of 1-based page numbers to render for the active
 *                 view mode ('single', 'continuous', or two-page 'spread').
 * Parameters    : {number} pageNum - Active 1-based page number
 *                 {number} numPages - Total document page count
 *                 {string} viewMode - Viewer mode ('single' | 'continuous' | 'spread')
 * Returns       : {number[]} Ordered 1-based page numbers visible in the viewport
 * Conditions    :
 *   - Condition 1: Returns [] when numPages is falsy or <= 0.
 *   - Condition 2: Returns [1..numPages] in 'continuous' mode and pairs [left, right] in 'spread' mode.
 *   - Condition 3: Aligns even pageNum > 1 to its odd-numbered left partner in 'spread' mode, omitting right if past numPages.
 * Side Effects  : None (pure layout helper)
 * ============================================================================
 */
export function getVisiblePagesForMode(pageNum, numPages, viewMode) {
  const total = Math.floor(Number(numPages) || 0);
  if (total <= 0) return [];
  const current = clampPage(pageNum, total);

  if (viewMode === 'continuous') {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  if (viewMode === 'spread') {
    const left = current % 2 === 0 && current > 1 ? current - 1 : current;
    const right = left + 1 <= total ? left + 1 : null;
    return right ? [left, right] : [left];
  }
  return [current];
}

/**
 * ============================================================================
 * Function      : stepReaderPage
 * Module / Part : Navigation & Spread Layout Utility (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Computes the next or previous target page number for a navigation step,
 *                 advancing by 2-page spreads in 'spread' mode and aligning to the spread's left page.
 * Parameters    : {number} pageNum - Current 1-based page number
 *                 {number} numPages - Total document page count
 *                 {string} viewMode - Viewer mode ('single' | 'continuous' | 'spread')
 *                 {number} direction - Negative for previous (-1), positive for next (+1)
 * Returns       : {number} Clamped 1-based target page number
 * Conditions    :
 *   - Condition 1: Advances by +/-1 page in 'single' or 'continuous' modes.
 *   - Condition 2: Aligns current spread to its left page (odd index) before stepping +/-2 in 'spread' mode.
 *   - Condition 3: Clamps the computed page strictly between 1 and Math.max(1, numPages).
 * Side Effects  : None (pure navigation helper)
 * ============================================================================
 */
export function stepReaderPage(pageNum, numPages, viewMode, direction) {
  const total = Math.max(1, Math.floor(Number(numPages) || 1));
  const current = clampPage(pageNum, total);
  const stepSign = direction < 0 ? -1 : 1;

  if (viewMode === 'spread') {
    const left = current % 2 === 0 && current > 1 ? current - 1 : current;
    return clampPage(left + stepSign * 2, total);
  }
  return clampPage(current + stepSign, total);
}

/**
 * ============================================================================
 * Function      : canStepReaderPage
 * Module / Part : Navigation & Spread Layout Utility (pdfReaderUtils)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx), pdfReader.test.mjs
 * Description   : Determines whether moving backward or forward is valid from the current page/spread
 *                 so toolbar buttons and animations do not trigger on boundary spreads.
 * Parameters    : {number} pageNum - Current 1-based page number
 *                 {number} numPages - Total document page count
 *                 {string} viewMode - Viewer mode ('single' | 'continuous' | 'spread')
 *                 {number} direction - Negative for previous (-1), positive for next (+1)
 * Returns       : {boolean} True if stepping in the requested direction changes the visible page/spread
 * Conditions    :
 *   - Condition 1: Returns false when total <= 1.
 *   - Condition 2: Checks whether left > 1 (backward) or right < total (forward) in 'spread' mode.
 *   - Condition 3: Checks current > 1 (backward) or current < total (forward) in 'single'/'continuous' mode.
 * Side Effects  : None (pure navigation predicate)
 * ============================================================================
 */
export function canStepReaderPage(pageNum, numPages, viewMode, direction) {
  const total = Math.floor(Number(numPages) || 0);
  if (total <= 1) return false;
  const current = clampPage(pageNum, total);

  if (viewMode === 'spread') {
    const left = current % 2 === 0 && current > 1 ? current - 1 : current;
    if (direction < 0) return left > 1;
    const right = left + 1 <= total ? left + 1 : left;
    return right < total;
  }
  return direction < 0 ? current > 1 : current < total;
}
