import React, { useEffect, useRef } from 'react';

/**
 * ============================================================================
 * Function      : ThumbnailItem
 * Module / Part : Page Thumbnail Renderer (ThumbnailSidebar)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx -> ThumbnailSidebar)
 * Description   : Memoized thumbnail button that renders a scaled-down canvas preview
 *                 of a single PDF page and highlights when it matches the active page.
 * Parameters    : {object} props - Component props
 *                 {object} props.pdfDoc - Loaded pdf.js PDFDocumentProxy instance
 *                 {number} props.pageNum - 1-based page number to render in thumbnail form
 *                 {boolean} props.isActive - Whether this thumbnail represents the current page
 *                 {number} props.rotation - Current document rotation in degrees
 *                 {Function} props.onSelect - Callback invoked with pageNum when thumbnail is clicked
 *                 {boolean} props.isLight - Whether light theme styling is active
 * Returns       : {JSX.Element} Interactive thumbnail button with non-draggable canvas and page label
 * Conditions    :
 *   - Condition 1: Exits render effect early if !pdfDoc || !canvasRef.current
 *   - Condition 2: Computes thumbScale normalized to 128px target width guarded by Math.max(1, base.width)
 *   - Condition 3: Cancels active pdf.js render task and skips state/DOM updates when unmounted or cancelled
 * Side Effects  : Draws scaled PDF page onto local canvas element and blocks drag/contextmenu events
 * ============================================================================
 */
const ThumbnailItem = React.memo(function ThumbnailItem({ pdfDoc, pageNum, isActive, rotation, onSelect, isLight }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let task = null;

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled || !canvasRef.current) return;
        const base = page.getViewport({ scale: 1, rotation });
        const thumbScale = 128 / Math.max(1, base.width);
        const vp = page.getViewport({ scale: thumbScale, rotation });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        task = page.render({ canvasContext: ctx, viewport: vp });
        await task.promise;
      } catch {
        // Ignore cancelled thumbnail render
      }
    })();

    return () => {
      cancelled = true;
      if (task?.cancel) task.cancel();
    };
  }, [pdfDoc, pageNum, rotation]);

  return (
    <button
      type="button"
      onClick={() => onSelect(pageNum)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        padding: '8px',
        borderRadius: '10px',
        border: isActive
          ? '2px solid #6366f1'
          : isLight
            ? '1px solid #e2e8f0'
            : '1px solid rgba(148, 163, 184, 0.2)',
        background: isActive
          ? isLight
            ? '#eef2ff'
            : 'rgba(99, 102, 241, 0.18)'
          : 'transparent',
        cursor: 'pointer',
        width: '100%'
      }}
    >
      <canvas
        ref={canvasRef}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          borderRadius: '4px',
          background: '#ffffff',
          boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
          maxWidth: '100%',
          userSelect: 'none'
        }}
      />
      <span
        style={{
          fontSize: '0.72rem',
          fontWeight: isActive ? 700 : 600,
          color: isActive ? '#6366f1' : isLight ? '#475569' : '#cbd5e1'
        }}
      >
        Page {pageNum}
      </span>
    </button>
  );
});

/**
 * ============================================================================
 * Function      : ThumbnailSidebar
 * Module / Part : Page Thumbnails Sidebar (ThumbnailSidebar)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx)
 * Description   : Memoized sidebar list generating a ThumbnailItem preview for every
 *                 page in the opened PDF document to support quick visual navigation.
 * Parameters    : {object} props - Component props
 *                 {object} props.pdfDoc - Loaded pdf.js PDFDocumentProxy instance
 *                 {number} props.numPages - Total number of pages in the PDF document
 *                 {number} props.currentPage - Currently active 1-based page number
 *                 {number} props.rotation - Current rotation angle in degrees
 *                 {Function} props.onSelectPage - Callback invoked with selected page number
 *                 {string} props.theme - Active reader theme ('light' or 'dark')
 * Returns       : {JSX.Element} Vertical stack of ThumbnailItem components
 * Conditions    :
 *   - Condition 1: Derives isLight strictly from theme === 'light'
 *   - Condition 2: Safely handles falsy numPages by falling back to length 0 via numPages || 0
 *   - Condition 3: Marks ThumbnailItem active only when p === currentPage
 * Side Effects  : None (delegates page selection and canvas rendering to ThumbnailItem)
 * ============================================================================
 */
const ThumbnailSidebar = React.memo(function ThumbnailSidebar({ pdfDoc, numPages, currentPage, rotation, onSelectPage, theme }) {
  const isLight = theme === 'light';
  const pages = Array.from({ length: numPages || 0 }, (_, idx) => idx + 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px' }}>
      {pages.map((p) => (
        <ThumbnailItem
          key={p}
          pdfDoc={pdfDoc}
          pageNum={p}
          isActive={p === currentPage}
          rotation={rotation}
          onSelect={onSelectPage}
          isLight={isLight}
        />
      ))}
    </div>
  );
});

export default ThumbnailSidebar;
