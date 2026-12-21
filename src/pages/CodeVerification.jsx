import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { getMfaStatusApi, verifyCodeApi } from '../services/api';
import {
  ShieldCheck,
  Mail,
  Smartphone,
  Check,
  ArrowRight,
  AlertCircle,
  Loader2,
  Lock
} from 'lucide-react';

/**
 * ============================================================================
 * Function      : CodeVerification
 * Module / Part : Standalone 2FA Code Verification Page Component
 * Used In Pages : /verify-code (App.jsx)
 * Description   : Verifies a 6-digit Email OTP or Microsoft Authenticator TOTP
 *                 code for a pending login email and establishes an authenticated
 *                 school portal session.
 * Parameters    : None (reads email and rememberMe from location.state)
 * Returns       : {JSX.Element} Redirects to /login if no email, otherwise renders mode selector and OTP form
 * Conditions    :
 *   - Condition 1: Fetches MFA status via getMfaStatusApi on mount when email exists, falling back to email-only on failure
 *   - Condition 2: Redirects immediately to /login via <Navigate> when location.state.email is absent
 *   - Condition 3: Allows switching between 'mail' and 'msauth' modes only when msAuthEnabled is true
 * Side Effects  : Queries MFA status API, submits verifyCodeApi, stores auth/CSRF tokens in sessionStorage,
 *                 and navigates to /schools on successful verification.
 * ============================================================================
 */
