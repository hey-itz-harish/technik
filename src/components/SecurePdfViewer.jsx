import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ShieldAlert,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Lock,
  Loader2,
  EyeOff,
  RotateCw,
  RotateCcw,
  PanelLeft,
  Maximize,
  Minimize,
  Info,
  Sun,
  Moon,
  HelpCircle,
  Columns,
  FileText,
  ScrollText,
  Maximize2,
  Minimize2
} from 'lucide-react';
import {
  fetchProtectedStudyMaterialBytesApi,
  requestDocumentViewTokenApi,
  logStudyMaterialSecurityEventApi
} from '../services/api';
import PdfPageCanvas from './pdfReader/PdfPageCanvas';
import ThumbnailSidebar from './pdfReader/ThumbnailSidebar';
import OutlineSidebar from './pdfReader/OutlineSidebar';
import {
  DocumentPropertiesDialog,
  ShortcutsHelpDialog,
  PasswordPromptDialog
} from './pdfReader/ReaderDialogs';
import {
  clampPage,
  clampZoom,
  normalizeRotation,
  computeFitScale,
  sanitizeOutlineItems,
  buildDocumentProps,
  readThemePref,
  writeThemePref,
  INITIAL_DETERRENCE_STATE,
  reduceDeterrenceState,
  getVisiblePagesForMode,
  stepReaderPage,
  canStepReaderPage
} from './pdfReader/pdfReaderUtils';

// Configure bundled pdf.js worker without CDN dependencies
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

let sharedPdfWorker = null;
/**
 * ============================================================================
 * Function      : warmPdfEngine
 * Module / Part : SecurePdfViewer / PDF.js Worker Bootstrapper
 * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
 * Description   : Lazily initializes and caches a singleton pdfjsLib.PDFWorker instance so protected PDFs parse off the main thread without CDN dependencies.
 * Parameters    : None (reads module-level sharedPdfWorker reference and global window check)
 * Returns       : PDFWorker | null — the active shared pdfjsLib.PDFWorker instance, or null in non-browser/SSR environments
 * Conditions    :
 *   - Condition 1: Returns null immediately when typeof window === 'undefined' (SSR/non-DOM guard).
 *   - Condition 2: Instantiates a new PDFWorker('technik-pdf-worker') only if sharedPdfWorker is null or already destroyed.
 *   - Condition 3: Reuses the existing healthy worker across repeated document opens to avoid worker startup overhead.
 * Side Effects  : Allocates/caches module-scoped Web Worker (sharedPdfWorker) via pdfjsLib.PDFWorker.
 * ============================================================================
 */
export function warmPdfEngine() {
  if (typeof window === 'undefined') return null;
  if (!sharedPdfWorker || sharedPdfWorker.destroyed) {
    sharedPdfWorker = new pdfjsLib.PDFWorker({ name: 'technik-pdf-worker', verbosity: 0 });
  }
  return sharedPdfWorker;
}

/**
 * ============================================================================
 * Function      : formatBytesShort
 * Module / Part : SecurePdfViewer / Formatting Helper
 * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
 * Description   : Formats raw byte counts into human-readable KB or MB strings for the streaming download progress indicator.
 * Parameters    : bytes (number) — total or loaded byte count from the protected PDF stream
 * Returns       : string — formatted size label (e.g., '0 KB', '256 KB', or '2.4 MB')
 * Conditions    :
 *   - Condition 1: Returns '0 KB' if bytes is falsy or <= 0.
 *   - Condition 2: Formats values >= 1 MB (1024 * 1024 bytes) in megabytes with 1 decimal place.
 *   - Condition 3: Formats smaller positive values in rounded kilobytes with a minimum floor of '1 KB'.
 * Side Effects  : None (pure formatting helper).
 * ============================================================================
 */
function formatBytesShort(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * ============================================================================
 * Function      : SecurePdfViewer
 * Module / Part : SecurePdfViewer / Protected Canvas PDF Reader Component
 * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx), SecurePdfReaderModal.jsx
 * Description   : Renders protected PDFs via short-lived (60s) view tokens onto canvas pixels only (no TextLayer/AnnotationLayer), burns the viewer's identity watermark onto every page, and enforces capture deterrence overlays (blur on focus loss, visibility hidden, PrintScreen, and screen-share blocking). Note: Web pages cannot prevent OS-level screenshots, screen recording, or phone cameras; these controls act as capture deterrence alongside canvas watermarking for traceability.
 * Parameters    : { documentId, viewerLabel = 'Authorized Viewer', title = 'Protected Document', subtitle = '', forAdmin = false, onClose }
 * Returns       : JSX.Element — fixed full-viewport protected PDF reader UI with toolbar, sidebar, canvas viewport, overlays, and dialogs
 * Conditions    :
 *   - Condition 1: Requires documentId to fetch a 60s view token and stream PDF bytes; displays an error alert if missing or access is denied.
 *   - Condition 2: Uses forAdmin flag to route token/byte requests to admin or school endpoints and falls back to watermarkMeta or 'Authorized Viewer' for watermarking.
 *   - Condition 3: Obscures viewport and logs security events via logStudyMaterialSecurityEventApi on PrintScreen, capture shortcuts, window blur, hidden visibility, or getDisplayMedia calls.
 * Side Effects  : Fetches view tokens and PDF bytes, renews view token every 45s, runs 4s liveStamp clock, persists theme in localStorage, overrides window.print & navigator.mediaDevices.getDisplayMedia, binds global keyboard/focus/fullscreen listeners, and destroys pdf.js documents on unmount.
 * ============================================================================
 */
