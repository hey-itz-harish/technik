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
  writeThemePref
} from './pdfReaderUtils.js';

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

test('exclusion & security checks: no print UI, no download attributes, window.print neutralized, shortcuts blocked', () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const modalSrc = fs.readFileSync(path.join(__dirname, '..', 'SecurePdfReaderModal.jsx'), 'utf8');
  const dialogsSrc = fs.readFileSync(path.join(__dirname, 'ReaderDialogs.jsx'), 'utf8');
  const combined = modalSrc + '\n' + dialogsSrc;

  // Must not contain download anchors or print/download buttons
  assert.equal(/\bdownload\s*=/.test(combined), false, 'Found disallowed download attribute');
  assert.equal(/title\s*=\s*["']Print/i.test(combined), false, 'Found disallowed Print button');
  assert.equal(/title\s*=\s*["']Download/i.test(combined), false, 'Found disallowed Download button');
  assert.equal(/window\.print\s*=\s*\(\)\s*=>\s*\{\}/.test(modalSrc), true, 'Missing window.print no-op override');
  assert.equal(/getDisplayMedia/.test(modalSrc), true, 'Missing getDisplayMedia screen-capture wrapper');
  assert.equal(/PrintScreen/.test(modalSrc), true, 'Missing PrintScreen deterrent handler');
  assert.equal(/OpenSourceDialog|FolderOpen|Open PDF/.test(combined), false, 'Open PDF / Recent Files UI must not exist');
  assert.equal(/handleCloseReader\(\)/.test(modalSrc), true, 'Escape should trigger handleCloseReader');
  assert.equal(/eval\s*\(|new\s+Function/.test(combined), false, 'Must not use eval or new Function');
});
