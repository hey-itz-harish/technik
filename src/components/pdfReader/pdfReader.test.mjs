import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clampPage,
  clampZoom,
  normalizeRotation,
  computeFitScale,
  searchPagesText,
  sanitizeOutlineItems,
  readRecentFiles,
  upsertRecentFile,
  updateRecentFilePage,
  readThemePref,
  writeThemePref,
  paintPdfWatermark,
  INITIAL_DETERRENCE_STATE,
  reduceDeterrenceState,
  getVisiblePagesForMode,
  stepReaderPage,
  canStepReaderPage
} from './pdfReaderUtils.js';

/**
 * ============================================================================
 * Function      : createMemoryStorage
 * Module / Part : Unit Test Helper (pdfReader.test)
 * Used In Pages : Test suite only (technik/src/components/pdfReader/pdfReader.test.mjs)
 * Description   : Creates an in-memory Web Storage mock backed by a JavaScript Map
 *                 for testing theme and recent-file persistence without browser localStorage.
 * Parameters    : None
 * Returns       : {{ getItem: Function, setItem: Function }} Storage-like mock object
 * Conditions    :
 *   - Condition 1: getItem returns null when the requested key is absent from the internal Map
 *   - Condition 2: setItem coerces stored values to String(v) to mirror browser Storage semantics
 *   - Condition 3: Isolates state per createMemoryStorage() invocation across test cases
 * Side Effects  : Mutates closure-scoped Map on setItem calls
 * ============================================================================
 */
function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    }
  };
}

test('navigation clampPage restricts values between 1 and total pages', () => {
  assert.equal(clampPage(0, 12), 1);
  assert.equal(clampPage(-5, 12), 1);
  assert.equal(clampPage(7, 12), 7);
  assert.equal(clampPage(99, 12), 12);
  assert.equal(clampPage('abc', 5), 1);
});

test('zoom clamping and rotation normalization enforce safe ranges', () => {
  assert.equal(clampZoom(0.1), 0.4);
  assert.equal(clampZoom(5.5), 3.0);
  assert.equal(clampZoom(1.45), 1.45);
  assert.equal(clampZoom(NaN), 1.0);

  assert.equal(normalizeRotation(0), 0);
  assert.equal(normalizeRotation(90), 90);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(normalizeRotation(450), 90);

  const fitW = computeFitScale('fit-width', 600, 800, 948, 700);
  assert.equal(fitW, 1.5);
  assert.equal(computeFitScale('actual', 600, 800, 948, 700), 1.0);
});

test('searchPagesText finds all case-insensitive matches across pages', () => {
  const pages = [
    { pageNum: 1, text: 'Fractions and Decimals introduction. Fractions are fun.' },
    { pageNum: 2, text: 'Geometry basics and Linear Equations.' },
    { pageNum: 3, text: 'Advanced fractions review.' }
  ];
  const res = searchPagesText(pages, 'fractions');
  assert.equal(res.total, 3);
  assert.deepEqual(
    res.matches.map((m) => m.pageNum),
    [1, 1, 3]
  );
  assert.equal(searchPagesText(pages, '   ').total, 0);
});

test('sanitizeOutlineItems preserves hierarchical structure safely', () => {
  const raw = [
    { title: 'Chapter 1', dest: [null, { name: 'XYZ' }], items: [{ title: '1.1 Intro', dest: null, items: [] }] }
  ];
  const cleaned = sanitizeOutlineItems(raw);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].title, 'Chapter 1');
  assert.equal(cleaned[0].items[0].title, '1.1 Intro');
});

test('recent files and theme preferences store metadata only (never file bytes)', () => {
  const storage = createMemoryStorage();
  writeThemePref(storage, 'light');
  assert.equal(readThemePref(storage), 'light');

  upsertRecentFile(storage, {
    key: 'MAT-1',
    title: 'Algebra Notes',
    className: 'Class 8',
    subjectName: 'Math',
    lastPage: 3,
    numPages: 20,
    bytes: new Uint8Array([1, 2, 3, 4]),
    buffer: 'SHOULD_NOT_BE_STORED'
  });

  const savedRaw = storage.getItem('technik_pdf_recent_files');
  assert.ok(!savedRaw.includes('SHOULD_NOT_BE_STORED'));
  assert.ok(!savedRaw.includes('Uint8Array'));

  updateRecentFilePage(storage, 'MAT-1', 9);
  const items = readRecentFiles(storage);
  assert.equal(items.length, 1);
  assert.equal(items[0].lastPage, 9);
});

test('paintPdfWatermark burns repeated viewerLabel diagonally onto canvas pixels', () => {
  const fillCalls = [];
  const ctx = {
    font: '',
    fillStyle: '',
    textAlign: '',
    saved: 0,
    restored: 0,
    save() { this.saved += 1; },
    translate() {},
    rotate() {},
    fillText(text, x, y) { fillCalls.push({ text, x, y }); },
    restore() { this.restored += 1; }
  };

  paintPdfWatermark(ctx, 800, 1000, 'principal@school.edu.in', '12:00:00');
  assert.equal(ctx.saved, 1);
  assert.equal(ctx.restored, 1);
  const labelDraws = fillCalls.filter((c) => c.text === 'principal@school.edu.in');
  const stampDraws = fillCalls.filter((c) => c.text === '12:00:00');
  assert.ok(labelDraws.length > 4, 'Expected repeating tiled watermark calls');
  assert.equal(stampDraws.length, labelDraws.length);
});

