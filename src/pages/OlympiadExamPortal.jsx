import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Monitor,
  Camera,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Award,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  Lock,
  Maximize,
  Flag,
  Check,
  X,
  FileText,
  User,
  School,
  Sparkles,
  AlertCircle,
  HelpCircle,
  Send,
  Eye,
  Radio,
  BookOpen,
  Info
} from 'lucide-react';
import {
  verifyExamAccessApi,
  startExamSessionApi,
  sendExamHeartbeatApi,
  saveExamAnswerApi,
  logProctorEventApi,
  interruptExamSessionApi,
  blockExamSessionApi,
  getExamResultApi,
  submitExamApi
} from '../services/api';


/**
 * ============================================================================
 * Function      : OlympiadExamPortal
 * Module / Part : Page Component (Proctored Olympiad Examination Portal)
 * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (App.jsx)
 * Description   : Renders and orchestrates the full-screen proctored Olympiad
 *                 examination lifecycle including access code verification,
 *                 screen-share preflight, walkthrough guide, live anti-cheat
 *                 exam workspace, timer/heartbeat sync, and final submission.
 * Parameters    : None (uses router navigation, URL search params, and state)
 * Returns       : JSX.Element representing the current exam phase view
 * Conditions    :
 *   - Condition 1: Auto-verifies candidate if `code` query param is present
 *   - Condition 2: Routes across VERIFY, PREFLIGHT, INTRO, EXAM, BLOCKED,
 *                  RESUME_INTERRUPT_PROMPT, PAUSED_ERROR, and SUBMITTED phases
 *   - Condition 3: Enforces fullscreen, screen sharing, and tab-switch locks
 * Side Effects  : API calls to exam endpoints, media stream capture, timers,
 *                 fullscreen requests, and window/document proctoring listeners
 * ============================================================================
 */
