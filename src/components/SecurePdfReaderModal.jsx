import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import 'pdfjs-dist/web/pdf_viewer.css';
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
  Search,
  Maximize,
  Minimize,
  Info,
  Sun,
  Moon,
  HelpCircle,
  Columns,
  FileText,
  ScrollText,
  ChevronUp,
  ChevronDown,
  Maximize2,
  Minimize2
} from 'lucide-react';
import {
  fetchProtectedStudyMaterialBytesApi,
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
  searchPagesText,
  sanitizeOutlineItems,
  buildDocumentProps,
  readThemePref,
  writeThemePref
} from './pdfReader/pdfReaderUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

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

export default function SecurePdfReaderModal({
  material = null,
  viewerInfo = {},
  onClose,
  watermarkText = 'TECHNIK • Protected Document'
}) {
  const rootRef = useRef(null);
  const viewportRef = useRef(null);
  const watermarkLayerRef = useRef(null);
  const searchInputRef = useRef(null);
  const passwordCallbackRef = useRef(null);
  const pdfDocRef = useRef(null);
  const textIndexedDocRef = useRef(null);
  const abortControllerRef = useRef(null);
  const manualFsToggleRef = useRef(false);
  const wasFullscreenRef = useRef(false);
  const closingRef = useRef(false);
  const touchStateRef = useRef({ pinchDist: null, startScale: 1.25, swipeX: null, swipeY: null });

  const [pdfDoc, setPdfDoc] = useState(null);
  const [docMeta, setDocMeta] = useState({ title: material?.title || 'Document', className: material?.class_name || '', subjectName: material?.subject_name || '', key: material?.id || '' });
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [scale, setScale] = useState(1.2);
  const [rotation, setRotation] = useState(0);
  const [viewMode, setViewMode] = useState('single'); // 'single' | 'continuous' | 'spread'

  const [loading, setLoading] = useState(() => Boolean(material?.id));
  const [loadingStage, setLoadingStage] = useState('streaming'); // 'streaming' | 'initializing' | 'rendering' | 'ready'
  const [loadProgress, setLoadProgress] = useState({ loaded: 0, total: 0, percent: null });
  const [firstPageReady, setFirstPageReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [passwordModal, setPasswordModal] = useState({ open: false, errorText: '' });

  // Sidebars & Search
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState('thumbnails'); // 'thumbnails' | 'outline'
  const [outlineItems, setOutlineItems] = useState([]);
  const [pagesText, setPagesText] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);

  // Dialogs & Theme
  const [theme, setTheme] = useState(() => readThemePref(typeof window !== 'undefined' ? window.localStorage : null));
  const [showPropsDialog, setShowPropsDialog] = useState(false);
  const [docProps, setDocProps] = useState(buildDocumentProps(null, 0));
  const [showHelpDialog, setShowHelpDialog] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [pageMetricsMap, setPageMetricsMap] = useState({});

  // Best-effort screenshot & recording deterrents (note: browsers cannot guarantee OS-level capture prevention)
  const [privacyState, setPrivacyState] = useState({
    active: false,
    mode: 'blur', // 'blur' (auto-restore on focus) | 'shield' (capture/tamper guard) | 'blackout' (getDisplayMedia)
    reason: ''
  });
  const [noticeBanner, setNoticeBanner] = useState('');
  const [watermarkMeta, setWatermarkMeta] = useState('');
  const [liveStamp, setLiveStamp] = useState(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

  const isLight = theme === 'light';

  const schoolIdentity = useMemo(
    () =>
      [
        viewerInfo.schoolCode || viewerInfo.school_code,
        viewerInfo.schoolName || viewerInfo.school_name,
        viewerInfo.email
      ]
        .filter(Boolean)
        .join(' • ') || 'AUTHORIZED SCHOOL PORTAL',
    [viewerInfo.schoolCode, viewerInfo.school_code, viewerInfo.schoolName, viewerInfo.school_name, viewerInfo.email]
  );

  // Redraw dynamic watermark timestamp every 4 seconds so cropped regions carry live timestamps
  useEffect(() => {
    const id = setInterval(() => {
      setLiveStamp(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 4000);
    return () => clearInterval(id);
  }, []);

  // Persist theme preference cleanly
  useEffect(() => {
    writeThemePref(typeof window !== 'undefined' ? window.localStorage : null, theme);
  }, [theme]);

  const showNotice = useCallback((msg) => {
    setNoticeBanner(msg);
    setTimeout(() => {
      setNoticeBanner((prev) => (prev === msg ? '' : prev));
    }, 4200);
  }, []);

  const triggerCaptureDeterrent = useCallback(
    (eventCode, reasonText, mode = 'shield') => {
      setPrivacyState({ active: true, mode, reason: reasonText });
      if (material?.id) {
        logStudyMaterialSecurityEventApi(material.id, eventCode, reasonText);
      }
    },
    [material?.id]
  );

  // Load any Uint8Array / ArrayBuffer cleanly into pdf.js without storing bytes in browser storage
  const loadPdfFromBytes = useCallback(async (byteSource, metaInfo, isCancelled = () => false) => {
    setLoading(true);
    setLoadingStage('initializing');
    setFirstPageReady(false);
    setErrorMsg('');
    setPasswordModal({ open: false, errorText: '' });
    setOutlineItems([]);
    setPagesText([]);
    textIndexedDocRef.current = null;
    setSearchQuery('');
    setActiveMatchIdx(0);

    let loadedTask = null;
    try {
      if (pdfDocRef.current && pdfDocRef.current.destroy) {
        await pdfDocRef.current.destroy().catch(() => {});
        pdfDocRef.current = null;
      }
      const worker = warmPdfEngine();
      const rawBytes = byteSource instanceof Uint8Array ? byteSource : new Uint8Array(byteSource);
      loadedTask = pdfjsLib.getDocument({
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
      setDocMeta(metaInfo);
      // Keep the loading screen visible cleanly until Page 1 finishes canvas painting
      setLoadingStage('rendering');
      return doc;
    } catch (err) {
      if (isCancelled()) return null;
      setLoading(false);
      setLoadingStage('ready');
      setPasswordModal({ open: false, errorText: '' });
      if (err?.name === 'InvalidPDFException') {
        setErrorMsg('Corrupt or invalid PDF file format. Unable to render.');
      } else {
        setErrorMsg(err?.message || 'Unable to load PDF document cleanly.');
      }
      return null;
    }
  }, []);

  // Initial load: warm PDF worker in parallel with streaming protected bytes
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    if (material?.id) {
      warmPdfEngine();
      setLoading(true);
      setLoadingStage('streaming');
      setLoadProgress({ loaded: 0, total: 0, percent: null });
      setFirstPageReady(false);
      setErrorMsg('');

      fetchProtectedStudyMaterialBytesApi(material.id, {
        signal: controller.signal,
        onProgress: (prog) => {
          if (!active) return;
          setLoadProgress(prog);
        }
      })
        .then(({ buffer, watermarkHeader }) => {
          if (!active) return;
          setWatermarkMeta(watermarkHeader || '');
          loadPdfFromBytes(
            buffer,
            {
              key: `MAT-${material.id}`,
              title: material.title || 'Curriculum PDF',
              className: material.class_name || '',
              subjectName: material.subject_name || '',
              sourceType: 'portal'
            },
            () => !active
          );
        })
        .catch((err) => {
          if (!active || err?.name === 'AbortError') return;
          setLoading(false);
          setLoadingStage('ready');
          setErrorMsg(err.message || 'Unable to load secure curriculum document.');
        });
    } else {
      setLoading(false);
      setLoadingStage('ready');
      setErrorMsg('No protected study material selected.');
    }

    return () => {
      active = false;
      controller.abort();
    };
  }, [material?.id, loadPdfFromBytes]);

  // Deferred background metadata & outline extraction after Page 1 paints (zero worker contention on startup)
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

  // Lazy, yielded text indexing for search (runs on search open or idle after Page 1 renders)
  useEffect(() => {
    if (!pdfDoc || !firstPageReady) return;
    if (textIndexedDocRef.current === pdfDoc) return;
    if (!searchOpen && pdfDoc.numPages > 60) return; // On very large PDFs, wait until user opens search or trigger lazily

    let cancelled = false;
    const startDelay = searchOpen ? 0 : 900;
    const timer = setTimeout(async () => {
      if (cancelled || textIndexedDocRef.current === pdfDoc) return;
      textIndexedDocRef.current = pdfDoc;
      const extracted = [];
      const BATCH_SIZE = 3;
      for (let p = 1; p <= pdfDoc.numPages; p++) {
        if (cancelled) return;
        try {
          const pg = await pdfDoc.getPage(p);
          const tc = await pg.getTextContent();
          extracted.push({ pageNum: p, text: tc.items.map((it) => it.str).join(' ') });
        } catch {
          extracted.push({ pageNum: p, text: '' });
        }
        if (p % BATCH_SIZE === 0) {
          await new Promise((resolve) => setTimeout(resolve, 18));
        }
      }
      if (!cancelled) {
        setPagesText(extracted);
      }
    }, startDelay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pdfDoc, firstPageReady, searchOpen]);

  // Warm next page in idle background for instant page turns
  useEffect(() => {
    if (!pdfDoc || !firstPageReady || pageNum >= numPages) return;
    const t = setTimeout(() => {
      pdfDoc.getPage(pageNum + 1).catch(() => {});
    }, 120);
    return () => clearTimeout(t);
  }, [pdfDoc, firstPageReady, pageNum, numPages]);

  const handlePageMetrics = useCallback((p, m) => {
    setPageMetricsMap((prev) => (prev[p]?.width === m.width && prev[p]?.height === m.height ? prev : { ...prev, [p]: m }));
  }, []);

  const handlePageRendered = useCallback((renderedPg) => {
    if (renderedPg === 1 || !firstPageReady) {
      setFirstPageReady(true);
      setLoading(false);
      setLoadingStage('ready');
    }
  }, [firstPageReady]);

  // Enter fullscreen automatically when reader opens (and exit cleanly on unmount)
  useEffect(() => {
    if (rootRef.current?.requestFullscreen && !document.fullscreenElement) {
      rootRef.current.requestFullscreen().catch(() => {});
    }
    return () => {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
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

  // Cleanup pdfDoc memory on unmount
  useEffect(() => {
    return () => {
      const activeDoc = pdfDocRef.current;
      if (activeDoc && activeDoc.destroy) {
        activeDoc.destroy().catch(() => {});
        pdfDocRef.current = null;
      }
    };
  }, []);

  const handleVisiblePage = useCallback((visiblePg) => {
    setPageNum(visiblePg);
    setPageInput(String(visiblePg));
  }, []);

  // Sync page input cleanly
  const goToPage = useCallback(
    (target) => {
      const clamped = clampPage(target, numPages || 1);
      setPageNum(clamped);
      setPageInput(String(clamped));
      if (viewMode === 'continuous' && viewportRef.current) {
        const pageEl = viewportRef.current.querySelector(`[data-page-number="${clamped}"]`);
        if (pageEl && pageEl.scrollIntoView) {
          pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    },
    [numPages, viewMode]
  );

  // Outline click resolver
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
        // Ignore unresolvable outline destinations
      }
    },
    [pdfDoc, goToPage]
  );

  // Text search results & match jumping
  const searchResults = useMemo(() => searchPagesText(pagesText, searchQuery), [pagesText, searchQuery]);
  const activeMatch =
    searchResults.matches.length > 0
      ? searchResults.matches[Math.min(activeMatchIdx, searchResults.matches.length - 1)]
      : null;

  const jumpToSearchMatch = useCallback(
    (nextIndex) => {
      if (searchResults.total === 0) return;
      const wrapped = ((nextIndex % searchResults.total) + searchResults.total) % searchResults.total;
      setActiveMatchIdx(wrapped);
      const match = searchResults.matches[wrapped];
      if (match) {
        goToPage(match.pageNum);
      }
    },
    [searchResults, goToPage]
  );

  // Keep page synced when search query yields first match
  useEffect(() => {
    if (searchResults.total > 0) {
      setActiveMatchIdx(0);
      goToPage(searchResults.matches[0].pageNum);
    }
  }, [searchQuery]);

  // Fit presets (Width / Page / Actual 100%)
  const applyFitMode = useCallback(
    (mode) => {
      const m = pageMetricsMap[pageNum] || pageMetricsMap[1] || { width: 612, height: 792 };
      const cw = viewportRef.current?.clientWidth || 900;
      const ch = viewportRef.current?.clientHeight || 700;
      setScale(computeFitScale(mode, m.width, m.height, cw, ch));
    },
    [pageMetricsMap, pageNum]
  );

  // Excluded feature enforcement + security deterrents:
  // 1. Override window.print to no-op while mounted
  // 2. Inject @media print blanking style
  // 3. Block Ctrl+P, Ctrl+S, Ctrl+Shift+S, F12, PrintScreen (clear clipboard on keyup)
  // 4. Blur viewer when visibilityState === 'hidden' or window loses focus; restore on focus
  // 5. Wrap navigator.mediaDevices.getDisplayMedia to black out viewer when called
  useEffect(() => {
    const origPrint = window.print;
    window.print = () => {};

    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-technik-secure-print', 'true');
    styleEl.textContent = `
      @media print {
        body * { visibility: hidden !important; display: none !important; }
        .technik-secure-reader-root { display: none !important; }
      }
    `;
    document.head.appendChild(styleEl);

    const onKeyDown = (e) => {
      const k = (e.key || '').toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;

      // Pressing Escape closes the reader immediately
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleCloseReader();
        return;
      }

      // Trigger capture shield for Print, Save, Capture, or DevTools shortcuts
      if (
        e.key === 'PrintScreen' ||
        e.key === 'F12' ||
        (ctrl && (k === 'p' || k === 's' || k === 'u')) ||
        (ctrl && e.shiftKey && (k === 'i' || k === 'j' || k === 's' || k === '3' || k === '4' || k === '5')) ||
        (e.metaKey && e.shiftKey && (k === 's' || k === '3' || k === '4' || k === '5'))
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (navigator.clipboard?.writeText && k !== 's' && k !== 'p') {
          navigator.clipboard.writeText('').catch(() => {});
        }
        triggerCaptureDeterrent('CAPTURE_SHORTCUT', 'Printing, saving, or capture shortcuts are disabled in Protected Reader.', 'shield');
        return;
      }

      // Block ALL modifier shortcuts (Ctrl/Cmd/Alt) and function keys (F1-F12) everywhere
      if (ctrl || e.altKey || /^F\d{1,2}$/.test(e.key || '')) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      // Allow typing cleanly inside toolbar/dialog text inputs (page box, search box, password prompt)
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') {
        return;
      }

      // Strictly allow ONLY ArrowUp, ArrowDown, ArrowLeft, ArrowRight outside inputs; block all other shortcuts
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToPage(pageNum + (viewMode === 'spread' ? 2 : 1));
      } else if (e.key === 'ArrowLeft') {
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
      } else {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onKeyUp = (e) => {
      if (e.key === 'PrintScreen') {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText('').catch(() => {});
        }
        showNotice('PrintScreen detected — clipboard cleared and viewer blurred for protection.');
        triggerCaptureDeterrent('PRINTSCREEN', 'PrintScreen detected. Clipboard cleared.', 'shield');
      }
    };

    const onBlur = () => {
      setPrivacyState((prev) =>
        prev.mode === 'blackout' || prev.mode === 'shield'
          ? prev
          : { active: true, mode: 'blur', reason: 'Return to the window to continue reading' }
      );
      if (material?.id) {
        logStudyMaterialSecurityEventApi(material.id, 'WINDOW_UNFOCUS', 'Window lost focus');
      }
    };

    const onFocus = () => {
      setPrivacyState((prev) => (prev.mode === 'blur' ? { active: false, mode: 'blur', reason: '' } : prev));
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setPrivacyState((prev) =>
          prev.mode === 'blackout' || prev.mode === 'shield'
            ? prev
            : { active: true, mode: 'blur', reason: 'Return to the window to continue reading' }
        );
      } else {
        setPrivacyState((prev) => (prev.mode === 'blur' ? { active: false, mode: 'blur', reason: '' } : prev));
      }
    };

    const onFsChange = () => {
      const nowFs = Boolean(document.fullscreenElement);
      setIsFullscreen(nowFs);
      if (nowFs) {
        wasFullscreenRef.current = true;
      } else if (wasFullscreenRef.current && !manualFsToggleRef.current && !closingRef.current) {
        // Browser native Escape exits fullscreen before page keydown; close the reader automatically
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

    // Best-effort wrapper on getDisplayMedia to black out viewer when screen recording/sharing starts
    const md = navigator.mediaDevices;
    const origGetDisplayMedia = md?.getDisplayMedia ? md.getDisplayMedia.bind(md) : null;
    if (md && origGetDisplayMedia) {
      md.getDisplayMedia = async () => {
        triggerCaptureDeterrent(
          'SCREEN_SHARE_API',
          'Screen sharing / recording request blocked while Protected Reader is active.',
          'blackout'
        );
        throw new DOMException('Screen capture disabled during secure PDF reading.', 'NotAllowedError');
      };
    }

    return () => {
      window.print = origPrint;
      styleEl.remove();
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
  }, [
    triggerCaptureDeterrent,
    showNotice,
    handleCloseReader,
    onClose,
    viewMode,
    pageNum,
    goToPage,
    material?.id
  ]);

  // Guard diagonal overlay watermark against DevTools deletion/hiding
  useEffect(() => {
    if (!viewportRef.current) return;
    const obs = new MutationObserver(() => {
      const wm = watermarkLayerRef.current;
      if (!wm || !viewportRef.current?.contains(wm)) {
        triggerCaptureDeterrent('DOM_TAMPER', 'Watermark overlay tampering detected.', 'shield');
        return;
      }
      const st = window.getComputedStyle(wm);
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.05) {
        triggerCaptureDeterrent('DOM_TAMPER', 'Watermark overlay visibility altered.', 'shield');
      }
    });
    obs.observe(viewportRef.current, { childList: true, subtree: true, attributes: true });
    return () => obs.disconnect();
  }, [triggerCaptureDeterrent]);

  // Ctrl/Cmd + Mouse Wheel Zoom
  const handleWheelZoom = useCallback((e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      setScale((s) => clampZoom(s + delta));
    }
  }, []);

  // Touch Pinch-to-Zoom & Swipe Page Turn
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
      const dist = Math.hypot(dx, dy);
      const ratio = dist / touchStateRef.current.pinchDist;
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

  // Presentation / Fullscreen toggle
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

  const pagesToRender = useMemo(() => {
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
  }, [numPages, viewMode, pageNum]);

  const wmTiles = Array.from({ length: 18 }, (_, i) => i);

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
      className="technik-secure-reader-root"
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
        WebkitTouchCallout: 'none'
      }}
    >
      {/* Top Toolbar (No Print / No Download / No Save UI anywhere!) */}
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
        {/* Left: Sidebar toggle + Title */}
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
              {docMeta.title}
            </div>
          </div>
        </div>

        {/* Center: Page Navigation, Zoom, Fit, View Mode, Rotate */}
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
            <span style={{ color: '#64748b' }}>/ {numPages || '—'}</span>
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

          {/* View Modes: Single, Continuous, Two-Page Spread */}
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

          {/* Rotate Counterclockwise / Clockwise */}
          <button type="button" onClick={() => setRotation((r) => normalizeRotation(r - 90))} style={btnStyle} title="Rotate Counterclockwise">
            <RotateCcw size={14} />
          </button>
          <button type="button" onClick={() => setRotation((r) => normalizeRotation(r + 90))} style={btnStyle} title="Rotate Clockwise">
            <RotateCw size={14} />
          </button>
        </div>

        {/* Right: Search, Fullscreen, Properties, Theme, Shortcuts Help, Close */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              setTimeout(() => searchInputRef.current?.focus(), 30);
            }}
            style={btnStyle}
            title="Search Text"
            aria-label="Search Text"
          >
            <Search size={14} />
          </button>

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

      {/* Collapsible Text Search Bar */}
      {searchOpen && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            padding: '8px 16px',
            background: isLight ? '#eef2ff' : '#1e1b4b',
            borderBottom: isLight ? '1px solid #c7d2fe' : '1px solid rgba(99, 102, 241, 0.4)',
            zIndex: 10018
          }}
        >
          <Search size={14} color="#6366f1" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                jumpToSearchMatch(activeMatchIdx + (e.shiftKey ? -1 : 1));
              }
            }}
            placeholder="Find in PDF..."
            style={{
              width: '220px',
              padding: '5px 10px',
              borderRadius: '8px',
              border: '1px solid #6366f1',
              background: isLight ? '#ffffff' : '#0f172a',
              color: isLight ? '#0f172a' : '#f8fafc',
              fontSize: '0.82rem',
              outline: 'none'
            }}
          />
          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: isLight ? '#4338ca' : '#c7d2fe' }}>
            {searchQuery.trim()
              ? searchResults.total > 0
                ? `${activeMatchIdx + 1} / ${searchResults.total} matches`
                : '0 matches'
              : 'Type to search'}
          </span>
          <button
            type="button"
            onClick={() => jumpToSearchMatch(activeMatchIdx - 1)}
            disabled={searchResults.total === 0}
            style={btnStyle}
            title="Previous Match"
          >
            <ChevronUp size={14} />
          </button>
          <button
            type="button"
            onClick={() => jumpToSearchMatch(activeMatchIdx + 1)}
            disabled={searchResults.total === 0}
            style={btnStyle}
            title="Next Match"
          >
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery('');
            }}
            style={btnStyle}
            title="Close Search (Escape)"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* PrintScreen / Deterrent Notice Toast */}
      {noticeBanner && (
        <div
          style={{
            position: 'fixed',
            bottom: '44px',
            right: '20px',
            zIndex: 10050,
            background: '#0f172a',
            color: '#f8fafc',
            borderLeft: '4px solid #f43f5e',
            borderRadius: '10px',
            padding: '10px 14px',
            fontSize: '0.8rem',
            fontWeight: 600,
            boxShadow: '0 12px 30px rgba(0,0,0,0.45)'
          }}
        >
          {noticeBanner}
        </div>
      )}

      {/* Body: Optional Left Sidebar + Viewport */}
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

        {/* Main Scrollable Reader Canvas Viewport */}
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
              <style>{`
                @keyframes technikPdfSweep {
                  0% { transform: translateX(-60%); }
                  100% { transform: translateX(220%); }
                }
              `}</style>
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
                    color: '#ffffff',
                    boxShadow: '0 10px 24px rgba(99, 102, 241, 0.35)'
                  }}
                >
                  <Loader2 size={26} className="animate-spin" />
                </div>

                <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.06em', color: '#6366f1', textTransform: 'uppercase', marginBottom: '6px' }}>
                  Protected Document Session
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '6px', wordBreak: 'break-word' }}>
                  {docMeta.title}
                </div>
                {(docMeta.className || docMeta.subjectName) && (
                  <div style={{ fontSize: '0.78rem', color: isLight ? '#64748b' : '#94a3b8', marginBottom: '16px' }}>
                    {[docMeta.className, docMeta.subjectName].filter(Boolean).join(' • ')}
                  </div>
                )}

                {/* Progress Track */}
                <div
                  style={{
                    width: '100%',
                    height: '8px',
                    borderRadius: '999px',
                    background: isLight ? '#e2e8f0' : 'rgba(148, 163, 184, 0.18)',
                    overflow: 'hidden',
                    marginBottom: '10px',
                    position: 'relative'
                  }}
                >
                  {loadingStage === 'streaming' && loadProgress.percent === null ? (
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
                            ? Math.max(8, Math.round((loadProgress.percent || 10) * 0.65))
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

                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: isLight ? '#334155' : '#cbd5e1', marginBottom: '14px' }}>
                  {loadingStage === 'streaming'
                    ? loadProgress.total > 0
                      ? `Downloading watermarked PDF... ${loadProgress.percent ?? 0}% (${formatBytesShort(loadProgress.loaded)} / ${formatBytesShort(loadProgress.total)})`
                      : loadProgress.loaded > 0
                        ? `Streaming protected PDF... ${formatBytesShort(loadProgress.loaded)}`
                        : 'Connecting to secure stream...'
                    : loadingStage === 'initializing'
                      ? 'Initializing PDF engine & verifying structure...'
                      : 'Rendering Page 1 & forensic watermark...'}
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {[
                    { key: 'streaming', label: '1. Stream' },
                    { key: 'initializing', label: '2. Verify' },
                    { key: 'rendering', label: '3. Render' }
                  ].map((st, idx) => {
                    const order = { streaming: 0, initializing: 1, rendering: 2, ready: 3 };
                    const cur = order[loadingStage] ?? 0;
                    const done = cur > idx;
                    const active = cur === idx;
                    return (
                      <span
                        key={st.key}
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: '999px',
                          background: done
                            ? 'rgba(16, 185, 129, 0.16)'
                            : active
                              ? 'rgba(99, 102, 241, 0.2)'
                              : isLight
                                ? '#f1f5f9'
                                : 'rgba(255, 255, 255, 0.06)',
                          color: done ? '#10b981' : active ? '#6366f1' : '#64748b'
                        }}
                      >
                        {st.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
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
                filter: privacyState.active
                  ? privacyState.mode === 'blackout'
                    ? 'brightness(0)'
                    : 'blur(20px)'
                  : 'none',
                transition: 'opacity 0.18s ease, filter 0.14s ease'
              }}
            >
              {pagesToRender.map((pNum) => (
                <PdfPageCanvas
                  key={`${pNum}-${viewMode}`}
                  pdfDoc={pdfDoc}
                  pageNum={pNum}
                  scale={scale}
                  rotation={rotation}
                  watermarkText={watermarkText}
                  watermarkSubLine={watermarkMeta || schoolIdentity}
                  liveStamp={liveStamp}
                  searchQuery={searchQuery}
                  activeMatch={activeMatch}
                  onPageMetrics={handlePageMetrics}
                  onVisiblePage={viewMode === 'continuous' ? handleVisiblePage : undefined}
                  onPageRendered={handlePageRendered}
                />
              ))}
            </div>
          )}

          {/* Persistent Diagonal Overlay Watermark (updates every few seconds, tamper-guarded) */}
          <div
            ref={watermarkLayerRef}
            aria-hidden="true"
            style={{
              position: 'fixed',
              inset: '60px 0 30px 0',
              pointerEvents: 'none',
              zIndex: 10005,
              overflow: 'hidden',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '48px',
              padding: '40px'
            }}
          >
            {wmTiles.map((idx) => (
              <div
                key={idx}
                style={{
                  transform: 'rotate(-28deg)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center'
                }}
              >
                <span
                  style={{
                    fontSize: '1.15rem',
                    fontWeight: 900,
                    letterSpacing: '0.18em',
                    color: isLight ? 'rgba(67, 56, 202, 0.13)' : 'rgba(165, 180, 252, 0.14)'
                  }}
                >
                  {watermarkText}
                </span>
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontFamily: 'monospace',
                    fontWeight: 700,
                    color: isLight ? 'rgba(15, 23, 42, 0.2)' : 'rgba(148, 163, 184, 0.25)'
                  }}
                >
                  {watermarkMeta || schoolIdentity} • {liveStamp}
                </span>
              </div>
            ))}
          </div>

          {/* Focus / Visibility Blur & Capture Blackout Curtain */}
          {privacyState.active && (
            <div
              style={{
                position: 'fixed',
                inset: '56px 0 0 0',
                zIndex: 10030,
                background: privacyState.mode === 'blackout' ? '#000000' : 'rgba(2, 6, 23, 0.85)',
                backdropFilter: 'blur(20px)',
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
                {privacyState.mode === 'blur'
                  ? 'Return to the window to continue reading'
                  : 'Protected Content Shield Active'}
              </h3>
              <p style={{ maxWidth: '460px', margin: '0 0 18px', fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                {privacyState.reason || 'Return to the window to continue reading.'}
              </p>
              {privacyState.mode !== 'blur' && (
                <button
                  type="button"
                  onClick={() => setPrivacyState({ active: false, mode: 'blur', reason: '' })}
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

      {/* Bottom Security Bar */}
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
        <span>Read-Only Protected Mode • Print, Download &amp; Screen Capture Disabled • {schoolIdentity}</span>
        <span>Arrows: Navigate • Esc: Close • Live Watermark: {liveStamp}</span>
      </div>

      {/* Dialogs */}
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
