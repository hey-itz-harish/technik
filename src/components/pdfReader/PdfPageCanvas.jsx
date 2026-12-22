import React, { useEffect, useRef, useState } from 'react';
import { paintPdfWatermark } from './pdfReaderUtils';

/**
 * ============================================================================
 * Function      : PdfPageCanvas
 * Module / Part : Canvas Page Renderer (PdfPageCanvas)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx)
 * Description   : Canvas-only PDF page renderer with IntersectionObserver lazy rendering.
 *                 Intentionally omits pdf.js TextLayer and AnnotationLayer so text cannot be
 *                 copied or scraped from DOM nodes, and burns the viewer identity watermark directly
 *                 onto rendered canvas pixels.
 * Parameters    : {object} props - Component props
 *                 {object} props.pdfDoc - Loaded pdf.js PDFDocumentProxy instance
 *                 {number} props.pageNum - 1-based page number to render
 *                 {number} props.scale - Active zoom scale factor
 *                 {number} props.rotation - Normalized page rotation in degrees (0, 90, 180, 270)
 *                 {string} props.viewerLabel - Viewer identifier string stamped onto the watermark
 *                 {string} props.liveStamp - Live timestamp string updated on watermark redraws
 *                 {Function} [props.onPageMetrics] - Callback receiving base page width/height metrics
 *                 {Function} [props.onVisiblePage] - Callback invoked when page crosses visibility threshold
 *                 {Function} [props.onPageRendered] - Callback invoked after canvas draw completes
 * Returns       : {JSX.Element} Wrapper div containing a protected, non-selectable HTML5 canvas
 * Conditions    :
 *   - Condition 1: Renders pages 1 and 2 immediately; defers pageNum > 2 until IntersectionObserver triggers
 *   - Condition 2: Cancels in-flight pdf.js renderTask and aborts updates if unmounted or props change
 *   - Condition 3: Re-stamps liveStamp onto cached offscreenPageRef without re-decoding PDF page geometry
 * Side Effects  : Registers IntersectionObservers, draws to offscreen/visible 2D canvas, clears cache on unmount
 * ============================================================================
 */
const PdfPageCanvas = React.memo(function PdfPageCanvas({
  pdfDoc,
  pageNum,
  scale,
  rotation,
  viewerLabel,
  liveStamp,
  eager = false,
  spreadSide = null,
  wrapperStyle = null,
  fallbackMetrics = null,
  onPageMetrics,
  onVisiblePage,
  onPageRendered
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const offscreenPageRef = useRef(null);
  const watermarkRef = useRef({ viewerLabel, liveStamp });
  watermarkRef.current = { viewerLabel, liveStamp };

  const [hasPainted, setHasPainted] = useState(false);

  const fallbackWidth = Number(fallbackMetrics?.width) || 612;
  const fallbackHeight = Number(fallbackMetrics?.height) || 792;
  const isQuarterTurn = rotation === 90 || rotation === 270;
  const reservedWidth = Math.round((isQuarterTurn ? fallbackHeight : fallbackWidth) * scale);
  const reservedHeight = Math.round((isQuarterTurn ? fallbackWidth : fallbackHeight) * scale);

  // Render pages 1 & 2 (or eager single/spread pages) immediately; lazily render scroll pages
  const [shouldRender, setShouldRender] = useState(() => Boolean(eager || pageNum <= 2));

  useEffect(() => {
    if (eager || pageNum <= 2) {
      setShouldRender(true);
      return;
    }
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldRender(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRender(true);
          obs.disconnect();
        }
      },
      { rootMargin: '360px 0px', threshold: 0.01 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [pageNum]);

  // Track active visible page in Continuous Scroll mode
  useEffect(() => {
    if (!onVisiblePage || !wrapperRef.current || typeof IntersectionObserver === 'undefined') return;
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

  // Render PDF bitmap + pixel-burned watermark onto <canvas>
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || !shouldRender) return;
    let cancelled = false;
    let renderTask = null;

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
        if (cancelled || !canvasRef.current) return;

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
        paintPdfWatermark(ctx, canvas.width, canvas.height, wm.viewerLabel, wm.liveStamp);
        setHasPainted(true);
        onPageRendered?.(pageNum);
      } catch (err) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          // Handled silently on cancelled page flips
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask?.cancel) renderTask.cancel();
    };
  }, [pdfDoc, pageNum, scale, rotation, shouldRender, onPageMetrics, onPageRendered]);

  // Clear offscreen cache cleanly on unmount
  useEffect(() => {
    return () => {
      offscreenPageRef.current = null;
    };
  }, []);

  // Re-stamp live timestamp onto existing canvas bitmap without re-decoding PDF
  useEffect(() => {
    const canvas = canvasRef.current;
    const offscreen = offscreenPageRef.current;
    if (!canvas || !offscreen) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(offscreen, 0, 0);
    paintPdfWatermark(ctx, canvas.width, canvas.height, viewerLabel, liveStamp);
  }, [liveStamp, viewerLabel]);

  return (
    <div
      ref={wrapperRef}
      data-page-number={pageNum}
      data-spread-side={spreadSide || undefined}
      style={{
        position: 'relative',
        background: '#ffffff',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
        borderRadius: '6px',
        overflow: 'hidden',
        flexShrink: 0,
        minHeight: hasPainted ? undefined : `${reservedHeight}px`,
        minWidth: hasPainted ? undefined : `${reservedWidth}px`,
        ...wrapperStyle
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
    </div>
  );
});

export default PdfPageCanvas;
