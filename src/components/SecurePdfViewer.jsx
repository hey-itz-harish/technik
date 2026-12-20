import React, { useEffect, useRef, useState, useCallback } from 'react';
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
  reduceDeterrenceState
} from './pdfReader/pdfReaderUtils';

// Configure bundled pdf.js worker without CDN dependencies
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

let sharedPdfWorker = null;
export function warmPdfEngine() {
  if (typeof window === 'undefined') return null;
  if (!sharedPdfWorker || sharedPdfWorker.destroyed) {
    sharedPdfWorker = new pdfjsLib.PDFWorker({ name: 'technik-pdf-worker', verbosity: 0 });
  }
  return sharedPdfWorker;
}

function formatBytesShort(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * SecurePdfViewer renders PDFs via short-lived (60s) tokens onto canvas pixels only
 * (no TextLayer/AnnotationLayer), burns the viewer's identity watermark onto every page,
 * and enforces capture deterrence overlays (blur on focus loss / visibility hidden / PrintScreen).
 *
 * Note: Web pages cannot prevent OS-level screenshots, screen recording, or phone cameras.
 * These controls act as capture deterrence alongside canvas watermarking for traceability.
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
  const manualFsToggleRef = useRef(false);
  const wasFullscreenRef = useRef(false);
  const closingRef = useRef(false);
  const touchStateRef = useRef({ pinchDist: null, startScale: 1.2, swipeX: null, swipeY: null });

  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [scale, setScale] = useState(1.2);
  const [rotation, setRotation] = useState(0);
  const [viewMode, setViewMode] = useState('single'); // 'single' | 'continuous' | 'spread'

  const [loading, setLoading] = useState(() => Boolean(documentId));
  const [loadingStage, setLoadingStage] = useState('token'); // 'token' | 'streaming' | 'initializing' | 'rendering' | 'ready'
  const [loadProgress, setLoadProgress] = useState({ loaded: 0, total: 0, percent: null });
  const [firstPageReady, setFirstPageReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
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
  }, [documentId, forAdmin, loadPdfFromBytes]);

  // Background short-lived token renewal (45s timer, never interrupts active render)
  useEffect(() => {
    if (!documentId || !pdfDoc || errorMsg) return undefined;
    let active = true;
    const timer = setInterval(async () => {
      try {
        await requestDocumentViewTokenApi(documentId, { forAdmin });
      } catch (err) {
        if (!active) return;
        if (pdfDocRef.current?.destroy) {
          pdfDocRef.current.destroy().catch(() => {});
          pdfDocRef.current = null;
        }
        setPdfDoc(null);
        setFirstPageReady(false);
        setErrorMsg(err?.message || 'Your document viewing session has expired or been revoked.');
      }
    }, 45000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [documentId, pdfDoc, errorMsg, forAdmin]);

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
      const activeDoc = pdfDocRef.current;
      if (activeDoc?.destroy) {
        activeDoc.destroy().catch(() => {});
        pdfDocRef.current = null;
      }
    };
  }, []);

  const handleCloseReader = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    abortControllerRef.current?.abort();
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    if (onClose) onClose();
  }, [onClose]);

  const handleVisiblePage = useCallback((visiblePg) => {
    setPageNum(visiblePg);
    setPageInput(String(visiblePg));
  }, []);

  const goToPage = useCallback(
    (target) => {
      const clamped = clampPage(target, numPages || 1);
      setPageNum(clamped);
      setPageInput(String(clamped));
      if (viewMode === 'continuous' && viewportRef.current) {
        const pageEl = viewportRef.current.querySelector(`[data-page-number="${clamped}"]`);
        if (pageEl?.scrollIntoView) {
          pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    },
    [numPages, viewMode]
  );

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

  const applyFitMode = useCallback(
    (mode) => {
      const vpEl = viewportRef.current;
      if (!vpEl) return;
      const metrics = pageMetricsMap[pageNum] || pageMetricsMap[1] || { width: 612, height: 792 };
      const nextScale = computeFitScale(
        mode,
        metrics.width,
        metrics.height,
        vpEl.clientWidth,
        vpEl.clientHeight
      );
      setScale(nextScale);
    },
    [pageMetricsMap, pageNum]
  );

  const handlePageMetrics = useCallback((p, m) => {
    setPageMetricsMap((prev) =>
      prev[p]?.width === m.width && prev[p]?.height === m.height ? prev : { ...prev, [p]: m }
    );
  }, []);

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
        goToPage(pageNum + (viewMode === 'spread' ? 2 : 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToPage(pageNum - (viewMode === 'spread' ? 2 : 1));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (viewMode === 'continuous' && viewportRef.current) {
          viewportRef.current.scrollBy({ top: 120, behavior: 'smooth' });
        } else {
          goToPage(pageNum + (viewMode === 'spread' ? 2 : 1));
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (viewMode === 'continuous' && viewportRef.current) {
          viewportRef.current.scrollBy({ top: -120, behavior: 'smooth' });
        } else {
          goToPage(pageNum - (viewMode === 'spread' ? 2 : 1));
        }
      }
    };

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

    const onBlur = () => {
      setDeterrence((prev) => reduceDeterrenceState(prev, { type: 'WINDOW_BLUR' }));
      if (documentId) {
        logStudyMaterialSecurityEventApi(documentId, 'WINDOW_UNFOCUS', 'Window lost focus');
      }
    };

    const onFocus = () => {
      if (document.visibilityState !== 'hidden') {
        setDeterrence((prev) => reduceDeterrenceState(prev, { type: 'WINDOW_FOCUS' }));
      }
    };

    const onVisibility = () => {
      setDeterrence((prev) =>
        reduceDeterrenceState(prev, {
          type: 'VISIBILITY_CHANGE',
          hidden: document.visibilityState === 'hidden'
        })
      );
    };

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

  const handleWheelZoom = useCallback((e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      setScale((s) => clampZoom(s + (e.deltaY < 0 ? 0.12 : -0.12)));
    }
  }, []);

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

  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && touchStateRef.current.pinchDist) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const ratio = Math.hypot(dx, dy) / touchStateRef.current.pinchDist;
      setScale(clampZoom(touchStateRef.current.startScale * ratio));
    }
  };

  const handleTouchEnd = (e) => {
    if (touchStateRef.current.pinchDist && e.touches.length < 2) {
      touchStateRef.current.pinchDist = null;
    }
    if (e.changedTouches.length === 1 && touchStateRef.current.swipeX !== null && viewMode !== 'continuous') {
      const dx = e.changedTouches[0].clientX - touchStateRef.current.swipeX;
      const dy = e.changedTouches[0].clientY - touchStateRef.current.swipeY;
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        goToPage(pageNum + (dx < 0 ? 1 : -1));
      }
      touchStateRef.current.swipeX = null;
      touchStateRef.current.swipeY = null;
    }
  };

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

  const pagesToRender = (() => {
    if (!numPages) return [];
    if (viewMode === 'continuous') {
      return Array.from({ length: numPages }, (_, idx) => idx + 1);
    }
    if (viewMode === 'spread') {
      const left = pageNum % 2 === 0 && pageNum > 1 ? pageNum - 1 : pageNum;
      const right = left + 1 <= numPages ? left + 1 : null;
      return right ? [left, right] : [left];
    }
    return [pageNum];
  })();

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

  return (
    <div
      ref={rootRef}
      className="secure-pdf-viewer technik-secure-reader-root"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: isLight ? '#f1f5f9' : '#020617',
        color: isLight ? '#0f172a' : '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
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
      `}</style>

      {/* Top Toolbar */}
      <div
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
            <div style={{ fontWeight: 700, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '220px' }}>
              {title}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => goToPage(pageNum - (viewMode === 'spread' ? 2 : 1))}
            disabled={pageNum <= 1 || loading}
            style={btnStyle}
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
              / {numPages || '—'}
            </span>
          </form>

          <button
            type="button"
            onClick={() => goToPage(pageNum + (viewMode === 'spread' ? 2 : 1))}
            disabled={!numPages || pageNum >= numPages || loading}
            style={btnStyle}
            title="Next Page"
            aria-label="Next Page"
          >
            <ChevronRight size={15} />
          </button>

          <button type="button" onClick={() => setScale((s) => clampZoom(s - 0.15))} style={btnStyle} title="Zoom Out" aria-label="Zoom Out">
            <ZoomOut size={14} />
          </button>

          <select
            aria-label="Zoom level"
            value={Math.round(scale * 100)}
            onChange={(e) => setScale(clampZoom(Number(e.target.value) / 100))}
            style={{ ...btnStyle, padding: '5px 6px' }}
          >
            {[50, 75, 100, 120, 150, 200, 250].map((pct) => (
              <option key={pct} value={pct}>{pct}%</option>
            ))}
            {![50, 75, 100, 120, 150, 200, 250].includes(Math.round(scale * 100)) && (
              <option value={Math.round(scale * 100)}>{Math.round(scale * 100)}%</option>
            )}
          </select>

          <button type="button" onClick={() => setScale((s) => clampZoom(s + 0.15))} style={btnStyle} title="Zoom In" aria-label="Zoom In">
            <ZoomIn size={14} />
          </button>

          <button type="button" onClick={() => applyFitMode('fit-width')} style={btnStyle} title="Fit to Width">
            <Maximize2 size={14} />
          </button>
          <button type="button" onClick={() => applyFitMode('fit-page')} style={btnStyle} title="Fit to Page">
            <Minimize2 size={14} />
          </button>
          <button type="button" onClick={() => setScale(1.0)} style={btnStyle} title="Actual Size (100%)">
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
            </div>
          )}

          {!errorMsg && pdfDoc && (
            <div
              style={{
                display: 'flex',
                flexDirection: viewMode === 'spread' ? 'row' : 'column',
                flexWrap: viewMode === 'spread' ? 'wrap' : 'nowrap',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '20px',
                opacity: firstPageReady ? 1 : 0,
                filter: deterrence.obscured ? 'blur(40px)' : 'none',
                transition: 'opacity 0.18s ease, filter 0.1s ease'
              }}
            >
              {pagesToRender.map((pNum) => (
                <PdfPageCanvas
                  key={`${pNum}-${viewMode}`}
                  pdfDoc={pdfDoc}
                  pageNum={pNum}
                  scale={scale}
                  rotation={rotation}
                  viewerLabel={resolvedWatermarkLabel}
                  liveStamp={liveStamp}
                  onPageMetrics={handlePageMetrics}
                  onVisiblePage={viewMode === 'continuous' ? handleVisiblePage : undefined}
                  onPageRendered={handlePageRendered}
                />
              ))}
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
              {deterrence.displayMediaBlocked && (
                <button
                  type="button"
                  onClick={() => setDeterrence((prev) => reduceDeterrenceState(prev, { type: 'CLEAR_DISPLAY_MEDIA_BLOCK' }))}
                  style={{
                    marginTop: '14px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 22px',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                    color: '#ffffff',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <ShieldCheck size={16} /> Resume Protected Reading
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer Security Bar */}
      <div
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
}