export default function SecurePdfViewer({
  documentId,
  viewerLabel = 'Authorized Viewer',
  title = 'Protected Document',
  subtitle = '',
  forAdmin = false,
  onClose
}) {
  const rootRef = useRef(null);
  const viewportRef = useRef(null);
  const watermarkLayerRef = useRef(null);
  const passwordCallbackRef = useRef(null);
  const pdfDocRef = useRef(null);
  const abortControllerRef = useRef(null);
  const printScreenTimerRef = useRef(null);
  const pageTurnTimerRef = useRef(null);
  const hasAutoFittedRef = useRef(false);
  const manualZoomRef = useRef(false);
  const manualFsToggleRef = useRef(false);
  const wasFullscreenRef = useRef(false);
  const closingRef = useRef(false);
  const touchStateRef = useRef({ pinchDist: null, startScale: 1.0, swipeX: null, swipeY: null });

  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [scale, setScale] = useState(0.95);
  const [rotation, setRotation] = useState(0);
  const [viewMode, setViewMode] = useState('spread'); // 'single' | 'continuous' | 'spread'
  const [pageTurn, setPageTurn] = useState({ id: 0, dir: 'next', active: false });

  const [loading, setLoading] = useState(() => Boolean(documentId));
  const [loadingStage, setLoadingStage] = useState('token'); // 'token' | 'streaming' | 'initializing' | 'rendering' | 'ready'
  const [loadProgress, setLoadProgress] = useState({ loaded: 0, total: 0, percent: null });
  const [firstPageReady, setFirstPageReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [passwordModal, setPasswordModal] = useState({ open: false, errorText: '' });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState('thumbnails');
  const [outlineItems, setOutlineItems] = useState([]);

  const [theme, setTheme] = useState(() => readThemePref(typeof window !== 'undefined' ? window.localStorage : null));
  const [showPropsDialog, setShowPropsDialog] = useState(false);
  const [docProps, setDocProps] = useState(buildDocumentProps(null, 0));
  const [showHelpDialog, setShowHelpDialog] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [pageMetricsMap, setPageMetricsMap] = useState({});

  const [deterrence, setDeterrence] = useState(INITIAL_DETERRENCE_STATE);
  const [watermarkMeta, setWatermarkMeta] = useState('');
  const [liveStamp, setLiveStamp] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  const isLight = theme === 'light';
  const resolvedWatermarkLabel = String(viewerLabel || watermarkMeta || 'Authorized Viewer').trim();

  // Periodic live timestamp redraw so cropped captures retain timestamp metadata
  useEffect(() => {
    const id = setInterval(() => {
      setLiveStamp(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 4000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    writeThemePref(typeof window !== 'undefined' ? window.localStorage : null, theme);
  }, [theme]);

  /**
   * ============================================================================
   * Function      : loadPdfFromBytes
   * Module / Part : SecurePdfViewer / PDF Byte Loader Callback
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Destroys any prior pdf.js document instance, initializes a new pdfjsLib.getDocument task from raw PDF bytes with script evaluation disabled, wires password prompts, and stores document state.
   * Parameters    : byteSource (ArrayBuffer | Uint8Array), isCancelled (() => boolean) — cancellation predicate checked after async PDF load
   * Returns       : Promise<PDFDocumentProxy | null> — loaded pdf.js document proxy or null if cancelled/errored
   * Conditions    :
   *   - Condition 1: Destroys existing pdfDocRef.current before parsing new bytes and normalizes byteSource into a Uint8Array.
   *   - Condition 2: Triggers passwordModal with an incorrect-password message when loadedTask.onPassword fires with PasswordResponses.INCORRECT_PASSWORD.
   *   - Condition 3: Aborts cleanly and destroys doc if isCancelled() is true; maps InvalidPDFException to a corrupt-PDF message in errorMsg.
   * Side Effects  : Mutates pdfDocRef, resets loading/error/password/outline/page states, and invokes warmPdfEngine().
   * ============================================================================
   */
  const loadPdfFromBytes = useCallback(async (byteSource, isCancelled = () => false) => {
    setLoading(true);
    setLoadingStage('initializing');
    setFirstPageReady(false);
    setErrorMsg('');
    setPasswordModal({ open: false, errorText: '' });
    setOutlineItems([]);

    try {
      if (pdfDocRef.current?.destroy) {
        await pdfDocRef.current.destroy().catch(() => {});
        pdfDocRef.current = null;
      }
      const worker = warmPdfEngine();
      const rawBytes = byteSource instanceof Uint8Array ? byteSource : new Uint8Array(byteSource);
      const loadedTask = pdfjsLib.getDocument({
        data: rawBytes,
        worker: worker || undefined,
        isEvalSupported: false,
        verbosity: 0
      });

      loadedTask.onPassword = (updatePassword, reason) => {
        passwordCallbackRef.current = updatePassword;
        setLoading(false);
        setPasswordModal({
          open: true,
          errorText: reason === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD ? 'Incorrect PDF password. Please try again.' : ''
        });
      };

      const doc = await loadedTask.promise;
      if (isCancelled()) {
        doc.destroy?.().catch(() => {});
        return null;
      }
      pdfDocRef.current = doc;
      setPdfDoc(doc);
      setNumPages(doc.numPages);
      setPageNum(1);
      setPageInput('1');
      setLoadingStage('rendering');
      return doc;
    } catch (err) {
      if (isCancelled()) return null;
      setLoading(false);
      setLoadingStage('ready');
      setPasswordModal({ open: false, errorText: '' });
      setErrorMsg(
        err?.name === 'InvalidPDFException'
          ? 'Corrupt or invalid PDF document. Unable to render.'
          : err?.message || 'Unable to load PDF document cleanly.'
      );
      return null;
    }
  }, []);

  // Step 2b: Obtain short-lived (60s) view-token, then fetch /documents/:id/file?t=<token>
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    if (!documentId) {
      setLoading(false);
      setLoadingStage('ready');
      setErrorMsg('No protected document selected.');
      return () => {
        active = false;
        controller.abort();
      };
    }

    warmPdfEngine();
    hasAutoFittedRef.current = false;
    manualZoomRef.current = false;
    setLoading(true);
    setLoadingStage('token');
    setLoadProgress({ loaded: 0, total: 0, percent: null });
    setFirstPageReady(false);
    setErrorMsg('');

    requestDocumentViewTokenApi(documentId, { signal: controller.signal, forAdmin })
      .then((tokenRes) => {
        if (!active) return null;
        if (!tokenRes?.token) {
          throw new Error('Document access denied.');
        }
        setLoadingStage('streaming');
        return fetchProtectedStudyMaterialBytesApi(documentId, {
          signal: controller.signal,
          forAdmin,
          preFetchedToken: tokenRes.token,
          onProgress: (prog) => {
            if (!active) return;
            setLoadProgress(prog);
          }
        });
      })
      .then((res) => {
        if (!active || !res) return;
        setWatermarkMeta(res.watermarkHeader || '');
        loadPdfFromBytes(res.buffer, () => !active);
      })
      .catch((err) => {
        if (!active || err?.name === 'AbortError') return;
        setLoading(false);
        setLoadingStage('ready');
        setPdfDoc(null);
        setErrorMsg(err?.message || 'Document access denied.');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [documentId, forAdmin, loadPdfFromBytes, retryCount]);

  // Reading Session Persistence:
  // Once the protected PDF bytes are verified via the short-lived view token and
  // loaded into pdfDoc, do NOT expire or destroy the open reader on background timers
  // until the user closes the reader.

  // Extract metadata and outline after Page 1 renders
  useEffect(() => {
    if (!pdfDoc || !firstPageReady) return;
    let active = true;
    Promise.allSettled([pdfDoc.getMetadata(), pdfDoc.getOutline()]).then(([metaRes, outlineRes]) => {
      if (!active) return;
      const metaObj = metaRes.status === 'fulfilled' ? metaRes.value : null;
      setDocProps(buildDocumentProps(metaObj, pdfDoc.numPages));
      if (outlineRes.status === 'fulfilled') {
        setOutlineItems(sanitizeOutlineItems(outlineRes.value));
      }
    });
    return () => {
      active = false;
    };
  }, [pdfDoc, firstPageReady]);

  // Cleanup pdf.js doc on unmount
  useEffect(() => {
    return () => {
      if (printScreenTimerRef.current) {
        clearTimeout(printScreenTimerRef.current);
      }
      if (pageTurnTimerRef.current) {
        clearTimeout(pageTurnTimerRef.current);
      }
      const activeDoc = pdfDocRef.current;
      if (activeDoc?.destroy) {
        activeDoc.destroy().catch(() => {});
        pdfDocRef.current = null;
      }
    };
  }, []);

  /**
   * ============================================================================
   * Function      : handleCloseReader
   * Module / Part : SecurePdfViewer / Reader Close Handler
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Idempotently closes the secure PDF viewer, aborting any in-flight token/stream request, exiting fullscreen if active, and invoking the parent onClose callback.
   * Parameters    : None (reads closingRef, abortControllerRef, and onClose prop)
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Guards against duplicate execution using closingRef.current so fullscreen exit and Escape do not double-close.
   *   - Condition 2: Calls document.exitFullscreen() only when document.fullscreenElement is currently active.
   *   - Condition 3: Invokes onClose() only when provided by the parent component.
   * Side Effects  : Sets closingRef.current = true, aborts abortControllerRef.current, exits browser fullscreen, and calls onClose.
   * ============================================================================
   */
  const handleCloseReader = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    abortControllerRef.current?.abort();
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    if (onClose) onClose();
  }, [onClose]);

  /**
   * ============================================================================
   * Function      : handleVisiblePage
   * Module / Part : SecurePdfViewer / Continuous Scroll Page Sync Handler
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Synchronizes the active page number and toolbar page input when a page enters visibility in continuous scroll mode.
   * Parameters    : visiblePg (number) — 1-based page index reported by PdfPageCanvas intersection logic
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Passed to PdfPageCanvas only when viewMode === 'continuous'.
   *   - Condition 2: Updates both numeric pageNum and stringified pageInput together to keep toolbar display consistent.
   *   - Condition 3: Preserves a stable function reference via empty dependency array in useCallback.
   * Side Effects  : Updates React state (pageNum, pageInput).
   * ============================================================================
   */
  const handleVisiblePage = useCallback((visiblePg) => {
    setPageNum(visiblePg);
    setPageInput(String(visiblePg));
  }, []);

  /**
   * ============================================================================
   * Function      : goToPage
   * Module / Part : SecurePdfViewer / Page Navigation Helper
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Navigates to a target PDF page by clamping it within valid document bounds, updating page state, and scrolling smoothly to the page element in continuous mode.
   * Parameters    : target (number | string) — requested 1-based page number from buttons, input, swipe, keyboard, or outline
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Clamps target between 1 and (numPages || 1) using clampPage.
   *   - Condition 2: Smooth-scrolls to [data-page-number="<clamped>"] only when viewMode === 'continuous' and viewportRef.current exists.
   *   - Condition 3: Safely skips DOM scrolling when the target page element is not yet mounted or in single/spread mode.
   * Side Effects  : Updates pageNum and pageInput states; may trigger smooth DOM scrolling on viewportRef.
   * ============================================================================
   */
  const goToPage = useCallback(
    (target) => {
      const total = numPages || 1;
      const clamped = clampPage(target, total);
      const oldVisible = getVisiblePagesForMode(pageNum, total, viewMode);
      const nextVisible = getVisiblePagesForMode(clamped, total, viewMode);
      const oldAnchor = oldVisible[0] ?? pageNum;
      const nextAnchor = nextVisible[0] ?? clamped;

      if ((viewMode === 'spread' || viewMode === 'single') && firstPageReady && nextAnchor !== oldAnchor) {
        if (pageTurnTimerRef.current) {
          clearTimeout(pageTurnTimerRef.current);
        }
        const dir = nextAnchor > oldAnchor ? 'next' : 'prev';
        setPageTurn((prev) => ({ id: prev.id + 1, dir, active: true }));
        pageTurnTimerRef.current = setTimeout(() => {
          setPageTurn((prev) => ({ ...prev, active: false }));
          pageTurnTimerRef.current = null;
        }, 560);
      }

      setPageNum(clamped);
      setPageInput(String(clamped));
      if (viewMode === 'continuous' && viewportRef.current) {
        const pageEl = viewportRef.current.querySelector(`[data-page-number="${clamped}"]`);
        if (pageEl?.scrollIntoView) {
          pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    },
    [numPages, pageNum, viewMode, firstPageReady]
  );

  /**
   * ============================================================================
   * Function      : handleOutlineNavigate
   * Module / Part : SecurePdfViewer / Document Outline Navigation Handler
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Resolves a clicked PDF bookmark/outline destination reference via pdf.js and jumps the reader to the corresponding 1-based page.
   * Parameters    : item ({ dest?: string | Array }) — sanitized outline entry selected in OutlineSidebar
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Returns early if pdfDoc is null or item?.dest is missing.
   *   - Condition 2: Resolves named string destinations with pdfDoc.getDestination before looking up page index if dest is a valid array.
   *   - Condition 3: Swallows unresolvable outline destination errors silently to prevent UI crashes.
   * Side Effects  : Queries pdfDoc metadata/page index asynchronously and invokes goToPage(idx + 1).
   * ============================================================================
   */
  const handleOutlineNavigate = useCallback(
    async (item) => {
      if (!pdfDoc || !item?.dest) return;
      try {
        const dest = typeof item.dest === 'string' ? await pdfDoc.getDestination(item.dest) : item.dest;
        if (Array.isArray(dest) && dest[0]) {
          const idx = await pdfDoc.getPageIndex(dest[0]);
          goToPage(idx + 1);
        }
      } catch {
        // Ignore unresolvable outline links
      }
    },
    [pdfDoc, goToPage]
  );

  /**
   * ============================================================================
   * Function      : applyFitMode
   * Module / Part : SecurePdfViewer / Viewport Fit-Scale Calculator
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Computes and applies a zoom scale factor that fits the current page to either viewport width or full viewport page bounds.
   * Parameters    : mode ('fit-width' | 'fit-page') — target fit mode triggered from toolbar buttons
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Returns early if viewportRef.current is not mounted.
   *   - Condition 2: Uses measured pageMetricsMap[pageNum] or pageMetricsMap[1], falling back to US Letter defaults (612x792).
   *   - Condition 3: Delegates aspect and padding calculations to computeFitScale before updating scale state.
   * Side Effects  : Reads viewportRef client dimensions and updates scale state.
   * ============================================================================
   */
  const applyFitMode = useCallback(
    (mode) => {
      const vpEl = viewportRef.current;
      if (!vpEl) return;
      manualZoomRef.current = true;
      const metrics = pageMetricsMap[pageNum] || pageMetricsMap[1] || { width: 612, height: 792 };
      const spreadMultiplier = viewMode === 'spread' && numPages > 1 ? 2 : 1;
      const nextScale = computeFitScale(
        mode,
        metrics.width * spreadMultiplier + (spreadMultiplier > 1 ? 12 : 0),
        metrics.height,
        vpEl.clientWidth,
        vpEl.clientHeight
      );
      setScale(nextScale);
    },
    [pageMetricsMap, pageNum, viewMode, numPages]
  );

  /**
   * ============================================================================
   * Function      : handlePageMetrics
   * Module / Part : SecurePdfViewer / Page Dimensions Cache Callback
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Caches each rendered page's intrinsic width and height in pageMetricsMap while avoiding redundant state updates when dimensions are unchanged.
   * Parameters    : p (number) — 1-based page number; m ({ width: number, height: number }) — unscaled page dimensions
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Checks whether prev[p]?.width === m.width && prev[p]?.height === m.height before updating.
   *   - Condition 2: Returns the previous map reference untouched when dimensions match to prevent unnecessary re-renders.
   *   - Condition 3: Auto-fits two-page spread scale once on initial load when viewMode === 'spread' and user has not zoomed manually.
   * Side Effects  : Conditionally updates pageMetricsMap and initial spread scale state.
   * ============================================================================
   */
  const handlePageMetrics = useCallback(
    (p, m) => {
      setPageMetricsMap((prev) =>
        prev[p]?.width === m.width && prev[p]?.height === m.height ? prev : { ...prev, [p]: m }
      );
      if (
        p === 1 &&
        viewMode === 'spread' &&
        !hasAutoFittedRef.current &&
        !manualZoomRef.current &&
        viewportRef.current
      ) {
        hasAutoFittedRef.current = true;
        const vpEl = viewportRef.current;
        const spreadMultiplier = numPages > 1 ? 2 : 1;
        const fitBoth = computeFitScale(
          'fit-page',
          m.width * spreadMultiplier + (spreadMultiplier > 1 ? 12 : 0),
          m.height,
          vpEl.clientWidth,
          vpEl.clientHeight
        );
        setScale(clampZoom(Math.min(1.08, Math.max(0.5, fitBoth))));
      }
    },
    [viewMode, numPages]
  );

  /**
   * ============================================================================
   * Function      : handlePageRendered
   * Module / Part : SecurePdfViewer / Page Render Completion Handler
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Marks the initial PDF page as ready and clears the loading overlay once Page 1 (or the first rendered page) finishes painting to canvas.
   * Parameters    : renderedPg (number) — 1-based page number reported as rendered by PdfPageCanvas
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Triggers ready state transition only when renderedPg === 1 or !firstPageReady.
   *   - Condition 2: Clears loading flag and sets loadingStage to 'ready' to reveal the canvas viewport.
   *   - Condition 3: No-ops on subsequent page renders once firstPageReady is already true.
   * Side Effects  : Updates firstPageReady, loading, and loadingStage React states.
   * ============================================================================
   */
  const handlePageRendered = useCallback(
    (renderedPg) => {
      if (renderedPg === 1 || !firstPageReady) {
        setFirstPageReady(true);
        setLoading(false);
        setLoadingStage('ready');
      }
    },
    [firstPageReady]
  );

  // Step 2d & 2e: Capture Deterrence + Accessible Keyboard Navigation
  useEffect(() => {
    const origPrint = window.print;
    window.print = () => {};

    /**
     * ============================================================================
     * Function      : onKeyDown
     * Module / Part : SecurePdfViewer / Capture Deterrence & Keyboard Navigation Listener
     * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
     * Description   : Intercepts PrintScreen, DevTools/Print/Save/Capture shortcuts, Escape dialog/reader closing, and accessible page/scroll arrow navigation keys.
     * Parameters    : e (KeyboardEvent) — global capture-phase keydown event from window
     * Returns       : void
     * Conditions    :
     *   - Condition 1: On PrintScreen, prevents default, obscures viewport immediately, clears clipboard, and logs a PRINTSCREEN security event.
     *   - Condition 2: Blocks F12, Ctrl/Cmd+P/S/U, and Ctrl/Cmd+Shift+I/J/S/3/4/5, logging CAPTURE_SHORTCUT; closes dialogs or reader on Escape.
     *   - Condition 3: Ignores Arrow/Page navigation keys when focus is inside an input or textarea; handles continuous scroll vs spread/single paging.
     * Side Effects  : Modifies deterrence state, clears printScreenTimerRef, writes to navigator.clipboard, logs security events, scrolls viewportRef, or closes dialogs/reader.
     * ============================================================================
     */
    const onKeyDown = (e) => {
      const k = (e.key || '').toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;

      // PrintScreen deterrence: obscure immediately + overwrite clipboard
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        e.stopPropagation();
        if (printScreenTimerRef.current) {
          clearTimeout(printScreenTimerRef.current);
          printScreenTimerRef.current = null;
        }
        setDeterrence((prev) => reduceDeterrenceState(prev, { type: 'PRINTSCREEN_DOWN' }));
        try {
          navigator.clipboard?.writeText(' ').catch(() => {});
        } catch {
          // ignore clipboard errors
        }
        if (documentId) {
          logStudyMaterialSecurityEventApi(documentId, 'PRINTSCREEN', 'PrintScreen pressed');
        }
        return;
      }

      // Block Print, Save, Save As, View Source, DevTools shortcuts
      if (
        e.key === 'F12' ||
        (ctrl && (k === 'p' || k === 's' || k === 'u')) ||
        (ctrl && e.shiftKey && (k === 'i' || k === 'j' || k === 's' || k === '3' || k === '4' || k === '5')) ||
        (e.metaKey && e.shiftKey && (k === 's' || k === '3' || k === '4' || k === '5'))
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (documentId) {
          logStudyMaterialSecurityEventApi(documentId, 'CAPTURE_SHORTCUT', `Blocked shortcut ${e.key}`);
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (showHelpDialog) {
          setShowHelpDialog(false);
        } else if (showPropsDialog) {
          setShowPropsDialog(false);
        } else {
          handleCloseReader();
        }
        return;
      }

      // Allow typing inside page input or password input
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') {
        return;
      }

      // Accessible keyboard navigation (Arrow keys + PageUp / PageDown)
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        if (canStepReaderPage(pageNum, numPages, viewMode, 1)) {
          goToPage(stepReaderPage(pageNum, numPages, viewMode, 1));
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        if (canStepReaderPage(pageNum, numPages, viewMode, -1)) {
          goToPage(stepReaderPage(pageNum, numPages, viewMode, -1));
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (viewMode === 'continuous' && viewportRef.current) {
          viewportRef.current.scrollBy({ top: 120, behavior: 'smooth' });
        } else if (canStepReaderPage(pageNum, numPages, viewMode, 1)) {
          goToPage(stepReaderPage(pageNum, numPages, viewMode, 1));
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (viewMode === 'continuous' && viewportRef.current) {
          viewportRef.current.scrollBy({ top: -120, behavior: 'smooth' });
        } else if (canStepReaderPage(pageNum, numPages, viewMode, -1)) {
          goToPage(stepReaderPage(pageNum, numPages, viewMode, -1));
        }
      }
    };

    /**
     * ============================================================================
     * Function      : onKeyUp
     * Module / Part : SecurePdfViewer / Key Release Deterrence Handler
     * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
     * Description   : Reinforces PrintScreen deterrence on key release by clearing clipboard contents and keeping the obscured overlay active for a 2-second cooldown.
     * Parameters    : e (KeyboardEvent) — global capture-phase keyup event from window
     * Returns       : void
     * Conditions    :
     *   - Condition 1: On PrintScreen keyup, overwrites clipboard and resets any active printScreenTimerRef before starting a 2000ms timer.
     *   - Condition 2: Dispatches PRINTSCREEN_RELEASE_EXPIRE after 2 seconds to allow deterrence state cleanup.
     *   - Condition 3: For all other keys, dispatches KEYUP_NON_RELEASE so generic keyup events alone never clear the obscured overlay.
     * Side Effects  : Writes space to navigator.clipboard, schedules 2000ms timeout in printScreenTimerRef, and dispatches deterrence reducer updates.
     * ============================================================================
     */
    const onKeyUp = (e) => {
      if (e.key === 'PrintScreen') {
        try {
          navigator.clipboard?.writeText(' ').catch(() => {});
        } catch {
          // ignore
        }
        if (printScreenTimerRef.current) {
          clearTimeout(printScreenTimerRef.current);
        }
        // Keep overlay visible for 2 seconds after PrintScreen keyup
        printScreenTimerRef.current = setTimeout(() => {
          setDeterrence((prev) => reduceDeterrenceState(prev, { type: 'PRINTSCREEN_RELEASE_EXPIRE' }));
          printScreenTimerRef.current = null;
        }, 2000);
        return;
      }
      // Generic keyup alone never clears the obscured overlay
      setDeterrence((prev) => reduceDeterrenceState(prev, { type: 'KEYUP_NON_RELEASE' }));
    };

    /**
     * ============================================================================
     * Function      : onBlur
     * Module / Part : SecurePdfViewer / Window Blur Deterrence Handler
     * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
     * Description   : Obscures the protected PDF canvas immediately when the browser window loses focus and logs a window-unfocus security event.
     * Parameters    : None (reads documentId from closure)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Dispatches WINDOW_BLUR to reduceDeterrenceState unconditionally on window blur.
     *   - Condition 2: Sends a WINDOW_UNFOCUS audit event via logStudyMaterialSecurityEventApi only if documentId is truthy.
     *   - Condition 3: Relies on onFocus handler to restore visibility when the user returns to the window.
     * Side Effects  : Updates deterrence state and performs an async security audit API call.
     * ============================================================================
     */
    const onBlur = () => {
      setDeterrence((prev) => reduceDeterrenceState(prev, { type: 'WINDOW_BLUR' }));
      if (documentId) {
        logStudyMaterialSecurityEventApi(documentId, 'WINDOW_UNFOCUS', 'Window lost focus');
      }
    };

    /**
     * ============================================================================
     * Function      : onFocus
     * Module / Part : SecurePdfViewer / Window Focus Restoration Handler
     * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
     * Description   : Dispatches a WINDOW_FOCUS action to clear focus-loss obscuring when the browser window regains focus while visible.
     * Parameters    : None (reads document.visibilityState)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Checks document.visibilityState !== 'hidden' before dispatching WINDOW_FOCUS.
     *   - Condition 2: Keeps content obscured if the tab/document itself remains hidden.
     *   - Condition 3: Lets reduceDeterrenceState preserve other active locks (such as PrintScreen hold or displayMedia block).
     * Side Effects  : Updates deterrence React state via reduceDeterrenceState.
     * ============================================================================
     */
    const onFocus = () => {
      if (document.visibilityState !== 'hidden') {
        setDeterrence((prev) => reduceDeterrenceState(prev, { type: 'WINDOW_FOCUS' }));
      }
    };

    /**
     * ============================================================================
     * Function      : onVisibility
     * Module / Part : SecurePdfViewer / Document Visibility Deterrence Handler
     * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
     * Description   : Tracks browser tab/window visibility changes and updates the deterrence overlay state whenever the document becomes hidden or visible.
     * Parameters    : None (reads document.visibilityState)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Evaluates hidden as document.visibilityState === 'hidden'.
     *   - Condition 2: Dispatches VISIBILITY_CHANGE with the boolean hidden flag to reduceDeterrenceState.
     *   - Condition 3: Automatically blurs/obscures PDF pages when switching tabs or minimizing the browser.
     * Side Effects  : Updates deterrence React state.
     * ============================================================================
     */
    const onVisibility = () => {
      setDeterrence((prev) =>
        reduceDeterrenceState(prev, {
          type: 'VISIBILITY_CHANGE',
          hidden: document.visibilityState === 'hidden'
        })
      );
    };

    /**
     * ============================================================================
     * Function      : onFsChange
     * Module / Part : SecurePdfViewer / Fullscreen Exit Close Guard
     * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
     * Description   : Syncs fullscreen state and closes the secure reader if the user exits fullscreen unexpectedly via browser controls rather than the toolbar toggle.
     * Parameters    : None (reads document.fullscreenElement and refs wasFullscreenRef, manualFsToggleRef, closingRef)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Records wasFullscreenRef.current = true when entering fullscreen (nowFs is truthy).
     *   - Condition 2: Closes the viewer via onClose() when exiting fullscreen if wasFullscreenRef was true and neither manualFsToggleRef nor closingRef is set.
     *   - Condition 3: Always resets manualFsToggleRef.current = false after processing the fullscreenchange event.
     * Side Effects  : Updates isFullscreen state, mutates wasFullscreenRef/manualFsToggleRef/closingRef, and may invoke onClose().
     * ============================================================================
     */
    const onFsChange = () => {
      const nowFs = Boolean(document.fullscreenElement);
      setIsFullscreen(nowFs);
      if (nowFs) {
        wasFullscreenRef.current = true;
      } else if (wasFullscreenRef.current && !manualFsToggleRef.current && !closingRef.current) {
        closingRef.current = true;
        if (onClose) onClose();
      }
      manualFsToggleRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFsChange);

    const md = navigator.mediaDevices;
    const origGetDisplayMedia = md?.getDisplayMedia ? md.getDisplayMedia.bind(md) : null;
    if (md && origGetDisplayMedia) {
      md.getDisplayMedia = async () => {
        setDeterrence((prev) => reduceDeterrenceState(prev, { type: 'GET_DISPLAY_MEDIA_BLOCKED' }));
        if (documentId) {
          logStudyMaterialSecurityEventApi(documentId, 'SCREEN_SHARE_API', 'getDisplayMedia blocked');
        }
        throw new DOMException('Screen capture disabled during secure PDF reading.', 'NotAllowedError');
      };
    }

    return () => {
      window.print = origPrint;
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFsChange);
      if (md && origGetDisplayMedia) {
        md.getDisplayMedia = origGetDisplayMedia;
      }
    };
  }, [documentId, handleCloseReader, onClose, pageNum, viewMode, goToPage, showHelpDialog, showPropsDialog]);

  /**
   * ============================================================================
   * Function      : handleWheelZoom
   * Module / Part : SecurePdfViewer / Ctrl+Wheel Zoom Handler
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Handles trackpad pinch or Ctrl/Cmd+scroll wheel gestures over the PDF viewport to zoom in or out smoothly without zooming the host page.
   * Parameters    : e (WheelEvent) — React wheel event from the viewport container
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Activates only when e.ctrlKey || e.metaKey is pressed; normal wheel events scroll normally.
   *   - Condition 2: Prevents browser native page zoom via e.preventDefault().
   *   - Condition 3: Adjusts scale by +/-0.12 based on deltaY direction and clamps bounds via clampZoom.
   * Side Effects  : Prevents default wheel event and updates scale state.
   * ============================================================================
   */
  const handleWheelZoom = useCallback((e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      manualZoomRef.current = true;
      setScale((s) => clampZoom(s + (e.deltaY < 0 ? 0.12 : -0.12)));
    }
  }, []);

  /**
   * ============================================================================
   * Function      : handleTouchStart
   * Module / Part : SecurePdfViewer / Touch Gesture Start Handler
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Captures initial two-finger pinch distance or single-finger touch coordinates to support mobile pinch-zoom and horizontal page swipes.
   * Parameters    : e (TouchEvent) — React touchstart event from the viewport container
   * Returns       : void
   * Conditions    :
   *   - Condition 1: When 2 touches are present, computes Euclidean distance and snapshots current scale in touchStateRef.
   *   - Condition 2: When 1 touch is present, records swipeX and swipeY coordinates for swipe detection on touchend.
   *   - Condition 3: Ignores touch counts other than 1 or 2.
   * Side Effects  : Mutates touchStateRef.current.
   * ============================================================================
   */
  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      touchStateRef.current.pinchDist = Math.hypot(dx, dy);
      touchStateRef.current.startScale = scale;
    } else if (e.touches.length === 1) {
      touchStateRef.current.swipeX = e.touches[0].clientX;
      touchStateRef.current.swipeY = e.touches[0].clientY;
    }
  };

  /**
   * ============================================================================
   * Function      : handleTouchMove
   * Module / Part : SecurePdfViewer / Touch Pinch-Zoom Handler
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Updates the PDF zoom scale proportionally during a two-finger pinch gesture on touch devices.
   * Parameters    : e (TouchEvent) — React touchmove event from the viewport container
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Executes only when e.touches.length === 2 and touchStateRef.current.pinchDist is initialized.
   *   - Condition 2: Computes scale ratio relative to initial pinchDist and startScale.
   *   - Condition 3: Clamps the resulting zoom scale within valid limits using clampZoom.
   * Side Effects  : Updates scale React state.
   * ============================================================================
   */
  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && touchStateRef.current.pinchDist) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const ratio = Math.hypot(dx, dy) / touchStateRef.current.pinchDist;
      manualZoomRef.current = true;
      setScale(clampZoom(touchStateRef.current.startScale * ratio));
    }
  };

  /**
   * ============================================================================
   * Function      : handleTouchEnd
   * Module / Part : SecurePdfViewer / Touch Gesture End & Swipe Paging Handler
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Resets pinch state when fewer than two touches remain and navigates to the next/previous page on horizontal single-finger swipes in non-continuous modes.
   * Parameters    : e (TouchEvent) — React touchend event from the viewport container
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Clears pinchDist when fewer than 2 active touches remain.
   *   - Condition 2: Evaluates swipe only when changedTouches.length === 1, swipeX !== null, and viewMode !== 'continuous'.
   *   - Condition 3: Navigates +/-1 page only if horizontal delta exceeds 65px and dominates vertical delta by >1.4x; resets swipe coordinates afterward.
   * Side Effects  : Mutates touchStateRef.current and may invoke goToPage.
   * ============================================================================
   */
  const handleTouchEnd = (e) => {
    if (touchStateRef.current.pinchDist && e.touches.length < 2) {
      touchStateRef.current.pinchDist = null;
    }
    if (e.changedTouches.length === 1 && touchStateRef.current.swipeX !== null && viewMode !== 'continuous') {
      const dx = e.changedTouches[0].clientX - touchStateRef.current.swipeX;
      const dy = e.changedTouches[0].clientY - touchStateRef.current.swipeY;
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        const dir = dx < 0 ? 1 : -1;
        if (canStepReaderPage(pageNum, numPages, viewMode, dir)) {
          goToPage(stepReaderPage(pageNum, numPages, viewMode, dir));
        }
      }
      touchStateRef.current.swipeX = null;
      touchStateRef.current.swipeY = null;
    }
  };

  /**
   * ============================================================================
   * Function      : toggleFullscreen
   * Module / Part : SecurePdfViewer / Presentation Fullscreen Toggle Handler
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Requests or exits browser fullscreen mode on the secure viewer root element while flagging manual toggles so fullscreenchange does not close the reader.
   * Parameters    : None (reads rootRef.current and document.fullscreenElement)
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Returns early if rootRef.current is not mounted.
   *   - Condition 2: Marks manualFsToggleRef.current = true before invoking requestFullscreen() or document.exitFullscreen().
   *   - Condition 3: Falls back gracefully in promise catch handlers by resetting manualFsToggleRef and updating isFullscreen state.
   * Side Effects  : Triggers browser Fullscreen API transitions, mutates manualFsToggleRef, and may update isFullscreen state.
   * ============================================================================
   */
  const toggleFullscreen = () => {
    if (!rootRef.current) return;
    manualFsToggleRef.current = true;
    if (!document.fullscreenElement) {
      rootRef.current.requestFullscreen?.().catch(() => {
        manualFsToggleRef.current = false;
        setIsFullscreen(true);
      });
    } else {
      document.exitFullscreen?.().catch(() => {
        manualFsToggleRef.current = false;
        setIsFullscreen(false);
      });
    }
  };

  /**
   * ============================================================================
   * Function      : pagesToRender
   * Module / Part : SecurePdfViewer / Visible Page List Compute Helper (IIFE)
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Computes the ordered array of 1-based page numbers to render in the viewport based on the active viewMode ('single', 'continuous', or 'spread').
   * Parameters    : None (reads numPages, viewMode, and pageNum from component state)
   * Returns       : number[] — array of 1-based page indices to render as PdfPageCanvas instances
   * Conditions    :
   *   - Condition 1: Returns an empty array [] when numPages is 0 or falsy.
   *   - Condition 2: Returns [1..numPages] in 'continuous' mode, and pairs [left, right] (aligning even pages > 1 as right-hand spread) in 'spread' mode.
   *   - Condition 3: Defaults to [pageNum] in 'single' page mode.
   * Side Effects  : None (pure derived computation during render).
   * ============================================================================
   */
  const pagesToRender = getVisiblePagesForMode(pageNum, numPages, viewMode);
  const canPrev = canStepReaderPage(pageNum, numPages, viewMode, -1);
  const canNext = canStepReaderPage(pageNum, numPages, viewMode, 1);

  const btnStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    padding: '6px 9px',
    borderRadius: '8px',
    border: isLight ? '1px solid #cbd5e1' : '1px solid rgba(148, 163, 184, 0.28)',
    background: isLight ? '#ffffff' : 'rgba(30, 41, 59, 0.85)',
    color: isLight ? '#0f172a' : '#f8fafc',
    fontSize: '0.79rem',
    fontWeight: 600,
    cursor: 'pointer'
  };

  /**
   * ============================================================================
   * Function      : handleResumeReading
   * Module / Part : SecurePdfViewer / Capture Overlay Resume Handler
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx), /admin & /technik-portal (TechnikPortal.jsx)
   * Description   : Restores window/viewer focus and clears focus-loss or screen-share deterrence overlays when the reader explicitly chooses to continue protected reading.
   * Parameters    : None
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Returns early without clearing if document.visibilityState === 'hidden' or printScreenActive cooldown is still running.
   *   - Condition 2: Dispatches RESUME_READING to reduceDeterrenceState to clear windowBlurred, documentHidden, and displayMediaBlocked.
   *   - Condition 3: Re-focuses rootRef.current for accessible keyboard navigation immediately after resuming.
   * Side Effects  : Calls window.focus(), focuses rootRef.current, and updates deterrence state.
   * ============================================================================
   */
  const handleResumeReading = () => {
    if (document.visibilityState === 'hidden' || deterrence.printScreenActive) return;
    try {
      window.focus?.();
      rootRef.current?.focus?.();
    } catch {
      // ignore focus restrictions
    }
    setDeterrence((prev) => reduceDeterrenceState(prev, { type: 'RESUME_READING' }));
  };

  const viewerContent = (
    <div
      ref={rootRef}
      tabIndex={-1}
      className="secure-pdf-viewer technik-secure-reader-root"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        zIndex: 10000,
        background: isLight ? '#f1f5f9' : '#020617',
        color: isLight ? '#0f172a' : '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
        outline: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none'
      }}
    >
      <style>{`
        @media print {
          .secure-pdf-viewer { display: none !important; }
          body::before {
            content: 'Printing is not available for this document.';
            display: block;
            padding: 40px;
            font-size: 18px;
            font-weight: 700;
            text-align: center;
          }
        }
        @keyframes technikPdfSweep {
          0% { transform: translateX(-60%); }
          100% { transform: translateX(220%); }
        }
        @keyframes technikSpreadLeftReveal {
          0% {
            transform-origin: right center;
            transform: rotateY(22deg) scaleX(0.955);
            filter: brightness(0.9);
          }
          100% {
            transform-origin: right center;
            transform: rotateY(0deg) scaleX(1);
            filter: brightness(1);
          }
        }
        @keyframes technikSpreadRightArrive {
          0% {
            transform-origin: left center;
            transform: translateX(18px) rotateY(-12deg) scale(0.985);
            filter: brightness(0.94);
          }
          100% {
            transform-origin: left center;
            transform: translateX(0) rotateY(0deg) scale(1);
            filter: brightness(1);
          }
        }
        @keyframes technikSpreadRightReveal {
          0% {
            transform-origin: left center;
            transform: rotateY(-22deg) scaleX(0.955);
            filter: brightness(0.9);
          }
          100% {
            transform-origin: left center;
            transform: rotateY(0deg) scaleX(1);
            filter: brightness(1);
          }
        }
        @keyframes technikSpreadLeftArrive {
          0% {
            transform-origin: right center;
            transform: translateX(-18px) rotateY(12deg) scale(0.985);
            filter: brightness(0.94);
          }
          100% {
            transform-origin: right center;
            transform: translateX(0) rotateY(0deg) scale(1);
            filter: brightness(1);
          }
        }
        @keyframes technikBookLeafFlipNext {
          0% {
            transform: rotateY(0deg) skewY(0deg);
            opacity: 0.92;
            box-shadow: -8px 12px 28px rgba(15, 23, 42, 0.22);
          }
          48% {
            transform: rotateY(-92deg) skewY(-2deg);
            opacity: 0.96;
            box-shadow: -22px 18px 42px rgba(15, 23, 42, 0.36);
          }
          100% {
            transform: rotateY(-180deg) skewY(0deg);
            opacity: 0;
            box-shadow: 10px 10px 26px rgba(15, 23, 42, 0.14);
          }
        }
        @keyframes technikBookLeafFlipPrev {
          0% {
            transform: rotateY(0deg) skewY(0deg);
            opacity: 0.92;
            box-shadow: 8px 12px 28px rgba(15, 23, 42, 0.22);
          }
          48% {
            transform: rotateY(92deg) skewY(2deg);
            opacity: 0.96;
            box-shadow: 22px 18px 42px rgba(15, 23, 42, 0.36);
          }
          100% {
            transform: rotateY(180deg) skewY(0deg);
            opacity: 0;
            box-shadow: -10px 10px 26px rgba(15, 23, 42, 0.14);
          }
        }
        @keyframes technikSingleShiftNext {
          0% {
            opacity: 0.65;
            transform: translateX(44px) rotateY(-11deg) scale(0.98);
          }
          100% {
            opacity: 1;
            transform: translateX(0) rotateY(0deg) scale(1);
          }
        }
        @keyframes technikSingleShiftPrev {
          0% {
            opacity: 0.65;
            transform: translateX(-44px) rotateY(11deg) scale(0.98);
          }
          100% {
            opacity: 1;
            transform: translateX(0) rotateY(0deg) scale(1);
          }
        }
        .technik-book-stage {
          perspective: 2400px;
          transform-style: preserve-3d;
          position: relative;
        }
        .technik-spread-anim-next [data-spread-side="left"] {
          animation: technikSpreadLeftReveal 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .technik-spread-anim-next [data-spread-side="right"] {
          animation: technikSpreadRightArrive 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .technik-spread-anim-prev [data-spread-side="right"] {
          animation: technikSpreadRightReveal 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .technik-spread-anim-prev [data-spread-side="left"] {
          animation: technikSpreadLeftArrive 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .technik-single-anim-next > div {
          animation: technikSingleShiftNext 0.38s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .technik-single-anim-prev > div {
          animation: technikSingleShiftPrev 0.38s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .technik-turn-leaf-next {
          position: absolute;
          top: 0;
          bottom: 0;
          left: 50%;
          width: 50%;
          transform-origin: left center;
          transform-style: preserve-3d;
          backface-visibility: visible;
          pointer-events: none;
          border-radius: 2px 8px 8px 2px;
          background: linear-gradient(90deg, rgba(148, 163, 184, 0.35) 0%, rgba(255, 255, 255, 0.94) 14%, rgba(248, 250, 252, 0.88) 76%, rgba(203, 213, 225, 0.42) 100%);
          animation: technikBookLeafFlipNext 0.48s cubic-bezier(0.45, 0.05, 0.55, 0.95) forwards;
          z-index: 25;
        }
        .technik-turn-leaf-prev {
          position: absolute;
          top: 0;
          bottom: 0;
          right: 50%;
          width: 50%;
          transform-origin: right center;
          transform-style: preserve-3d;
          backface-visibility: visible;
          pointer-events: none;
          border-radius: 8px 2px 2px 8px;
          background: linear-gradient(270deg, rgba(148, 163, 184, 0.35) 0%, rgba(255, 255, 255, 0.94) 14%, rgba(248, 250, 252, 0.88) 76%, rgba(203, 213, 225, 0.42) 100%);
          animation: technikBookLeafFlipPrev 0.48s cubic-bezier(0.45, 0.05, 0.55, 0.95) forwards;
          z-index: 25;
        }
        @media (prefers-reduced-motion: reduce) {
          .technik-spread-anim-next [data-spread-side="left"],
          .technik-spread-anim-next [data-spread-side="right"],
          .technik-spread-anim-prev [data-spread-side="left"],
          .technik-spread-anim-prev [data-spread-side="right"],
          .technik-single-anim-next > div,
          .technik-single-anim-prev > div,
          .technik-turn-leaf-next,
          .technik-turn-leaf-prev {
            animation: none !important;
          }
        }
        @media (max-width: 768px) {
          .technik-pdf-toolbar {
            padding: 8px 10px !important;
            gap: 6px !important;
          }
          .technik-pdf-title {
            max-width: 140px !important;
            font-size: 0.8rem !important;
          }
          .technik-pdf-sidebar {
            position: fixed !important;
            top: 0;
            bottom: 0;
            left: 0;
            width: min(260px, 82vw) !important;
            box-shadow: 12px 0 36px rgba(2, 6, 23, 0.45);
          }
          .technik-pdf-footer {
            font-size: 0.68rem !important;
            padding: 6px 10px !important;
          }
        }
      `}</style>

      {/* Top Toolbar */}
      <div
        className="technik-pdf-toolbar"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '10px 16px',
          background: isLight ? '#ffffff' : 'rgba(15, 23, 42, 0.96)',
          borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid rgba(99, 102, 241, 0.3)',
          zIndex: 10020
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            style={btnStyle}
            title="Toggle Thumbnails & Outline Sidebar"
            aria-label="Toggle Sidebar"
          >
            <PanelLeft size={16} />
          </button>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '3px 9px',
              borderRadius: '999px',
              background: isLight ? '#eef2ff' : 'rgba(99, 102, 241, 0.25)',
              border: isLight ? '1px solid #c7d2fe' : '1px solid rgba(165, 180, 252, 0.4)',
              color: isLight ? '#4338ca' : '#c7d2fe',
              fontSize: '0.7rem',
              fontWeight: 800
            }}
          >
            <Lock size={11} /> PROTECTED
          </span>

          <div style={{ minWidth: 0 }}>
            <div className="technik-pdf-title" style={{ fontWeight: 700, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '220px' }}>
              {title}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => goToPage(stepReaderPage(pageNum, numPages, viewMode, -1))}
            disabled={!canPrev || loading}
            style={{ ...btnStyle, opacity: !canPrev || loading ? 0.5 : 1 }}
            title="Previous Page"
            aria-label="Previous Page"
          >
            <ChevronLeft size={15} />
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              goToPage(pageInput);
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.79rem' }}
          >
            <input
              type="text"
              inputMode="numeric"
              aria-label="Page number"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => goToPage(pageInput)}
              style={{
                width: '44px',
                textAlign: 'center',
                padding: '4px 6px',
                borderRadius: '6px',
                border: isLight ? '1px solid #cbd5e1' : '1px solid rgba(148,163,184,0.35)',
                background: isLight ? '#f8fafc' : '#1e293b',
                color: isLight ? '#0f172a' : '#f8fafc',
                fontWeight: 700,
                fontSize: '0.79rem'
              }}
            />
            <span aria-live="polite" style={{ color: '#64748b' }}>
              {viewMode === 'spread' && pagesToRender.length === 2
                ? `–${pagesToRender[1]} / ${numPages || '—'}`
                : `/ ${numPages || '—'}`}
            </span>
          </form>

          <button
            type="button"
            onClick={() => goToPage(stepReaderPage(pageNum, numPages, viewMode, 1))}
            disabled={!canNext || loading}
            style={{ ...btnStyle, opacity: !canNext || loading ? 0.5 : 1 }}
            title="Next Page"
            aria-label="Next Page"
          >
            <ChevronRight size={15} />
          </button>

          <button
            type="button"
            onClick={() => {
              manualZoomRef.current = true;
              setScale((s) => clampZoom(s - 0.15));
            }}
            style={btnStyle}
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <ZoomOut size={14} />
          </button>

          <select
            aria-label="Zoom level"
            value={Math.round(scale * 100)}
            onChange={(e) => {
              manualZoomRef.current = true;
              setScale(clampZoom(Number(e.target.value) / 100));
            }}
            style={{ ...btnStyle, padding: '5px 6px' }}
          >
            {[50, 75, 100, 120, 150, 200, 250].map((pct) => (
              <option key={pct} value={pct}>{pct}%</option>
            ))}
            {![50, 75, 100, 120, 150, 200, 250].includes(Math.round(scale * 100)) && (
              <option value={Math.round(scale * 100)}>{Math.round(scale * 100)}%</option>
            )}
          </select>

          <button
            type="button"
            onClick={() => {
              manualZoomRef.current = true;
              setScale((s) => clampZoom(s + 0.15));
            }}
            style={btnStyle}
            title="Zoom In"
            aria-label="Zoom In"
          >
            <ZoomIn size={14} />
          </button>

          <button type="button" onClick={() => applyFitMode('fit-width')} style={btnStyle} title="Fit to Width">
            <Maximize2 size={14} />
          </button>
          <button type="button" onClick={() => applyFitMode('fit-page')} style={btnStyle} title="Fit to Page">
            <Minimize2 size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              manualZoomRef.current = true;
              setScale(1.0);
            }}
            style={btnStyle}
            title="Actual Size (100%)"
          >
            100%
          </button>

          <button
            type="button"
            onClick={() => setViewMode('single')}
            style={{ ...btnStyle, borderColor: viewMode === 'single' ? '#6366f1' : btnStyle.border }}
            title="Single Page View"
          >
            <FileText size={14} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('continuous')}
            style={{ ...btnStyle, borderColor: viewMode === 'continuous' ? '#6366f1' : btnStyle.border }}
            title="Continuous Scroll View"
          >
            <ScrollText size={14} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('spread')}
            style={{ ...btnStyle, borderColor: viewMode === 'spread' ? '#6366f1' : btnStyle.border }}
            title="Two-Page Spread View"
          >
            <Columns size={14} />
          </button>

          <button type="button" onClick={() => setRotation((r) => normalizeRotation(r - 90))} style={btnStyle} title="Rotate Counterclockwise">
            <RotateCcw size={14} />
          </button>
          <button type="button" onClick={() => setRotation((r) => normalizeRotation(r + 90))} style={btnStyle} title="Rotate Clockwise">
            <RotateCw size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button type="button" onClick={toggleFullscreen} style={btnStyle} title="Presentation / Fullscreen">
            {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
          </button>
          <button type="button" onClick={() => setShowPropsDialog(true)} style={btnStyle} title="Document Properties">
            <Info size={14} />
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            style={btnStyle}
            title="Toggle Light / Dark Theme"
            aria-label="Toggle Theme"
          >
            {isLight ? <Moon size={14} /> : <Sun size={14} />}
          </button>
          <button type="button" onClick={() => setShowHelpDialog(true)} style={btnStyle} title="Keyboard Controls" aria-label="Keyboard Controls">
            <HelpCircle size={14} />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={handleCloseReader}
              style={{
                ...btnStyle,
                background: 'rgba(239, 68, 68, 0.18)',
                borderColor: 'rgba(239, 68, 68, 0.45)',
                color: isLight ? '#dc2626' : '#fecaca',
                padding: '6px 11px'
              }}
            >
              <X size={15} /> Close
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, position: 'relative' }}>
        {sidebarOpen && (
          <aside
            className="technik-pdf-sidebar"
            style={{
              width: '240px',
              flexShrink: 0,
              background: isLight ? '#ffffff' : '#0f172a',
              borderRight: isLight ? '1px solid #e2e8f0' : '1px solid rgba(148,163,184,0.18)',
              display: 'flex',
              flexDirection: 'column',
              zIndex: 10015
            }}
          >
            <div style={{ display: 'flex', borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid rgba(148,163,184,0.16)' }}>
              <button
                type="button"
                onClick={() => setSidebarTab('thumbnails')}
                style={{
                  flex: 1,
                  padding: '10px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  border: 'none',
                  cursor: 'pointer',
                  background: sidebarTab === 'thumbnails' ? (isLight ? '#eef2ff' : 'rgba(99,102,241,0.2)') : 'transparent',
                  color: sidebarTab === 'thumbnails' ? '#6366f1' : '#64748b'
                }}
              >
                Thumbnails
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('outline')}
                style={{
                  flex: 1,
                  padding: '10px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  border: 'none',
                  cursor: 'pointer',
                  background: sidebarTab === 'outline' ? (isLight ? '#eef2ff' : 'rgba(99,102,241,0.2)') : 'transparent',
                  color: sidebarTab === 'outline' ? '#6366f1' : '#64748b'
                }}
              >
                Outline
              </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {sidebarTab === 'thumbnails' ? (
                <ThumbnailSidebar
                  pdfDoc={pdfDoc}
                  numPages={numPages}
                  currentPage={pageNum}
                  rotation={rotation}
                  onSelectPage={goToPage}
                  theme={theme}
                />
              ) : (
                <OutlineSidebar outline={outlineItems} onNavigateItem={handleOutlineNavigate} theme={theme} />
              )}
            </div>
          </aside>
        )}

        {/* Viewport */}
        <div
          ref={viewportRef}
          onWheel={handleWheelZoom}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          style={{
            position: 'relative',
            flex: 1,
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '24px 16px',
            gap: '20px',
            background: isLight ? '#e2e8f0' : '#0b1120'
          }}
        >
          {loading && (
            <div
              role="status"
              aria-live="polite"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 10025,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '24px',
                background: isLight ? 'rgba(226, 232, 240, 0.94)' : 'rgba(11, 17, 32, 0.94)',
                backdropFilter: 'blur(8px)'
              }}
            >
              <div
                style={{
                  width: '100%',
                  maxWidth: '420px',
                  padding: '28px 26px',
                  borderRadius: '18px',
                  background: isLight ? '#ffffff' : 'rgba(15, 23, 42, 0.96)',
                  border: isLight ? '1px solid #cbd5e1' : '1px solid rgba(99, 102, 241, 0.35)',
                  boxShadow: '0 24px 60px rgba(2, 6, 23, 0.35)',
                  textAlign: 'center',
                  color: isLight ? '#0f172a' : '#f8fafc'
                }}
              >
                <div
                  style={{
                    width: '54px',
                    height: '54px',
                    margin: '0 auto 16px',
                    borderRadius: '14px',
                    background: 'linear-gradient(135deg, #4338ca, #6366f1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff'
                  }}
                >
                  <Loader2 size={26} className="animate-spin" />
                </div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.06em', color: '#6366f1', textTransform: 'uppercase', marginBottom: '6px' }}>
                  Short-Lived Authenticated View
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '6px', wordBreak: 'break-word' }}>
                  {title}
                </div>
                {subtitle && (
                  <div style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '16px' }}>
                    {subtitle}
                  </div>
                )}
                <div
                  style={{
                    width: '100%',
                    height: '8px',
                    borderRadius: '999px',
                    background: isLight ? '#e2e8f0' : 'rgba(148, 163, 184, 0.18)',
                    overflow: 'hidden',
                    marginBottom: '10px'
                  }}
                >
                  {loadingStage === 'token' || (loadingStage === 'streaming' && loadProgress.percent === null) ? (
                    <div
                      style={{
                        width: '45%',
                        height: '100%',
                        borderRadius: '999px',
                        background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
                        animation: 'technikPdfSweep 1.15s ease-in-out infinite'
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: `${
                          loadingStage === 'streaming'
                            ? Math.max(12, Math.round((loadProgress.percent || 15) * 0.65))
                            : loadingStage === 'initializing'
                              ? 82
                              : 95
                        }%`,
                        height: '100%',
                        borderRadius: '999px',
                        background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
                        transition: 'width 0.2s ease'
                      }}
                    />
                  )}
                </div>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: isLight ? '#334155' : '#cbd5e1' }}>
                  {loadingStage === 'token'
                    ? 'Issuing short-lived 60s view token...'
                    : loadingStage === 'streaming'
                      ? loadProgress.total > 0
                        ? `Downloading protected PDF... ${loadProgress.percent ?? 0}% (${formatBytesShort(loadProgress.loaded)} / ${formatBytesShort(loadProgress.total)})`
                        : 'Streaming protected PDF...'
                      : loadingStage === 'initializing'
                        ? 'Initializing canvas renderer...'
                        : 'Burning forensic watermark & rendering Page 1...'}
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              style={{
                marginTop: '12vh',
                padding: '20px',
                borderRadius: '12px',
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid #ef4444',
                color: isLight ? '#b91c1c' : '#fecaca',
                maxWidth: '480px',
                textAlign: 'center'
              }}
            >
              <ShieldAlert size={26} style={{ margin: '0 auto 8px' }} />
              <div>{errorMsg}</div>
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                style={{
                  marginTop: '14px',
                  padding: '8px 18px',
                  borderRadius: '9px',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  background: '#ef4444',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                Retry Loading PDF
              </button>
            </div>
          )}

          {!errorMsg && pdfDoc && (
            <div
              key={
                viewMode === 'continuous'
                  ? 'continuous-wrap'
                  : `stage-${viewMode}-${pagesToRender.join('-')}`
              }
              className={`technik-book-stage ${
                viewMode === 'spread' && pageTurn.active
                  ? `technik-spread-anim-${pageTurn.dir}`
                  : viewMode === 'single' && pageTurn.active
                    ? `technik-single-anim-${pageTurn.dir}`
                    : ''
              }`}
              style={{
                display: 'flex',
                flexDirection: viewMode === 'spread' ? 'row' : 'column',
                flexWrap: 'nowrap',
                justifyContent: 'center',
                alignItems: 'center',
                gap: viewMode === 'spread' ? '2px' : '20px',
                opacity: firstPageReady ? 1 : 0,
                filter: deterrence.obscured ? 'blur(40px)' : 'none',
                transition: 'opacity 0.18s ease, filter 0.1s ease'
              }}
            >
              {pagesToRender.map((pNum, idx) => {
                const isTwoPageSpread = viewMode === 'spread' && pagesToRender.length === 2;
                const spreadSide = isTwoPageSpread ? (idx === 0 ? 'left' : 'right') : null;
                const spreadStyle = isTwoPageSpread
                  ? {
                      borderRadius: idx === 0 ? '8px 2px 2px 8px' : '2px 8px 8px 2px',
                      boxShadow:
                        idx === 0
                          ? 'inset -18px 0 24px -18px rgba(15, 23, 42, 0.3), -6px 18px 42px rgba(2, 6, 23, 0.34)'
                          : 'inset 18px 0 24px -18px rgba(15, 23, 42, 0.3), 6px 18px 42px rgba(2, 6, 23, 0.34)'
                    }
                  : null;
                return (
                  <PdfPageCanvas
                    key={`${pNum}-${viewMode}`}
                    pdfDoc={pdfDoc}
                    pageNum={pNum}
                    scale={scale}
                    rotation={rotation}
                    viewerLabel={resolvedWatermarkLabel}
                    liveStamp={liveStamp}
                    eager={viewMode !== 'continuous'}
                    spreadSide={spreadSide}
                    wrapperStyle={spreadStyle}
                    fallbackMetrics={pageMetricsMap[pNum] || pageMetricsMap[1] || null}
                    onPageMetrics={handlePageMetrics}
                    onVisiblePage={viewMode === 'continuous' ? handleVisiblePage : undefined}
                    onPageRendered={handlePageRendered}
                  />
                );
              })}

              {viewMode === 'spread' && pagesToRender.length === 2 && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: '50%',
                    width: '28px',
                    transform: 'translateX(-50%)',
                    background:
                      'linear-gradient(90deg, rgba(15,23,42,0) 0%, rgba(15,23,42,0.16) 46%, rgba(15,23,42,0.34) 50%, rgba(15,23,42,0.16) 54%, rgba(15,23,42,0) 100%)',
                    pointerEvents: 'none',
                    zIndex: 15
                  }}
                />
              )}

              {viewMode === 'spread' &&
                pagesToRender.length === 2 &&
                pageTurn.active &&
                firstPageReady &&
                !deterrence.obscured && (
                  <div
                    key={`turn-leaf-${pageTurn.id}`}
                    aria-hidden="true"
                    className={pageTurn.dir === 'next' ? 'technik-turn-leaf-next' : 'technik-turn-leaf-prev'}
                  />
                )}
            </div>
          )}

          {/* Persistent Translucent Viewport Overlay Watermark */}
          <div
            ref={watermarkLayerRef}
            aria-hidden="true"
            style={{
              position: 'fixed',
              inset: '56px 0 32px 0',
              pointerEvents: 'none',
              zIndex: 10010,
              overflow: 'hidden',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '40px',
              alignItems: 'center',
              justifyItems: 'center',
              opacity: isLight ? 0.11 : 0.14
            }}
          >
            {Array.from({ length: 12 }, (_, idx) => (
              <div
                key={idx}
                style={{
                  transform: 'rotate(-28deg)',
                  textAlign: 'center',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  color: isLight ? '#1e293b' : '#cbd5e1',
                  whiteSpace: 'nowrap'
                }}
              >
                <div>{resolvedWatermarkLabel}</div>
                <div style={{ fontSize: '0.66rem', fontFamily: 'monospace', marginTop: '2px' }}>{liveStamp}</div>
              </div>
            ))}
          </div>

          {/* Step 2d/2e: Accessible Obscured Capture-Deterrence Overlay */}
          {deterrence.obscured && (
            <div
              role="alert"
              aria-live="assertive"
              style={{
                position: 'fixed',
                inset: '56px 0 0 0',
                zIndex: 10030,
                background: deterrence.displayMediaBlocked ? '#000000' : 'rgba(2, 6, 23, 0.9)',
                backdropFilter: 'blur(40px)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '24px',
                textAlign: 'center',
                color: '#f8fafc'
              }}
            >
              <EyeOff size={44} color="#f43f5e" style={{ marginBottom: '14px' }} />
              <h3 style={{ margin: '0 0 8px', fontSize: '1.25rem', color: '#fda4af' }}>
                {deterrence.reason || 'Content hidden. Return to this window to continue reading.'}
              </h3>
              <p style={{ margin: '0 0 14px', fontSize: '0.85rem', color: '#cbd5e1', maxWidth: '460px' }}>
                {deterrence.printScreenActive
                  ? 'Security hold active for 2 seconds after capture key press.'
                  : 'Reading automatically pauses whenever focus leaves this tab or window.'}
              </p>
              {!deterrence.printScreenActive && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center' }}>
                  <button
                    type="button"
                    onClick={handleResumeReading}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 22px',
                      borderRadius: '10px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                      color: '#ffffff',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 8px 20px rgba(99, 102, 241, 0.35)'
                    }}
                  >
                    <ShieldCheck size={16} /> Resume Protected Reading
                  </button>
                  {!isFullscreen && (
                    <button
                      type="button"
                      onClick={() => {
                        handleResumeReading();
                        toggleFullscreen();
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '7px',
                        padding: '10px 18px',
                        borderRadius: '10px',
                        border: '1px solid rgba(148, 163, 184, 0.4)',
                        background: 'rgba(30, 41, 59, 0.85)',
                        color: '#f8fafc',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <Maximize size={15} /> Resume in Fullscreen
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer Security Bar */}
      <div
        className="technik-pdf-footer"
        style={{
          padding: '6px 18px',
          background: isLight ? '#ffffff' : 'rgba(15, 23, 42, 0.96)',
          borderTop: isLight ? '1px solid #e2e8f0' : '1px solid rgba(148, 163, 184, 0.16)',
          color: '#64748b',
          fontSize: '0.73rem',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px'
        }}
      >
        <span>Watermarked Protected Mode (Deterrence &amp; Traceability) • Viewer: {resolvedWatermarkLabel}</span>
        <span>Arrows / PageUp / PageDown: Navigate • Esc: Close • Live Stamp: {liveStamp}</span>
      </div>

      {showPropsDialog && (
        <DocumentPropertiesDialog propsData={docProps} onClose={() => setShowPropsDialog(false)} isLight={isLight} />
      )}
      {showHelpDialog && (
        <ShortcutsHelpDialog onClose={() => setShowHelpDialog(false)} isLight={isLight} />
      )}
      {passwordModal.open && (
        <PasswordPromptDialog
          errorText={passwordModal.errorText}
          onSubmitPassword={(pwd) => passwordCallbackRef.current?.(pwd)}
          onCancel={() => {
            setPasswordModal({ open: false, errorText: '' });
            setErrorMsg('Password entry cancelled for protected PDF.');
          }}
          isLight={isLight}
        />
      )}
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(viewerContent, document.body);
  }
  return viewerContent;
}