export default function CodeVerification() {
  const navigate = useNavigate();
  const location = useLocation();

  const email = location.state?.email || '';
  const [rememberMe, setRememberMe] = useState(location.state?.rememberMe ?? true);

  // Hooks must run unconditionally on every render — the "no email"
  // early-return happens further below, after all hooks are declared.
  const [mode, setMode] = useState('mail'); // 'mail' | 'msauth'
  const [msAuthEnabled, setMsAuthEnabled] = useState(false);
  const [statusLoaded, setStatusLoaded] = useState(false);

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef([]);

  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!email) return;
    let cancelled = false;
    getMfaStatusApi({ email })
      .then((res) => {
        if (cancelled) return;
        setMsAuthEnabled(!!res.msAuthEnabled);
        setStatusLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        // If the status check fails, fall back to email-only verification.
        setMsAuthEnabled(false);
        setStatusLoaded(true);
      });
    return () => { cancelled = true; };
  }, [email]);

  /**
   * ============================================================================
   * Function      : handleOtpChange
   * Module / Part : Code Verification OTP Digit Input Handler
   * Used In Pages : /verify-code (CodeVerification.jsx)
   * Description   : Validates numeric digit input for a single OTP slot,
   *                 updates state, and advances focus to the next input box.
   * Parameters    : {number} index - Zero-based OTP box index (0..5)
   *                 {string} value - Input value from the change event
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Rejects non-digit characters via /^\d*$/ test
   *   - Condition 2: Stores value.slice(-1) in the otp array and clears errorMessage
   *   - Condition 3: Focuses inputRefs.current[index + 1] if value is non-empty and index < 5
   * Side Effects  : Updates otp and errorMessage state; moves DOM focus via inputRefs
   * ============================================================================
   */
  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    setErrorMessage('');

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  /**
   * ============================================================================
   * Function      : handleKeyDown
   * Module / Part : Code Verification OTP Backspace Navigation Handler
   * Used In Pages : /verify-code (CodeVerification.jsx)
   * Description   : Shifts focus to the previous OTP box when Backspace is
   *                 pressed on an empty digit box.
   * Parameters    : {number} index - Zero-based OTP box index (0..5)
   *                 {React.KeyboardEvent} e - Keyboard event on the OTP input
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Checks if e.key === 'Backspace'
   *   - Condition 2: Checks that current digit slot otp[index] is empty
   *   - Condition 3: Checks index > 0 before focusing inputRefs.current[index - 1]
   * Side Effects  : Focuses the preceding OTP input element via inputRefs
   * ============================================================================
   */
  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  /**
   * ============================================================================
   * Function      : handleModeSelect
   * Module / Part : Verification Method Mode Selector Handler
   * Used In Pages : /verify-code (CodeVerification.jsx)
   * Description   : Switches verification method between Email OTP ('mail') and
   *                 Microsoft Authenticator ('msauth') and clears prior code state.
   * Parameters    : {string} nextMode - Selected verification mode ('mail' | 'msauth')
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Blocks selecting 'msauth' when msAuthEnabled is false
   *   - Condition 2: Updates mode state to nextMode
   *   - Condition 3: Resets all 6 otp slots to empty strings and clears errorMessage
   * Side Effects  : Updates mode, otp, and errorMessage React state
   * ============================================================================
   */
  const handleModeSelect = (nextMode) => {
    if (nextMode === 'msauth' && !msAuthEnabled) return;
    setMode(nextMode);
    setOtp(['', '', '', '', '', '']);
    setErrorMessage('');
  };

  /**
   * ============================================================================
   * Function      : handleVerifySubmit
   * Module / Part : Code Verification Form Submit Handler
   * Used In Pages : /verify-code (CodeVerification.jsx)
   * Description   : Submits the 6-digit verification code and mode to
   *                 verifyCodeApi, saves session tokens, and navigates to /schools.
   * Parameters    : {React.FormEvent} e - Form submit event
   * Returns       : {Promise<void>}
   * Conditions    :
   *   - Condition 1: Rejects codes shorter than 6 digits with an inline errorMessage
   *   - Condition 2: Conditionally persists csrfToken, token, and school.id when present in response
   *   - Condition 3: Sets technik_school_authenticated='true' and redirects, or clears isVerifying and sets errorMessage on error
   * Side Effects  : Calls verifyCodeApi, writes session keys to sessionStorage, and navigates to /schools
   * ============================================================================
   */
  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    const code = otp.join('');

    if (code.length < 6) {
      setErrorMessage('Please enter all 6 digits of the verification code.');
      return;
    }

    setIsVerifying(true);
    setErrorMessage('');

    try {
      const res = await verifyCodeApi({ email, code, mode, rememberMe });
      if (res && res.csrfToken) {
        sessionStorage.setItem('technik_csrf_token', res.csrfToken);
      }
      if (res && res.token) {
        sessionStorage.setItem('technik_access_token', res.token);
      }
      if (res && res.school && res.school.id) {
        sessionStorage.setItem('technik_school_id', res.school.id);
      }
      sessionStorage.setItem('technik_school_authenticated', 'true');
      navigate('/schools');
    } catch (err) {
      setIsVerifying(false);
      setErrorMessage(err.message || 'Invalid code. Please try again.');
    }
  };

  // No email in context (e.g. direct navigation without logging in first) — send back to login.
  if (!email) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div style={styles.pageContainer}>
      <main style={styles.contentWrapper}>

        <div style={styles.brandingHeader}>
          <div style={styles.badgeCapsule}>
            <ShieldCheck size={15} color="#38bdf8" />
            <span>VERIFY YOUR IDENTITY</span>
          </div>
          <h1 style={styles.mainTitle}>Code Verification</h1>
          <p style={styles.mainSub}>
            Confirm it's you — enter the verification code for <strong>{email}</strong> to finish signing in.
          </p>
        </div>

        {/* MODE SELECTOR */}
        <div style={styles.methodSelectorGrid}>
          <div
            onClick={() => handleModeSelect('mail')}
            style={{
              ...styles.methodCard,
              ...(mode === 'mail' ? styles.methodCardActive : {})
            }}
          >
            <div style={styles.methodCardTop}>
              <div style={{ ...styles.methodIconBox, background: mode === 'mail' ? '#0284c7' : '#e0f2fe' }}>
                <Mail size={22} color={mode === 'mail' ? '#ffffff' : '#0284c7'} />
              </div>
              {mode === 'mail' && (
                <span style={styles.activeCheckBadge}><Check size={12} color="#ffffff" /> Selected</span>
              )}
            </div>
            <h3 style={styles.methodTitle}>Email OTP</h3>
            <p style={styles.methodDesc}>A 6-digit code was sent to your registered email.</p>
          </div>

          <div
            onClick={() => handleModeSelect('msauth')}
            style={{
              ...styles.methodCard,
              ...(mode === 'msauth' ? styles.methodCardActive : {}),
              ...(!msAuthEnabled ? styles.methodCardDisabled : {})
            }}
          >
            <div style={styles.methodCardTop}>
              <div style={{ ...styles.methodIconBox, background: mode === 'msauth' ? '#0284c7' : '#e0f2fe' }}>
                <Smartphone size={22} color={mode === 'msauth' ? '#ffffff' : (msAuthEnabled ? '#0284c7' : '#94a3b8')} />
              </div>
              {mode === 'msauth' && (
                <span style={styles.activeCheckBadge}><Check size={12} color="#ffffff" /> Selected</span>
              )}
            </div>
            <h3 style={{ ...styles.methodTitle, ...(!msAuthEnabled ? styles.methodTitleDisabled : {}) }}>Microsoft Authenticator</h3>
            <p style={styles.methodDesc}>
              {statusLoaded && !msAuthEnabled
                ? 'Not set up yet — you can configure this after logging in.'
                : 'Enter the current code shown in your authenticator app.'}
            </p>
          </div>
        </div>

        {/* CODE ENTRY CARD */}
        <div style={styles.loginCard}>
          <div style={styles.cardHeaderBox}>
            <div style={styles.cardHeaderIconCircle}>
              <Lock size={22} color="#0284c7" />
            </div>
            <div>
              <h2 style={styles.cardTitle}>Enter Verification Code</h2>
              <p style={styles.cardSub}>
                {mode === 'mail' ? 'Check your inbox for the 6-digit code.' : 'Open Microsoft Authenticator for the current code.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleVerifySubmit} style={styles.formStack} noValidate>
            <div style={styles.otpInputGroup} className="otp-input-group">
              {otp.map((digit, idx) => (
                <input
                  key={idx}
                  ref={el => inputRefs.current[idx] = el}
                  type="text"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className="otp-box-input"
                  style={{
                    ...styles.otpBox,
                    ...(digit ? styles.otpBoxFilled : {}),
                    ...(errorMessage ? styles.otpBoxError : {})
                  }}
                />
              ))}
            </div>

            {errorMessage && (
              <div style={styles.errorAlert}>
                <AlertCircle size={16} color="#dc2626" />
                <span>{errorMessage}</span>
              </div>
            )}

            <label style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.84rem',
              fontWeight: 600,
              color: '#475569',
              cursor: 'pointer'
            }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#0284c7' }}
              />
              <span>Remember this browser session</span>
            </label>

            <button type="submit" disabled={isVerifying} style={styles.submitBtnGold}>
              {isVerifying ? (
                <><Loader2 size={18} className="spin-slow" /> Verifying...</>
              ) : (
                <>Verify &amp; Sign In <ArrowRight size={18} /></>
              )}
            </button>
          </form>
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
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '3.5rem 1rem'
  },
  contentWrapper: {
    maxWidth: '620px',
    width: '100%',
    margin: '0 auto'
  },
  brandingHeader: {
    textAlign: 'center',
    marginBottom: '2rem'
  },
  badgeCapsule: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    background: 'rgba(2, 132, 199, 0.08)',
    border: '1px solid rgba(2, 132, 199, 0.25)',
    color: '#0284c7',
    fontSize: '0.78rem',
    fontWeight: 700,
    letterSpacing: '0.05em',
    padding: '0.35rem 0.85rem',
    borderRadius: '20px',
    marginBottom: '1rem'
  },
  mainTitle: {
    fontSize: '2.1rem',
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

  methodSelectorGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '1rem',
    marginBottom: '1.5rem',
  },
  methodCard: {
    background: '#ffffff',
    border: '2px solid #e2e8f0',
    borderRadius: '14px',
    padding: '1.25rem',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  methodCardActive: {
    border: '2px solid #0284c7',
    boxShadow: '0 10px 25px rgba(2, 132, 199, 0.15)',
    background: '#f0f9ff',
  },
  methodCardDisabled: {
    opacity: 0.6,
    cursor: 'not-allowed',
  },
  methodCardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '0.75rem',
  },
  methodIconBox: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeCheckBadge: {
    background: '#0284c7',
    color: '#ffffff',
    fontSize: '0.68rem',
    fontWeight: 800,
    padding: '0.18rem 0.55rem',
    borderRadius: '20px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.2rem',
  },
  methodTitle: {
    fontSize: '1rem',
    fontWeight: 800,
    color: '#0f172a',
    marginBottom: '0.3rem',
  },
  methodTitleDisabled: {
    color: '#94a3b8',
  },
  methodDesc: {
    fontSize: '0.8rem',
    color: '#64748b',
    lineHeight: '1.45',
    margin: 0,
  },

  loginCard: {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '24px',
    padding: '2.2rem',
    boxShadow: '0 20px 45px -10px rgba(15, 23, 42, 0.08), 0 1px 3px rgba(0, 0, 0, 0.05)',
  },
  cardHeaderBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
    marginBottom: '1.8rem',
    paddingBottom: '1.2rem',
    borderBottom: '1px solid #f1f5f9',
  },
  cardHeaderIconCircle: {
    width: '46px',
    height: '46px',
    borderRadius: '14px',
    background: 'rgba(2, 132, 199, 0.1)',
    border: '1px solid rgba(2, 132, 199, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  cardTitle: {
    fontSize: '1.2rem',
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
  otpInputGroup: {
    display: 'flex',
    gap: '0.65rem',
    justifyContent: 'center',
  },
  otpBox: {
    width: '46px',
    height: '52px',
    borderRadius: '10px',
    border: '2px solid #cbd5e1',
    textAlign: 'center',
    fontSize: '1.35rem',
    fontWeight: 800,
    fontFamily: 'var(--font-heading)',
    color: '#0f172a',
    outline: 'none',
    background: '#ffffff',
    boxShadow: '0 2px 5px rgba(0,0,0,0.03)',
    transition: 'all 0.2s ease',
  },
  otpBoxFilled: {
    border: '2px solid #0284c7',
    background: '#f0f9ff',
  },
  otpBoxError: {
    border: '2px solid #ef4444',
    background: '#fff5f5',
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
    gap: '0.6rem'
  },
  submitBtnGold: {
    width: '100%',
    background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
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
    boxShadow: '0 6px 20px rgba(2, 132, 199, 0.35)',
  },
};

// Responsive styling for CodeVerification
if (typeof document !== 'undefined') {
  const styleId = 'code-verify-responsive-styles';
  if (!document.getElementById(styleId)) {
    const st = document.createElement('style');
    st.id = styleId;
    st.innerHTML = `
      @media (max-width: 440px) {
        .verify-card-header {
          flex-direction: column !important;
          align-items: center !important;
          text-align: center !important;
        }
        .otp-input-group {
          gap: 0.35rem !important;
        }
        .otp-box-input {
          width: 38px !important;
          height: 46px !important;
          font-size: 1.15rem !important;
        }
      }
    `;
    document.head.appendChild(st);
  }
}
