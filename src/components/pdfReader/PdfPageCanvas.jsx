import React, { useEffect, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

const watermarkTileCache = new Map();

function getWatermarkTile(watermarkText, subLine) {
  const key = `${watermarkText || 'Protected Document'}::${subLine || ''}`;
  if (watermarkTileCache.has(key)) {
    return watermarkTileCache.get(key);
  }
  const tile = document.createElement('canvas');
  tile.width = 330;
  tile.height = 210;
  const tctx = tile.getContext('2d');
  if (tctx) {
    tctx.textAlign = 'center';
    tctx.font = '800 28px system-ui, -apple-system, sans-serif';
    tctx.fillStyle = 'rgba(99, 102, 241, 0.14)';
    tctx.fillText(watermarkText || 'Protected Document', 165, 102);

    if (subLine) {
      tctx.font = '600 11px monospace';
      tctx.fillStyle = 'rgba(15, 23, 42, 0.17)';
      tctx.fillText(subLine, 165, 120);
    }
  }
  if (watermarkTileCache.size >= 4) {
    const oldestKey = watermarkTileCache.keys().next().value;
    watermarkTileCache.delete(oldestKey);
  }
  watermarkTileCache.set(key, tile);
  return tile;
}

/**
 * Draws a diagonal forensic watermark directly onto rendered canvas pixels via a cached
 * pattern tile so DevTools DOM removal cannot strip ownership and scrolling stays smooth.
 */
function paintCanvasWatermark(ctx, width, height, watermarkText, subLine) {
  const tile = getWatermarkTile(watermarkText, subLine);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((-32 * Math.PI) / 180);
  ctx.fillStyle = pattern;
  const span = Math.max(width, height) * 1.45;
  ctx.fillRect(-span, -span, span * 2, span * 2);
  ctx.restore();
}

function highlightTextLayerMatches(container, query, activeOccurrenceIndex, isTargetPage) {
  if (!container) return;
  const q = (query || '').trim().toLowerCase();
  const spans = container.querySelectorAll('span');
  let pageOccurrenceCounter = 0;

  spans.forEach((span) => {
    const raw = span.dataset.rawText ?? span.textContent ?? '';
    if (!span.dataset.rawText) {
      span.dataset.rawText = raw;
    }
    if (!q) {
      if (span.textContent !== raw) {
        span.textContent = raw;
      }
      return;
    }

    const lower = raw.toLowerCase();
    if (!lower.includes(q)) {
      if (span.textContent !== raw) {
        span.textContent = raw;
      }
      return;
    }

    // Build safe DOM nodes (no innerHTML / XSS risk)
    const frag = document.createDocumentFragment();
    let cursor = 0;
    while (cursor <= lower.length - q.length) {
      const idx = lower.indexOf(q, cursor);
      if (idx === -1) break;
      if (idx > cursor) {
        frag.appendChild(document.createTextNode(raw.slice(cursor, idx)));
      }
      const mark = document.createElement('mark');
      const isCurrent = isTargetPage && pageOccurrenceCounter === activeOccurrenceIndex;
      mark.textContent = raw.slice(idx, idx + q.length);
      mark.style.background = isCurrent ? 'rgba(249, 115, 22, 0.72)' : 'rgba(250, 204, 21, 0.55)';
      mark.style.color = 'transparent';
      mark.style.borderRadius = '2px';
      mark.style.outline = isCurrent ? '2px solid #ea580c' : 'none';
      if (isCurrent) {
        mark.dataset.activeSearchMatch = 'true';
      }
      frag.appendChild(mark);
      pageOccurrenceCounter += 1;
      cursor = idx + Math.max(1, q.length);
    }
    if (cursor < raw.length) {
      frag.appendChild(document.createTextNode(raw.slice(cursor)));
    }
    span.replaceChildren(frag);
  });
}

const PdfPageCanvas = React.memo(function PdfPageCanvas({
  pdfDoc,
  pageNum,
  scale,
  rotation,
  watermarkText,
  watermarkSubLine,
  liveStamp,
  searchQuery,
  activeMatch,
  onPageMetrics,
  onVisiblePage,
  onPageRendered
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const textLayerRef = useRef(null);
  const offscreenPageRef = useRef(null);
  const watermarkRef = useRef({ watermarkText, watermarkSubLine, liveStamp });
  watermarkRef.current = { watermarkText, watermarkSubLine, liveStamp };

  // Track visibility for Continuous Scroll mode
  useEffect(() => {
    if (!onVisiblePage || !wrapperRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
            onVisiblePage(pageNum);
          }
        });
      },
      { threshold: [0.45, 0.7] }
    );
    obs.observe(wrapperRef.current);
    return () => obs.disconnect();
  }, [onVisiblePage, pageNum]);

  // Render PDF page bitmap + TextLayer when page/scale/rotation changes
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask = null;
    let textTask = null;

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled || !canvasRef.current) return;

        const baseVp = page.getViewport({ scale: 1, rotation });
        if (onPageMetrics) {
          onPageMetrics(pageNum, { width: baseVp.width, height: baseVp.height });
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale, rotation });

        const offscreen = document.createElement('canvas');
        offscreen.width = Math.floor(viewport.width * dpr);
        offscreen.height = Math.floor(viewport.height * dpr);
        const offCtx = offscreen.getContext('2d');
        offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({ canvasContext: offCtx, viewport });
        await renderTask.promise;
        if (cancelled) return;

        offscreenPageRef.current = offscreen;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        canvas.width = offscreen.width;
        canvas.height = offscreen.height;
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(offscreen, 0, 0);
        const wm = watermarkRef.current;
        paintCanvasWatermark(ctx, canvas.width, canvas.height, wm.watermarkText, `${wm.watermarkSubLine} • ${wm.liveStamp}`);
        onPageRendered?.(pageNum);

        // Render selectable text layer for search highlights (non-blocking after bitmap paint)
        if (textLayerRef.current) {
          const tlEl = textLayerRef.current;
          tlEl.replaceChildren();
          tlEl.style.setProperty('--total-scale-factor', String(viewport.scale));
          tlEl.style.width = `${Math.floor(viewport.width)}px`;
          tlEl.style.height = `${Math.floor(viewport.height)}px`;

          const textContent = await page.getTextContent();
          if (cancelled) return;

          textTask = new pdfjsLib.TextLayer({
            textContentSource: textContent,
            container: tlEl,
            viewport
          });
          await textTask.render();
          if (!cancelled) {
            const isTargetPage = activeMatch?.pageNum === pageNum;
            highlightTextLayerMatches(tlEl, searchQuery, activeMatch?.occurrenceOnPage ?? -1, isTargetPage);
          }
        }
      } catch (err) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          // Handled silently on cancelled page flips
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask?.cancel) renderTask.cancel();
      if (textTask?.cancel) textTask.cancel();
    };
  }, [pdfDoc, pageNum, scale, rotation, onPageMetrics, onPageRendered]);

  // Repaint live watermark timestamp onto existing canvas bitmap every few seconds without re-decoding PDF
  useEffect(() => {
    return () => {
      offscreenPageRef.current = null;
    };
  }, []);
  useEffect(() => {
    const canvas = canvasRef.current;
    const offscreen = offscreenPageRef.current;
    if (!canvas || !offscreen) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(offscreen, 0, 0);
    paintCanvasWatermark(ctx, canvas.width, canvas.height, watermarkText, `${watermarkSubLine} • ${liveStamp}`);
  }, [liveStamp, watermarkText, watermarkSubLine]);

  // Re-apply search highlights dynamically without re-rendering PDF
  useEffect(() => {
    const tlEl = textLayerRef.current;
    if (!tlEl) return;
    const isTargetPage = activeMatch?.pageNum === pageNum;
    highlightTextLayerMatches(tlEl, searchQuery, activeMatch?.occurrenceOnPage ?? -1, isTargetPage);
    if (isTargetPage) {
      const mark = tlEl.querySelector('[data-active-search-match="true"]');
      if (mark && mark.scrollIntoView) {
        mark.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    }
  }, [searchQuery, activeMatch, pageNum]);

  return (
    <div
      ref={wrapperRef}
      data-page-number={pageNum}
      style={{
        position: 'relative',
        background: '#ffffff',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
        borderRadius: '6px',
        overflow: 'hidden',
        flexShrink: 0
      }}
    >
      <canvas
        ref={canvasRef}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          display: 'block',
          background: '#ffffff',
          userSelect: 'none',
          WebkitUserSelect: 'none'
        }}
      />
      <div
        ref={textLayerRef}
        className="textLayer technik-pdf-text-layer"
        style={{
          position: 'absolute',
          inset: 0,
          userSelect: 'text',
          WebkitUserSelect: 'text',
          zIndex: 2
        }}
      />
    </div>
  );
});

export default PdfPageCanvas;