export default function OlympiadExamPortal() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Phase: 'VERIFY' | 'PREFLIGHT' | 'INTRO' | 'EXAM' | 'BLOCKED' | 'RESUME_INTERRUPT_PROMPT' | 'SUBMITTED' | 'PAUSED_ERROR'
  const [phase, setPhase] = useState('VERIFY');


  // Candidate & Test Configuration
  const [accessCodeInput, setAccessCodeInput] = useState(() => location.state?.accessCode || searchParams.get('code') || '');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [examData, setExamData] = useState(null);

  // Pre-flight checks state (Webcam removed: only screen sharing required)
  const [screenStream, setScreenStream] = useState(null);
  const [screenReady, setScreenReady] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [preflightError, setPreflightError] = useState('');

  // Live Exam State
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { "1": 0, "2": 3 }
  const [markedForReview, setMarkedForReview] = useState(new Set());
  const [timeRemaining, setTimeRemaining] = useState(3600); // in seconds
  const [violationsCount, setViolationsCount] = useState(0);
  const [screenShareActive, setScreenShareActive] = useState(true);
  const [isPausedScreenShare, setIsPausedScreenShare] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockedReason, setBlockedReason] = useState('');
  const [showWarningModal, setShowWarningModal] = useState(null); // { title, message }
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);
  const [paletteFilter, setPaletteFilter] = useState('ALL'); // 'ALL' | 'ANSWERED' | 'REVIEW' | 'UNANSWERED'
  const [proctorToast, setProctorToast] = useState(null);
  const [introStep, setIntroStep] = useState(0); // Guide step: 0-3


  // Video Ref
  const screenVideoRef = useRef(null);
  const sidebarScreenRef = useRef(null);

  // Fresh state refs for synchronous event handlers (beforeunload / tab switch)
  const isBlockedRef = useRef(false);
  const phaseRef = useRef('VERIFY');
  const timeRemainingRef = useRef(3600);
  const currentQIndexRef = useRef(0);
  const answersRef = useRef({});
  const submitExamRef = useRef(null);
  const autoVerifiedCodeRef = useRef('');

  useEffect(() => {
    isBlockedRef.current = isBlocked;
    phaseRef.current = phase;
    timeRemainingRef.current = timeRemaining;
    currentQIndexRef.current = currentQIndex;
    answersRef.current = answers;
  }, [isBlocked, phase, timeRemaining, currentQIndex, answers]);

  // Auto-verify once per access code passed via state or initial URL query, then keep URL bar clean
  useEffect(() => {
    const codeFromUrl = (location.state?.accessCode || searchParams.get('code') || '').trim();
    if (location.search) {
      navigate(location.pathname, {
        replace: true,
        state: { ...(location.state || {}), accessCode: codeFromUrl },
      });
    }
    if (codeFromUrl && !examData && autoVerifiedCodeRef.current !== codeFromUrl) {
      autoVerifiedCodeRef.current = codeFromUrl;
      handleVerifyCode(codeFromUrl);
    }
  }, [searchParams, location.search, location.pathname, location.state, examData, navigate]);

  // Show a temporary proctor toast notification
  /**
   * ============================================================================
   * Function      : notifyProctor
   * Module / Part : Inner Helper (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Displays a transient proctor alert toast banner in the
   *                 top-right corner and auto-dismisses it after 4.5 seconds.
   * Parameters    : msg (string), type ('info' | 'success' | 'warning' | 'error')
   * Returns       : void (updates `proctorToast` state)
   * Conditions    :
   *   - Condition 1: Defaults `type` to 'info' when omitted
   *   - Condition 2: Assigns unique timestamp `id` to the toast payload
   *   - Condition 3: Clears `proctorToast` state unconditionally after 4500ms
   * Side Effects  : Updates React state and schedules a 4500ms setTimeout timer
   * ============================================================================
   */
  const notifyProctor = (msg, type = 'info') => {
    setProctorToast({ msg, type, id: Date.now() });
    setTimeout(() => {
      setProctorToast(null);
    }, 4500);
  };

  // --------------------------------------------------------------------------
  // STEP 1: VERIFY ACCESS CODE
  // --------------------------------------------------------------------------
  /**
   * ============================================================================
   * Function      : handleVerifyCode
   * Module / Part : Inner Async Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Validates the candidate access code with the backend API,
   *                 restores saved answers/question index/time remaining, and
   *                 transitions the portal into the appropriate exam phase.
   * Parameters    : codeToVerify (optional string override from URL param)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Rejects empty trimmed uppercase code with `verifyError`
   *   - Condition 2: Restores `savedAnswers`, `currentQuestion`, and timer from
   *                  `timeRemaining` or `allocatedDuration * 60`
   *   - Condition 3: Branches on status (SUBMITTED, BLOCKED, RESUME_ALLOWED/
   *                  autoResume, PAUSED without resumeAllowed, or PREFLIGHT)
   * Side Effects  : Calls `verifyExamAccessApi` and updates exam phase states
   * ============================================================================
   */
  const handleVerifyCode = async (codeToVerify) => {
    const code = (codeToVerify || accessCodeInput || '').trim().toUpperCase();
    if (!code) {
      setVerifyError('Please enter your 8-character Olympiad Access Code (e.g. TECH-4892)');
      return;
    }

    setVerifyLoading(true);
    setVerifyError('');

    try {
      const data = await verifyExamAccessApi(code);
      setExamData(data);

      // Restore saved answers and current question index if resuming
      if (data.savedAnswers) {
        setAnswers(data.savedAnswers);
      }
      if (typeof data.currentQuestion === 'number' && data.currentQuestion >= 0) {
        setCurrentQIndex(data.currentQuestion);
      }
      if (typeof data.timeRemaining === 'number' && data.timeRemaining > 0) {
        setTimeRemaining(data.timeRemaining);
      } else if (data.allocatedDuration) {
        setTimeRemaining(data.allocatedDuration * 60);
      }

      // Check candidate status
      if (data.status === 'SUBMITTED') {
        setPhase('SUBMITTED');
        setSubmissionResult({
          studentName: data.studentName,
          accessCode: data.accessCode,
          totalQuestions: data.totalQuestions || (data.questions ? data.questions.length : 0),
          alreadySubmitted: true
        });
      } else if (data.blocked || data.status === 'BLOCKED') {
        setIsBlocked(true);
        setBlockedReason(data.blockedReason || 'Tab Switch Violation');
        setPhase('BLOCKED');
      } else if (data.status === 'RESUME_ALLOWED' || data.resumeAllowed || data.autoResume) {
        // Interrupted session (window closed, network loss, power outage) with auto-resume permitted
        setPhase('RESUME_INTERRUPT_PROMPT');
      } else if (data.status === 'PAUSED' && !data.resumeAllowed) {
        setPhase('PAUSED_ERROR');
      } else {
        // Ready for pre-flight check or fresh start
        setPhase('PREFLIGHT');
      }
    } catch (err) {
      setVerifyError(err.message || 'Invalid Access Code. Please check the code sent to your registered email.');
    } finally {
      setVerifyLoading(false);
    }
  };

  // Re-check if admin enabled resume while in PAUSED_ERROR phase
  /**
   * ============================================================================
   * Function      : handleCheckResumeApproval
   * Module / Part : Inner Async Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Polls backend verification during PAUSED_ERROR phase to
   *                 check whether an administrator has authorized session resume.
   * Parameters    : None (reads `examData?.accessCode`)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Returns early if `examData?.accessCode` is missing
   *   - Condition 2: Transitions to BLOCKED if session was blocked, or PREFLIGHT
   *                  when `resumeAllowed`, `RESUME_ALLOWED`, or `NOT_STARTED`
   *   - Condition 3: Catches API errors and surfaces warning/error via toast
   * Side Effects  : Calls `verifyExamAccessApi`, updates loading/phase/examData
   * ============================================================================
   */
  const handleCheckResumeApproval = async () => {
    if (!examData?.accessCode) return;
    setVerifyLoading(true);
    try {
      const data = await verifyExamAccessApi(examData.accessCode);
      setExamData(data);
      if (data.blocked || data.status === 'BLOCKED') {
        setIsBlocked(true);
        setBlockedReason(data.blockedReason || 'Tab Switch Security Violation');
        setPhase('BLOCKED');
      } else if (data.resumeAllowed || data.status === 'RESUME_ALLOWED' || data.status === 'NOT_STARTED') {
        notifyProctor('Admin approved test resume! You may now proceed.', 'success');
        setPhase('PREFLIGHT');
      } else {
        notifyProctor('Resume not yet approved by Admin. Please wait or contact support.', 'warning');
      }
    } catch (err) {
      notifyProctor(err.message, 'error');
    } finally {
      setVerifyLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // STEP 2: PRE-FLIGHT HARDWARE & SCREEN SHARE VERIFICATION (NO WEBCAM REQUIRED)
  // --------------------------------------------------------------------------
  /**
   * ============================================================================
   * Function      : requestScreenShare
   * Module / Part : Inner Async Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Prompts the candidate to share their entire monitor via
   *                 `getDisplayMedia`, attaches stream stop listeners, and binds
   *                 the live feed to the preview video element.
   * Parameters    : None (reads `examData?.accessCode`, `screenVideoRef`)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Throws error if `navigator.mediaDevices.getDisplayMedia`
   *                  is unavailable in the current browser
   *   - Condition 2: Binds `track.onended` to pause exam and log proctor event
   *   - Condition 3: Sets `preflightError` and resets `screenReady` on denial
   * Side Effects  : Requests display capture permission, assigns `srcObject`,
   *                 and calls `logProctorEventApi` if track ends prematurely
   * ============================================================================
   */
  const requestScreenShare = async () => {
    setPreflightError('');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        throw new Error('Your browser does not support screen sharing. Please use Google Chrome, Edge, or Firefox.');
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'monitor',
          cursor: 'always'
        },
        audio: false
      });

      // Handle user manually clicking "Stop Sharing" in browser chrome
      const track = stream.getVideoTracks()[0];
      track.onended = () => {
        setScreenReady(false);
        setScreenShareActive(false);
        setIsPausedScreenShare(true);
        if (examData?.accessCode) {
          logProctorEventApi({
            accessCode: examData.accessCode,
            event: {
              timestamp: new Date().toISOString(),
              eventType: 'SCREEN_SHARE_STOPPED',
              details: 'Candidate stopped screen sharing stream'
            }
          }).catch(() => {});
        }
      };

      setScreenStream(stream);
      setScreenReady(true);
      setScreenShareActive(true);
      setIsPausedScreenShare(false);

      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = stream;
      }
      notifyProctor('Screen sharing stream connected successfully!', 'success');
    } catch (err) {
      setPreflightError(err.message || 'Permission to share screen was denied. Full-screen sharing is mandatory for proctored tests.');
      setScreenReady(false);
    }
  };

  // Connect video elements when preflight is active
  useEffect(() => {
    if (phase === 'PREFLIGHT') {
      if (screenStream && screenVideoRef.current) {
        screenVideoRef.current.srcObject = screenStream;
      }
    } else if (phase === 'EXAM') {
      if (screenStream && sidebarScreenRef.current) {
        sidebarScreenRef.current.srcObject = screenStream;
      }
    }
  }, [phase, screenStream]);

  // Launch Intro/Guide Page (not yet starting exam timer)
  /**
   * ============================================================================
   * Function      : handleProceedToIntro
   * Module / Part : Inner Async Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Validates preflight readiness (screen share active and
   *                 honor code accepted) before transitioning to the INTRO guide.
   * Parameters    : None (reads `screenReady`, `rulesAccepted`)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Blocks transition with `preflightError` if `!screenReady`
   *   - Condition 2: Blocks transition with `preflightError` if `!rulesAccepted`
   *   - Condition 3: Resets `introStep` to 0 and sets `phase` to 'INTRO'
   * Side Effects  : Updates `preflightError`, `introStep`, and `phase` states
   * ============================================================================
   */
  const handleProceedToIntro = async () => {
    if (!screenReady) {
      setPreflightError('Mandatory: Please share your entire screen before proceeding.');
      return;
    }
    if (!rulesAccepted) {
      setPreflightError('Please accept the Olympiad Code of Honor & Proctoring Rules.');
      return;
    }
    setIntroStep(0);
    setPhase('INTRO');
  };

  // Launch Live Exam Session from Intro page
  /**
   * ============================================================================
   * Function      : handleStartExam
   * Module / Part : Inner Async Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Re-verifies screen share and rule acceptance, requests browser
   *                 fullscreen mode, notifies the backend to start the session,
   *                 and enters the live EXAM workspace.
   * Parameters    : None (reads `screenReady`, `rulesAccepted`, `examData`)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Guards against missing `screenReady` or `!rulesAccepted`
   *   - Condition 2: Attempts `requestFullscreen` and silently ignores rejection
   *   - Condition 3: Catches `startExamSessionApi` errors into `preflightError`
   * Side Effects  : Requests DOM fullscreen, calls `startExamSessionApi`, sets
   *                 `phase` to 'EXAM', and triggers a success proctor toast
   * ============================================================================
   */
  const handleStartExam = async () => {

    if (!screenReady) {
      setPreflightError('Mandatory: Please share your entire screen before proceeding.');
      return;
    }
    if (!rulesAccepted) {
      setPreflightError('Please accept the Olympiad Code of Honor & Proctoring Rules.');
      return;
    }

    try {
      // Enter Fullscreen mode
      if (document.documentElement.requestFullscreen) {
        try {
          await document.documentElement.requestFullscreen();
        } catch (e) {
          // Fullscreen bypassed
        }
      }

      // Notify backend session started
      await startExamSessionApi({
        accessCode: examData.accessCode,
        screenShareActive: true
      });

      setPhase('EXAM');
      notifyProctor('Exam session initialized. Proctoring system active.', 'success');
    } catch (err) {
      setPreflightError(err.message || 'Failed to start exam session');
    }
  };

  // Helper to capture a lightweight JPEG snapshot of the student screen for Admin live monitoring
  /**
   * ============================================================================
   * Function      : captureScreenSnapshot
   * Module / Part : Memoized Inner Helper (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Captures a resized 480x270 JPEG data-URL snapshot from the
   *                 active screen-share `<video>` element for live admin monitoring.
   * Parameters    : None (depends on `screenStream`, `screenVideoRef`, `sidebarScreenRef`)
   * Returns       : string (base64 JPEG data URL) or null if unavailable
   * Conditions    :
   *   - Condition 1: Returns null if video ref or `screenStream` is missing
   *   - Condition 2: Returns null if video dimensions (`videoWidth`/`videoHeight`) are 0
   *   - Condition 3: Catches canvas draw/export errors and returns null safely
   * Side Effects  : Creates an offscreen HTML `<canvas>` element transiently
   * ============================================================================
   */
  const captureScreenSnapshot = useCallback(() => {
    const video = screenVideoRef.current || sidebarScreenRef.current;
    if (!video || !screenStream) return null;
    try {
      const w = video.videoWidth || 640;
      const h = video.videoHeight || 360;
      if (w === 0 || h === 0) return null;
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 270;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.5);
    } catch {
      return null;
    }
  }, [screenStream]);

  // --------------------------------------------------------------------------
  // STEP 3: ANTI-CHEATING GUARDS & LIVE PROCTORING DETECTORS
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (phase !== 'EXAM') return;

    // Detect Tab Switch / Window Blur -> Permanently block candidate until test timer ends
    /**
     * ==========================================================================
     * Function      : handleVisibilityChange
     * Module / Part : Inner Event Handler (OlympiadExamPortal)
     * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
     * Description   : Detects tab switches or minimized windows via `document.hidden`
     *                 during an active exam and immediately locks the session.
     * Parameters    : None (reads `document.hidden`, `phaseRef`, `isBlockedRef`)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Fires only when `document.hidden` is true, `phaseRef` is
     *                  'EXAM', and `!isBlockedRef.current`
     *   - Condition 2: Updates `isBlockedRef`, `isBlocked`, `blockedReason`,
     *                  `phase` ('BLOCKED'), and increments `violationsCount`
     *   - Condition 3: Reports block only if `examData?.accessCode` exists
     * Side Effects  : Calls `blockExamSessionApi` and locks the exam UI
     * ==========================================================================
     */
    const handleVisibilityChange = () => {
      if (document.hidden && phaseRef.current === 'EXAM' && !isBlockedRef.current) {
        isBlockedRef.current = true;
        setIsBlocked(true);
        setBlockedReason('TAB_SWITCH');
        setPhase('BLOCKED');
        setViolationsCount(prev => prev + 1);

        if (examData?.accessCode) {
          blockExamSessionApi({
            accessCode: examData.accessCode,
            reason: 'TAB_SWITCH',
            details: 'Candidate navigated away from the exam tab / switched tabs or opened a new tab.'
          }).catch(() => {});
        }
      }
    };

    /**
     * ==========================================================================
     * Function      : handleWindowBlur
     * Module / Part : Inner Event Handler (OlympiadExamPortal)
     * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
     * Description   : Handles browser window focus loss during the exam, locking
     *                 on hidden documents or warning on external focus loss.
     * Parameters    : None (reads `phaseRef`, `isBlockedRef`, `document.hidden`)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Acts only when `phaseRef.current === 'EXAM'` and not blocked
     *   - Condition 2: Delegates to `handleVisibilityChange` if `document.hidden`
     *   - Condition 3: Displays a warning toast when window blurs while visible
     * Side Effects  : May invoke `handleVisibilityChange` or `notifyProctor`
     * ==========================================================================
     */
    const handleWindowBlur = () => {
      if (phaseRef.current === 'EXAM' && !isBlockedRef.current) {
        // If window is blurred and document hidden, it's a tab/window switch
        if (document.hidden) {
          handleVisibilityChange();
        } else {
          notifyProctor('Warning: Exam window lost focus. Moving to another window is prohibited!', 'warning');
        }
      }
    };

    // Detect Fullscreen Exit
    /**
     * ==========================================================================
     * Function      : handleFullscreenChange
     * Module / Part : Inner Event Handler (OlympiadExamPortal)
     * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
     * Description   : Monitors browser fullscreen exit events during the EXAM
     *                 phase, prompts re-entry via modal, and logs the violation.
     * Parameters    : None (reads `document.fullscreenElement`, `phase`, `examData`)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Triggers only if `!document.fullscreenElement` and `phase === 'EXAM'`
     *   - Condition 2: Opens `showWarningModal` instructing fullscreen re-entry
     *   - Condition 3: Logs `FULLSCREEN_EXIT` if `examData?.accessCode` is present
     * Side Effects  : Updates modal state and calls `logProctorEventApi`
     * ==========================================================================
     */
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && phase === 'EXAM') {
        setShowWarningModal({
          title: '⚠️ Fullscreen Mode Exited',
          message: 'The proctored exam requires active fullscreen mode. Please click Re-Enter Fullscreen to continue your test.'
        });
        if (examData?.accessCode) {
          logProctorEventApi({
            accessCode: examData.accessCode,
            event: {
              timestamp: new Date().toISOString(),
              eventType: 'FULLSCREEN_EXIT',
              details: 'Candidate exited browser fullscreen mode'
            }
          }).catch(() => {});
        }
      }
    };

    // Block right-click context menu and copy-paste shortcuts
    /**
     * ==========================================================================
     * Function      : handleContextMenu
     * Module / Part : Inner Event Handler (OlympiadExamPortal)
     * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
     * Description   : Disables the browser's right-click context menu while the
     *                 candidate is inside the proctored EXAM phase.
     * Parameters    : e (MouseEvent)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Registered only during `phase === 'EXAM'`
     *   - Condition 2: Invokes `e.preventDefault()` unconditionally on event
     *   - Condition 3: Cleaned up automatically when effect unmounts
     * Side Effects  : Prevents default browser context menu behavior
     * ==========================================================================
     */
    const handleContextMenu = (e) => e.preventDefault();
    /**
     * ==========================================================================
     * Function      : handleKeyDown
     * Module / Part : Inner Event Handler (OlympiadExamPortal)
     * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
     * Description   : Intercepts and blocks restricted clipboard, tab/window,
     *                 print, and developer-tools keyboard shortcuts during exam.
     * Parameters    : e (KeyboardEvent)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Matches Ctrl + (c, v, u, a, p, s, t, n, w) case-insensitively
     *   - Condition 2: Matches `F12` key for browser DevTools
     *   - Condition 3: Matches Ctrl + Shift + (i, j, c) and notifies candidate
     * Side Effects  : Calls `e.preventDefault()` and triggers warning toast
     * ==========================================================================
     */
    const handleKeyDown = (e) => {
      // Block Ctrl+C, Ctrl+V, Ctrl+U, F12, Ctrl+Shift+I, Ctrl+T, Ctrl+N
      if (
        (e.ctrlKey && ['c', 'v', 'u', 'a', 'p', 's', 't', 'n', 'w'].includes(e.key.toLowerCase())) ||
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()))
      ) {
        e.preventDefault();
        notifyProctor('Keyboard shortcut restricted in proctored mode.', 'warning');
      }
    };

    // Handle Chrome Window Closed / Network Interruption -> Mark as Auto-Resume
    /**
     * ==========================================================================
     * Function      : handleBeforeUnload
     * Module / Part : Inner Event Handler (OlympiadExamPortal)
     * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
     * Description   : Persists exam progress and marks the session as an
     *                 accidental interruption when the browser closes or unloads.
     * Parameters    : None (reads `phaseRef`, `examData`, `isBlockedRef`, state refs)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Executes only during `phaseRef.current === 'EXAM'`
     *   - Condition 2: Requires valid `examData?.accessCode`
     *   - Condition 3: Skips interrupt API if session is already blocked
     * Side Effects  : Dispatches `interruptExamSessionApi` with latest state refs
     * ==========================================================================
     */
    const handleBeforeUnload = () => {
      if (phaseRef.current === 'EXAM' && examData?.accessCode && !isBlockedRef.current) {
        interruptExamSessionApi({
          accessCode: examData.accessCode,
          timeRemaining: timeRemainingRef.current,
          currentQuestion: currentQIndexRef.current,
          answers: answersRef.current,
          reason: 'CHROME_WINDOW_CLOSED'
        });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
    };
  }, [phase, examData]);

  // --------------------------------------------------------------------------
  // STEP 4: REAL-TIME COUNTDOWN TIMER (RUNS IN EXAM & BLOCKED STATES)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (phase !== 'EXAM' && phase !== 'BLOCKED') return;

    const timerInterval = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          clearInterval(timerInterval);
          if (phase === 'EXAM') {
            submitExamRef.current?.(true); // Auto-submit with latest answersRef when time expires
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerInterval);
  }, [phase]);

  // Periodic heartbeat every 4 seconds to sync screen snapshot with backend & detect admin time adjustments / unblock
  useEffect(() => {
    if ((phase !== 'EXAM' && phase !== 'BLOCKED') || !examData?.accessCode) return;

    const heartbeatInterval = setInterval(async () => {
      try {
        const snapshot = captureScreenSnapshot();
        const res = await sendExamHeartbeatApi({
          accessCode: examData.accessCode,
          timeRemaining,
          currentQuestion: currentQIndex,
          answers,
          screenShareActive,
          screenSnapshot: snapshot || undefined,
          blocked: isBlocked,
          blockedReason: isBlocked ? 'TAB_SWITCH' : undefined,
          violations: []
        });

        // If admin unblocked candidate from admin console
        if (isBlocked && (res.status === 'RESUME_ALLOWED' || res.resumeAllowed || !res.blocked)) {
          isBlockedRef.current = false;
          setIsBlocked(false);
          setPhase('EXAM');
          notifyProctor('Admin unblocked your test session! You may now continue.', 'success');
        }

        // If admin extended or modified time on backend, sync client timer
        if (res.timeRemaining && Math.abs(res.timeRemaining - timeRemaining) > 60) {
          const diffMins = Math.round((res.timeRemaining - timeRemaining) / 60);
          setTimeRemaining(res.timeRemaining);
          if (diffMins > 0) {
            notifyProctor(`Proctor Update: +${diffMins} minutes added to your test session!`, 'success');
          }
        }

        // If backend says already submitted
        if (res.status === 'SUBMITTED') {
          setPhase('SUBMITTED');
        }
      } catch (err) {
        // Heartbeat blip, will retry on next tick
      }
    }, 4000);

    return () => clearInterval(heartbeatInterval);
  }, [phase, examData, timeRemaining, currentQIndex, answers, screenShareActive, isBlocked, captureScreenSnapshot]);

  // --------------------------------------------------------------------------
  // STEP 5: ANSWER SELECTION & PALETTE NAVIGATION
  // --------------------------------------------------------------------------
  const questions = examData?.questions || [];
  const currentQ = questions[currentQIndex] || null;
  const currentQNum = currentQ ? (currentQ.questionNumber || currentQIndex + 1) : 1;
  const currentSelectedOpt = answers[String(currentQNum)] !== undefined ? answers[String(currentQNum)] : -1;

  /**
   * ============================================================================
   * Function      : handleSelectOption
   * Module / Part : Inner Event Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Records the candidate's selected MCQ option in local state
   *                 and persists the answer immediately to the backend service.
   * Parameters    : optIdx (number - zero-based index of the chosen option)
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Maps `currentQNum` to string key inside `answers` state
   *   - Condition 2: Sends answer payload only if `examData?.accessCode` exists
   *   - Condition 3: Swallows transient save API errors silently (heartbeat syncs)
   * Side Effects  : Updates `answers` state and invokes `saveExamAnswerApi`
   * ============================================================================
   */
  const handleSelectOption = (optIdx) => {
    const qKey = String(currentQNum);
    const updated = { ...answers, [qKey]: optIdx };
    setAnswers(updated);

    // Save immediately to backend
    if (examData?.accessCode) {
      saveExamAnswerApi({
        accessCode: examData.accessCode,
        questionNumber: currentQNum,
        selectedOption: optIdx,
        timeRemaining
      }).catch(() => {});
    }
  };

  /**
   * ============================================================================
   * Function      : handleClearOption
   * Module / Part : Inner Event Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Clears the selected option for the active question in local
   *                 state and records `-1` (unanswered) on the backend.
   * Parameters    : None (uses `currentQNum`, `answers`, `examData`, `timeRemaining`)
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Deletes `String(currentQNum)` from cloned `answers` map
   *   - Condition 2: Sends `selectedOption: -1` only when `accessCode` is set
   *   - Condition 3: Suppresses network failure rejections silently
   * Side Effects  : Updates `answers` state and invokes `saveExamAnswerApi`
   * ============================================================================
   */
  const handleClearOption = () => {
    const qKey = String(currentQNum);
    const updated = { ...answers };
    delete updated[qKey];
    setAnswers(updated);

    if (examData?.accessCode) {
      saveExamAnswerApi({
        accessCode: examData.accessCode,
        questionNumber: currentQNum,
        selectedOption: -1,
        timeRemaining
      }).catch(() => {});
    }
  };

  /**
   * ============================================================================
   * Function      : toggleMarkForReview
   * Module / Part : Inner Event Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Toggles the current question index inside the
   *                 `markedForReview` Set so candidates can flag questions.
   * Parameters    : None (reads `currentQIndex` and updates `markedForReview`)
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Removes `currentQIndex` if already present in the Set
   *   - Condition 2: Adds `currentQIndex` if not currently marked for review
   *   - Condition 3: Clones the Set to trigger immutable React state update
   * Side Effects  : Updates `markedForReview` state
   * ============================================================================
   */
  const toggleMarkForReview = () => {
    setMarkedForReview(prev => {
      const next = new Set(prev);
      if (next.has(currentQIndex)) {
        next.delete(currentQIndex);
      } else {
        next.add(currentQIndex);
      }
      return next;
    });
  };

  // Reconnect screen share if interrupted
  /**
   * ============================================================================
   * Function      : handleResumeScreenShare
   * Module / Part : Inner Async Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Re-requests screen sharing after an interruption and sends
   *                 an immediate heartbeat confirming `screenShareActive: true`.
   * Parameters    : None (reads `examData`, `timeRemaining`, `currentQIndex`, `answers`)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Awaits `requestScreenShare()` to restore display stream
   *   - Condition 2: Sends heartbeat only when `examData?.accessCode` is defined
   *   - Condition 3: Ignores heartbeat request failures silently
   * Side Effects  : Requests display media stream and calls `sendExamHeartbeatApi`
   * ============================================================================
   */
  const handleResumeScreenShare = async () => {
    await requestScreenShare();
    if (examData?.accessCode) {
      sendExamHeartbeatApi({
        accessCode: examData.accessCode,
        timeRemaining,
        currentQuestion: currentQIndex,
        answers,
        screenShareActive: true
      }).catch(() => {});
    }
  };

  // Re-enter Fullscreen mode helper
  /**
   * ============================================================================
   * Function      : handleReenterFullscreen
   * Module / Part : Inner Event Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Requests browser fullscreen mode again and dismisses the
   *                 fullscreen exit warning modal.
   * Parameters    : None
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Calls `requestFullscreen` only if supported on `documentElement`
   *   - Condition 2: Catches fullscreen promise rejection without throwing
   *   - Condition 3: Resets `showWarningModal` to null unconditionally
   * Side Effects  : Requests DOM fullscreen and clears `showWarningModal` state
   * ============================================================================
   */
  const handleReenterFullscreen = () => {
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    setShowWarningModal(null);
  };

  // --------------------------------------------------------------------------
  // STEP 6: FINAL TEST SUBMISSION
  // --------------------------------------------------------------------------
  /**
   * ============================================================================
   * Function      : handleFinalSubmit
   * Module / Part : Inner Async Handler (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Submits final answers to the backend evaluation engine,
   *                 stops screen-sharing tracks, exits fullscreen, and transitions
   *                 the UI to the SUBMITTED confirmation view.
   * Parameters    : autoExpired (boolean, default false - true on timer expiry)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Prevents duplicate submission when `isSubmitting` is true
   *   - Condition 2: Stops active `screenStream` tracks and exits fullscreen
   *   - Condition 3: Surfaces error toast on failure and resets `isSubmitting`
   * Side Effects  : Calls `submitExamApi`, stops media tracks, exits fullscreen,
   *                 and updates `submissionResult`, `phase`, and `isSubmitting`
   * ============================================================================
   */
  const handleFinalSubmit = async (autoExpired = false) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setShowSubmitConfirm(false);

    try {
      const res = await submitExamApi({
        accessCode: examData.accessCode,
        answers: answersRef.current || answers
      });

      // Stop screen stream cleanly
      if (screenStream) {
        screenStream.getTracks().forEach(t => t.stop());
      }

      // Exit fullscreen if active
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }

      setSubmissionResult(res);
      setPhase('SUBMITTED');
    } catch (err) {
      notifyProctor(err.message || 'Failed to submit exam. Please retry.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    submitExamRef.current = handleFinalSubmit;
  });

  // Format seconds into HH:MM:SS
  /**
   * ============================================================================
   * Function      : formatTime
   * Module / Part : Inner Formatting Helper (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Formats remaining seconds into a zero-padded `HH:MM:SS`
   *                 string (when >= 1 hour) or `MM:SS` string for UI display.
   * Parameters    : secs (number - remaining time in seconds)
   * Returns       : string formatted countdown clock value
   * Conditions    :
   *   - Condition 1: Computes hours, minutes, and seconds via `Math.floor`
   *   - Condition 2: Includes `HH:` prefix only when `h > 0`
   *   - Condition 3: Pads each time segment to 2 digits with leading zeros
   * Side Effects  : None (pure formatting helper)
   * ============================================================================
   */
  const formatTime = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Get status of a question for palette
  /**
   * ============================================================================
   * Function      : getQuestionPaletteStatus
   * Module / Part : Inner Helper (OlympiadExamPortal)
   * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
   * Description   : Determines the palette status key for a given question
   *                 index based on answered state and review-flag membership.
   * Parameters    : qIdx (number - zero-based index in `questions` array)
   * Returns       : 'ANSWERED_REVIEW' | 'REVIEW' | 'ANSWERED' | 'UNANSWERED'
   * Conditions    :
   *   - Condition 1: Resolves question number from `q.questionNumber` or `qIdx + 1`
   *   - Condition 2: Returns 'ANSWERED_REVIEW' when both answered and flagged
   *   - Condition 3: Falls back through 'REVIEW', 'ANSWERED', and 'UNANSWERED'
   * Side Effects  : None (pure lookup helper)
   * ============================================================================
   */
  const getQuestionPaletteStatus = (qIdx) => {
    const q = questions[qIdx];
    const qNum = q ? (q.questionNumber || qIdx + 1) : qIdx + 1;
    const isAnswered = answers[String(qNum)] !== undefined;
    const isReview = markedForReview.has(qIdx);

    if (isAnswered && isReview) return 'ANSWERED_REVIEW';
    if (isReview) return 'REVIEW';
    if (isAnswered) return 'ANSWERED';
    return 'UNANSWERED';
  };

  const answeredCount = Object.keys(answers).length;
  const reviewCount = markedForReview.size;
  const totalQuestionsCount = questions.length;

  // Filtered questions for the palette
  const visibleQuestions = questions.filter((_, idx) => {
    if (paletteFilter === 'ANSWERED') return answers[String(idx + 1)] !== undefined;
    if (paletteFilter === 'REVIEW') return markedForReview.has(idx);
    if (paletteFilter === 'UNANSWERED') return answers[String(idx + 1)] === undefined;
    return true;
  });

  return (
    <div style={styles.container}>
      {/* Toast Notification */}
      {proctorToast && (
        <div style={{
          ...styles.toast,
          background: proctorToast.type === 'error' ? '#ef4444' :
                      proctorToast.type === 'warning' ? '#f59e0b' :
                      proctorToast.type === 'success' ? '#10b981' : '#3b82f6'
        }}>
          <ShieldAlert size={18} />
          <span>{proctorToast.msg}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PHASE 1: CANDIDATE VERIFY & ACCESS CODE ENTRY                             */}
      {/* ========================================================================= */}
      {phase === 'VERIFY' && (
        <div style={styles.centerContainer}>
          <div style={styles.loginCard}>
            <div style={styles.logoBadge}>
              <ShieldCheck size={38} color="#06b6d4" />
            </div>
            <h1 style={styles.loginTitle}>Technik Proctored Olympiad Portal</h1>
            <p style={styles.loginSub}>
              Enter your candidate Access Code to begin your proctored Olympiad exam.
            </p>

            <form onSubmit={(e) => { e.preventDefault(); handleVerifyCode(); }} style={{ width: '100%' }}>
              <div style={styles.inputGroup}>
                <label style={styles.inputLabel}>Candidate Access Code</label>
                <div style={styles.inputWrapper}>
                  <Lock size={18} color="#94a3b8" style={styles.inputIcon} />
                  <input
                    type="text"
                    value={accessCodeInput}
                    onChange={(e) => setAccessCodeInput(e.target.value.toUpperCase())}
                    placeholder="e.g. TECH-8492"
                    style={styles.textInput}
                    maxLength={16}
                    autoFocus
                  />
                </div>
              </div>

              {verifyError && (
                <div style={styles.errorBox}>
                  <AlertCircle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
                  <span>{verifyError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={verifyLoading || !accessCodeInput.trim()}
                style={styles.primaryBtn}
              >
                {verifyLoading ? (
                  <>
                    <RefreshCw size={18} className="animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <>
                    <span>Verify & Continue</span>
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>

            {/* Demo Accounts Quick-Select for Testing */}
            <div style={{
              marginTop: '20px',
              padding: '14px 16px',
              background: 'rgba(15, 23, 42, 0.75)',
              border: '1px dashed #334155',
              borderRadius: '12px',
              textAlign: 'left',
              width: '100%',
              boxSizing: 'border-box'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#38bdf8', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  Demo Candidate Access Codes
                </span>
                <span style={{ fontSize: '11px', color: '#64748b' }}>Click to autofill</span>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setAccessCodeInput('TECH-7492');
                    setVerifyError('');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    background: accessCodeInput === 'TECH-7492' ? 'rgba(6, 182, 212, 0.15)' : '#1e293b',
                    border: accessCodeInput === 'TECH-7492' ? '1px solid #06b6d4' : '1px solid #334155',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    color: '#f8fafc',
                    textAlign: 'left',
                    transition: 'all 0.2s'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#f1f5f9' }}>Aarav Sharma (Grade 5)</div>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>Fresh Exam • 60 Mins Allocated</div>
                  </div>
                  <span style={{
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#38bdf8',
                    background: 'rgba(56, 189, 248, 0.12)',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    border: '1px solid rgba(56, 189, 248, 0.25)'
                  }}>
                    TECH-7492
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAccessCodeInput('TECH-3819');
                    setVerifyError('');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    background: accessCodeInput === 'TECH-3819' ? 'rgba(245, 158, 11, 0.15)' : '#1e293b',
                    border: accessCodeInput === 'TECH-3819' ? '1px solid #f59e0b' : '1px solid #334155',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    color: '#f8fafc',
                    textAlign: 'left',
                    transition: 'all 0.2s'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#f1f5f9' }}>Ananya Iyer (Grade 4)</div>
                    <div style={{ fontSize: '11px', color: '#f59e0b' }}>Paused Session • Resume Test Flow</div>
                  </div>
                  <span style={{
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#f59e0b',
                    background: 'rgba(245, 158, 11, 0.12)',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    border: '1px solid rgba(245, 158, 11, 0.25)'
                  }}>
                    TECH-3819
                  </span>
                </button>
              </div>
            </div>

            <div style={styles.infoStrip}>
              <Info size={16} color="#38bdf8" />
              <span>Access codes are allocated by the Olympiad Administrator and sent to student emails.</span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PHASE: PAUSED_ERROR (WAITING FOR ADMIN RESUME APPROVAL)                   */}
      {/* ========================================================================= */}
      {phase === 'PAUSED_ERROR' && (
        <div style={styles.centerContainer}>
          <div style={styles.warningCard}>
            <div style={{ ...styles.logoBadge, background: 'rgba(239, 68, 68, 0.15)' }}>
              <AlertTriangle size={38} color="#ef4444" />
            </div>
            <h2 style={styles.loginTitle}>Technical Error / Session Interrupted</h2>
            <p style={styles.loginSub}>
              Candidate: <strong style={{ color: '#f8fafc' }}>{examData?.studentName}</strong> ({examData?.accessCode})
            </p>

            <div style={styles.pausedNoticeBox}>
              <p style={{ margin: '0 0 10px 0', fontSize: '14px', lineHeight: 1.6 }}>
                Your exam session was paused due to a browser disconnect, network disruption, or technical error.
              </p>
              <p style={{ margin: 0, fontSize: '14px', color: '#cbd5e1' }}>
                Your saved answers are securely stored. Please inform your <strong>Olympiad Administrator</strong> to enable 
                <strong> "Resume Test"</strong> for your account. Once approved, you can continue where you left off.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '12px', width: '100%', marginTop: '20px' }}>
              <button
                onClick={handleCheckResumeApproval}
                disabled={verifyLoading}
                style={{ ...styles.primaryBtn, flex: 1 }}
              >
                {verifyLoading ? (
                  <RefreshCw size={18} className="animate-spin" />
                ) : (
                  <RefreshCw size={18} />
                )}
                <span>Check Admin Approval & Resume</span>
              </button>

              <button
                onClick={() => setPhase('VERIFY')}
                style={styles.secondaryBtn}
              >
                Switch Code
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PHASE: BLOCKED (TAB SWITCH SECURITY VIOLATION - UNTIL TEST ENDS)         */}
      {/* ========================================================================= */}
      {phase === 'BLOCKED' && (
        <div style={styles.centerContainer}>
          <div style={{
            ...styles.warningCard,
            borderColor: '#ef4444',
            background: '#0b0f19',
            boxShadow: '0 20px 50px rgba(239, 68, 68, 0.25)'
          }}>
            <div style={{ ...styles.logoBadge, background: 'rgba(239, 68, 68, 0.2)', borderColor: 'rgba(239, 68, 68, 0.4)' }}>
              <Lock size={42} color="#ef4444" />
            </div>
            <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#f87171', margin: '14px 0 6px 0', letterSpacing: '-0.02em' }}>
              EXAM BLOCKED — SECURITY VIOLATION
            </h1>
            <p style={{ fontSize: '14px', color: '#94a3b8', margin: '0 0 16px 0' }}>
              Candidate: <strong style={{ color: '#f8fafc' }}>{examData?.studentName}</strong> ({examData?.accessCode})
            </p>

            <div style={{
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              borderRadius: '12px',
              padding: '18px 20px',
              textAlign: 'left',
              marginBottom: '16px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fca5a5', fontWeight: 700, fontSize: '15px', marginBottom: '8px' }}>
                <AlertTriangle size={18} color="#ef4444" />
                <span>Unauthorized Tab Switch Detected</span>
              </div>
              <p style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#e2e8f0', lineHeight: 1.6 }}>
                You created or navigated away to another browser tab / external window while writing the proctored test.
              </p>
              <p style={{ margin: 0, fontSize: '13px', color: '#cbd5e1', lineHeight: 1.5 }}>
                In accordance with Olympiad exam integrity regulations, your test session has been <strong>permanently locked</strong>. You are blocked from answering questions until the test duration finishes or the window is closed.
              </p>
            </div>

            {/* Countdown timer running down while blocked */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              background: 'rgba(15, 23, 42, 0.8)',
              borderRadius: '12px',
              border: '1px solid #1e293b',
              marginBottom: '16px'
            }}>
              <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>
                Test Duration Countdown (Session Locked)
              </span>
              <span style={{ fontSize: '30px', fontWeight: 800, fontFamily: 'monospace', color: '#ef4444', marginTop: '4px' }}>
                {formatTime(timeRemaining)}
              </span>
              <span style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                Violations Recorded: {violationsCount || 1} • Screen Sharing Disconnected
              </span>
            </div>

            <div style={{
              padding: '12px 16px',
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px dashed #334155',
              borderRadius: '10px',
              fontSize: '12px',
              color: '#94a3b8',
              lineHeight: 1.5,
              textAlign: 'left'
            }}>
              <strong style={{ color: '#f8fafc' }}>Important Notice:</strong> Closing this window will <strong>not</strong> grant auto-resume permission because this termination was due to a security violation. Only your Olympiad Administrator can manually pardon or resume your session from the proctoring console.
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PHASE: RESUME_INTERRUPT_PROMPT (WINDOW CLOSED / POWER / NETWORK AUTO-RESUME) */}
      {/* ========================================================================= */}
      {phase === 'RESUME_INTERRUPT_PROMPT' && (
        <div style={styles.centerContainer}>
          <div style={{
            ...styles.warningCard,
            borderColor: '#10b981',
            background: '#0b0f19',
            boxShadow: '0 20px 50px rgba(16, 185, 129, 0.2)'
          }}>
            <div style={{ ...styles.logoBadge, background: 'rgba(16, 185, 129, 0.2)', borderColor: 'rgba(16, 185, 129, 0.4)' }}>
              <CheckCircle2 size={42} color="#10b981" />
            </div>
            <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#f8fafc', margin: '14px 0 6px 0', letterSpacing: '-0.02em' }}>
              Session Interruption Recovered
            </h1>
            <p style={{ fontSize: '14px', color: '#94a3b8', margin: '0 0 16px 0' }}>
              Candidate: <strong style={{ color: '#38bdf8' }}>{examData?.studentName}</strong> ({examData?.accessCode})
            </p>

            <div style={{
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              borderRadius: '12px',
              padding: '18px 20px',
              textAlign: 'left',
              marginBottom: '18px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#34d399', fontWeight: 700, fontSize: '15px', marginBottom: '8px' }}>
                <ShieldCheck size={18} />
                <span>Auto-Resume Active (Accidental Disconnection)</span>
              </div>
              <p style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#cbd5e1', lineHeight: 1.6 }}>
                Your exam session was interrupted due to a closed Chrome window, power outage, or network drop. Your progress and remaining time have been preserved.
              </p>
              
              <div style={{ display: 'flex', gap: '12px' }}>
                <div style={{ flex: 1, padding: '10px 14px', background: 'rgba(15, 23, 42, 0.8)', borderRadius: '8px', border: '1px solid #1e293b' }}>
                  <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Time Remaining</div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: '#38bdf8', fontFamily: 'monospace', marginTop: '2px' }}>
                    {formatTime(timeRemaining)}
                  </div>
                </div>
                <div style={{ flex: 1, padding: '10px 14px', background: 'rgba(15, 23, 42, 0.8)', borderRadius: '8px', border: '1px solid #1e293b' }}>
                  <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Preserved Answers</div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: '#10b981', marginTop: '2px' }}>
                    {Object.keys(answers).length} Saved
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', width: '100%' }}>
              <button
                type="button"
                onClick={() => setPhase('PREFLIGHT')}
                style={{
                  ...styles.primaryBtn,
                  flex: 1,
                  background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
                  boxShadow: '0 4px 15px rgba(16, 185, 129, 0.35)'
                }}
              >
                <RefreshCw size={18} />
                <span>Resume Test Now</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('VERIFY')}
                style={styles.secondaryBtn}
              >
                Switch Code
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PHASE 2: PRE-FLIGHT HARDWARE & SCREEN SHARE CHECK                         */}
      {/* ========================================================================= */}
      {phase === 'PREFLIGHT' && (
        <div style={styles.preflightContainer}>
          <div style={styles.preflightHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={styles.badgeSmall}>PROCTORED EXAM SETUP</div>
              <h1 style={{ fontSize: '24px', fontWeight: 700, margin: 0 }}>
                {examData?.testTitle || 'Technik Olympiad Examination'}
              </h1>
            </div>
            <div style={{ fontSize: '14px', color: '#94a3b8' }}>
              Candidate: <strong style={{ color: '#f8fafc' }}>{examData?.studentName}</strong> | Class: {examData?.grade || examData?.classCategory}
            </div>
          </div>

          <div style={styles.preflightGrid}>
            {/* Left: Screen Share Verification (Only screen share is required) */}
            <div style={styles.preflightCard}>
              <h2 style={styles.cardHeader}>1. Screen Sharing Proctoring Authorization</h2>
              <p style={styles.cardDesc}>
                In accordance with Olympiad proctoring rules, you must share your <strong>Entire Screen</strong> throughout the test. 
                Webcam is <strong>not required</strong> — our engine monitors your screen and active tab integrity.
              </p>

              {/* Screen Stream Preview Box */}
              <div style={styles.previewBox}>
                <video
                  ref={screenVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '8px' }}
                />
                {!screenReady && (
                  <div style={styles.previewPlaceholder}>
                    <Monitor size={44} color="#64748b" />
                    <span style={{ marginTop: '10px', fontSize: '14px', color: '#94a3b8' }}>
                      Screen share feed not active
                    </span>
                  </div>
                )}
                {screenReady && (
                  <div style={styles.liveIndicator}>
                    <div style={styles.greenDot} />
                    <span>Live Screen Feed Active</span>
                  </div>
                )}
              </div>

              <div style={{ marginTop: '16px' }}>
                <button
                  type="button"
                  onClick={requestScreenShare}
                  style={{
                    ...styles.actionBtn,
                    width: '100%',
                    justifyContent: 'center',
                    background: screenReady ? 'linear-gradient(135deg, #059669 0%, #10b981 100%)' : 'linear-gradient(135deg, #0284c7 0%, #06b6d4 100%)',
                    boxShadow: screenReady ? '0 4px 15px rgba(16, 185, 129, 0.3)' : '0 4px 15px rgba(6, 182, 212, 0.3)'
                  }}
                >
                  <Monitor size={18} />
                  <span>{screenReady ? '✓ Entire Screen Connected (Click to Re-select)' : 'Share Entire Screen (Mandatory)'}</span>
                </button>
              </div>

              {preflightError && (
                <div style={{ ...styles.errorBox, marginTop: '16px' }}>
                  <AlertTriangle size={18} color="#ef4444" />
                  <span>{preflightError}</span>
                </div>
              )}
            </div>

            {/* Right: Test Instructions & Code of Honor */}
            <div style={styles.preflightCard}>
              <h2 style={styles.cardHeader}>2. Test Rules & Guidelines</h2>
              <div style={styles.instructionsList}>
                <div style={styles.instructionItem}>
                  <Clock size={18} color="#38bdf8" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Allocated Duration:</strong> {Math.round(timeRemaining / 60)} Minutes countdown.
                    {examData?.resumeAllowed && (
                      <span style={{ color: '#10b981', display: 'block', marginTop: '4px' }}>
                        ✦ Resumed Session: Your previous answers and remaining time ({Math.round(timeRemaining / 60)}m) are preserved.
                      </span>
                    )}
                  </div>
                </div>

                <div style={styles.instructionItem}>
                  <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Proctoring Integrity:</strong> Switching tabs, exiting fullscreen, or stopping screen share will be automatically flagged and reported to the proctoring admin.
                  </div>
                </div>

                <div style={styles.instructionItem}>
                  <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Auto-Save:</strong> All answers are saved automatically every second. In case of unexpected internet drop, you can resume after admin confirmation.
                  </div>
                </div>

                <div style={styles.instructionItem}>
                  <BookOpen size={18} color="#a855f7" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Questions:</strong> {examData?.totalQuestions || questions.length} Multiple Choice Questions (MCQs). Each correct answer awards 4 marks.
                  </div>
                </div>
              </div>

              {/* Acceptance Checkbox */}
              <div style={styles.agreementBox}>
                <label style={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={rulesAccepted}
                    onChange={(e) => setRulesAccepted(e.target.checked)}
                    style={{ width: '18px', height: '18px', accentColor: '#06b6d4', cursor: 'pointer' }}
                  />
                  <span>
                    I confirm that I am {examData?.studentName}, I agree to the Technik Olympiad Honor Code, and I authorize continuous proctoring.
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={handleProceedToIntro}
                disabled={!screenReady || !rulesAccepted}
                style={{
                  ...styles.primaryBtn,
                  opacity: (!screenReady || !rulesAccepted) ? 0.6 : 1,
                  marginTop: '20px'
                }}
              >
                <span>Proceed to Exam Guide & Interface Walkthrough</span>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PHASE: INTRO — EXAM GUIDE & INTERFACE WALKTHROUGH                          */}
      {/* ========================================================================= */}
      {phase === 'INTRO' && (
        <div style={{ minHeight: '100vh', background: '#090d16', color: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
          {/* Header */}
          <div style={{ background: 'rgba(6,182,212,0.08)', borderBottom: '1px solid rgba(6,182,212,0.18)', padding: '14px 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <ShieldCheck size={22} color="#06b6d4" />
              <span style={{ fontWeight: 700, fontSize: '16px' }}>Technik Olympiad — Exam Guide</span>
            </div>
            <div style={{ fontSize: '13px', color: '#94a3b8' }}>
              Candidate: <strong style={{ color: '#f1f5f9' }}>{examData?.studentName}</strong> &nbsp;|&nbsp; {examData?.grade}
            </div>
          </div>

          {/* Step Indicator */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', padding: '24px 20px 0' }}>
            {['Overview', 'Question Panel', 'Answer & Navigate', 'Ready to Go'].map((label, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: '28px', height: '28px', borderRadius: '50%',
                  background: i <= introStep ? '#06b6d4' : '#1e293b',
                  color: i <= introStep ? '#000' : '#64748b',
                  fontWeight: 700, fontSize: '13px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  border: i === introStep ? '2px solid #38bdf8' : '2px solid transparent',
                  transition: 'all 0.3s'
                }}>{i + 1}</div>
                <span style={{ fontSize: '12px', color: i <= introStep ? '#94a3b8' : '#475569', fontWeight: i === introStep ? 600 : 400 }}>{label}</span>
                {i < 3 && <div style={{ width: '32px', height: '1px', background: i < introStep ? '#06b6d4' : '#1e293b', margin: '0 4px' }} />}
              </div>
            ))}
          </div>

          {/* Step Content */}
          <div style={{ flex: 1, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '32px 20px' }}>
            <div style={{ maxWidth: '780px', width: '100%' }}>

              {/* Step 0: Overview */}
              {introStep === 0 && (
                <div style={{ animation: 'fadeIn 0.4s ease' }}>
                  <h2 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px' }}>Welcome to your Proctored Exam</h2>
                  <p style={{ color: '#94a3b8', marginBottom: '24px', fontSize: '14px' }}>Before you begin, here is a quick guide to help you navigate the exam interface. Read each section carefully.</p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '16px' }}>
                    {[
                      { icon: '🖥️', title: 'Full-Screen Mode', desc: 'Exam runs in fullscreen. Never exit or you will be flagged.' },
                      { icon: '📡', title: 'Screen Sharing Active', desc: 'Your screen is being shared with the Proctor in real-time.' },
                      { icon: '⏱️', title: `${Math.round(timeRemaining / 60)} Minute Timer`, desc: 'Countdown starts the moment you click Start. Auto-submits on expiry.' },
                      { icon: '🔒', title: 'Tab Switch = Block', desc: 'Switching tabs, new windows, or pressing Ctrl+T will lock your test permanently.' },
                      { icon: '💾', title: 'Auto-Save Every 4s', desc: 'All your answers are saved automatically. No manual save needed.' },
                      { icon: '🔄', title: 'Accidental Close = Resume', desc: 'If Chrome crashes or power goes out, your session is preserved. You can resume after.' },
                    ].map((item, i) => (
                      <div key={i} style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '16px 18px', display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                        <span style={{ fontSize: '24px', lineHeight: 1 }}>{item.icon}</span>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: '4px' }}>{item.title}</div>
                          <div style={{ color: '#94a3b8', fontSize: '13px', lineHeight: 1.5 }}>{item.desc}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: '20px', padding: '14px 18px', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '10px', fontSize: '13px', color: '#fde68a' }}>
                    ⚠️ <strong>Test Rules: </strong>
                    {examData?.instructions || 'Screen sharing is mandatory. Do not switch tabs or exit fullscreen.'}
                  </div>
                </div>
              )}

              {/* Step 1: Question Panel UI */}
              {introStep === 1 && (
                <div style={{ animation: 'fadeIn 0.4s ease' }}>
                  <h2 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px' }}>Understanding the Question Panel</h2>
                  <p style={{ color: '#94a3b8', marginBottom: '24px', fontSize: '14px' }}>This is what the exam screen looks like. Familiarise yourself before starting.</p>

                  {/* Mock Question Interface */}
                  <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '14px', overflow: 'hidden' }}>
                    {/* Mock Header */}
                    <div style={{ background: '#060a12', padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e293b' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <ShieldCheck size={16} color="#06b6d4" />
                        <span style={{ fontSize: '13px', fontWeight: 700 }}>{examData?.testTitle}</span>
                      </div>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <div style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 700 }}>● SCREEN SHARE ACTIVE</div>
                        <div style={{ background: '#1e293b', border: '1px solid #334155', padding: '4px 12px', borderRadius: '8px', fontSize: '13px', fontFamily: 'monospace', fontWeight: 700 }}>45:00 ⏱</div>
                        <div style={{ background: '#0284c7', color: '#fff', padding: '5px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700 }}>Submit Exam →</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0' }}>
                      {/* Left: Question */}
                      <div style={{ flex: 1, padding: '18px', borderRight: '1px solid #1e293b' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '14px' }}>
                          <span style={{ background: '#1e293b', color: '#38bdf8', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 700 }}>Question 1 of {examData?.totalQuestions || 5}</span>
                          <span style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 700 }}>+4 Marks</span>
                        </div>
                        <div style={{ fontSize: '15px', fontWeight: 600, color: '#e2e8f0', marginBottom: '18px', lineHeight: 1.6 }}>
                          Which sensor measures distance using sound waves?
                        </div>
                        {['Infrared Sensor', 'Ultrasonic Sensor ✓', 'Gyroscope Sensor', 'Touch Sensor'].map((opt, i) => (
                          <div key={i} style={{ padding: '10px 14px', marginBottom: '8px', borderRadius: '8px', border: `1px solid ${i === 1 ? '#06b6d4' : '#1e293b'}`, background: i === 1 ? 'rgba(6,182,212,0.12)' : '#0f172a', display: 'flex', gap: '10px', alignItems: 'center' }}>
                            <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: i === 1 ? '#06b6d4' : '#1e293b', color: i === 1 ? '#000' : '#94a3b8', fontWeight: 700, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {String.fromCharCode(65 + i)}
                            </div>
                            <span style={{ fontSize: '13px', color: i === 1 ? '#f8fafc' : '#94a3b8' }}>{opt}</span>
                          </div>
                        ))}
                      </div>
                      {/* Right: Sidebar */}
                      <div style={{ width: '140px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Questions</div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px' }}>
                          {Array.from({ length: examData?.totalQuestions || 5 }, (_, i) => (
                            <div key={i} style={{ width: '30px', height: '30px', borderRadius: '6px', background: i === 0 ? '#065f46' : i === 1 ? '#1e293b' : '#1e293b', fontSize: '11px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', color: i === 0 ? '#34d399' : '#94a3b8' }}>{i + 1}</div>
                          ))}
                        </div>
                        <div style={{ fontSize: '10px', color: '#475569', lineHeight: 1.5 }}>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '3px' }}><div style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#065f46' }} /> Answered</div>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}><div style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#1e293b' }} /> Unanswered</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '16px', display: 'flex', gap: '12px', fontSize: '13px' }}>
                    <div style={{ flex: 1, padding: '12px', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: '8px', color: '#34d399' }}>
                      ✅ <strong>Green</strong> = Answered question in the palette
                    </div>
                    <div style={{ flex: 1, padding: '12px', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: '8px', color: '#fde68a' }}>
                      🔖 <strong>Yellow</strong> = Marked for review
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: Navigation */}
              {introStep === 2 && (
                <div style={{ animation: 'fadeIn 0.4s ease' }}>
                  <h2 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px' }}>Answering & Navigation</h2>
                  <p style={{ color: '#94a3b8', marginBottom: '24px', fontSize: '14px' }}>Here is how to move between questions, answer them, and manage your time effectively.</p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {[
                      { step: '1', color: '#06b6d4', title: 'Click an Option to Answer', desc: 'Tap any option card (A/B/C/D) to select your answer. It will highlight in blue.' },
                      { step: '2', color: '#10b981', title: 'Save & Next or Previous', desc: 'Use the "Save & Next" button to go forward and "Previous" to go back. Your answer saves automatically.' },
                      { step: '3', color: '#f59e0b', title: 'Mark for Review', desc: 'Click the 🔖 flag button to mark a question for review. You can revisit it from the question palette.' },
                      { step: '4', color: '#a855f7', title: 'Clear Selection', desc: 'Changed your mind? Click "Clear Selection" to un-answer a question without penalty.' },
                      { step: '5', color: '#ef4444', title: 'Submit when Done', desc: 'When all questions are answered, click "Submit Exam" in the top bar or "Review & Submit" on the last question.' },
                    ].map((item) => (
                      <div key={item.step} style={{ display: 'flex', gap: '16px', alignItems: 'flex-start', padding: '14px 18px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '10px' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: item.color, color: '#000', fontWeight: 800, fontSize: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{item.step}</div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: '4px' }}>{item.title}</div>
                          <div style={{ color: '#94a3b8', fontSize: '13px', lineHeight: 1.5 }}>{item.desc}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 3: Ready */}
              {introStep === 3 && (
                <div style={{ animation: 'fadeIn 0.4s ease', textAlign: 'center' }}>
                  <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(16,185,129,0.15)', border: '2px solid rgba(16,185,129,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                    <CheckCircle2 size={42} color="#10b981" />
                  </div>
                  <h2 style={{ fontSize: '26px', fontWeight: 800, marginBottom: '8px' }}>You are all set!</h2>
                  <p style={{ color: '#94a3b8', marginBottom: '28px', fontSize: '14px', maxWidth: '480px', margin: '0 auto 28px' }}>
                    Your screen is shared and proctoring is active. The exam timer will start the moment you click <strong style={{ color: '#10b981' }}>"I Am Ready — Start Exam"</strong> below.
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', maxWidth: '480px', margin: '0 auto 28px' }}>
                    <div style={{ padding: '14px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '10px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#38bdf8' }}>{Math.round(timeRemaining / 60)}</div>
                      <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Minutes</div>
                    </div>
                    <div style={{ padding: '14px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '10px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#a855f7' }}>{examData?.totalQuestions || questions.length}</div>
                      <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Questions</div>
                    </div>
                    <div style={{ padding: '14px', background: '#0f172a', border: '1px solid #1e293b', borderRadius: '10px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: 800, color: '#10b981' }}>4×</div>
                      <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Per Correct</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartExam}
                    style={{
                      ...styles.primaryBtn,
                      width: '100%',
                      maxWidth: '400px',
                      background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
                      boxShadow: '0 8px 24px rgba(16,185,129,0.4)',
                      fontSize: '16px',
                      padding: '14px 24px',
                      letterSpacing: '0.01em'
                    }}
                  >
                    <CheckCircle2 size={20} />
                    <span>I Am Ready — Start Exam Now</span>
                  </button>

                  <div style={{ marginTop: '14px', fontSize: '12px', color: '#475569' }}>
                    By starting, you confirm you are <strong style={{ color: '#94a3b8' }}>{examData?.studentName}</strong> and accept the Technik Olympiad Honor Code.
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Buttons */}
          {introStep < 3 && (
            <div style={{ borderTop: '1px solid #1e293b', padding: '16px 28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#060a12' }}>
              <button
                type="button"
                onClick={() => setIntroStep(Math.max(0, introStep - 1))}
                disabled={introStep === 0}
                style={{ ...styles.secondaryBtn, opacity: introStep === 0 ? 0.4 : 1 }}
              >
                <ArrowLeft size={16} />
                <span>Previous</span>
              </button>
              <span style={{ fontSize: '12px', color: '#64748b' }}>Step {introStep + 1} of 4</span>
              <button
                type="button"
                onClick={() => setIntroStep(Math.min(3, introStep + 1))}
                style={styles.primaryBtn}
              >
                <span>Next: {['Question Panel', 'Answering', 'Start Exam'][introStep]}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          )}
          {introStep === 3 && (
            <div style={{ borderTop: '1px solid #1e293b', padding: '16px 28px', display: 'flex', justifyContent: 'flex-start', background: '#060a12' }}>
              <button type="button" onClick={() => setIntroStep(2)} style={styles.secondaryBtn}>
                <ArrowLeft size={16} />
                <span>Back to Guide</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* PHASE 3: LIVE PROCTORED EXAM ROOM                                         */}
      {/* ========================================================================= */}
      {phase === 'EXAM' && (

        <div className="olympiad-exam-container" style={styles.examContainer}>
          {/* Top Proctoring Bar */}
          <header className="olympiad-exam-header" style={styles.examHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={styles.logoTiny}>
                <ShieldCheck size={20} color="#06b6d4" />
              </div>
              <div>
                <h1 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: '#f8fafc' }}>
                  {examData?.testTitle || 'Technik Olympiad 2026'}
                </h1>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                  Candidate: {examData?.studentName} ({examData?.accessCode})
                </span>
              </div>
            </div>

            {/* Middle: Live Proctor Badges */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                ...styles.proctorPill,
                background: screenShareActive ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.2)',
                color: screenShareActive ? '#10b981' : '#ef4444'
              }}>
                <div style={{
                  ...styles.pulsingDot,
                  background: screenShareActive ? '#10b981' : '#ef4444'
                }} />
                <span>{screenShareActive ? 'SCREEN SHARE ACTIVE' : 'SCREEN SHARE INTERRUPTED'}</span>
              </div>

              <div style={{ ...styles.proctorPill, background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
                <Shield size={14} />
                <span>PROCTORED SESSION</span>
              </div>

              {violationsCount > 0 && (
                <div style={{ ...styles.proctorPill, background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' }}>
                  <AlertTriangle size={14} />
                  <span>{violationsCount} Alert{violationsCount > 1 ? 's' : ''}</span>
                </div>
              )}
            </div>

            {/* Right: Countdown Timer & Submit Button */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{
                ...styles.timerBox,
                borderColor: timeRemaining < 300 ? '#ef4444' : timeRemaining < 900 ? '#f59e0b' : '#334155',
                color: timeRemaining < 300 ? '#ef4444' : timeRemaining < 900 ? '#f59e0b' : '#f8fafc'
              }}>
                <Clock size={16} />
                <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '17px' }}>
                  {formatTime(timeRemaining)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowSubmitConfirm(true)}
                style={styles.submitTopBtn}
              >
                <span>Submit Exam</span>
                <Send size={15} />
              </button>
            </div>
          </header>

          {/* Screen Share Interrupted Fullscreen Warning Overlay */}
          {isPausedScreenShare && (
            <div style={styles.screenInterruptOverlay}>
              <div style={styles.screenInterruptBox}>
                <AlertTriangle size={52} color="#ef4444" />
                <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', margin: '14px 0 8px 0' }}>
                  Screen Sharing Stopped!
                </h2>
                <p style={{ fontSize: '14px', color: '#cbd5e1', lineHeight: 1.6, margin: '0 0 20px 0' }}>
                  Your live proctored exam has been temporarily paused because screen sharing was stopped. 
                  Please re-enable screen sharing immediately to continue your test without administrative penalties.
                </p>
                <button
                  type="button"
                  onClick={handleResumeScreenShare}
                  style={styles.primaryBtn}
                >
                  <Monitor size={18} />
                  <span>Resume Screen Sharing</span>
                </button>
              </div>
            </div>
          )}

          {/* Exam Main Area: Left (Questions) + Right (Sidebar) */}
          <div className="olympiad-exam-body" style={styles.examBody}>
            {/* Question Workspace */}
            <main className="olympiad-exam-workspace" style={styles.questionWorkspace}>
              {currentQ ? (
                <div style={styles.questionCard}>
                  {/* Question Header */}
                  <div style={styles.qCardHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={styles.qNumberBadge}>Question {currentQIndex + 1} of {questions.length}</span>
                      <span style={styles.marksBadge}>+4 Marks</span>
                    </div>

                    <button
                      type="button"
                      onClick={toggleMarkForReview}
                      style={{
                        ...styles.reviewToggleBtn,
                        background: markedForReview.has(currentQIndex) ? 'rgba(245, 158, 11, 0.2)' : 'transparent',
                        borderColor: markedForReview.has(currentQIndex) ? '#f59e0b' : '#334155',
                        color: markedForReview.has(currentQIndex) ? '#f59e0b' : '#94a3b8'
                      }}
                    >
                      <Flag size={15} />
                      <span>{markedForReview.has(currentQIndex) ? 'Marked for Review' : 'Mark for Review'}</span>
                    </button>
                  </div>

                  {/* Question Text */}
                  <div style={styles.questionText}>
                    {currentQ.questionText}
                  </div>

                  {/* Optional Question Image */}
                  {currentQ.imageUrl && (
                    <div style={styles.qImageContainer}>
                      <img src={currentQ.imageUrl} alt="Question Diagram" style={styles.qImage} />
                    </div>
                  )}

                  {/* MCQ Options List */}
                  <div style={styles.optionsList}>
                    {currentQ.options && currentQ.options.map((optionText, optIdx) => {
                      const isSelected = currentSelectedOpt === optIdx;
                      const optLabel = String.fromCharCode(65 + optIdx); // A, B, C, D

                      return (
                        <div
                          key={optIdx}
                          onClick={() => handleSelectOption(optIdx)}
                          style={{
                            ...styles.optionCard,
                            borderColor: isSelected ? '#06b6d4' : '#1e293b',
                            background: isSelected ? 'rgba(6, 182, 212, 0.12)' : '#0f172a'
                          }}
                        >
                          <div style={{
                            ...styles.optLetter,
                            background: isSelected ? '#06b6d4' : '#1e293b',
                            color: isSelected ? '#000' : '#f8fafc'
                          }}>
                            {optLabel}
                          </div>
                          <div style={{ ...styles.optText, color: isSelected ? '#f8fafc' : '#cbd5e1' }}>
                            {optionText}
                          </div>
                          <div style={{
                            ...styles.radioCircle,
                            borderColor: isSelected ? '#06b6d4' : '#475569',
                            background: isSelected ? '#06b6d4' : 'transparent'
                          }}>
                            {isSelected && <div style={styles.radioInner} />}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Action Navigation Footer */}
                  <div className="olympiad-exam-footer" style={styles.qActionFooter}>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        type="button"
                        onClick={() => setCurrentQIndex(prev => Math.max(0, prev - 1))}
                        disabled={currentQIndex === 0}
                        style={{ ...styles.navBtn, opacity: currentQIndex === 0 ? 0.4 : 1 }}
                      >
                        <ArrowLeft size={16} />
                        <span>Previous</span>
                      </button>

                      {currentSelectedOpt >= 0 && (
                        <button
                          type="button"
                          onClick={handleClearOption}
                          style={styles.clearBtn}
                        >
                          <span>Clear Selection</span>
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '10px' }}>
                      {currentQIndex < questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setCurrentQIndex(prev => Math.min(questions.length - 1, prev + 1))}
                          style={styles.nextBtn}
                        >
                          <span>Save & Next</span>
                          <ArrowRight size={16} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowSubmitConfirm(true)}
                          style={styles.submitPrimaryBtn}
                        >
                          <span>Review & Submit</span>
                          <Send size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={styles.emptyQuestionsBox}>
                  <AlertCircle size={36} color="#64748b" />
                  <p>No questions loaded for this test. Please contact admin.</p>
                </div>
              )}
            </main>

            {/* Right Sidebar: Video Feeds & Question Palette */}
            <aside className="olympiad-exam-sidebar" style={styles.examSidebar}>
              {/* Proctor Video Feeds */}
              <div style={styles.proctorVideosContainer}>
                <div style={styles.proctorStreamCard}>
                  <video
                    ref={sidebarScreenRef}
                    autoPlay
                    playsInline
                    muted
                    style={styles.streamVideo}
                  />
                  <div style={styles.streamLabel}>
                    <Monitor size={12} color="#10b981" />
                    <span>Screen Share Active</span>
                  </div>
                </div>
              </div>

              {/* Summary Stats */}
              <div style={styles.statsStrip}>
                <div style={styles.statMini}>
                  <span style={{ color: '#10b981', fontWeight: 700, fontSize: '15px' }}>{answeredCount}</span>
                  <span style={styles.statLabel}>Answered</span>
                </div>
                <div style={styles.statMini}>
                  <span style={{ color: '#f59e0b', fontWeight: 700, fontSize: '15px' }}>{reviewCount}</span>
                  <span style={styles.statLabel}>Review</span>
                </div>
                <div style={styles.statMini}>
                  <span style={{ color: '#94a3b8', fontWeight: 700, fontSize: '15px' }}>{totalQuestionsCount - answeredCount}</span>
                  <span style={styles.statLabel}>Remaining</span>
                </div>
              </div>

              {/* Palette Filter Tabs */}
              <div style={styles.paletteFilters}>
                {['ALL', 'ANSWERED', 'REVIEW', 'UNANSWERED'].map((filterKey) => (
                  <button
                    key={filterKey}
                    type="button"
                    onClick={() => setPaletteFilter(filterKey)}
                    style={{
                      ...styles.filterPill,
                      background: paletteFilter === filterKey ? '#0284c7' : '#1e293b',
                      color: paletteFilter === filterKey ? '#fff' : '#94a3b8'
                    }}
                  >
                    {filterKey.charAt(0) + filterKey.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>

              {/* Question Grid Palette */}
              <div style={styles.paletteGrid}>
                {questions.map((q, idx) => {
                  const status = getQuestionPaletteStatus(idx);
                  const isCurrent = idx === currentQIndex;

                  let bgColor = '#1e293b';
                  let textColor = '#cbd5e1';
                  let borderColor = 'transparent';

                  if (status === 'ANSWERED') {
                    bgColor = '#065f46';
                    textColor = '#34d399';
                  } else if (status === 'REVIEW') {
                    bgColor = '#78350f';
                    textColor = '#fde68a';
                  } else if (status === 'ANSWERED_REVIEW') {
                    bgColor = '#581c87';
                    textColor = '#e9d5ff';
                  }

                  if (isCurrent) {
                    borderColor = '#06b6d4';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentQIndex(idx)}
                      style={{
                        ...styles.paletteSquare,
                        background: bgColor,
                        color: textColor,
                        border: `2px solid ${borderColor}`
                      }}
                    >
                      {idx + 1}
                      {status === 'REVIEW' && (
                        <div style={styles.reviewDot} />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Legend */}
              <div style={styles.paletteLegend}>
                <div style={styles.legendItem}>
                  <div style={{ ...styles.legendBox, background: '#065f46' }} />
                  <span>Answered</span>
                </div>
                <div style={styles.legendItem}>
                  <div style={{ ...styles.legendBox, background: '#78350f' }} />
                  <span>Review</span>
                </div>
                <div style={styles.legendItem}>
                  <div style={{ ...styles.legendBox, background: '#1e293b' }} />
                  <span>Unvisited</span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* WARNING POPUP MODAL (TAB SWITCH / FULLSCREEN EXIT)                        */}
      {/* ========================================================================= */}
      {showWarningModal && (
        <div style={styles.modalBackdrop}>
          <div style={styles.warningModal}>
            <AlertTriangle size={48} color="#f59e0b" />
            <h2 style={{ fontSize: '20px', fontWeight: 700, margin: '14px 0 8px 0', color: '#f8fafc' }}>
              {showWarningModal.title}
            </h2>
            <p style={{ fontSize: '14px', color: '#cbd5e1', lineHeight: 1.6, margin: '0 0 20px 0' }}>
              {showWarningModal.message}
            </p>
            <button
              type="button"
              onClick={handleReenterFullscreen}
              style={styles.primaryBtn}
            >
              <Maximize size={16} />
              <span>I Understand & Re-Enter Fullscreen</span>
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CONFIRM FINAL SUBMIT MODAL                                                */}
      {/* ========================================================================= */}
      {showSubmitConfirm && (
        <div style={styles.modalBackdrop}>
          <div style={styles.confirmModal}>
            <Award size={44} color="#06b6d4" />
            <h2 style={{ fontSize: '20px', fontWeight: 700, margin: '12px 0 6px 0', color: '#f8fafc' }}>
              Confirm Olympiad Submission?
            </h2>
            <p style={{ fontSize: '14px', color: '#94a3b8', margin: '0 0 16px 0' }}>
              Are you sure you want to finalize your exam? You cannot modify your responses once submitted.
            </p>

            <div style={styles.confirmStatsBox}>
              <div style={styles.confirmRow}>
                <span>Total Questions:</span>
                <strong>{totalQuestionsCount}</strong>
              </div>
              <div style={styles.confirmRow}>
                <span>Attempted Answers:</span>
                <strong style={{ color: '#10b981' }}>{answeredCount}</strong>
              </div>
              <div style={styles.confirmRow}>
                <span>Marked for Review:</span>
                <strong style={{ color: '#f59e0b' }}>{reviewCount}</strong>
              </div>
              <div style={styles.confirmRow}>
                <span>Unattempted Questions:</span>
                <strong style={{ color: '#ef4444' }}>{totalQuestionsCount - answeredCount}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', width: '100%', marginTop: '20px' }}>
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                style={styles.secondaryBtn}
              >
                Back to Test
              </button>

              <button
                type="button"
                onClick={() => handleFinalSubmit(false)}
                disabled={isSubmitting}
                style={{ ...styles.primaryBtn, flex: 1, background: '#10b981' }}
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <span>Confirm Final Submission</span>
                    <Check size={16} />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PHASE 4: TEST SUBMITTED CONFIRMATION SCREEN                               */}
      {/* ========================================================================= */}
      {phase === 'SUBMITTED' && (
        <div style={styles.centerContainer}>
          <div style={styles.successCard}>
            <div style={styles.successBadge}>
              <CheckCircle2 size={48} color="#10b981" />
            </div>
            <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#f8fafc', margin: '12px 0 6px 0' }}>
              Exam Submitted Successfully!
            </h1>
            <p style={{ fontSize: '15px', color: '#94a3b8', margin: '0 0 22px 0' }}>
              Your answers have been securely recorded into the Technik Olympiad Evaluation Engine.
            </p>

            <div style={styles.submissionDetailsCard}>
              <div style={styles.subDetailRow}>
                <span style={{ color: '#94a3b8' }}>Submission Reference:</span>
                <strong style={{ fontFamily: 'monospace', color: '#38bdf8' }}>
                  {submissionResult?.submissionId || 'SUB-OK-2026'}
                </strong>
              </div>
              <div style={styles.subDetailRow}>
                <span style={{ color: '#94a3b8' }}>Candidate:</span>
                <strong style={{ color: '#f8fafc' }}>{submissionResult?.studentName || examData?.studentName}</strong>
              </div>
              <div style={styles.subDetailRow}>
                <span style={{ color: '#94a3b8' }}>Access Code:</span>
                <strong style={{ color: '#f8fafc' }}>{submissionResult?.accessCode || examData?.accessCode}</strong>
              </div>
              <div style={styles.subDetailRow}>
                <span style={{ color: '#94a3b8' }}>Attempted Questions:</span>
                <strong style={{ color: '#10b981' }}>
                  {submissionResult?.attemptedCount !== undefined ? submissionResult.attemptedCount : answeredCount} / {submissionResult?.totalQuestions || totalQuestionsCount}
                </strong>
              </div>
              <div style={styles.subDetailRow}>
                <span style={{ color: '#94a3b8' }}>Timestamp:</span>
                <strong style={{ color: '#cbd5e1' }}>
                  {new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                </strong>
              </div>
            </div>

            {/* Evaluation & Certificate Timeline Card */}
            <div style={{
              marginTop: '18px',
              padding: '16px 18px',
              borderRadius: '12px',
              background: 'rgba(30, 41, 59, 0.6)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              textAlign: 'left'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#38bdf8', fontWeight: 700, fontSize: '14px', marginBottom: '8px' }}>
                <Clock size={16} />
                <span>Score Evaluation &amp; Certificate Schedule</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: '#cbd5e1', lineHeight: '1.6' }}>
                <li><strong>Batch Evaluation (Within 3 Days):</strong> Scores are securely evaluated in batches of 100 candidates within 3 days of the scheduled exam date.</li>
                <li><strong>Official Certificate Generation (Next 2 Days):</strong> Official certificates will be generated from the verified template within 2 days following evaluation.</li>
                <li><strong>Distribution:</strong> Your certificate will be delivered to your registered email and made available for direct download in both your Student Portal and School Portal.</li>
              </ul>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '24px', width: '100%' }}>
              <button
                type="button"
                onClick={() => navigate('/')}
                style={styles.primaryBtn}
              >
                <span>Return to Technik Home</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// STYLES & MODERN DARK THEME TOKENS
// ----------------------------------------------------------------------------
const styles = {
  container: {
    minHeight: '100vh',
    background: '#090d16',
    color: '#f8fafc',
    fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    display: 'flex',
    flexDirection: 'column',
    position: 'relative'
  },
  toast: {
    position: 'fixed',
    top: '20px',
    right: '20px',
    zIndex: 9999,
    padding: '12px 18px',
    borderRadius: '10px',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    boxShadow: '0 10px 25px rgba(0,0,0,0.4)',
    fontSize: '14px',
    fontWeight: 600,
    animation: 'slideIn 0.3s ease'
  },
  centerContainer: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '30px 20px'
  },
  loginCard: {
    width: '100%',
    maxWidth: '480px',
    background: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: '18px',
    padding: '40px 32px',
    boxShadow: '0 20px 45px rgba(0,0,0,0.5)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center'
  },
  logoBadge: {
    width: '74px',
    height: '74px',
    borderRadius: '20px',
    background: 'rgba(6, 182, 212, 0.12)',
    border: '1px solid rgba(6, 182, 212, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '20px'
  },
  loginTitle: {
    fontSize: '22px',
    fontWeight: 700,
    color: '#f8fafc',
    margin: '0 0 8px 0'
  },
  loginSub: {
    fontSize: '14px',
    color: '#94a3b8',
    margin: '0 0 26px 0',
    lineHeight: 1.5
  },
  inputGroup: {
    width: '100%',
    textAlign: 'left',
    marginBottom: '18px'
  },
  inputLabel: {
    display: 'block',
    fontSize: '13px',
    fontWeight: 600,
    color: '#cbd5e1',
    marginBottom: '8px'
  },
  inputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center'
  },
  inputIcon: {
    position: 'absolute',
    left: '14px'
  },
  textInput: {
    width: '100%',
    padding: '14px 14px 14px 44px',
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: '10px',
    color: '#f8fafc',
    fontSize: '16px',
    fontWeight: 600,
    letterSpacing: '1px',
    outline: 'none',
    boxSizing: 'border-box'
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 14px',
    background: 'rgba(239, 68, 68, 0.12)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: '10px',
    color: '#fca5a5',
    fontSize: '13px',
    marginBottom: '18px',
    textAlign: 'left'
  },
  primaryBtn: {
    width: '100%',
    padding: '14px 20px',
    background: 'linear-gradient(135deg, #0284c7 0%, #06b6d4 100%)',
    border: 'none',
    borderRadius: '10px',
    color: '#ffffff',
    fontSize: '15px',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    boxShadow: '0 4px 15px rgba(6, 182, 212, 0.3)',
    transition: 'all 0.2s'
  },
  secondaryBtn: {
    padding: '14px 20px',
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: '10px',
    color: '#cbd5e1',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  infoStrip: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginTop: '22px',
    fontSize: '12px',
    color: '#64748b'
  },
  warningCard: {
    width: '100%',
    maxWidth: '520px',
    background: '#0f172a',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: '18px',
    padding: '36px 30px',
    textAlign: 'center'
  },
  pausedNoticeBox: {
    background: 'rgba(30, 41, 59, 0.7)',
    border: '1px solid #334155',
    borderRadius: '12px',
    padding: '18px',
    textAlign: 'left',
    marginTop: '16px'
  },
  preflightContainer: {
    maxWidth: '1100px',
    margin: '40px auto',
    padding: '0 20px',
    width: '100%',
    boxSizing: 'border-box'
  },
  preflightHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '28px',
    flexWrap: 'wrap',
    gap: '14px'
  },
  badgeSmall: {
    background: 'rgba(6, 182, 212, 0.15)',
    color: '#06b6d4',
    padding: '4px 10px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '0.5px'
  },
  preflightGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
    gap: '24px'
  },
  preflightCard: {
    background: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: '16px',
    padding: '28px',
    display: 'flex',
    flexDirection: 'column'
  },
  cardHeader: {
    fontSize: '18px',
    fontWeight: 700,
    margin: '0 0 10px 0',
    color: '#f8fafc'
  },
  cardDesc: {
    fontSize: '13px',
    color: '#94a3b8',
    lineHeight: 1.6,
    margin: '0 0 18px 0'
  },
  previewBox: {
    width: '100%',
    height: '240px',
    background: '#020617',
    border: '1px dashed #334155',
    borderRadius: '12px',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  previewPlaceholder: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center'
  },
  liveIndicator: {
    position: 'absolute',
    top: '12px',
    left: '12px',
    background: 'rgba(0,0,0,0.75)',
    padding: '5px 10px',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '12px',
    color: '#10b981',
    fontWeight: 600
  },
  greenDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    background: '#10b981'
  },
  actionBtn: {
    flex: 1,
    padding: '12px 14px',
    border: 'none',
    borderRadius: '8px',
    color: '#fff',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px'
  },
  instructionsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    margin: '10px 0 20px 0'
  },
  instructionItem: {
    display: 'flex',
    gap: '12px',
    fontSize: '13px',
    lineHeight: 1.5,
    color: '#cbd5e1'
  },
  agreementBox: {
    background: 'rgba(30, 41, 59, 0.5)',
    padding: '14px',
    borderRadius: '10px',
    border: '1px solid #1e293b',
    marginTop: 'auto'
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '10px',
    fontSize: '12px',
    color: '#cbd5e1',
    lineHeight: 1.5,
    cursor: 'pointer'
  },
  examContainer: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    overflow: 'hidden'
  },
  examHeader: {
    height: '65px',
    background: '#0b1120',
    borderBottom: '1px solid #1e293b',
    padding: '0 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexShrink: 0
  },
  logoTiny: {
    width: '34px',
    height: '34px',
    borderRadius: '8px',
    background: 'rgba(6, 182, 212, 0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  proctorPill: {
    padding: '5px 12px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    letterSpacing: '0.4px'
  },
  pulsingDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%'
  },
  timerBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '6px 14px',
    borderRadius: '8px',
    background: '#0f172a',
    border: '1px solid #334155'
  },
  submitTopBtn: {
    padding: '8px 16px',
    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    border: 'none',
    borderRadius: '8px',
    color: '#fff',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '7px'
  },
  examBody: {
    display: 'flex',
    flex: 1,
    overflow: 'hidden'
  },
  questionWorkspace: {
    flex: 1,
    padding: '24px 32px',
    overflowY: 'auto'
  },
  questionCard: {
    background: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: '16px',
    padding: '30px',
    maxWidth: '900px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column'
  },
  qCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: '16px',
    borderBottom: '1px solid #1e293b',
    marginBottom: '20px'
  },
  qNumberBadge: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#f8fafc'
  },
  marksBadge: {
    background: 'rgba(16, 185, 129, 0.15)',
    color: '#10b981',
    padding: '3px 8px',
    borderRadius: '5px',
    fontSize: '11px',
    fontWeight: 700
  },
  reviewToggleBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    padding: '6px 12px',
    borderRadius: '8px',
    border: '1px solid',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  questionText: {
    fontSize: '17px',
    fontWeight: 600,
    lineHeight: 1.65,
    color: '#f8fafc',
    marginBottom: '24px'
  },
  qImageContainer: {
    margin: '0 0 20px 0',
    borderRadius: '10px',
    overflow: 'hidden',
    border: '1px solid #1e293b',
    maxHeight: '300px',
    display: 'flex',
    justifyContent: 'center',
    background: '#020617'
  },
  qImage: {
    maxWidth: '100%',
    maxHeight: '300px',
    objectFit: 'contain'
  },
  optionsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    marginBottom: '30px'
  },
  optionCard: {
    display: 'flex',
    alignItems: 'center',
    padding: '14px 18px',
    borderRadius: '12px',
    border: '1px solid',
    cursor: 'pointer',
    transition: 'all 0.15s ease'
  },
  optLetter: {
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '14px',
    marginRight: '14px',
    flexShrink: 0
  },
  optText: {
    flex: 1,
    fontSize: '15px',
    lineHeight: 1.4
  },
  radioCircle: {
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    border: '2px solid',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: '12px',
    flexShrink: 0
  },
  radioInner: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    background: '#000'
  },
  qActionFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '20px',
    borderTop: '1px solid #1e293b'
  },
  navBtn: {
    padding: '10px 18px',
    background: '#1e293b',
    border: '1px solid #334155',
    borderRadius: '8px',
    color: '#cbd5e1',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  clearBtn: {
    padding: '10px 14px',
    background: 'transparent',
    border: 'none',
    color: '#ef4444',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  nextBtn: {
    padding: '10px 22px',
    background: '#0284c7',
    border: 'none',
    borderRadius: '8px',
    color: '#fff',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  submitPrimaryBtn: {
    padding: '10px 22px',
    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    border: 'none',
    borderRadius: '8px',
    color: '#fff',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  examSidebar: {
    width: '320px',
    background: '#0b1120',
    borderLeft: '1px solid #1e293b',
    padding: '18px',
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto',
    flexShrink: 0
  },
  proctorVideosContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    marginBottom: '16px'
  },
  proctorStreamCard: {
    width: '100%',
    height: '110px',
    background: '#020617',
    borderRadius: '10px',
    overflow: 'hidden',
    position: 'relative',
    border: '1px solid #1e293b'
  },
  streamVideo: {
    width: '100%',
    height: '100%',
    objectFit: 'cover'
  },
  streamLabel: {
    position: 'absolute',
    bottom: '6px',
    left: '6px',
    background: 'rgba(0,0,0,0.7)',
    padding: '3px 8px',
    borderRadius: '5px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '10px',
    color: '#f8fafc',
    fontWeight: 600
  },
  statsStrip: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '8px',
    background: '#0f172a',
    padding: '10px',
    borderRadius: '10px',
    border: '1px solid #1e293b',
    textAlign: 'center',
    marginBottom: '14px'
  },
  statMini: {
    display: 'flex',
    flexDirection: 'column'
  },
  statLabel: {
    fontSize: '10px',
    color: '#64748b',
    marginTop: '2px'
  },
  paletteFilters: {
    display: 'flex',
    gap: '6px',
    marginBottom: '12px'
  },
  filterPill: {
    flex: 1,
    padding: '6px 4px',
    border: 'none',
    borderRadius: '6px',
    fontSize: '10px',
    fontWeight: 700,
    cursor: 'pointer',
    textAlign: 'center'
  },
  paletteGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, 1fr)',
    gap: '8px',
    marginBottom: '16px'
  },
  paletteSquare: {
    aspectRatio: '1',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
    position: 'relative'
  },
  reviewDot: {
    position: 'absolute',
    top: '3px',
    right: '3px',
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    background: '#f59e0b'
  },
  paletteLegend: {
    display: 'flex',
    justifyContent: 'space-around',
    paddingTop: '10px',
    borderTop: '1px solid #1e293b',
    marginTop: 'auto',
    fontSize: '11px',
    color: '#94a3b8'
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px'
  },
  legendBox: {
    width: '10px',
    height: '10px',
    borderRadius: '3px'
  },
  screenInterruptOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0,0,0,0.92)',
    backdropFilter: 'blur(8px)',
    zIndex: 9999,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px'
  },
  screenInterruptBox: {
    background: '#0f172a',
    border: '2px solid #ef4444',
    borderRadius: '18px',
    padding: '36px',
    maxWidth: '520px',
    textAlign: 'center',
    boxShadow: '0 0 50px rgba(239, 68, 68, 0.3)'
  },
  modalBackdrop: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0,0,0,0.8)',
    backdropFilter: 'blur(4px)',
    zIndex: 9998,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px'
  },
  warningModal: {
    background: '#0f172a',
    border: '1px solid rgba(245, 158, 11, 0.4)',
    borderRadius: '16px',
    padding: '32px',
    maxWidth: '460px',
    textAlign: 'center',
    boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
  },
  confirmModal: {
    background: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: '18px',
    padding: '32px',
    maxWidth: '460px',
    textAlign: 'center',
    boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
  },
  confirmStatsBox: {
    background: '#1e293b',
    borderRadius: '12px',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    textAlign: 'left',
    fontSize: '13px'
  },
  confirmRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  successCard: {
    width: '100%',
    maxWidth: '540px',
    background: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: '20px',
    padding: '44px 36px',
    textAlign: 'center',
    boxShadow: '0 25px 50px rgba(0,0,0,0.6)'
  },
  successBadge: {
    width: '80px',
    height: '80px',
    borderRadius: '50%',
    background: 'rgba(16, 185, 129, 0.12)',
    border: '1px solid rgba(16, 185, 129, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 16px auto'
  },
  submissionDetailsCard: {
    background: '#1e293b',
    borderRadius: '14px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    textAlign: 'left',
    fontSize: '14px'
  },
  subDetailRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  emptyQuestionsBox: {
    textAlign: 'center',
    padding: '80px 20px',
    color: '#64748b'
  }
};

if (typeof document !== 'undefined') {
  let styleSheet = document.getElementById('olympiad-exam-responsive-styles');
  if (!styleSheet) {
    styleSheet = document.createElement('style');
    styleSheet.id = 'olympiad-exam-responsive-styles';
    document.head.appendChild(styleSheet);
  }
  styleSheet.innerText = `
    @media (max-width: 960px) {
      .olympiad-exam-container {
        height: auto !important;
        min-height: 100vh !important;
        overflow-y: auto !important;
      }
      .olympiad-exam-header {
        height: auto !important;
        padding: 10px 14px !important;
        flex-wrap: wrap !important;
        gap: 10px !important;
      }
      .olympiad-exam-body {
        flex-direction: column !important;
        overflow: visible !important;
      }
      .olympiad-exam-workspace {
        padding: 16px 14px !important;
        overflow-y: visible !important;
      }
      .olympiad-exam-sidebar {
        width: 100% !important;
        border-left: none !important;
        border-top: 1px solid #1e293b !important;
        overflow-y: visible !important;
      }
    }
    @media (max-width: 600px) {
      .olympiad-exam-footer {
        flex-direction: column !important;
        align-items: stretch !important;
        gap: 10px !important;
      }
      .olympiad-exam-footer > div {
        justify-content: space-between !important;
      }
    }
  `;
}