test('deterrence state machine: window blur obscures, focus clears, keyup does not clear, PrintScreen obscures', () => {
  let state = INITIAL_DETERRENCE_STATE;
  assert.equal(state.obscured, false);

  state = reduceDeterrenceState(state, { type: 'WINDOW_BLUR' });
  assert.equal(state.obscured, true);
  assert.match(state.reason, /Return to this window/);

  // A generic keyup must never clear the obscured state
  state = reduceDeterrenceState(state, { type: 'KEYUP_NON_RELEASE' });
  assert.equal(state.obscured, true);

  state = reduceDeterrenceState(state, { type: 'WINDOW_FOCUS' });
  assert.equal(state.obscured, false);
  assert.equal(state.reason, '');

  state = reduceDeterrenceState(state, { type: 'PRINTSCREEN_DOWN' });
  assert.equal(state.obscured, true);

  // Resume action clears blur/hidden states cleanly once window is back
  let blurState = reduceDeterrenceState(INITIAL_DETERRENCE_STATE, { type: 'WINDOW_BLUR' });
  blurState = reduceDeterrenceState(blurState, { type: 'VISIBILITY_CHANGE', hidden: true });
  assert.equal(blurState.obscured, true);
  blurState = reduceDeterrenceState(blurState, { type: 'RESUME_READING' });
  assert.equal(blurState.obscured, false);
  assert.equal(blurState.reason, '');

  state = reduceDeterrenceState(state, { type: 'PRINTSCREEN_RELEASE_EXPIRE' });
  assert.equal(state.obscured, false);
});

test('exclusion & security checks: canvas-only rendering, no print/download UI, capture deterrence & alert overlay', () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const viewerSrc = fs.readFileSync(path.join(__dirname, '..', 'SecurePdfViewer.jsx'), 'utf8');
  const canvasSrc = fs.readFileSync(path.join(__dirname, 'PdfPageCanvas.jsx'), 'utf8');
  const dialogsSrc = fs.readFileSync(path.join(__dirname, 'ReaderDialogs.jsx'), 'utf8');
  const combined = viewerSrc + '\n' + canvasSrc + '\n' + dialogsSrc;
  const codeOnly = combined
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

  // Must not contain download anchors, text/annotation layers, or print/download buttons
  assert.equal(/\bdownload\s*=/.test(codeOnly), false, 'Found disallowed download attribute');
  assert.equal(/TextLayer|AnnotationLayer|renderTextLayer|pdf_viewer\.css/.test(codeOnly), false, 'Found disallowed PDF text/annotation layer');
  assert.equal(/title\s*=\s*["']Print/i.test(combined), false, 'Found disallowed Print button');
  assert.equal(/title\s*=\s*["']Download/i.test(combined), false, 'Found disallowed Download button');
  assert.equal(/window\.print\s*=\s*\(\)\s*=>\s*\{\}/.test(viewerSrc), true, 'Missing window.print no-op override');
  assert.equal(/getDisplayMedia/.test(viewerSrc), true, 'Missing getDisplayMedia screen-capture wrapper');
  assert.equal(/PrintScreen/.test(viewerSrc), true, 'Missing PrintScreen deterrent handler');
  assert.equal(/clipboard\??\.writeText/.test(viewerSrc), true, 'Missing clipboard writeText deterrent');
  assert.equal(/blur\(40px\)/.test(viewerSrc), true, 'Missing 40px blur when obscured');
  assert.equal(/role="alert"/.test(viewerSrc), true, 'Missing screen-reader role="alert" on overlay');
  assert.equal(/@media print/.test(viewerSrc) && /\.secure-pdf-viewer/.test(viewerSrc), true, 'Missing @media print hide rule');
  assert.equal(/pdf\.worker\.min\.mjs/.test(viewerSrc), true, 'Missing pdf.worker.min.mjs worker URL');
  assert.equal(/IntersectionObserver/.test(canvasSrc), true, 'Missing IntersectionObserver lazy page render');
  assert.equal(/OpenSourceDialog|FolderOpen|Open PDF/.test(combined), false, 'Open PDF / Recent Files UI must not exist');
  assert.equal(/eval\s*\(|new\s+Function/.test(combined), false, 'Must not use eval or new Function');
  assert.equal(/useState\(['"]spread['"]\)/.test(viewerSrc), true, 'Default view mode must be two-page spread');
  assert.equal(/technik-turn-leaf-next/.test(viewerSrc), true, 'Missing realistic page-turn transition styles');
});

test('two-page spread pagination helpers pair spreads and step boundaries cleanly', () => {
  assert.deepEqual(getVisiblePagesForMode(1, 5, 'spread'), [1, 2]);
  assert.deepEqual(getVisiblePagesForMode(2, 5, 'spread'), [1, 2]);
  assert.deepEqual(getVisiblePagesForMode(3, 5, 'spread'), [3, 4]);
  assert.deepEqual(getVisiblePagesForMode(5, 5, 'spread'), [5]);
  assert.deepEqual(getVisiblePagesForMode(3, 5, 'single'), [3]);

  assert.equal(stepReaderPage(1, 6, 'spread', 1), 3);
  assert.equal(stepReaderPage(2, 6, 'spread', 1), 3);
  assert.equal(stepReaderPage(3, 6, 'spread', -1), 1);
  assert.equal(canStepReaderPage(1, 6, 'spread', -1), false);
  assert.equal(canStepReaderPage(5, 6, 'spread', 1), false);
  assert.equal(canStepReaderPage(3, 6, 'spread', 1), true);
});
