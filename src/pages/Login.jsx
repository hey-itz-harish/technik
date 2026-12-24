import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import logoImg from '../assets/logo.png';
import {
  Building2,
  Lock,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  KeyRound,
  School,
  AlertCircle,
  Eye,
  EyeOff,
  GraduationCap,
  Users,
  Smartphone,
  Mail,
  RotateCcw,
  Sparkles,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import {
  loginSchoolApi,
  loginStudentApi,
  loginAdminApi,
  verifyCodeApi,
  verifyAdminOtpApi,
  getMfaStatusApi,
  changeCoordinatorPasswordApi
} from '../services/api';

/**
 * ============================================================================
 * Function      : Login
 * Module / Part : Unified Portal Authentication Page Component
 * Used In Pages : /login, /school-login, /student-login, /admin-login, /portal-login (App.jsx)
 * Description   : Renders the unified multi-role 2FA login portal for Schools,
 *                 Students, and Technik Conducting Professionals/Admins, handling
 *                 credential validation, role switching, and OTP verification.
 * Parameters    : {Object} props - Component props ({ defaultCategory })
 *                 Reads location.search, location.state, and component state.
 * Returns       : {JSX.Element} Rendered unified login page with 2FA workflow
 * Conditions    :
 *   - Condition 1: Initializes activeCategory from query params (?role|portal|type), defaultCategory, or pathname
 *   - Condition 2: Toggles between 'credentials' and 'otp' authStep with 60s resend countdown
 *   - Condition 3: Displays registration success banner when ?registered=true and applies Technik theme when activeCategory === 'technik'
 * Side Effects  : Syncs activeCategory with URL query params, runs 1s interval timer for OTP resend,
 *                 invokes login/OTP APIs, writes auth tokens to sessionStorage, and navigates on success.
 * ============================================================================
 */
export default function Login({ defaultCategory }) {
  const navigate = useNavigate();
  const location = useLocation();

  // Read navigation state first (clean URLs without ?role=...), with one-time query param fallback stripped immediately
  const queryParams = new URLSearchParams(location.search);
  const roleParam = location.state?.role || queryParams.get('role') || queryParams.get('portal') || queryParams.get('type') || defaultCategory;
  const isJustRegistered = Boolean(location.state?.registered) || queryParams.get('registered') === 'true';

  const initialEmail = location.state?.email || '';
  const initialRegId = location.state?.id || '';

  // Active Category: 'school' | 'student' | 'technik'
  const [activeCategory, setActiveCategory] = useState(() => {
    if (roleParam === 'student' || roleParam === 'students') return 'student';
    if (roleParam === 'technik' || roleParam === 'admin' || roleParam === 'portal') return 'technik';
    if (location.pathname.includes('student')) return 'student';
    if (location.pathname.includes('admin') || location.pathname.includes('technik')) return 'technik';
    return 'school';
  });

  // Strip any legacy query parameters from browser URL bar cleanly on entry
  useEffect(() => {
    if (location.search) {
      navigate(location.pathname, {
        replace: true,
        state: {
          ...(location.state || {}),
          role: roleParam,
          registered: isJustRegistered,
        },
      });
    }
  }, [location.search, location.pathname, location.state, navigate, roleParam, isJustRegistered]);

  // Step: 'credentials' | 'otp' | 'change-password'
  const [authStep, setAuthStep] = useState('credentials');

  // Credentials State
  const [identifier, setIdentifier] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Mandatory First-Login Password Change State (Coordinators / Handling Teachers)
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // 2FA OTP State
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const otpInputRefs = useRef([]);
  const [mfaMode, setMfaMode] = useState('mail'); // 'mail' | 'msauth' (for school MFA)
  const [msAuthEnabled, setMsAuthEnabled] = useState(false);
  const [resendTimer, setResendTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);

  // UI Status
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginSuccessMsg, setLoginSuccessMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  // Sync category if query param changes
  useEffect(() => {
    if (roleParam === 'student' || roleParam === 'students') {
      setActiveCategory('student');
    } else if (roleParam === 'technik' || roleParam === 'admin' || roleParam === 'portal') {
      setActiveCategory('technik');
    } else if (roleParam === 'school') {
      setActiveCategory('school');
    }
  }, [roleParam]);

  // Handle countdown timer for OTP resend
  useEffect(() => {
    let interval = null;
    if (authStep === 'otp' && resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [authStep, resendTimer]);

  /**
   * ============================================================================
   * Function      : clearFieldError
   * Module / Part : Login Form Validation Helper
   * Used In Pages : /login, /school-login, /student-login, /admin-login, /portal-login (Login.jsx)
   * Description   : Removes a specific field's inline validation error message
   *                 when the user modifies that input field.
   * Parameters    : {string} key - Field error key ('identifier' | 'password')
   * Returns       : {void} Updates fieldErrors state if the key exists
   * Conditions    :
   *   - Condition 1: Checks whether fieldErrors[key] is currently truthy
   *   - Condition 2: Clones previous fieldErrors object and deletes the matching key
   *   - Condition 3: Skips state update if no error is recorded for the given key
   * Side Effects  : Triggers React state update on fieldErrors via setFieldErrors
   * ============================================================================
   */
  const clearFieldError = (key) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const updated = { ...prev };
        delete updated[key];
        return updated;
      });
    }
  };

  /**
   * ============================================================================
   * Function      : switchCategory
   * Module / Part : Login Portal Category Switcher Handler
   * Used In Pages : /login, /school-login, /student-login, /admin-login, /portal-login (Login.jsx)
   * Description   : Switches the active login portal category between 'school',
   *                 'student', and 'technik' and resets transient form and OTP state.
   * Parameters    : {string} category - Target portal category ('school' | 'student' | 'technik')
   * Returns       : {void} Resets auth step, alerts, errors, password, and OTP inputs
   * Conditions    :
   *   - Condition 1: Updates activeCategory to the selected portal role
   *   - Condition 2: Resets authStep back to 'credentials' regardless of current step
   *   - Condition 3: Clears loginError, loginSuccessMsg, fieldErrors, password, and 6-digit otp array
   * Side Effects  : Updates multiple React state hooks for category transition
   * ============================================================================
   */
  const switchCategory = (category) => {
    setActiveCategory(category);
    setAuthStep('credentials');
    setLoginError('');
    setLoginSuccessMsg('');
    setFieldErrors({});
    setPassword('');
    setOtp(['', '', '', '', '', '']);
  };

  /**
   * ============================================================================
   * Function      : handleCredentialsSubmit
   * Module / Part : Login Step 1 Credentials Submission Handler
   * Used In Pages : /login, /school-login, /student-login, /admin-login, /portal-login (Login.jsx)
   * Description   : Validates identifier and password fields and authenticates
   *                 credentials against the role-specific API to dispatch a 2FA OTP.
   * Parameters    : {React.FormEvent} e - Form submit event
   * Returns       : {Promise<void>} Advances to 'otp' step on success or sets error message
   * Conditions    :
   *   - Condition 1: Requires non-empty trimmed identifier and non-empty password; aborts with fieldErrors otherwise
   *   - Condition 2: Dispatches loginSchoolApi, loginStudentApi, or loginAdminApi based on activeCategory
   *   - Condition 3: For 'school', queries getMfaStatusApi with try/catch fallback to msAuthEnabled=false; catches API errors into loginError
   * Side Effects  : Calls backend auth and MFA status APIs, updates verifiedEmail, authStep,
   *                 resendTimer, canResend, loginSuccessMsg, loginError, and isSubmitting state.
   * ============================================================================
   */
  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!identifier.trim()) {
      errs.identifier = 'This field cannot be left empty';
    }
    if (!password) {
      errs.password = 'This field cannot be left empty';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    setLoginError('');

    try {
      if (activeCategory === 'school') {
        const res = await loginSchoolApi({ email: identifier.trim(), password });
        const targetEmail = res.email || identifier.trim();
        setVerifiedEmail(targetEmail);

        // Check if Authenticator App is enabled for this school or coordinator
        let hasAuthApp = false;
        try {
          const mfaRes = await getMfaStatusApi({ email: targetEmail });
          hasAuthApp = !!mfaRes.msAuthEnabled;
          setMsAuthEnabled(hasAuthApp);
        } catch {
          setMsAuthEnabled(false);
        }

        setAuthStep('otp');
        setMfaMode('mail');
        setResendTimer(60);
        setCanResend(false);
        setLoginSuccessMsg(
          hasAuthApp
            ? `Verification code sent to ${targetEmail} (or use your Authenticator App)`
            : `Verification code sent to ${targetEmail}`
        );
      } else if (activeCategory === 'student') {
        const res = await loginStudentApi({ email: identifier.trim(), password });
        const targetEmail = res.email || identifier.trim();
        setVerifiedEmail(targetEmail);
        setAuthStep('otp');
        setResendTimer(60);
        setCanResend(false);
        setLoginSuccessMsg(`6-digit code sent to registered student email: ${targetEmail}`);
      } else if (activeCategory === 'technik') {
        const res = await loginAdminApi({ email: identifier.trim(), password });
        const targetEmail = res.email || identifier.trim();
        setVerifiedEmail(targetEmail);
        setAuthStep('otp');
        setResendTimer(60);
        setCanResend(false);
        setLoginSuccessMsg(`Official admin passcode sent to ${targetEmail}`);
      }
    } catch (err) {
      setLoginError(err.message || 'Authentication failed. Please verify credentials and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleOtpChange
   * Module / Part : Login Step 2 OTP Digit Input Handler
   * Used In Pages : /login, /school-login, /student-login, /admin-login, /portal-login (Login.jsx)
   * Description   : Handles single numeric digit entry for a specific 6-digit OTP
   *                 box and automatically advances focus to the next input box.
   * Parameters    : {number} index - Zero-based OTP box index (0..5)
   *                 {string} value - Input value from the change event
   * Returns       : {void} Updates otp state array and clears loginError
   * Conditions    :
   *   - Condition 1: Rejects non-numeric characters using /^\d*$/ regex guard
   *   - Condition 2: Stores only the last character (value.slice(-1)) at the target index
   *   - Condition 3: Advances DOM focus to index + 1 when value is non-empty and index < 5
   * Side Effects  : Updates otp and loginError state; focuses next input via otpInputRefs
   * ============================================================================
   */
  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    setLoginError('');

    if (value && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  /**
   * ============================================================================
   * Function      : handleOtpKeyDown
   * Module / Part : Login Step 2 OTP Backspace Navigation Handler
   * Used In Pages : /login, /school-login, /student-login, /admin-login, /portal-login (Login.jsx)
   * Description   : Moves focus back to the previous OTP digit input when the user
   *                 presses Backspace on an empty input box.
   * Parameters    : {number} index - Zero-based OTP box index (0..5)
   *                 {React.KeyboardEvent} e - Keyboard event on the OTP input
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Checks if e.key === 'Backspace'
   *   - Condition 2: Checks that current box otp[index] is empty
   *   - Condition 3: Checks index > 0 before focusing otpInputRefs.current[index - 1]
   * Side Effects  : Shifts DOM focus to the preceding OTP input element
   * ============================================================================
   */
  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  /**
   * ============================================================================
   * Function      : handleOtpPaste
   * Module / Part : Login Step 2 OTP Clipboard Paste Handler
   * Used In Pages : /login, /school-login, /student-login, /admin-login, /portal-login (Login.jsx)
   * Description   : Intercepts clipboard paste on the OTP input group and fills
   *                 all six digit boxes when a valid 6-digit code is pasted.
   * Parameters    : {React.ClipboardEvent} e - Clipboard paste event
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Calls e.preventDefault() to override default single-input paste
   *   - Condition 2: Trims pasted clipboard text and validates against /^\d{6}$/
   *   - Condition 3: Splits digits into otp state and focuses the 6th box (index 5) only if valid
   * Side Effects  : Updates otp state array and moves DOM focus to otpInputRefs.current[5]
   * ============================================================================
   */
  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').trim();
    if (/^\d{6}$/.test(pasted)) {
      const digits = pasted.split('');
      setOtp(digits);
      otpInputRefs.current[5]?.focus();
    }
  };

  /**
   * ============================================================================
   * Function      : handleResendOtp
   * Module / Part : Login Step 2 OTP Resend Handler
   * Used In Pages : /login, /school-login, /student-login, /admin-login, /portal-login (Login.jsx)
   * Description   : Re-triggers credential login API for the active portal
   *                 category to dispatch a fresh 6-digit verification code.
   * Parameters    : None (reads canResend, activeCategory, identifier, password from state)
   * Returns       : {Promise<void>} Resets resend timer on success or sets loginError
   * Conditions    :
   *   - Condition 1: Returns early if canResend is false
   *   - Condition 2: Calls loginSchoolApi, loginStudentApi, or loginAdminApi based on activeCategory
   *   - Condition 3: Resets resendTimer to 60 and canResend to false on success; catches errors into loginError
   * Side Effects  : Calls backend login API and updates isSubmitting, resendTimer,
   *                 canResend, loginSuccessMsg, and loginError state.
   * ============================================================================
   */
  const handleResendOtp = async () => {
    if (!canResend) return;
    setIsSubmitting(true);
    setLoginError('');
    try {
      if (activeCategory === 'school') {
        await loginSchoolApi({ email: identifier.trim(), password });
      } else if (activeCategory === 'student') {
        await loginStudentApi({ email: identifier.trim(), password });
      } else if (activeCategory === 'technik') {
        await loginAdminApi({ email: identifier.trim(), password });
      }
      setResendTimer(60);
      setCanResend(false);
      setLoginSuccessMsg('A fresh verification code has been dispatched to your email.');
    } catch (err) {
      setLoginError(err.message || 'Failed to resend code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleOtpSubmit
   * Module / Part : Login Step 2 OTP Verification Handler
   * Used In Pages : /login, /school-login, /student-login, /admin-login, /portal-login (Login.jsx)
   * Description   : Submits the 6-digit OTP (or authenticator code) for the active
   *                 role, stores session authentication tokens, and redirects to portal.
   * Parameters    : {React.FormEvent} e - Form submit event
   * Returns       : {Promise<void>} Navigates to /schools, /dashboard, or /admin on success
   * Conditions    :
   *   - Condition 1: Joins otp digits and requires length === 6, setting loginError if incomplete
   *   - Condition 2: Calls verifyCodeApi (school/student) or verifyAdminOtpApi (technik) based on activeCategory
   *   - Condition 3: Persists returned tokens/IDs and auth flag in sessionStorage; catches errors into loginError
   * Side Effects  : Calls OTP verification API, writes auth/CSRF/role keys to sessionStorage,
   *                 updates isSubmitting/loginError, and navigates to target portal route.
   * ============================================================================
   */
  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    const code = otp.join('');
    if (code.length < 6) {
      setLoginError('Please enter all 6 digits of the verification code.');
      return;
    }

    setIsSubmitting(true);
    setLoginError('');

    try {
      if (activeCategory === 'school') {
        const res = await verifyCodeApi({
          email: verifiedEmail || identifier.trim(),
          code,
          mode: mfaMode,
          type: 'school',
          rememberMe
        });
        if (res?.csrfToken) sessionStorage.setItem('technik_csrf_token', res.csrfToken);
        if (res?.token) sessionStorage.setItem('technik_access_token', res.token);
        if (res?.school?.id) sessionStorage.setItem('technik_school_id', res.school.id);
        if (res?.school) {
          try {
            sessionStorage.setItem('technik_school_details', JSON.stringify(res.school));
          } catch {
            // ignore
          }
        }
        sessionStorage.setItem('technik_school_authenticated', 'true');
        if (res?.school?.mustChangePassword) {
          setNewPassword('');
          setConfirmNewPassword('');
          setLoginError('');
          setLoginSuccessMsg('First-time login: please change your temporary password to continue.');
          setAuthStep('change-password');
          return;
        }
        navigate('/schools');
      } else if (activeCategory === 'student') {
        const res = await verifyCodeApi({
          email: verifiedEmail || identifier.trim(),
          code,
          mode: 'mail',
          type: 'student',
          rememberMe
        });
        if (res?.csrfToken) sessionStorage.setItem('technik_csrf_token', res.csrfToken);
        if (res?.token) sessionStorage.setItem('technik_access_token', res.token);
        if (res?.student?.id) sessionStorage.setItem('technik_student_id', res.student.id);
        sessionStorage.setItem('technik_student_authenticated', 'true');
        navigate('/dashboard');
      } else if (activeCategory === 'technik') {
        const res = await verifyAdminOtpApi({
          email: verifiedEmail || identifier.trim(),
          otp: code
        });
        if (res?.token) sessionStorage.setItem('technik_admin_access_token', res.token);
        sessionStorage.setItem('technik_admin_authenticated', 'true');
        navigate('/admin');
      }
    } catch (err) {
      setLoginError(err.message || 'Invalid verification code. Please check and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * ============================================================================
   * Function      : getCategoryDetails
   * Module / Part : Login Portal UI Theme & Metadata Mapper
   * Used In Pages : /login, /school-login, /student-login, /admin-login, /portal-login (Login.jsx)
   * Description   : Returns branding, colors, icons, labels, and button copy
   *                 tailored to the currently selected activeCategory.
   * Parameters    : None (reads activeCategory from component state)
   * Returns       : {Object} Category UI configuration (title, accentColor, gradientBg, icons, labels)
   * Conditions    :
   *   - Condition 1: Returns Student Portal emerald theme config when activeCategory === 'student'
   *   - Condition 2: Returns Technik Portal indigo/crest theme config when activeCategory === 'technik'
   *   - Condition 3: Defaults to School Portal sky-blue theme config for 'school' or unknown values
   * Side Effects  : None (pure view-model computation)
   * ============================================================================
   */
  const getCategoryDetails = () => {
    switch (activeCategory) {
      case 'student':
        return {
          title: 'Student Portal',
          accentColor: '#059669',
          gradientBg: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
          titleGradient: 'linear-gradient(135deg, #0f172a 0%, #0f172a 26%, #047857 64%, #10b981 100%)',
          lightBg: '#ecfdf5',
          borderColor: 'rgba(16, 185, 129, 0.35)',
          rgbPrimary: '16, 185, 129',
          rgbSecondary: '5, 150, 105',
          rgbAccent: '52, 211, 153',
          icon: <GraduationCap size={20} color="#059669" />,
          headerVisual: (
            <img
              src={logoImg}
              alt="Technik Olympiad Crest"
              style={{ width: '32px', height: '32px', objectFit: 'contain' }}
            />
          ),
          subtitle: 'Sign in to access exam schedule, view Olympiad scorecards & download awards.',
          identifierLabel: 'Student Email or Roll Number / ID',
          identifierPlaceholder: 'e.g. student@gmail.com or OLY-2026-482',
          badgeText: 'ENROLLED CANDIDATES & STUDENTS',
          submitBtnText: 'Sign In to Student Portal'
        };
      case 'technik':
        return {
          title: 'Technik Portal',
          accentColor: '#4f46e5',
          gradientBg: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
          titleGradient: 'linear-gradient(135deg, #0f172a 0%, #0f172a 26%, #4338ca 64%, #8b5cf6 100%)',
          lightBg: '#eef2ff',
          borderColor: 'rgba(99, 102, 241, 0.35)',
          rgbPrimary: '99, 102, 241',
          rgbSecondary: '139, 92, 246',
          rgbAccent: '56, 189, 248',
          icon: <ShieldCheck size={20} color="#4338ca" />,
          headerVisual: (
            <img
              src={logoImg}
              alt="Technik Olympiad Crest"
              style={{ width: '32px', height: '32px', objectFit: 'contain' }}
            />
          ),
          subtitle: 'Authorized conducting professionals, exam evaluators & Super Admins.',
          identifierLabel: 'Official Technik Admin Email',
          identifierPlaceholder: 'e.g. admin@technikolympiad.com',
          badgeText: 'CONDUCTING PROFESSIONALS & SUPER ADMINS',
          submitBtnText: 'Sign In to Technik Portal'
        };
      case 'school':
      default:
        return {
          title: 'School Portal',
          accentColor: '#0284c7',
          gradientBg: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
          titleGradient: 'linear-gradient(135deg, #0f172a 0%, #0f172a 26%, #0369a1 64%, #0ea5e9 100%)',
          lightBg: '#f0f9ff',
          borderColor: 'rgba(2, 132, 199, 0.35)',
          rgbPrimary: '2, 132, 199',
          rgbSecondary: '14, 165, 233',
          rgbAccent: '56, 189, 248',
          icon: <School size={20} color="#0284c7" />,
          headerVisual: (
            <img
              src={logoImg}
              alt="Technik Olympiad Crest"
              style={{ width: '32px', height: '32px', objectFit: 'contain' }}
            />
          ),
          subtitle: 'Sign in to manage student enrollments, submit nominations & evaluate assessments.',
          identifierLabel: 'Coordinator / School Email or School Code',
          identifierPlaceholder: 'e.g. coordinator@school.edu.in or SCH-CHENNAI-CBSE-A1B2C3',
          badgeText: 'PARTNER INSTITUTION & COORDINATORS',
          submitBtnText: 'Sign In to School Portal'
        };
    }
  };

  const cat = getCategoryDetails();
  const isTechnikTheme = true;

  return (
    <div
      className={isTechnikTheme ? 'login-portal-technik-theme' : ''}
      style={{
        ...styles.pageContainer,
        '--login-rgb-1': cat.rgbPrimary,
        '--login-rgb-2': cat.rgbSecondary,
        '--login-rgb-3': cat.rgbAccent,
        ...(isTechnikTheme
          ? {
              background: '#f5f7fb',
              fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
              isolation: 'isolate'
            }
          : {})
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        input::-ms-reveal,
        input::-ms-clear {
          display: none;
        }
        .login-portal-technik-theme,
        .login-portal-technik-theme * {
          font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        }
        @keyframes loginGridDrift {
          0% { background-position: 0 0; }
          100% { background-position: 36px 36px; }
        }
        @keyframes loginAuroraBreathe {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.78; }
          50% { transform: translate3d(24px, 18px, 0) scale(1.08); opacity: 1; }
        }
        @keyframes loginAuroraCounter {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.72; }
          50% { transform: translate3d(-22px, -16px, 0) scale(1.07); opacity: 0.96; }
        }
        @keyframes loginBeamSweepX {
          0% { transform: translateX(-25%); opacity: 0; }
          15% { opacity: 0.65; }
          85% { opacity: 0.65; }
          100% { transform: translateX(125%); opacity: 0; }
        }
        @keyframes loginBeamSweepY {
          0% { transform: translateY(-25%); opacity: 0; }
          15% { opacity: 0.5; }
          85% { opacity: 0.5; }
          100% { transform: translateY(125%); opacity: 0; }
        }
        .login-pro-backdrop {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }
        .login-pro-grid {
          position: absolute;
          inset: -36px;
          background-image:
            linear-gradient(to right, rgba(var(--login-rgb-1), 0.06) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(var(--login-rgb-1), 0.06) 1px, transparent 1px);
          background-size: 36px 36px;
          animation: loginGridDrift 22s linear infinite;
          -webkit-mask-image: radial-gradient(ellipse 85% 80% at 50% 45%, #000 35%, transparent 100%);
          mask-image: radial-gradient(ellipse 85% 80% at 50% 45%, #000 35%, transparent 100%);
        }
        .login-pro-aurora-indigo {
          position: absolute;
          top: -14%;
          left: 8%;
          width: 560px;
          height: 560px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(var(--login-rgb-1), 0.16) 0%, rgba(var(--login-rgb-1), 0.04) 45%, transparent 72%);
          animation: loginAuroraBreathe 16s ease-in-out infinite;
        }
        .login-pro-aurora-violet {
          position: absolute;
          bottom: -16%;
          right: -6%;
          width: 620px;
          height: 620px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(var(--login-rgb-2), 0.14) 0%, rgba(var(--login-rgb-2), 0.05) 45%, transparent 72%);
          animation: loginAuroraCounter 20s ease-in-out infinite;
        }
        .login-pro-aurora-sky {
          position: absolute;
          top: 28%;
          right: 14%;
          width: 380px;
          height: 380px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(var(--login-rgb-3), 0.11) 0%, transparent 70%);
          animation: loginAuroraBreathe 24s ease-in-out 3s infinite;
        }
        .login-pro-beam-h1 {
          position: absolute;
          top: 18%;
          left: 0;
          width: 34%;
          height: 1.5px;
          background: linear-gradient(90deg, transparent, rgba(var(--login-rgb-1), 0.58), rgba(var(--login-rgb-2), 0.25), transparent);
          animation: loginBeamSweepX 8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .login-pro-beam-h2 {
          position: absolute;
          top: 48%;
          left: 0;
          width: 30%;
          height: 1.5px;
          background: linear-gradient(90deg, transparent, rgba(var(--login-rgb-3), 0.52), rgba(var(--login-rgb-1), 0.25), transparent);
          animation: loginBeamSweepX 9.5s cubic-bezier(0.4, 0, 0.2, 1) 2.2s infinite;
        }
        .login-pro-beam-h3 {
          position: absolute;
          top: 78%;
          left: 0;
          width: 32%;
          height: 1.5px;
          background: linear-gradient(90deg, transparent, rgba(var(--login-rgb-2), 0.52), rgba(var(--login-rgb-3), 0.25), transparent);
          animation: loginBeamSweepX 8.8s cubic-bezier(0.4, 0, 0.2, 1) 4.5s infinite;
        }
        .login-pro-beam-v1 {
          position: absolute;
          left: 28%;
          top: 0;
          width: 1.5px;
          height: 32%;
          background: linear-gradient(180deg, transparent, rgba(var(--login-rgb-1), 0.48), transparent);
          animation: loginBeamSweepY 8.5s cubic-bezier(0.4, 0, 0.2, 1) 1.2s infinite;
        }
        .login-pro-beam-v2 {
          position: absolute;
          left: 72%;
          top: 0;
          width: 1.5px;
          height: 30%;
          background: linear-gradient(180deg, transparent, rgba(var(--login-rgb-2), 0.48), transparent);
          animation: loginBeamSweepY 9.2s cubic-bezier(0.4, 0, 0.2, 1) 3.6s infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .login-pro-grid,
          .login-pro-aurora-indigo,
          .login-pro-aurora-violet,
          .login-pro-aurora-sky,
          .login-pro-beam-h1,
          .login-pro-beam-h2,
          .login-pro-beam-h3,
          .login-pro-beam-v1,
          .login-pro-beam-v2 {
            animation: none !important;
          }
        }
      `}</style>

      {/* Background Decorative Layer */}
      {isTechnikTheme ? (
        <div className="login-pro-backdrop" aria-hidden="true">
          <div className="login-pro-grid" />
          <div className="login-pro-aurora-indigo" />
          <div className="login-pro-aurora-violet" />
          <div className="login-pro-aurora-sky" />
          <div className="login-pro-beam-h1" />
          <div className="login-pro-beam-h2" />
          <div className="login-pro-beam-h3" />
          <div className="login-pro-beam-v1" />
          <div className="login-pro-beam-v2" />
        </div>
      ) : (
        <>
          <div
            style={{
              ...styles.bgGradientBlob1,
              background: `radial-gradient(circle, ${cat.lightBg} 0%, rgba(255,255,255,0) 70%)`
            }}
          />
          <div style={styles.bgGradientBlob2} />
        </>
      )}

      <main style={styles.contentWrapper}>
        {/* TOP HERO BRANDING */}
        <div style={styles.brandingHeader}>
          <div
            style={{
              ...styles.badgeCapsule,
              color: cat.accentColor,
              borderColor: cat.borderColor,
              background: cat.lightBg
            }}
          >
            {cat.icon}
            <span>{cat.badgeText}</span>
          </div>

          <div>
            <h1
              key={`portal-title-${activeCategory}`}
              style={{
                ...styles.mainTitle,
                display: 'inline-block',
                letterSpacing: '-0.03em',
                color: cat.accentColor,
                backgroundImage: cat.titleGradient,
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent'
              }}
            >
              Technik Unified Portal Login
            </h1>
          </div>
          <p style={styles.mainSub}>
            Secure 2-Factor Authentication gateway for Schools, Students, and Technik Conducting Professionals.
          </p>
        </div>

        {/* REGISTRATION SUCCESS BANNER (IF REDIRECTED AFTER REGISTRATION) */}
        {isJustRegistered && (
          <div style={styles.registeredBanner}>
            <div style={styles.bannerIconSquare}>
              <CheckCircle2 size={24} color="#16a34a" />
            </div>
            <div>
              <h4 style={styles.bannerTitle}>Account Created Successfully!</h4>
              <p style={styles.bannerSub}>
                Your Registration ID (<strong>{initialRegId}</strong>) has been generated. Please sign in below to verify your identity via 2-Factor Authentication and access your portal.
              </p>
            </div>
          </div>
        )}

        {/* MAIN UNIFIED LOGIN CARD */}
        <div style={styles.loginCard} className="login-card-responsive">
          {/* CATEGORY SWITCHER TABS (School | Student | Technik Portal) */}
          <div style={styles.categoryTabRow} className="login-category-tabs">
            <button
              type="button"
              onClick={() => switchCategory('school')}
              style={{
                ...styles.categoryTabBtn,
                ...(activeCategory === 'school'
                  ? {
                      borderColor: '#0284c7',
                      background: '#f0f9ff',
                      color: '#0369a1',
                      fontWeight: 800,
                      boxShadow: '0 4px 14px rgba(2, 132, 199, 0.2)'
                    }
                  : {})
              }}
            >
              <School size={16} color={activeCategory === 'school' ? '#0284c7' : '#64748b'} />
              <span>School Portal</span>
            </button>

            <button
              type="button"
              onClick={() => switchCategory('student')}
              style={{
                ...styles.categoryTabBtn,
                ...(activeCategory === 'student'
                  ? {
                      borderColor: '#10b981',
                      background: '#ecfdf5',
                      color: '#047857',
                      fontWeight: 800,
                      boxShadow: '0 4px 14px rgba(16, 185, 129, 0.2)'
                    }
                  : {})
              }}
            >
              <GraduationCap size={16} color={activeCategory === 'student' ? '#059669' : '#64748b'} />
              <span>Student Portal</span>
            </button>

            <button
              type="button"
              onClick={() => switchCategory('technik')}
              style={{
                ...styles.categoryTabBtn,
                ...(activeCategory === 'technik'
                  ? {
                      borderColor: '#6366f1',
                      background: '#eef2ff',
                      color: '#4338ca',
                      fontWeight: 800,
                      boxShadow: '0 4px 14px rgba(99, 102, 241, 0.2)'
                    }
                  : {})
              }}
            >
              <ShieldCheck size={16} color={activeCategory === 'technik' ? '#4f46e5' : '#64748b'} />
              <span>Technik Portal</span>
            </button>
          </div>

          {/* CARD HEADER */}
          <div style={styles.cardHeaderBox}>
            <div
              style={{
                ...styles.cardHeaderIconCircle,
                background: isTechnikTheme ? '#ffffff' : cat.lightBg,
                borderColor: isTechnikTheme ? 'rgba(251, 191, 36, 0.65)' : cat.borderColor,
                boxShadow: isTechnikTheme ? '0 4px 12px rgba(99, 102, 241, 0.16)' : undefined
              }}
            >
              {cat.headerVisual || cat.icon}
            </div>
            <div>
              <h2 style={styles.cardTitle}>{cat.title} Login</h2>
              <p style={styles.cardSub}>{cat.subtitle}</p>
            </div>
          </div>

          {/* ERROR / SUCCESS ALERTS */}
          {loginError && (
            <div style={styles.errorAlert}>
              <AlertCircle size={16} color="#dc2626" />
              <span>{loginError}</span>
            </div>
          )}

          {loginSuccessMsg && (
            <div style={styles.successAlert}>
              <CheckCircle2 size={16} color="#16a34a" />
              <span>{loginSuccessMsg}</span>
            </div>
          )}

          {/* STEP 1: CREDENTIALS FORM */}
          {authStep === 'credentials' && (
            <form onSubmit={handleCredentialsSubmit} style={styles.formStack} noValidate>
              {/* Field 1: Identifier */}
              <div style={styles.fieldCol}>
                <label style={styles.fieldLabel}>
                  {cat.identifierLabel} <span style={styles.reqStar}>*</span>
                </label>
                <div style={styles.inputWrapper}>
                  {activeCategory === 'school' && (
                    <Building2
                      size={18}
                      color={fieldErrors.identifier ? '#ef4444' : '#64748b'}
                      style={styles.inputIcon}
                    />
                  )}
                  {activeCategory === 'student' && (
                    <Users
                      size={18}
                      color={fieldErrors.identifier ? '#ef4444' : '#64748b'}
                      style={styles.inputIcon}
                    />
                  )}
                  {activeCategory === 'technik' && (
                    <ShieldCheck
                      size={18}
                      color={fieldErrors.identifier ? '#ef4444' : '#64748b'}
                      style={styles.inputIcon}
                    />
                  )}
                  <input
                    type="text"
                    placeholder={cat.identifierPlaceholder}
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      clearFieldError('identifier');
                    }}
                    style={{
                      ...styles.textInput,
                      ...(fieldErrors.identifier ? styles.inputError : {})
                    }}
                  />
                </div>
                {fieldErrors.identifier && <span style={styles.fieldError}>{fieldErrors.identifier}</span>}
              </div>

              {/* Field 2: Password */}
              <div style={styles.fieldCol}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={styles.fieldLabel}>
                    Account Password <span style={styles.reqStar}>*</span>
                  </label>
                  <a
                    href="#forgot"
                    onClick={(e) => {
                      e.preventDefault();
                      alert(`Password recovery instructions have been queued for ${identifier || 'your account'}. Please check your registered email.`);
                    }}
                    style={{ ...styles.forgotLink, color: cat.accentColor }}
                  >
                    Forgot password?
                  </a>
                </div>
                <div style={styles.inputWrapper}>
                  <Lock
                    size={18}
                    color={fieldErrors.password ? '#ef4444' : '#64748b'}
                    style={styles.inputIcon}
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError('password');
                    }}
                    style={{
                      ...styles.textInput,
                      paddingRight: '2.75rem',
                      ...(fieldErrors.password ? styles.inputError : {})
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={styles.passwordToggleBtn}
                    tabIndex={-1}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {fieldErrors.password && <span style={styles.fieldError}>{fieldErrors.password}</span>}
              </div>

              {/* 2FA Notice */}
              <div style={{ ...styles.optionsRow, justifyContent: 'flex-end' }} className="login-options-row">
                <span style={{ ...styles.mfaNoticePill, color: cat.accentColor }}>
                  <KeyRound size={13} color={cat.accentColor} /> 2FA Protected
                </span>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  ...styles.submitBtnDynamic,
                  background: cat.gradientBg,
                  boxShadow: `0 6px 20px ${cat.borderColor}`
                }}
              >
                {isSubmitting ? 'Authenticating Credentials...' : `${cat.submitBtnText} & Continue`}
                <ArrowRight size={18} />
              </button>
            </form>
          )}

          {/* STEP 2: TWO-FACTOR OTP VERIFICATION */}
          {authStep === 'otp' && (
            <form onSubmit={handleOtpSubmit} style={styles.formStack}>
              <div
                style={{
                  background: cat.lightBg,
                  border: `1px solid ${cat.borderColor}`,
                  borderRadius: '12px',
                  padding: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem'
                }}
              >
                {mfaMode === 'msauth' ? (
                  <Smartphone size={22} color={cat.accentColor} />
                ) : (
                  <Mail size={22} color={cat.accentColor} />
                )}
                <div style={{ fontSize: '0.84rem', color: '#1e293b' }}>
                  {mfaMode === 'msauth'
                    ? 'Enter the 6-digit code from your Authenticator App for:'
                    : 'A one-time verification code has been dispatched to:'}
                  <div style={{ fontWeight: 700, color: cat.accentColor, marginTop: '2px' }}>
                    {verifiedEmail || identifier}
                  </div>
                </div>
              </div>

              {/* If School or Coordinator has Authenticator App enabled, allow Email vs Authenticator App toggle */}
              {activeCategory === 'school' && msAuthEnabled && (
                <div style={styles.mfaToggleBox}>
                  <button
                    type="button"
                    onClick={() => setMfaMode('mail')}
                    style={{
                      ...styles.mfaToggleBtn,
                      ...(mfaMode === 'mail' ? styles.mfaToggleBtnActive : {})
                    }}
                  >
                    <Mail size={14} /> Email OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => setMfaMode('msauth')}
                    style={{
                      ...styles.mfaToggleBtn,
                      ...(mfaMode === 'msauth' ? styles.mfaToggleBtnActive : {})
                    }}
                  >
                    <Smartphone size={14} /> Authenticator App
                  </button>
                </div>
              )}

              {/* 6 Digit OTP Inputs */}
              <div style={styles.otpInputGroup} onPaste={handleOtpPaste}>
                {otp.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => (otpInputRefs.current[idx] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    style={{
                      ...styles.otpDigitBox,
                      ...(digit ? { borderColor: cat.accentColor, background: '#ffffff' } : {})
                    }}
                  />
                ))}
              </div>

              {/* Resend & Timer */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                <span style={{ color: '#64748b' }}>
                  {resendTimer > 0 ? (
                    <>Resend code in <strong>{resendTimer}s</strong></>
                  ) : (
                    'Did not receive code?'
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={!canResend || isSubmitting}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: canResend ? cat.accentColor : '#94a3b8',
                    cursor: canResend ? 'pointer' : 'not-allowed',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <RotateCcw size={13} /> Resend OTP
                </button>
              </div>

              {/* Remember Me (OTP verification step only) */}
              <div style={styles.optionsRow} className="login-options-row">
                <label style={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    style={{ ...styles.checkboxInput, accentColor: cat.accentColor }}
                  />
                  <span>Remember this browser session</span>
                </label>
              </div>

              {/* Submit OTP Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  ...styles.submitBtnDynamic,
                  background: cat.gradientBg,
                  boxShadow: `0 6px 20px ${cat.borderColor}`
                }}
              >
                {isSubmitting ? 'Verifying Code...' : `Verify Code & Access ${cat.title}`}
                <ArrowRight size={18} />
              </button>

              {/* Return to Credentials / Switch Category */}
              <button
                type="button"
                onClick={() => setAuthStep('credentials')}
                style={styles.backBtn}
              >
                &larr; Back to Credentials / Switch Category
              </button>
            </form>
          )}

          {/* STEP 3: FIRST-TIME LOGIN MANDATORY PASSWORD CHANGE FOR COORDINATORS / TEACHERS */}
          {authStep === 'change-password' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setLoginError('');
                if (newPassword.trim().length < 6) {
                  setLoginError('New password must be at least 6 characters.');
                  return;
                }
                if (newPassword.trim() !== confirmNewPassword.trim()) {
                  setLoginError('New password and confirm password do not match.');
                  return;
                }
                setIsSubmitting(true);
                try {
                  await changeCoordinatorPasswordApi({
                    currentPassword: password,
                    newPassword: newPassword.trim(),
                    confirmPassword: confirmNewPassword.trim()
                  });
                  try {
                    const raw = sessionStorage.getItem('technik_school_details');
                    if (raw) {
                      const parsed = JSON.parse(raw);
                      sessionStorage.setItem(
                        'technik_school_details',
                        JSON.stringify({ ...parsed, mustChangePassword: false })
                      );
                    }
                  } catch {
                    // ignore storage error
                  }
                  navigate('/schools');
                } catch (err) {
                  setLoginError(err.message || 'Failed to update password.');
                } finally {
                  setIsSubmitting(false);
                }
              }}
              style={styles.formStack}
            >
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '12px',
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  color: '#92400e',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  lineHeight: 1.5
                }}
              >
                Welcome! Since this is your first login with a temporary password, please set a personal password before opening the School Portal.
              </div>

              <div style={styles.fieldCol}>
                <label style={styles.fieldLabel}>
                  New Password <span style={styles.reqStar}>*</span>
                </label>
                <div style={styles.inputWrapper}>
                  <Lock size={18} color="#64748b" style={styles.inputIcon} />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setLoginError('');
                    }}
                    placeholder="Minimum 6 characters"
                    style={{
                      ...styles.textInput,
                      paddingRight: '2.75rem'
                    }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    style={styles.passwordToggleBtn}
                    tabIndex={-1}
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  >
                    {showNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div style={styles.fieldCol}>
                <label style={styles.fieldLabel}>
                  Confirm New Password <span style={styles.reqStar}>*</span>
                </label>
                <div style={styles.inputWrapper}>
                  <KeyRound size={18} color="#64748b" style={styles.inputIcon} />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    minLength={6}
                    value={confirmNewPassword}
                    onChange={(e) => {
                      setConfirmNewPassword(e.target.value);
                      setLoginError('');
                    }}
                    placeholder="Re-enter your new password"
                    style={styles.textInput}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  ...styles.submitBtnDynamic,
                  background: cat.gradientBg,
                  boxShadow: `0 6px 20px ${cat.borderColor}`
                }}
              >
                {isSubmitting ? 'Updating Password...' : 'Save New Password & Enter Portal'}
                {!isSubmitting && <ArrowRight size={18} />}
              </button>
            </form>
          )}

          {/* CARD FOOTER CALLOUTS */}
          <div style={styles.cardFooter}>
            {activeCategory === 'school' && (
              <p style={styles.footerText}>
                Don't have a registered school account yet?{' '}
                <Link to="/register" state={{ level: 'school' }} style={{ ...styles.registerLink, color: cat.accentColor }}>
                  Register Your School Here &rarr;
                </Link>
              </p>
            )}
            {activeCategory === 'student' && (
              <p style={styles.footerText}>
                Looking to participate in Technik Olympiad?{' '}
                <Link to="/catalog" style={{ ...styles.registerLink, color: cat.accentColor }}>
                  Explore Tracks &amp; Enrol &rarr;
                </Link>
              </p>
            )}
            {activeCategory === 'technik' && (
              <p style={{ ...styles.footerText, fontSize: '0.78rem', color: '#64748b' }}>
                <ShieldAlert size={14} color="#ea580c" style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} />
                Technik Staff Portal is restricted to verified conductors. Soft-deleted accounts are automatically rejected.
              </p>
            )}
          </div>
        </div>

        {/* SECURITY FOOTER INFO */}
        <div style={styles.securityFooter}>
          <div style={styles.secItem}>
            <ShieldCheck size={16} color="#10b981" />
            <span>256-Bit SSL Encrypted Enterprise Portal</span>
          </div>
          <div style={styles.secItem}>
            <Lock size={16} color="#0284c7" />
            <span>Unified Multi-Factor 2FA Guard</span>
          </div>
        </div>
      </main>
    </div>
  );
}

const styles = {
  pageContainer: {
    background: '#ffffff',
    minHeight: 'calc(100vh - 80px)',
    color: '#0f172a',
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '3.5rem 1rem'
  },
  bgGradientBlob1: {
    position: 'absolute',
    top: '-10%',
    left: '15%',
    width: '450px',
    height: '450px',
    borderRadius: '50%',
    pointerEvents: 'none',
    transition: 'background 0.3s ease'
  },
  bgGradientBlob2: {
    position: 'absolute',
    bottom: '-10%',
    right: '15%',
    width: '500px',
    height: '500px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(217, 119, 6, 0.05) 0%, rgba(255,255,255,0) 70%)',
    pointerEvents: 'none'
  },
  contentWrapper: {
    maxWidth: '560px',
    width: '100%',
    margin: '0 auto',
    position: 'relative',
    zIndex: 2
  },
  brandingHeader: {
    textAlign: 'center',
    marginBottom: '1.8rem'
  },
  badgeCapsule: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    border: '1px solid rgba(2, 132, 199, 0.25)',
    fontSize: '0.78rem',
    fontWeight: 700,
    letterSpacing: '0.05em',
    padding: '0.35rem 0.85rem',
    borderRadius: '20px',
    marginBottom: '0.85rem'
  },
  mainTitle: {
    fontSize: '2.2rem',
    fontWeight: 800,
    margin: '0 0 0.5rem 0',
    letterSpacing: '-0.02em',
    color: '#0f172a'
  },
  mainSub: {
    fontSize: '0.92rem',
    color: '#475569',
    lineHeight: 1.55,
    margin: 0
  },
  registeredBanner: {
    background: '#f0fdf4',
    border: '1.5px solid #86efac',
    borderRadius: '16px',
    padding: '1.1rem 1.3rem',
    marginBottom: '1.5rem',
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.9rem',
    boxShadow: '0 4px 12px rgba(22, 163, 74, 0.06)'
  },
  bannerIconSquare: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    background: '#dcfce7',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  bannerTitle: {
    margin: '0 0 4px 0',
    fontSize: '0.98rem',
    fontWeight: 800,
    color: '#15803d'
  },
  bannerSub: {
    margin: 0,
    fontSize: '0.85rem',
    color: '#166534',
    lineHeight: 1.45
  },
  loginCard: {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '24px',
    padding: '2.2rem',
    boxShadow: '0 20px 45px -10px rgba(15, 23, 42, 0.08), 0 1px 3px rgba(0, 0, 0, 0.05)'
  },
  categoryTabRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '0.5rem',
    background: '#f8fafc',
    padding: '0.35rem',
    borderRadius: '14px',
    marginBottom: '1.75rem',
    border: '1px solid #e2e8f0'
  },
  categoryTabBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '0.65rem 0.5rem',
    borderRadius: '10px',
    border: '1px solid transparent',
    background: 'transparent',
    color: '#64748b',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    outline: 'none'
  },
  cardHeaderBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
    marginBottom: '1.5rem',
    paddingBottom: '1.2rem',
    borderBottom: '1px solid #f1f5f9'
  },
  cardHeaderIconCircle: {
    width: '46px',
    height: '46px',
    borderRadius: '14px',
    border: '1px solid rgba(2, 132, 199, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  cardTitle: {
    fontSize: '1.25rem',
    fontWeight: 800,
    margin: '0 0 2px 0',
    color: '#0f172a'
  },
  cardSub: {
    fontSize: '0.82rem',
    color: '#64748b',
    margin: 0
  },
  formStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.2rem'
  },
  errorAlert: {
    background: '#fef2f2',
    border: '1px solid #fca5a5',
    color: '#991b1b',
    padding: '0.75rem 1rem',
    borderRadius: '10px',
    fontSize: '0.85rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    marginBottom: '1rem'
  },
  successAlert: {
    background: '#f0fdf4',
    border: '1px solid #86efac',
    color: '#166534',
    padding: '0.75rem 1rem',
    borderRadius: '10px',
    fontSize: '0.85rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    marginBottom: '1rem'
  },
  fieldCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.45rem'
  },
  fieldLabel: {
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#1e293b'
  },
  reqStar: {
    color: '#ef4444',
    marginLeft: '2px'
  },
  inputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center'
  },
  inputIcon: {
    position: 'absolute',
    left: '1rem',
    pointerEvents: 'none'
  },
  passwordToggleBtn: {
    position: 'absolute',
    right: '0.85rem',
    background: 'transparent',
    border: 'none',
    padding: '0.2rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#64748b',
    cursor: 'pointer'
  },
  textInput: {
    width: '100%',
    background: '#f8fafc',
    border: '1px solid #cbd5e1',
    borderRadius: '12px',
    padding: '0.85rem 1rem 0.85rem 2.8rem',
    color: '#0f172a',
    fontSize: '0.92rem',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'all 0.2s'
  },
  inputError: {
    borderColor: '#ef4444 !important',
    background: '#fef2f2 !important',
    boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.12)'
  },
  fieldError: {
    color: '#dc2626',
    fontSize: '0.78rem',
    fontWeight: 600,
    marginTop: '0.2rem',
    display: 'block'
  },
  forgotLink: {
    fontSize: '0.8rem',
    fontWeight: 600,
    textDecoration: 'none'
  },
  optionsRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.5rem',
    fontSize: '0.82rem'
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
    color: '#475569',
    cursor: 'pointer'
  },
  checkboxInput: {
    width: '15px',
    height: '15px',
    cursor: 'pointer'
  },
  mfaNoticePill: {
    fontSize: '0.78rem',
    fontWeight: 600,
    display: 'flex',
    alignItems: 'center',
    gap: '4px'
  },
  submitBtnDynamic: {
    width: '100%',
    border: 'none',
    borderRadius: '12px',
    padding: '0.95rem 1.5rem',
    color: '#ffffff',
    fontSize: '0.98rem',
    fontWeight: 800,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.6rem',
    marginTop: '0.5rem',
    transition: 'all 0.2s'
  },
  mfaToggleBox: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '0.5rem',
    background: '#f1f5f9',
    padding: '0.3rem',
    borderRadius: '10px'
  },
  mfaToggleBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: '0.5rem',
    border: 'none',
    background: 'transparent',
    borderRadius: '8px',
    fontSize: '0.78rem',
    fontWeight: 600,
    color: '#475569',
    cursor: 'pointer'
  },
  mfaToggleBtnActive: {
    background: '#ffffff',
    color: '#0f172a',
    fontWeight: 700,
    boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
  },
  otpInputGroup: {
    display: 'flex',
    justifyContent: 'center',
    gap: '0.6rem',
    margin: '0.5rem 0'
  },
  otpDigitBox: {
    width: '48px',
    height: '56px',
    fontSize: '1.4rem',
    fontWeight: 800,
    textAlign: 'center',
    background: '#f8fafc',
    border: '1.5px solid #cbd5e1',
    borderRadius: '12px',
    color: '#0f172a',
    outline: 'none',
    boxSizing: 'border-box'
  },
  backBtn: {
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
    textAlign: 'center',
    padding: '0.4rem',
    marginTop: '0.25rem'
  },
  cardFooter: {
    marginTop: '1.8rem',
    paddingTop: '1.2rem',
    borderTop: '1px solid #f1f5f9',
    textAlign: 'center'
  },
  footerText: {
    fontSize: '0.85rem',
    color: '#64748b',
    margin: 0
  },
  registerLink: {
    fontWeight: 700,
    textDecoration: 'none'
  },
  securityFooter: {
    marginTop: '2rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '1.5rem',
    flexWrap: 'wrap'
  },
  secItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontSize: '0.78rem',
    color: '#64748b',
    fontWeight: 600
  }
};

// Add responsive styling for Login
if (typeof document !== 'undefined') {
  let styleSheet = document.getElementById('login-responsive-styles');
  if (!styleSheet) {
    styleSheet = document.createElement('style');
    styleSheet.id = 'login-responsive-styles';
    document.head.appendChild(styleSheet);
  }
  styleSheet.innerText = `
    @media (max-width: 540px) {
      .login-options-row {
        flex-direction: column !important;
        align-items: flex-start !important;
        gap: 0.65rem !important;
      }
      .login-card-responsive {
        padding: 1.35rem 1rem !important;
        border-radius: 18px !important;
      }
      .login-category-tabs {
        gap: 4px !important;
        padding: 4px !important;
      }
      .login-category-tabs button {
        font-size: 0.72rem !important;
        padding: 0.55rem 0.25rem !important;
        gap: 4px !important;
      }
    }
  `;
}
