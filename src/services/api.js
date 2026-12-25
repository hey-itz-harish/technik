// Determine API Base URL dynamically with fallback for production
const isLocalhost = typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const defaultBaseUrl = isLocalhost
  ? 'http://localhost:8080'
  : 'https://technik-server.onrender.com';

/**
 * ============================================================================
 * Function      : normalizeServiceUrl
 * Module / Part : API Service Configuration (api.js)
 * Used In Pages : All routes consuming backend APIs via serviceUrl()
 * Description   : Normalizes raw environment service URLs with localhost safety
 *                 and fallback resolution for development and production.
 * Parameters    : raw (string) - Raw env URL; fallback (string) - Default URL
 * Returns       : string - Sanitized base URL without trailing slashes
 * Conditions    :
 *   - Condition 1: Returns trimmed fallback if raw URL is empty/whitespace
 *   - Condition 2: Rejects localhost raw URLs when running on non-localhost host
 *   - Condition 3: Prepends http:// if protocol missing and trims trailing '/'
 * Side Effects  : None
 * ============================================================================
 */
const normalizeServiceUrl = (raw, fallback) => {
  const chosen = (raw || '').trim();
  if (!chosen) {
    return (fallback || '').trim().replace(/\/+$/, '');
  }
  if (!isLocalhost && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(chosen)) {
    return (fallback || '').trim().replace(/\/+$/, '');
  }
  const withProto = (!/^https?:\/\//i.test(chosen) && chosen) ? `http://${chosen}` : chosen;
  return withProto.replace(/\/+$/, '');
};

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL || import.meta.env.API_BASE_URL || '').trim();
export const API_BASE_URL = normalizeServiceUrl(rawBaseUrl, defaultBaseUrl);

// Microservice Base URLs (from .env, falling back cleanly to API_BASE_URL)
export const CORE_API_URL = normalizeServiceUrl(
  import.meta.env.VITE_CORE_GATEWAY_URL || import.meta.env.API_CORE_GATEWAY_URL,
  API_BASE_URL
);
export const ASSESSMENT_API_URL = normalizeServiceUrl(
  import.meta.env.VITE_ASSESSMENT_SERVICE_URL || import.meta.env.API_ASSESSMENT_SERVICE_URL,
  API_BASE_URL
);
export const OLYMPIAD_API_URL = normalizeServiceUrl(
  import.meta.env.VITE_OLYMPIAD_SERVICE_URL || import.meta.env.API_OLYMPIAD_SERVICE_URL,
  API_BASE_URL
);
export const QUESTION_PAPER_API_URL = normalizeServiceUrl(
  import.meta.env.VITE_QUESTION_PAPER_SERVICE_URL || import.meta.env.API_QUESTION_PAPER_SERVICE_URL,
  API_BASE_URL
);
export const PRIDE_AWARD_API_URL = normalizeServiceUrl(
  import.meta.env.VITE_PRIDE_AWARD_SERVICE_URL || import.meta.env.API_PRIDE_AWARD_SERVICE_URL,
  API_BASE_URL
);

/**
 * ============================================================================
 * Function      : serviceUrl
 * Module / Part : API Service Router (api.js)
 * Used In Pages : All pages & components invoking API functions in api.js
 * Description   : Resolves an API endpoint path to the exact configured backend
 *                 microservice base URL (core, assessment, olympiad, etc.).
 * Parameters    : path (string) - Relative API path starting with /api/...
 * Returns       : string - Full microservice URL combining base URL and path
 * Conditions    :
 *   - Condition 1: Routes academic-assessment/intel/reports to ASSESSMENT_API_URL
 *   - Condition 2: Routes olympiad, certificates, public-tests to OLYMPIAD_API_URL
 *   - Condition 3: Routes question-bank/paper-gen & pride/upload, else CORE_API_URL
 * Side Effects  : None
 * ============================================================================
 */
export function serviceUrl(path) {
  if (
    path.startsWith('/api/school/academic-assessment') ||
    path.startsWith('/api/school/academic-intel') ||
    path.startsWith('/api/school/workflow') ||
    path.startsWith('/api/student/academic-reports')
  ) {
    return `${ASSESSMENT_API_URL}${path}`;
  }
  if (
    path.startsWith('/api/olympiad-exam') ||
    path.startsWith('/api/olympiad') ||
    path.startsWith('/api/public/olympiad-tests') ||
    path.startsWith('/api/student/olympiad') ||
    path.startsWith('/api/school/olympiad') ||
    path.startsWith('/api/school/certificates') ||
    path.startsWith('/api/admin/olympiad')
  ) {
    return `${OLYMPIAD_API_URL}${path}`;
  }
  if (
    path.startsWith('/api/school/question-bank') ||
    path.startsWith('/api/school/paper-generator') ||
    path.startsWith('/api/admin/curriculum-materials') ||
    path.startsWith('/api/admin/curriculum-zip') ||
    path.startsWith('/api/admin/curriculum-topic-json') ||
    path.startsWith('/api/admin/question-bank') ||
    path.startsWith('/api/admin/ai-telemetry')
  ) {
    return `${QUESTION_PAPER_API_URL}${path}`;
  }
  if (
    path.startsWith('/api/technik-pride') ||
    path.startsWith('/api/admin/pride-nominations') ||
    path.startsWith('/api/school/upload-document')
  ) {
    return `${PRIDE_AWARD_API_URL}${path}`;
  }
  return `${CORE_API_URL}${path}`;
}

let cachedCsrfToken = '';

/**
 * ============================================================================
 * Function      : getCsrfToken
 * Module / Part : API Auth & CSRF Utility (api.js)
 * Used In Pages : /login, /verify-code, /schools, /admin, /olympiad-exam,
 *                 /contact, /catalog, /skill-compass (via API helpers)
 * Description   : Retrieves the active CSRF token from sessionStorage, cached
 *                 memory, or document.cookie for mutating API requests.
 * Parameters    : None
 * Returns       : string - CSRF token string or empty string if unavailable
 * Conditions    :
 *   - Condition 1: Returns sessionStorage 'technik_csrf_token' if present
 *   - Condition 2: Returns in-memory cachedCsrfToken if already populated
 *   - Condition 3: Extracts & decodes csrf_token cookie inside try/catch guard
 * Side Effects  : Reads sessionStorage & document.cookie; updates cachedCsrfToken
 * ============================================================================
 */
export function getCsrfToken() {
  const fromSession = sessionStorage.getItem('technik_csrf_token');
  if (fromSession) return fromSession;
  if (cachedCsrfToken) return cachedCsrfToken;
  try {
    const match = document.cookie.match(new RegExp('(^|;\\s*)csrf_token=([^;]+)'));
    if (match && match[2]) {
      cachedCsrfToken = decodeURIComponent(match[2]);
      return cachedCsrfToken;
    }
  } catch {
    // Fall through
  }
  return cachedCsrfToken || '';
}

/**
 * ============================================================================
 * Function      : parseJsonOrThrow
 * Module / Part : API Response Handler (api.js)
 * Used In Pages : Internal helper for all fetch-based API functions in api.js
 * Description   : Parses a fetch Response as JSON, captures updated CSRF token
 *                 headers, and throws a descriptive Error on HTTP/API failure.
 * Parameters    : response (Response) - Fetch API Response object
 * Returns       : Promise<Object|null> - Parsed JSON response payload
 * Conditions    :
 *   - Condition 1: Caches X-CSRF-Token response header when present
 *   - Condition 2: Safely ignores non-JSON bodies during response.json() parse
 *   - Condition 3: Throws Error with backend message/status if !ok or success===false
 * Side Effects  : Consumes response body stream; updates cachedCsrfToken
 * ============================================================================
 */
async function parseJsonOrThrow(response) {
  let data = null;
  try {
    const csrfHeader = response.headers.get('X-CSRF-Token');
    if (csrfHeader) {
      cachedCsrfToken = csrfHeader;
    }
    data = await response.json();
  } catch {
    // Non-JSON body (e.g. a network-level failure) — fall through.
  }

  if (!response.ok || (data && data.success === false)) {
    const message = (data && (data.error || data.message)) || `Request failed with status ${response.status}`;
    const err = new Error(message);
    if (Array.isArray(data?.errors)) {
      err.errors = data.errors;
    }
    throw err;
  }

  return data;
}

/**
 * ============================================================================
 * Function      : registerSchoolApi
 * Module / Part : School Onboarding API (api.js)
 * Used In Pages : /register (Register.jsx)
 * Description   : Registers a new school and coordinator account by formatting
 *                 and posting registration details to /api/school/register.
 * Parameters    : payload (Object) - School, coordinator, and password payload
 * Returns       : Promise<Object> - Parsed API response from core-gateway
 * Conditions    :
 *   - Condition 1: Reads nested schoolDetails/coordinatorDetails or flat payload
 *   - Condition 2: Falls back missing fields to empty strings before POST
 *   - Condition 3: Validates HTTP response and API success via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/school/register with credentials
 * ============================================================================
 */
export async function registerSchoolApi(payload) {
  const school = payload.schoolDetails || payload;
  const coordinator = payload.coordinatorDetails || payload;

  // Format request body according to API specification
  const requestBody = {
    schoolName: school.schoolName || "",
    board: school.board || "",
    state: school.state || "",
    district: school.district || "",
    city: school.city || "",
    address: school.address || "",
    pincode: school.pincode || "",
    email: school.email || "",
    phone: school.mobile || school.phone || "",
    schoolMobile: school.mobile || school.schoolMobile || "",
    password: payload.password || "",
    principalName: school.principalName || "",
    coordinatorName: coordinator.name || coordinator.coordinatorName || "",
    coordinatorDesignation: coordinator.designation || coordinator.coordinatorDesignation || "",
    coordinatorMobile: coordinator.mobile || coordinator.coordinatorMobile || "",
    coordinatorEmail: coordinator.email || coordinator.coordinatorEmail || ""
  };

  const response = await fetch(serviceUrl(`/api/school/register`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(requestBody)
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : registerStudentApi
 * Module / Part : Student Onboarding API (api.js)
 * Used In Pages : /register (Register.jsx)
 * Description   : Registers a student via POST /api/student/register, supporting
 *                 both School Connected and Independent registration modes.
 * Parameters    : payload (Object) - Student registration data & optional schoolId
 * Returns       : Promise<Object> - Parsed API registration response
 * Conditions    :
 *   - Condition 1: Serializes full payload JSON with Content-Type header
 *   - Condition 2: Includes session credentials in the cross-origin request
 *   - Condition 3: Throws descriptive Error via parseJsonOrThrow on failure
 * Side Effects  : Network POST request to /api/student/register
 * ============================================================================
 */
export async function registerStudentApi(payload) {
  const response = await fetch(serviceUrl(`/api/student/register`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload)
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : verifySchoolCodeApi
 * Module / Part : Student Onboarding API (api.js)
 * Used In Pages : /register (Register.jsx)
 * Description   : Verifies a school code or school ID against the backend to
 *                 validate and link a student during registration.
 * Parameters    : schoolCode (string) - Entered School Code or School ID
 * Returns       : Promise<Object> - Matched school details from backend
 * Conditions    :
 *   - Condition 1: Throws Error immediately if schoolCode is empty/whitespace
 *   - Condition 2: Trims and URI-encodes schoolCode into query parameter
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/school/details
 * ============================================================================
 */
export async function verifySchoolCodeApi(schoolCode) {
  if (!schoolCode || !schoolCode.trim()) {
    throw new Error('Please enter a School Code or School ID.');
  }
  const cleanCode = schoolCode.trim();
  const response = await fetch(serviceUrl(`/api/school/details?schoolCode=${encodeURIComponent(cleanCode)}`), {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
    credentials: 'include'
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : activateAccountApi
 * Module / Part : Account Activation API (api.js)
 * Used In Pages : /activation-pending (ActivationPending.jsx)
 * Description   : Activates a newly registered school or student account using
 *                 the activation token delivered via email.
 * Parameters    : { token (string), type (string = 'school') } - Activation params
 * Returns       : Promise<Object> - Activation confirmation payload
 * Conditions    :
 *   - Condition 1: Defaults account type parameter to 'school' when omitted
 *   - Condition 2: Sends token and type as JSON with credentials included
 *   - Condition 3: Throws backend error via parseJsonOrThrow if token invalid
 * Side Effects  : Network POST request to /api/auth/activate
 * ============================================================================
 */
export async function activateAccountApi({ token, type = 'school' }) {
  const response = await fetch(serviceUrl(`/api/auth/activate`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ token, type })
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getActivationStatusApi
 * Module / Part : Account Activation API (api.js)
 * Used In Pages : /activation-pending (ActivationPending.jsx)
 * Description   : Polls or queries the backend to check whether an account has
 *                 completed email activation.
 * Parameters    : { email (string), token (string), type (string = 'school') }
 * Returns       : Promise<Object> - Account activation status payload
 * Conditions    :
 *   - Condition 1: Appends email, token, and type to query only when truthy
 *   - Condition 2: Defaults account type to 'school'
 *   - Condition 3: Parses JSON status and throws on error via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/auth/activation-status
 * ============================================================================
 */
export async function getActivationStatusApi({ email, token, type = 'school' }) {
  const params = new URLSearchParams();
  if (email) params.append('email', email);
  if (token) params.append('token', token);
  if (type) params.append('type', type);

  const response = await fetch(serviceUrl(`/api/auth/activation-status?${params.toString()}`), {
    method: 'GET',
    credentials: 'include'
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : resendActivationApi
 * Module / Part : Account Activation API (api.js)
 * Used In Pages : /activation-pending (ActivationPending.jsx)
 * Description   : Requests the backend to resend a fresh account activation
 *                 email when the user clicks Resend.
 * Parameters    : { email (string), type (string = 'school') } - Account target
 * Returns       : Promise<Object> - Confirmation response from core-gateway
 * Conditions    :
 *   - Condition 1: Defaults account type parameter to 'school'
 *   - Condition 2: Sends JSON payload with credentials: 'include'
 *   - Condition 3: Surfaces rate-limit or lookup errors via parseJsonOrThrow
 * Side Effects  : Network POST to /api/auth/resend-activation (triggers email)
 * ============================================================================
 */
export async function resendActivationApi({ email, type = 'school' }) {
  const response = await fetch(serviceUrl(`/api/auth/resend-activation`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, type })
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getMfaSetupQrSrc
 * Module / Part : MFA Setup API (api.js)
 * Used In Pages : /mfa-setup (MfaSetup.jsx)
 * Description   : Builds the direct <img> src URL for the TOTP MFA setup QR
 *                 code image without needing fetch/blob conversion.
 * Parameters    : email (string), actToken (string), type (string = 'school')
 * Returns       : string - Resolved microservice URL for MFA QR code PNG
 * Conditions    :
 *   - Condition 1: Encodes email, actToken, and type via URLSearchParams
 *   - Condition 2: Defaults account type to 'school' when omitted
 *   - Condition 3: Resolves base host using serviceUrl('/api/auth/mfa/setup')
 * Side Effects  : None
 * ============================================================================
 */
export function getMfaSetupQrSrc(email, actToken, type = 'school') {
  const params = new URLSearchParams({ email, actToken, type });
  return serviceUrl(`/api/auth/mfa/setup?${params.toString()}`);
}

/**
 * ============================================================================
 * Function      : verifyMfaSetupApi
 * Module / Part : MFA Setup API (api.js)
 * Used In Pages : /mfa-setup (MfaSetup.jsx)
 * Description   : Confirms the 6-digit authenticator app code entered during
 *                 initial MFA enrollment to finalize authenticator binding.
 * Parameters    : { email, code, actToken, type = 'school' } - Verification info
 * Returns       : Promise<Object> - MFA enrollment confirmation payload
 * Conditions    :
 *   - Condition 1: Defaults type to 'school' if omitted
 *   - Condition 2: Sends JSON body with credentials included to verify-setup
 *   - Condition 3: Throws readable error via parseJsonOrThrow on invalid code
 * Side Effects  : Network POST request to /api/auth/mfa/verify-setup
 * ============================================================================
 */
export async function verifyMfaSetupApi({ email, code, actToken, type = 'school' }) {
  const response = await fetch(serviceUrl(`/api/auth/mfa/verify-setup`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, code, actToken, type })
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : requestSelfMfaSetupTokenApi
 * Module / Part : MFA Setup API (api.js)
 * Used In Pages : /schools (Schools.jsx)
 * Description   : Requests a short-lived authenticator setup token for the currently logged-in
 *                 School Admin, Teacher, or Technik Coordinator so they can bind an Authenticator App.
 * Parameters    : None (uses authenticated JWT/CSRF headers)
 * Returns       : Promise<Object> - { success, email, mfaSetupToken, msAuthEnabled }
 * Conditions    :
 *   - Condition 1: Attaches getAuthHeaders() with Bearer token and X-CSRF-Token.
 *   - Condition 2: Sends POST to /api/auth/mfa/self-setup with credentials included.
 *   - Condition 3: Throws readable error via parseJsonOrThrow on unauthorized requests.
 * Side Effects  : Network POST request to /api/auth/mfa/self-setup
 * ============================================================================
 */
export async function requestSelfMfaSetupTokenApi() {
  const response = await fetch(serviceUrl(`/api/auth/mfa/self-setup`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include'
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : loginSchoolApi
 * Module / Part : Authentication API (api.js)
 * Used In Pages : /login, /school-login, /portal-login (Login.jsx)
 * Description   : Authenticates school email and password; on success triggers
 *                 an email OTP so the caller proceeds to code verification.
 * Parameters    : { email (string), password (string) } - School credentials
 * Returns       : Promise<Object> - Pre-OTP login challenge response
 * Conditions    :
 *   - Condition 1: Sends credentials in JSON POST to /api/school/login
 *   - Condition 2: Does not establish session yet (requires verifyCodeApi)
 *   - Condition 3: Throws backend error via parseJsonOrThrow on invalid login
 * Side Effects  : Network POST to /api/school/login (triggers verification email)
 * ============================================================================
 */
export async function loginSchoolApi({ email, password }) {
  const response = await fetch(serviceUrl(`/api/school/login`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password })
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : loginStudentApi
 * Module / Part : Authentication API (api.js)
 * Used In Pages : /login, /student-login, /portal-login (Login.jsx)
 * Description   : Authenticates student email/rollNo and password; triggers a
 *                 verification code email before completing session login.
 * Parameters    : { email (string), password (string) } - Student credentials
 * Returns       : Promise<Object> - Pre-OTP student login challenge response
 * Conditions    :
 *   - Condition 1: Posts email and password JSON to /api/student/login
 *   - Condition 2: Includes credentials option for cookie continuity
 *   - Condition 3: Surfaces invalid credential errors via parseJsonOrThrow
 * Side Effects  : Network POST to /api/student/login (triggers OTP email)
 * ============================================================================
 */
export async function loginStudentApi({ email, password }) {
  const response = await fetch(serviceUrl(`/api/student/login`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password })
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getMfaStatusApi
 * Module / Part : Authentication & MFA API (api.js)
 * Used In Pages : /login, /school-login, /portal-login (Login.jsx),
 *                 /verify-code (CodeVerification.jsx)
 * Description   : Checks whether Microsoft Authenticator MFA is configured for
 *                 an account so the UI knows which verification modes to offer.
 * Parameters    : { email (string), type (string = 'school') } - Account lookup
 * Returns       : Promise<Object> - MFA configuration status object
 * Conditions    :
 *   - Condition 1: Defaults account type to 'school' when omitted
 *   - Condition 2: Encodes email and type into URLSearchParams query string
 *   - Condition 3: Validates response status and JSON via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/auth/mfa-status
 * ============================================================================
 */
export async function getMfaStatusApi({ email, type = 'school' }) {
  const params = new URLSearchParams({ email, type });
  const response = await fetch(serviceUrl(`/api/auth/mfa-status?${params.toString()}`), {
    method: 'GET',
    credentials: 'include'
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getAuthHeaders
 * Module / Part : API Auth Header Builder (api.js)
 * Used In Pages : All authenticated API helpers across /schools, /admin,
 *                 /dashboard, /skill-compass
 * Description   : Builds request headers combining custom headers, X-CSRF-Token,
 *                 and the appropriate school/student or admin Bearer JWT token.
 * Parameters    : customHeaders (Object = {}), forAdmin (boolean = false)
 * Returns       : Object - Merged HTTP headers object
 * Conditions    :
 *   - Condition 1: Attaches X-CSRF-Token only when getCsrfToken() is non-empty
 *   - Condition 2: Selects technik_admin_access_token if forAdmin, else school token
 *   - Condition 3: Adds Authorization Bearer header only when token exists
 * Side Effects  : Reads sessionStorage and invokes getCsrfToken()
 * ============================================================================
 */
export function getAuthHeaders(customHeaders = {}, forAdmin = false) {
  const headers = { ...customHeaders };
  const csrfToken = getCsrfToken();
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const adminToken = sessionStorage.getItem('technik_admin_access_token');
  const schoolToken = sessionStorage.getItem('technik_access_token');
  const accessToken = forAdmin ? adminToken : schoolToken;
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }
  return headers;
}

/**
 * ============================================================================
 * Function      : verifyCodeApi
 * Module / Part : Authentication API (api.js)
 * Used In Pages : /login (Login.jsx), /verify-code (CodeVerification.jsx)
 * Description   : Completes login by verifying email OTP or Authenticator TOTP,
 *                 persisting session JWT, CSRF token, and school ID on success.
 * Parameters    : { email, code, mode='mail', type='school', rememberMe=false }
 * Returns       : Promise<Object> - Authenticated user/school session payload
 * Conditions    :
 *   - Condition 1: Sends mode query param and rememberMe flag to verify-otp
 *   - Condition 2: Saves csrfToken, token, and school.id to sessionStorage if set
 *   - Condition 3: Throws verification error via parseJsonOrThrow on failure
 * Side Effects  : Network POST to /api/auth/verify-otp; updates sessionStorage &
 *                 cachedCsrfToken
 * ============================================================================
 */
export async function verifyCodeApi({ email, code, mode = 'mail', type = 'school', rememberMe = false }) {
  const params = new URLSearchParams({ mode });
  const response = await fetch(serviceUrl(`/api/auth/verify-otp?${params.toString()}`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, otp: code, type, rememberMe })
  });

  const data = await parseJsonOrThrow(response);
  if (data && data.csrfToken) {
    sessionStorage.setItem('technik_csrf_token', data.csrfToken);
    cachedCsrfToken = data.csrfToken;
  }
  if (data && data.token) {
    sessionStorage.setItem('technik_access_token', data.token);
  }
  if (data && data.school && data.school.id) {
    sessionStorage.setItem('technik_school_id', data.school.id);
  }
  return data;
}

/**
 * ============================================================================
 * Function      : getSchoolProfileApi
 * Module / Part : School Profile API (api.js)
 * Used In Pages : /schools (Schools.jsx) (also exported as getSchoolDetailsApi)
 * Description   : Fetches the currently authenticated school's profile via
 *                 /api/school/details with an automatic fallback to /api/auth/me.
 * Parameters    : schoolId (string = '') - Optional explicit school identifier
 * Returns       : Promise<Object> - Resolved school profile object
 * Conditions    :
 *   - Condition 1: Uses passed schoolId or falls back to sessionStorage value
 *   - Condition 2: Falls back to GET /api/auth/me if /api/school/details is 404
 *   - Condition 3: Caches resolvedSchool.id in sessionStorage when present
 * Side Effects  : Network GET request(s); reads/writes technik_school_id storage
 * ============================================================================
 */
export async function getSchoolProfileApi(schoolId = '') {
  const effectiveSchoolId = schoolId || sessionStorage.getItem('technik_school_id') || '';
  const params = new URLSearchParams();
  if (effectiveSchoolId) {
    params.append('schoolId', effectiveSchoolId);
  }

  const queryStr = params.toString() ? `?${params.toString()}` : '';
  let response = await fetch(serviceUrl(`/api/school/details${queryStr}`), {
    method: 'GET',
    headers: getAuthHeaders({}, false),
    credentials: 'include'
  });

  // Fallback to /api/auth/me if /api/school/details returns 404 (e.g. before server restart)
  if (response.status === 404) {
    response = await fetch(serviceUrl(`/api/auth/me`), {
      method: 'GET',
      headers: getAuthHeaders({}, false),
      credentials: 'include'
    });
  }

  const data = await parseJsonOrThrow(response);
  const resolvedSchool = (data && data.school) || data;
  if (resolvedSchool && resolvedSchool.id) {
    sessionStorage.setItem('technik_school_id', resolvedSchool.id);
  }
  return resolvedSchool;
}

export const getSchoolDetailsApi = getSchoolProfileApi;

/**
 * ============================================================================
 * Function      : getSchoolStudentsApi
 * Module / Part : School Student Management API (api.js)
 * Used In Pages : /schools (Schools.jsx)
 * Description   : Fetches enrolled students for a school from StudentDetails
 *                 filtered by search query, grade level, and academic year.
 * Parameters    : { search='', gradeLevel='All', year='All', schoolId='' }
 * Returns       : Promise<Object> - List of matching school student records
 * Conditions    :
 *   - Condition 1: Resolves schoolId from parameter or sessionStorage fallback
 *   - Condition 2: Omits gradeLevel and year params when set to 'All'
 *   - Condition 3: Sends school auth headers and parses via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/school/students
 * ============================================================================
 */
export async function getSchoolStudentsApi({ search = '', gradeLevel = 'All', year = 'All', schoolId = '' } = {}) {
  const params = new URLSearchParams();
  const effectiveSchoolId = schoolId || sessionStorage.getItem('technik_school_id') || '';
  if (search) params.append('search', search);
  if (gradeLevel && gradeLevel !== 'All') params.append('gradeLevel', gradeLevel);
  if (year && year !== 'All') params.append('year', year);
  if (effectiveSchoolId) params.append('schoolId', effectiveSchoolId);

  const response = await fetch(serviceUrl(`/api/school/students?${params.toString()}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createSchoolStudentApi
 * Module / Part : School Student Management API (api.js)
 * Used In Pages : /schools (StudentManager.jsx)
 * Description   : Creates a single student enrollment record under the
 *                 authenticated school.
 * Parameters    : payload (Object) - New student fields (name, grade, roll, etc.)
 * Returns       : Promise<Object> - Created student record response
 * Conditions    :
 *   - Condition 1: Sends JSON body with Content-Type and school auth headers
 *   - Condition 2: Includes session credentials on POST request
 *   - Condition 3: Validates response and throws errors via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/school/students
 * ============================================================================
 */
export async function createSchoolStudentApi(payload) {
  const response = await fetch(serviceUrl(`/api/school/students`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : updateSchoolStudentApi
 * Module / Part : School Student Management API (api.js)
 * Used In Pages : /schools (StudentManager.jsx)
 * Description   : Updates an existing student's enrollment details for the
 *                 authenticated school.
 * Parameters    : studentId (string|number), payload (Object) - Updated fields
 * Returns       : Promise<Object> - Updated student record response
 * Conditions    :
 *   - Condition 1: URI-encodes studentId into /api/school/students/:id path
 *   - Condition 2: Attaches JSON Content-Type and school auth headers
 *   - Condition 3: Throws parsed error via parseJsonOrThrow on failure
 * Side Effects  : Network PUT request to /api/school/students/:studentId
 * ============================================================================
 */
export async function updateSchoolStudentApi(studentId, payload) {
  const response = await fetch(serviceUrl(`/api/school/students/${encodeURIComponent(studentId)}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : deleteSchoolStudentApi
 * Module / Part : School Student Management API (api.js)
 * Used In Pages : /schools (StudentManager.jsx)
 * Description   : Performs a soft delete on a single student record belonging
 *                 to the authenticated school.
 * Parameters    : studentId (string|number) - Target student identifier
 * Returns       : Promise<Object> - Deletion confirmation payload
 * Conditions    :
 *   - Condition 1: URI-encodes studentId in DELETE endpoint path
 *   - Condition 2: Attaches school Bearer/CSRF auth headers and credentials
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network DELETE request to /api/school/students/:studentId
 * ============================================================================
 */
export async function deleteSchoolStudentApi(studentId) {
  const response = await fetch(serviceUrl(`/api/school/students/${encodeURIComponent(studentId)}`), {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : bulkDeleteSchoolStudentsApi
 * Module / Part : School Student Management API (api.js)
 * Used In Pages : /schools (StudentManager.jsx)
 * Description   : Soft-deletes multiple selected student records in a single
 *                 batch API request.
 * Parameters    : ids (Array<string|number> = []) - Student IDs to delete
 * Returns       : Promise<Object> - Bulk deletion summary response
 * Conditions    :
 *   - Condition 1: Defaults ids to empty array and wraps as { ids } JSON body
 *   - Condition 2: Attaches JSON Content-Type and school auth headers
 *   - Condition 3: Parses JSON result and throws errors via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/school/students/bulk-delete
 * ============================================================================
 */
export async function bulkDeleteSchoolStudentsApi(ids = []) {
  const response = await fetch(serviceUrl(`/api/school/students/bulk-delete`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ ids })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : uploadSchoolStudentsExcelApi
 * Module / Part : School Student Management API (api.js)
 * Used In Pages : /schools (StudentManager.jsx)
 * Description   : Bulk-imports student records from an uploaded Excel/CSV
 *                 FormData file or a pre-parsed JSON payload array.
 * Parameters    : payload (FormData|Object|Array) - Excel file or parsed rows
 * Returns       : Promise<Object> - Import summary (created/skipped counts)
 * Conditions    :
 *   - Condition 1: Detects FormData to avoid setting manual Content-Type header
 *   - Condition 2: Serializes non-FormData payloads with JSON Content-Type
 *   - Condition 3: Validates import response via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/school/students/excel
 * ============================================================================
 */
export async function uploadSchoolStudentsExcelApi(payload) {
  const isFormData = typeof FormData !== 'undefined' && payload instanceof FormData;
  const headers = getAuthHeaders(isFormData ? {} : { 'Content-Type': 'application/json' });
  const response = await fetch(serviceUrl(`/api/school/students/excel`), {
    method: 'POST',
    headers,
    credentials: 'include',
    body: isFormData ? payload : JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getPrideNominationsApi
 * Module / Part : Technik Pride Award API (api.js)
 * Used In Pages : /schools (Schools.jsx)
 * Description   : Fetches Technik Pride Award nominations for the school,
 *                 filtered optionally by academic year and search query.
 * Parameters    : { year='', search='', schoolId='' } - Filter options
 * Returns       : Promise<Object> - List of school pride nominations
 * Conditions    :
 *   - Condition 1: Resolves schoolId from argument or sessionStorage fallback
 *   - Condition 2: Appends year (unless 'All') and search query params if set
 *   - Condition 3: Routes to pride-award-service and parses via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/technik-pride/nominations
 * ============================================================================
 */
export async function getPrideNominationsApi({ year = '', search = '', schoolId = '' } = {}) {
  const params = new URLSearchParams();
  const effectiveSchoolId = schoolId || sessionStorage.getItem('technik_school_id') || '';
  if (year && year !== 'All') params.append('year', year);
  if (search) params.append('search', search);
  if (effectiveSchoolId) params.append('schoolId', effectiveSchoolId);

  const response = await fetch(serviceUrl(`/api/technik-pride/nominations?${params.toString()}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : uploadNominationDocumentApi
 * Module / Part : Document Upload API (api.js)
 * Used In Pages : /schools (Schools.jsx), /skill-compass (SkillCompassModal.jsx)
 * Description   : Uploads a supporting certificate or achievement document file
 *                 via multipart FormData to pride-award-service.
 * Parameters    : file (File) - Browser File object selected by user
 * Returns       : Promise<Object> - Uploaded file URL/metadata response
 * Conditions    :
 *   - Condition 1: Appends file under 'file' key in a new FormData payload
 *   - Condition 2: Sends school auth headers without overriding Content-Type
 *   - Condition 3: Validates upload response and errors via parseJsonOrThrow
 * Side Effects  : Network POST file upload to /api/school/upload-document
 * ============================================================================
 */
export async function uploadNominationDocumentApi(file) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(serviceUrl(`/api/school/upload-document`), {
    method: 'POST',
    credentials: 'include',
    headers: getAuthHeaders(),
    body: formData
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : nominatePrideStudentsApi
 * Module / Part : Technik Pride Award API (api.js)
 * Used In Pages : /schools (Schools.jsx)
 * Description   : Submits single or batch student nominations for the Technik
 *                 Pride Award to pride-award-service.
 * Parameters    : payload (Object) - Student nomination details and attachments
 * Returns       : Promise<Object> - Nomination creation response
 * Conditions    :
 *   - Condition 1: Sends JSON payload with school auth headers and credentials
 *   - Condition 2: Routes through serviceUrl to pride-award-service
 *   - Condition 3: Throws validation errors via parseJsonOrThrow on failure
 * Side Effects  : Network POST request to /api/technik-pride/nominate
 * ============================================================================
 */
export async function nominatePrideStudentsApi(payload) {
  const response = await fetch(serviceUrl(`/api/technik-pride/nominate`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : registerOlympiadStudentsApi
 * Module / Part : School Olympiad Registration API (api.js)
 * Used In Pages : /schools (Schools.jsx)
 * Description   : Registers one or more school students for selected Technik
 *                 Olympiad tracks via olympiad-service.
 * Parameters    : payload (Object) - Selected students and Olympiad track info
 * Returns       : Promise<Object> - Registration confirmation payload
 * Conditions    :
 *   - Condition 1: Attaches JSON Content-Type and school auth headers
 *   - Condition 2: Routes through serviceUrl to olympiad-service
 *   - Condition 3: Validates response and surfaces errors via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/olympiad/register
 * ============================================================================
 */
export async function registerOlympiadStudentsApi(payload) {
  const response = await fetch(serviceUrl(`/api/olympiad/register`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });

  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : loginAdminApi
 * Module / Part : Admin Authentication API (api.js)
 * Used In Pages : /login, /admin-login, /portal-login (Login.jsx),
 *                 /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Initiates Technik Portal admin authentication with email and
 *                 password, triggering an admin OTP verification step.
 * Parameters    : { email (string), password (string) } - Admin credentials
 * Returns       : Promise<Object> - Pre-OTP admin login response
 * Conditions    :
 *   - Condition 1: Sends JSON credentials using getAuthHeaders(..., true)
 *   - Condition 2: Includes session credentials in the POST request
 *   - Condition 3: Throws parsed error via parseJsonOrThrow on invalid login
 * Side Effects  : Network POST request to /api/admin/login
 * ============================================================================
 */
export async function loginAdminApi({ email, password }) {
  const response = await fetch(serviceUrl(`/api/admin/login`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ email, password })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : verifyAdminOtpApi
 * Module / Part : Admin Authentication API (api.js)
 * Used In Pages : /login, /admin-login, /portal-login (Login.jsx),
 *                 /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Verifies the admin OTP code and persists the returned admin
 *                 JWT access token into sessionStorage on success.
 * Parameters    : { email (string), otp (string) } - Admin email and OTP code
 * Returns       : Promise<Object> - Authenticated admin session and token data
 * Conditions    :
 *   - Condition 1: Uses admin auth headers (forAdmin=true) with JSON Content-Type
 *   - Condition 2: Stores data.token in sessionStorage 'technik_admin_access_token'
 *   - Condition 3: Throws readable error via parseJsonOrThrow if OTP invalid
 * Side Effects  : Network POST to /api/admin/verify-otp; updates sessionStorage
 * ============================================================================
 */
export async function verifyAdminOtpApi({ email, otp }) {
  const response = await fetch(serviceUrl(`/api/admin/verify-otp`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ email, otp })
  });
  const data = await parseJsonOrThrow(response);
  if (data && data.token) {
    sessionStorage.setItem('technik_admin_access_token', data.token);
  }
  return data;
}

/**
 * ============================================================================
 * Function      : getAdminStatsApi
 * Module / Part : Admin Portal Analytics API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Retrieves platform-wide administrative summary statistics
 *                 from core-gateway for the Technik Admin Portal.
 * Parameters    : None
 * Returns       : Promise<Object> - Aggregated portal metrics and counts
 * Conditions    :
 *   - Condition 1: Attaches admin Bearer JWT and CSRF headers (forAdmin=true)
 *   - Condition 2: Includes session cookies via credentials: 'include'
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/admin/stats
 * ============================================================================
 */
export async function getAdminStatsApi() {
  const response = await fetch(serviceUrl(`/api/admin/stats`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getAdminPrideNominationsApi
 * Module / Part : Admin Pride Nominations API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Fetches all school-submitted Technik Pride Award nominations
 *                 for administrative review and approval.
 * Parameters    : None
 * Returns       : Promise<Object> - List of all Pride Award nominations
 * Conditions    :
 *   - Condition 1: Sends admin auth headers (forAdmin=true) via getAuthHeaders
 *   - Condition 2: Routes through serviceUrl to pride-award-service
 *   - Condition 3: Throws authorization or fetch errors via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/admin/pride-nominations
 * ============================================================================
 */
export async function getAdminPrideNominationsApi() {
  const response = await fetch(serviceUrl(`/api/admin/pride-nominations`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : updatePrideStatusApi
 * Module / Part : Admin Pride Nominations API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Updates the approval or award-issuance status and admin note
 *                 for a specific Technik Pride nomination record.
 * Parameters    : id (string|number), { status (string), adminStatus (string='') }
 * Returns       : Promise<Object> - Updated nomination status record
 * Conditions    :
 *   - Condition 1: Defaults adminStatus to empty string when omitted
 *   - Condition 2: Sends PATCH with admin headers (forAdmin=true) & JSON body
 *   - Condition 3: Validates update response via parseJsonOrThrow
 * Side Effects  : Network PATCH request to /api/admin/pride-nominations/:id/status
 * ============================================================================
 */
export async function updatePrideStatusApi(id, { status, adminStatus = '' }) {
  const response = await fetch(serviceUrl(`/api/admin/pride-nominations/${id}/status`), {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ status, adminStatus })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getAdminOlympiadRegistrationsApi
 * Module / Part : Admin Olympiad Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Fetches all Olympiad student registrations across schools for
 *                 administrative tracking in the Technik Portal.
 * Parameters    : None
 * Returns       : Promise<Object> - List of Olympiad registration records
 * Conditions    :
 *   - Condition 1: Attaches admin auth headers (forAdmin=true)
 *   - Condition 2: Includes session credentials in the GET request
 *   - Condition 3: Parses JSON response or throws error via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/admin/olympiad-registrations
 * ============================================================================
 */
export async function getAdminOlympiadRegistrationsApi() {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-registrations`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getAdminUsersApi
 * Module / Part : Admin User Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Retrieves internal Technik Portal user accounts, optionally
 *                 including soft-deleted/deactivated users.
 * Parameters    : includeDeleted (boolean = false) - Include deactivated accounts
 * Returns       : Promise<Object> - List of portal admin/staff users
 * Conditions    :
 *   - Condition 1: Appends ?includeDeleted=true only when includeDeleted is true
 *   - Condition 2: Attaches admin Bearer JWT and CSRF headers (forAdmin=true)
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/admin/users
 * ============================================================================
 */
export async function getAdminUsersApi(includeDeleted = false) {
  const queryStr = includeDeleted ? '?includeDeleted=true' : '';
  const response = await fetch(serviceUrl(`/api/admin/users${queryStr}`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createAdminUserApi
 * Module / Part : Admin User Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Creates a new internal Technik Portal admin or staff user
 *                 account with role and profile details.
 * Parameters    : payload (Object) - New admin user details and credentials
 * Returns       : Promise<Object> - Created admin user record
 * Conditions    :
 *   - Condition 1: Serializes payload JSON with Content-Type and admin headers
 *   - Condition 2: Sets forAdmin=true to include admin Bearer JWT token
 *   - Condition 3: Validates response and surfaces errors via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/admin/users
 * ============================================================================
 */
export async function createAdminUserApi(payload) {
  const response = await fetch(serviceUrl(`/api/admin/users`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : softDeleteAdminUserApi
 * Module / Part : Admin User Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Soft-deletes (deactivates) a Technik Portal user account by
 *                 its ID while preserving audit history.
 * Parameters    : id (string|number) - Target admin user ID
 * Returns       : Promise<Object> - Deactivation confirmation payload
 * Conditions    :
 *   - Condition 1: Sends DELETE request to /api/admin/users/:id
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Throws parsed error via parseJsonOrThrow if unauthorized
 * Side Effects  : Network DELETE request to /api/admin/users/:id
 * ============================================================================
 */
export async function softDeleteAdminUserApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/users/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : restoreAdminUserApi
 * Module / Part : Admin User Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Restores a previously soft-deleted Technik Portal user
 *                 account back to active status.
 * Parameters    : id (string|number) - Deactivated admin user ID to restore
 * Returns       : Promise<Object> - Restored user account response
 * Conditions    :
 *   - Condition 1: Sends POST request to /api/admin/users/:id/restore
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/admin/users/:id/restore
 * ============================================================================
 */
export async function restoreAdminUserApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/users/${id}/restore`), {
    method: 'POST',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : assignUserRoleApi
 * Module / Part : Admin User Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Assigns or updates the portal RBAC role for a specific
 *                 Technik Portal admin/staff user.
 * Parameters    : id (string|number), { roleId, roleName } - User & role data
 * Returns       : Promise<Object> - Updated user role assignment response
 * Conditions    :
 *   - Condition 1: Sends PATCH to /api/admin/users/:id/role with JSON payload
 *   - Condition 2: Uses admin auth headers (forAdmin=true) and credentials
 *   - Condition 3: Parses response or throws error via parseJsonOrThrow
 * Side Effects  : Network PATCH request to /api/admin/users/:id/role
 * ============================================================================
 */
export async function assignUserRoleApi(id, { roleId, roleName }) {
  const response = await fetch(serviceUrl(`/api/admin/users/${id}/role`), {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ roleId, roleName })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getPortalRolesApi
 * Module / Part : Portal RBAC Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Fetches all Technik Portal internal RBAC roles (strictly
 *                 for portal staff/admins, not schools or students).
 * Parameters    : None
 * Returns       : Promise<Object> - List of portal roles and permissions
 * Conditions    :
 *   - Condition 1: Sends GET to /api/admin/roles with admin auth headers
 *   - Condition 2: Includes session credentials via credentials: 'include'
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/admin/roles
 * ============================================================================
 */
export async function getPortalRolesApi() {
  const response = await fetch(serviceUrl(`/api/admin/roles`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createPortalRoleApi
 * Module / Part : Portal RBAC Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Creates a new Technik Portal internal RBAC role with its
 *                 associated permission matrix.
 * Parameters    : payload (Object) - Role name, description, and permissions
 * Returns       : Promise<Object> - Created portal role record
 * Conditions    :
 *   - Condition 1: Sends JSON body with Content-Type and admin auth headers
 *   - Condition 2: Includes session cookies via credentials: 'include'
 *   - Condition 3: Throws validation/duplicate errors via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/admin/roles
 * ============================================================================
 */
export async function createPortalRoleApi(payload) {
  const response = await fetch(serviceUrl(`/api/admin/roles`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : updatePortalRoleApi
 * Module / Part : Portal RBAC Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Updates an existing Technik Portal RBAC role definition and
 *                 its permissions by role ID.
 * Parameters    : id (string|number), payload (Object) - Updated role settings
 * Returns       : Promise<Object> - Updated portal role object
 * Conditions    :
 *   - Condition 1: Sends PUT to /api/admin/roles/:id with JSON Content-Type
 *   - Condition 2: Uses admin auth headers (forAdmin=true) and credentials
 *   - Condition 3: Validates response via parseJsonOrThrow
 * Side Effects  : Network PUT request to /api/admin/roles/:id
 * ============================================================================
 */
export async function updatePortalRoleApi(id, payload) {
  const response = await fetch(serviceUrl(`/api/admin/roles/${id}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : deletePortalRoleApi
 * Module / Part : Portal RBAC Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Deletes a custom Technik Portal RBAC role by its ID.
 * Parameters    : id (string|number) - Target portal role identifier
 * Returns       : Promise<Object> - Role deletion confirmation response
 * Conditions    :
 *   - Condition 1: Sends DELETE request to /api/admin/roles/:id
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Throws backend error via parseJsonOrThrow if role in use
 * Side Effects  : Network DELETE request to /api/admin/roles/:id
 * ============================================================================
 */
export async function deletePortalRoleApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/roles/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : submitContactEnquiryApi
 * Module / Part : Public Contact Enquiry API (api.js)
 * Used In Pages : /contact (Contact.jsx)
 * Description   : Submits a public contact or support enquiry form payload
 *                 to the core-gateway /api/contact endpoint.
 * Parameters    : payload (Object) - Sender name, email, phone, subject, message
 * Returns       : Promise<Object> - Enquiry submission acknowledgement
 * Conditions    :
 *   - Condition 1: Attaches Content-Type application/json and X-CSRF-Token
 *   - Condition 2: Includes session credentials without requiring Bearer JWT
 *   - Condition 3: Validates response and throws errors via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/contact
 * ============================================================================
 */
export async function submitContactEnquiryApi(payload) {
  const response = await fetch(serviceUrl(`/api/contact`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getNewsEventsApi
 * Module / Part : News & Events API (api.js)
 * Used In Pages : / (Home.jsx), /catalog (Catalog.jsx),
 *                 /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Fetches Technik news and event announcements, optionally
 *                 filtered by item type and published-only visibility.
 * Parameters    : type (string = ''), publishedOnly (boolean = false)
 * Returns       : Promise<Object> - News & events collection payload
 * Conditions    :
 *   - Condition 1: Appends 'type' query param only when type is non-empty
 *   - Condition 2: Appends 'published=true' only when publishedOnly is truthy
 *   - Condition 3: Attaches auth headers and parses JSON via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/news-events
 * ============================================================================
 */
export async function getNewsEventsApi(type = '', publishedOnly = false) {
  const params = new URLSearchParams();
  if (type) params.append('type', type);
  if (publishedOnly) params.append('published', 'true');
  const queryStr = params.toString() ? `?${params.toString()}` : '';

  const response = await fetch(serviceUrl(`/api/news-events${queryStr}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createNewsEventApi
 * Module / Part : Admin News & Events API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Creates a new news item or event announcement from the
 *                 Technik Admin Portal.
 * Parameters    : payload (Object) - Title, type, date, description, publish flag
 * Returns       : Promise<Object> - Created news/event record
 * Conditions    :
 *   - Condition 1: Sends JSON body with Content-Type and admin auth headers
 *   - Condition 2: Includes session cookies via credentials: 'include'
 *   - Condition 3: Validates response and errors via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/admin/news-events
 * ============================================================================
 */
export async function createNewsEventApi(payload) {
  const response = await fetch(serviceUrl(`/api/admin/news-events`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : updateNewsEventApi
 * Module / Part : Admin News & Events API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Updates an existing news or event item (content or publish
 *                 toggle) by its ID.
 * Parameters    : id (string|number), payload (Object) - Updated event fields
 * Returns       : Promise<Object> - Updated news/event record
 * Conditions    :
 *   - Condition 1: Sends PUT to /api/admin/news-events/:id with JSON body
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Throws readable error via parseJsonOrThrow on failure
 * Side Effects  : Network PUT request to /api/admin/news-events/:id
 * ============================================================================
 */
export async function updateNewsEventApi(id, payload) {
  const response = await fetch(serviceUrl(`/api/admin/news-events/${id}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : deleteNewsEventApi
 * Module / Part : Admin News & Events API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Permanently deletes a news or event entry by ID from the
 *                 Technik Admin Portal.
 * Parameters    : id (string|number) - Target news/event identifier
 * Returns       : Promise<Object> - Deletion confirmation response
 * Conditions    :
 *   - Condition 1: Sends DELETE request to /api/admin/news-events/:id
 *   - Condition 2: Uses admin auth headers (forAdmin=true) and credentials
 *   - Condition 3: Parses JSON response or throws via parseJsonOrThrow
 * Side Effects  : Network DELETE request to /api/admin/news-events/:id
 * ============================================================================
 */
export async function deleteNewsEventApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/news-events/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getStudentPortfolioApi
 * Module / Part : Skill Compass Portfolio API (api.js)
 * Used In Pages : /skill-compass (SkillCompassModal.jsx)
 * Description   : Retrieves a student's Skill Compass portfolio data, skills,
 *                 projects, and uploaded certificates.
 * Parameters    : studentId (string|number) - Target student identifier
 * Returns       : Promise<Object> - Student portfolio payload
 * Conditions    :
 *   - Condition 1: Interpolates studentId into /api/student/:id/portfolio
 *   - Condition 2: Attaches auth headers and session credentials
 *   - Condition 3: Validates response status and JSON via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/student/:studentId/portfolio
 * ============================================================================
 */
export async function getStudentPortfolioApi(studentId) {
  const response = await fetch(serviceUrl(`/api/student/${studentId}/portfolio`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : saveStudentPortfolioApi
 * Module / Part : Skill Compass Portfolio API (api.js)
 * Used In Pages : /skill-compass (SkillCompassModal.jsx)
 * Description   : Persists updates to a student's Skill Compass portfolio
 *                 fields, achievements, and document links.
 * Parameters    : studentId (string|number), payload (Object) - Portfolio data
 * Returns       : Promise<Object> - Saved portfolio confirmation payload
 * Conditions    :
 *   - Condition 1: Sends JSON body with Content-Type and auth headers
 *   - Condition 2: Includes session credentials in the POST request
 *   - Condition 3: Throws parsed backend error via parseJsonOrThrow on failure
 * Side Effects  : Network POST request to /api/student/:studentId/portfolio
 * ============================================================================
 */
export async function saveStudentPortfolioApi(studentId, payload) {
  const response = await fetch(serviceUrl(`/api/student/${studentId}/portfolio`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createRazorpayOrderApi
 * Module / Part : Razorpay Payment Gateway API (api.js)
 * Used In Pages : /skill-compass (SkillCompassModal.jsx)
 * Description   : Creates a backend Razorpay payment order for a student's
 *                 Skill Compass or service fee transaction.
 * Parameters    : { studentId (string|number), amount (number = 499) }
 * Returns       : Promise<Object> - Razorpay order details (orderId, key, etc.)
 * Conditions    :
 *   - Condition 1: Defaults amount parameter to 499 when omitted
 *   - Condition 2: Sends JSON { studentId, amount } with auth headers
 *   - Condition 3: Validates order creation response via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/payment/razorpay/create-order
 * ============================================================================
 */
export async function createRazorpayOrderApi({ studentId, amount = 499 }) {
  const response = await fetch(serviceUrl(`/api/payment/razorpay/create-order`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ studentId, amount })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : verifyRazorpayPaymentApi
 * Module / Part : Razorpay Payment Gateway API (api.js)
 * Used In Pages : /skill-compass (SkillCompassModal.jsx)
 * Description   : Verifies a completed Razorpay payment signature on the
 *                 backend and unlocks the student's paid feature.
 * Parameters    : { studentId, razorpayOrderId, razorpayPaymentId, razorpaySignature }
 * Returns       : Promise<Object> - Payment verification confirmation payload
 * Conditions    :
 *   - Condition 1: Sends all four Razorpay verification fields as JSON body
 *   - Condition 2: Attaches auth headers and credentials: 'include'
 *   - Condition 3: Throws error via parseJsonOrThrow if signature check fails
 * Side Effects  : Network POST request to /api/payment/razorpay/verify
 * ============================================================================
 */
export async function verifyRazorpayPaymentApi({ studentId, razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  const response = await fetch(serviceUrl(`/api/payment/razorpay/verify`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({
      studentId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : loadRazorpayScript
 * Module / Part : Payment SDK Loader Utility (api.js)
 * Used In Pages : /skill-compass (SkillCompassModal.jsx)
 * Description   : Dynamically injects the external Razorpay Checkout script
 *                 into document.body if not already loaded on window.
 * Parameters    : None
 * Returns       : Promise<boolean> - Resolves true on load, false on error
 * Conditions    :
 *   - Condition 1: Immediately resolves true if window.Razorpay already exists
 *   - Condition 2: Creates async <script> pointing to checkout.razorpay.com
 *   - Condition 3: Resolves true on onload and false on onerror without throwing
 * Side Effects  : Appends a <script> tag to document.body and loads external JS
 * ============================================================================
 */
export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * ============================================================================
 * Function      : getAdminOlympiadTestsApi
 * Module / Part : Admin Olympiad Test Management API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Fetches all configured Olympiad proctored tests from
 *                 olympiad-service for the admin test manager.
 * Parameters    : None
 * Returns       : Promise<Object> - List of Olympiad tests and metadata
 * Conditions    :
 *   - Condition 1: Uses admin auth headers (forAdmin=true) via getAuthHeaders
 *   - Condition 2: Routes through serviceUrl to OLYMPIAD_API_URL
 *   - Condition 3: Parses JSON response or throws via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/admin/olympiad-tests
 * ============================================================================
 */
export async function getAdminOlympiadTestsApi() {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createOlympiadTestApi
 * Module / Part : Admin Olympiad Test Management API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Creates a new Olympiad proctored test definition with title,
 *                 schedule, duration, and configuration settings.
 * Parameters    : payload (Object) - New Olympiad test configuration payload
 * Returns       : Promise<Object> - Created Olympiad test object
 * Conditions    :
 *   - Condition 1: Sends JSON payload with Content-Type and admin headers
 *   - Condition 2: Routes to olympiad-service via serviceUrl
 *   - Condition 3: Validates HTTP response and throws via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/admin/olympiad-tests
 * ============================================================================
 */
export async function createOlympiadTestApi(payload) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getOlympiadTestByIdApi
 * Module / Part : Admin Olympiad Test Management API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Fetches full test configuration and question details for a
 *                 specific Olympiad test by ID.
 * Parameters    : testId (string|number) - Olympiad test identifier
 * Returns       : Promise<Object> - Detailed Olympiad test record
 * Conditions    :
 *   - Condition 1: Targets /api/admin/olympiad-tests/:testId via serviceUrl
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Parses JSON response or throws via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/admin/olympiad-tests/:testId
 * ============================================================================
 */
export async function getOlympiadTestByIdApi(testId) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : updateOlympiadTestApi
 * Module / Part : Admin Olympiad Test Management API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Updates an existing Olympiad test's settings, schedule, or
 *                 proctoring configuration by test ID.
 * Parameters    : testId (string|number), payload (Object) - Updated fields
 * Returns       : Promise<Object> - Updated Olympiad test record
 * Conditions    :
 *   - Condition 1: Sends PUT to /api/admin/olympiad-tests/:testId with JSON
 *   - Condition 2: Uses admin auth headers (forAdmin=true) and credentials
 *   - Condition 3: Validates update response via parseJsonOrThrow
 * Side Effects  : Network PUT request to /api/admin/olympiad-tests/:testId
 * ============================================================================
 */
export async function updateOlympiadTestApi(testId, payload) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : deleteOlympiadTestApi
 * Module / Part : Admin Olympiad Test Management API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Deletes an Olympiad test by its ID from olympiad-service.
 * Parameters    : testId (string|number) - Olympiad test identifier to delete
 * Returns       : Promise<Object> - Deletion confirmation payload
 * Conditions    :
 *   - Condition 1: Sends DELETE to /api/admin/olympiad-tests/:testId
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Throws backend error via parseJsonOrThrow if deletion fails
 * Side Effects  : Network DELETE request to /api/admin/olympiad-tests/:testId
 * ============================================================================
 */
export async function deleteOlympiadTestApi(testId) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}`), {
    method: 'DELETE',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : uploadOlympiadQuestionsApi
 * Module / Part : Admin Olympiad Test Management API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Uploads or replaces the array of questions assigned to a
 *                 specific Olympiad test.
 * Parameters    : testId (string|number), questions (Array<Object>) - Question bank
 * Returns       : Promise<Object> - Upload confirmation and question count
 * Conditions    :
 *   - Condition 1: Wraps questions array in { questions } JSON body
 *   - Condition 2: Uses admin auth headers (forAdmin=true) and credentials
 *   - Condition 3: Validates upload result via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/admin/olympiad-tests/:id/questions
 * ============================================================================
 */
export async function uploadOlympiadQuestionsApi(testId, questions) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}/questions`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ questions })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getOlympiadTestStudentsApi
 * Module / Part : Admin Olympiad Test Management API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Retrieves all students allocated to a given Olympiad test
 *                 along with their exam status, scores, and proctoring logs.
 * Parameters    : testId (string|number) - Olympiad test identifier
 * Returns       : Promise<Object> - Allocated students and status payload
 * Conditions    :
 *   - Condition 1: Sends GET to /api/admin/olympiad-tests/:testId/students
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/admin/olympiad-tests/:id/students
 * ============================================================================
 */
export async function getOlympiadTestStudentsApi(testId) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}/students`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : allocateOlympiadStudentsApi
 * Module / Part : Admin Olympiad Test Management API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Allocates a list of students to an Olympiad test and
 *                 generates their exam access codes.
 * Parameters    : testId (string|number), students (Array<Object>) - Student list
 * Returns       : Promise<Object> - Allocation summary and access codes
 * Conditions    :
 *   - Condition 1: Sends { students } JSON payload to .../allocate endpoint
 *   - Condition 2: Uses admin auth headers (forAdmin=true) and credentials
 *   - Condition 3: Throws parsed error via parseJsonOrThrow on failure
 * Side Effects  : Network POST request to /api/admin/olympiad-tests/:id/allocate
 * ============================================================================
 */
export async function allocateOlympiadStudentsApi(testId, students) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}/allocate`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ students })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : editStudentTimeApi
 * Module / Part : Admin Olympiad Proctoring API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Adjusts a student's remaining exam duration or time limit
 *                 for an active or paused Olympiad allocation.
 * Parameters    : allocationId (string|number), payload (Object) - Time change
 * Returns       : Promise<Object> - Updated student allocation timing
 * Conditions    :
 *   - Condition 1: Sends PATCH to .../student/:allocationId/time with JSON
 *   - Condition 2: Uses admin auth headers (forAdmin=true) and credentials
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network PATCH request to .../student/:allocationId/time
 * ============================================================================
 */
export async function editStudentTimeApi(allocationId, payload) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/student/${allocationId}/time`), {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : resumeStudentTestApi
 * Module / Part : Admin Olympiad Proctoring API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Unblocks or resumes an interrupted/blocked student Olympiad
 *                 exam session from the admin console.
 * Parameters    : allocationId (string|number), payload (Object) - Resume params
 * Returns       : Promise<Object> - Resumed allocation status response
 * Conditions    :
 *   - Condition 1: Sends PATCH to .../student/:allocationId/resume with JSON
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Throws error via parseJsonOrThrow if resume fails
 * Side Effects  : Network PATCH request to .../student/:allocationId/resume
 * ============================================================================
 */
export async function resumeStudentTestApi(allocationId, payload) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/student/${allocationId}/resume`), {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : resetStudentTestApi
 * Module / Part : Admin Olympiad Proctoring API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Resets a student's Olympiad exam allocation so they can
 *                 retake the test from a clean state.
 * Parameters    : allocationId (string|number), payload (Object = {}) - Options
 * Returns       : Promise<Object> - Reset allocation confirmation
 * Conditions    :
 *   - Condition 1: Defaults payload to empty object {} when omitted
 *   - Condition 2: Sends POST to .../student/:allocationId/reset with admin auth
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network POST request to .../student/:allocationId/reset
 * ============================================================================
 */
export async function resetStudentTestApi(allocationId, payload = {}) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/student/${allocationId}/reset`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : verifyExamAccessApi
 * Module / Part : Student Exam Portal API (api.js)
 * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
 * Description   : Verifies a candidate's Olympiad access code and retrieves
 *                 exam metadata, instructions, and session eligibility.
 * Parameters    : accessCode (string) - Unique student exam access code
 * Returns       : Promise<Object> - Verified exam session and test metadata
 * Conditions    :
 *   - Condition 1: Defaults undefined accessCode to '' and URI-encodes query param
 *   - Condition 2: Sends both query param and JSON body with X-CSRF-Token header
 *   - Condition 3: Throws error via parseJsonOrThrow if code invalid or blocked
 * Side Effects  : Network POST request to /api/olympiad-exam/verify
 * ============================================================================
 */
export async function verifyExamAccessApi(accessCode) {
  const codeParam = encodeURIComponent(accessCode || '');
  const response = await fetch(serviceUrl(`/api/olympiad-exam/verify?accessCode=${codeParam}`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include',
    body: JSON.stringify({ accessCode })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : startExamSessionApi
 * Module / Part : Student Exam Portal API (api.js)
 * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
 * Description   : Transitions a verified Olympiad candidate into an active exam
 *                 session and records screen-sharing readiness.
 * Parameters    : { accessCode (string), screenShareActive (boolean = true) }
 * Returns       : Promise<Object> - Started exam session state & questions
 * Conditions    :
 *   - Condition 1: Defaults screenShareActive flag to true if omitted
 *   - Condition 2: Attaches Content-Type JSON and X-CSRF-Token header
 *   - Condition 3: Validates start permission and parses via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/olympiad-exam/start
 * ============================================================================
 */
export async function startExamSessionApi({ accessCode, screenShareActive = true }) {
  const response = await fetch(serviceUrl(`/api/olympiad-exam/start`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include',
    body: JSON.stringify({ accessCode, screenShareActive })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : sendExamHeartbeatApi
 * Module / Part : Student Exam Proctoring API (api.js)
 * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
 * Description   : Periodically syncs remaining time, current question, answers,
 *                 screen snapshots, and proctoring violations during the exam.
 * Parameters    : { accessCode, timeRemaining, currentQuestion, answers,
 *                 screenShareActive, screenSnapshot, blocked, blockedReason, violations=[] }
 * Returns       : Promise<Object> - Server heartbeat sync & control directives
 * Conditions    :
 *   - Condition 1: Defaults violations array to [] when omitted
 *   - Condition 2: Sends full proctoring state with X-CSRF-Token header
 *   - Condition 3: Parses server directives or throws via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/olympiad-exam/heartbeat
 * ============================================================================
 */
export async function sendExamHeartbeatApi({ accessCode, timeRemaining, currentQuestion, answers, screenShareActive, screenSnapshot, blocked, blockedReason, violations = [] }) {
  const response = await fetch(serviceUrl(`/api/olympiad-exam/heartbeat`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include',
    body: JSON.stringify({ accessCode, timeRemaining, currentQuestion, answers, screenShareActive, screenSnapshot, blocked, blockedReason, violations })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : interruptExamSessionApi
 * Module / Part : Student Exam Proctoring API (api.js)
 * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
 * Description   : Records an unexpected exam interruption (e.g. tab close or
 *                 unload), preferring navigator.sendBeacon with fetch fallback.
 * Parameters    : { accessCode, timeRemaining, currentQuestion, answers, reason }
 * Returns       : Promise<Object> - { success: true } on beacon or parsed response
 * Conditions    :
 *   - Condition 1: Uses navigator.sendBeacon with JSON Blob when available
 *   - Condition 2: Falls back to fetch with keepalive: true if beacon fails
 *   - Condition 3: Swallows sendBeacon exceptions and validates fallback via parseJsonOrThrow
 * Side Effects  : Sends beacon or keepalive POST to /api/olympiad-exam/interrupt
 * ============================================================================
 */
export async function interruptExamSessionApi({ accessCode, timeRemaining, currentQuestion, answers, reason }) {
  const payload = JSON.stringify({ accessCode, timeRemaining, currentQuestion, answers, reason });
  // If beacon available (on window unload), sendBeacon provides highest reliability
  if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      const sent = navigator.sendBeacon(serviceUrl(`/api/olympiad-exam/interrupt`), blob);
      if (sent) return { success: true };
    } catch {
      // Fallback to fetch
    }
  }

  const response = await fetch(serviceUrl(`/api/olympiad-exam/interrupt`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    keepalive: true,
    credentials: 'include',
    body: payload
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : blockExamSessionApi
 * Module / Part : Student Exam Proctoring API (api.js)
 * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
 * Description   : Flags and locks a student's active exam session on the
 *                 backend when a critical proctoring violation occurs.
 * Parameters    : { accessCode (string), reason (string), details (any) }
 * Returns       : Promise<Object> - Block confirmation payload
 * Conditions    :
 *   - Condition 1: Sends accessCode, reason, and details as JSON POST body
 *   - Condition 2: Attaches X-CSRF-Token and session credentials
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/olympiad-exam/block
 * ============================================================================
 */
export async function blockExamSessionApi({ accessCode, reason, details }) {
  const response = await fetch(serviceUrl(`/api/olympiad-exam/block`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include',
    body: JSON.stringify({ accessCode, reason, details })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : saveExamAnswerApi
 * Module / Part : Student Exam Portal API (api.js)
 * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
 * Description   : Persists an individual question's selected answer and the
 *                 current remaining time to the backend in real time.
 * Parameters    : { accessCode, questionNumber, selectedOption, timeRemaining }
 * Returns       : Promise<Object> - Answer persistence acknowledgement
 * Conditions    :
 *   - Condition 1: Sends questionNumber, selectedOption, and timeRemaining JSON
 *   - Condition 2: Includes X-CSRF-Token header and credentials: 'include'
 *   - Condition 3: Parses JSON result or throws via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/olympiad-exam/save-answer
 * ============================================================================
 */
export async function saveExamAnswerApi({ accessCode, questionNumber, selectedOption, timeRemaining }) {
  const response = await fetch(serviceUrl(`/api/olympiad-exam/save-answer`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include',
    body: JSON.stringify({ accessCode, questionNumber, selectedOption, timeRemaining })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : logProctorEventApi
 * Module / Part : Student Exam Proctoring API (api.js)
 * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
 * Description   : Logs an exam proctoring telemetry event (tab switch, focus
 *                 loss, fullscreen exit, etc.) for audit review.
 * Parameters    : { accessCode (string), event (Object|string) } - Event data
 * Returns       : Promise<Object> - Event logging acknowledgement
 * Conditions    :
 *   - Condition 1: Sends { accessCode, event } JSON payload to log-event
 *   - Condition 2: Attaches X-CSRF-Token header and session credentials
 *   - Condition 3: Validates response via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/olympiad-exam/log-event
 * ============================================================================
 */
export async function logProctorEventApi({ accessCode, event }) {
  const response = await fetch(serviceUrl(`/api/olympiad-exam/log-event`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include',
    body: JSON.stringify({ accessCode, event })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : submitExamApi
 * Module / Part : Student Exam Portal API (api.js)
 * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx)
 * Description   : Finalizes and submits the candidate's Olympiad exam answers
 *                 to olympiad-service for scoring.
 * Parameters    : { accessCode (string), answers (Object) } - Final answers map
 * Returns       : Promise<Object> - Submission confirmation & score summary
 * Conditions    :
 *   - Condition 1: Sends { accessCode, answers } JSON payload to submit route
 *   - Condition 2: Attaches X-CSRF-Token header and credentials: 'include'
 *   - Condition 3: Throws backend error via parseJsonOrThrow if already submitted
 * Side Effects  : Network POST request to /api/olympiad-exam/submit
 * ============================================================================
 */
export async function submitExamApi({ accessCode, answers }) {
  const response = await fetch(serviceUrl(`/api/olympiad-exam/submit`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include',
    body: JSON.stringify({ accessCode, answers })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getExamResultApi
 * Module / Part : Student Exam Result API (api.js)
 * Used In Pages : /olympiad-exam, /olympiad-test, /exam-portal (OlympiadExamPortal.jsx),
 *                 /verification, /results (Verification.jsx)
 * Description   : Fetches the evaluated exam result and certificate metadata
 *                 for a submitted Olympiad candidate by access code.
 * Parameters    : accessCode (string) - Submitted candidate's access code
 * Returns       : Promise<Object> - Exam score, rank, and certificate payload
 * Conditions    :
 *   - Condition 1: Defaults nullish accessCode to '' and URI-encodes query param
 *   - Condition 2: Sends X-CSRF-Token header and credentials: 'include'
 *   - Condition 3: Validates result availability via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/olympiad-exam/result
 * ============================================================================
 */
export async function getExamResultApi(accessCode) {
  const codeParam = encodeURIComponent(accessCode || '');
  const response = await fetch(serviceUrl(`/api/olympiad-exam/result?accessCode=${codeParam}`), {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : uploadCertTemplateApi
 * Module / Part : Admin Olympiad Certificate API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Uploads a certificate background template image (base64 or
 *                 URL) for a specific Olympiad test.
 * Parameters    : testId (string|number), certificateTemplate (string)
 * Returns       : Promise<Object> - Updated test template confirmation
 * Conditions    :
 *   - Condition 1: Sends { testId, certificateTemplate } JSON body
 *   - Condition 2: Uses admin auth headers (forAdmin=true) and credentials
 *   - Condition 3: Validates upload status via parseJsonOrThrow
 * Side Effects  : Network POST to /api/admin/olympiad-tests/cert-template
 * ============================================================================
 */
export async function uploadCertTemplateApi(testId, certificateTemplate) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/cert-template`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ testId, certificateTemplate })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : issueCertificateApi
 * Module / Part : Admin Olympiad Certificate API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Issues or revokes an individual student's Olympiad
 *                 certificate by updating their allocation record.
 * Parameters    : allocationId (string|number), certificateIssued (boolean)
 * Returns       : Promise<Object> - Updated certificate issuance status
 * Conditions    :
 *   - Condition 1: Sends { allocationId, certificateIssued } JSON PATCH payload
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Parses response or throws error via parseJsonOrThrow
 * Side Effects  : Network PATCH to .../student/:allocationId/certificate
 * ============================================================================
 */
export async function issueCertificateApi(allocationId, certificateIssued) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/student/${allocationId}/certificate`), {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ allocationId, certificateIssued })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getPublicOlympiadTestsApi
 * Module / Part : Public Olympiad Catalog API (api.js)
 * Used In Pages : /catalog (Catalog.jsx), /schools (Schools.jsx)
 * Description   : Fetches publicly available Olympiad tests open for student
 *                 and school registration from olympiad-service.
 * Parameters    : None
 * Returns       : Promise<Object> - List of public Olympiad test schedules
 * Conditions    :
 *   - Condition 1: Attaches Content-Type JSON and X-CSRF-Token headers
 *   - Condition 2: Routes to olympiad-service via serviceUrl
 *   - Condition 3: Validates HTTP response and JSON via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/public/olympiad-tests
 * ============================================================================
 */
export async function getPublicOlympiadTestsApi() {
  const response = await fetch(serviceUrl(`/api/public/olympiad-tests`), {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : registerStudentDirectOlympiadApi
 * Module / Part : Student Olympiad Registration API (api.js)
 * Used In Pages : /catalog (Catalog.jsx), /dashboard (Dashboard.jsx)
 * Description   : Submits a direct individual student registration for an
 *                 open Technik Olympiad test.
 * Parameters    : payload (Object) - Student identity and selected Olympiad test
 * Returns       : Promise<Object> - Registration confirmation & access details
 * Conditions    :
 *   - Condition 1: Sends JSON payload with Content-Type and X-CSRF-Token header
 *   - Condition 2: Routes to olympiad-service via serviceUrl with credentials
 *   - Condition 3: Throws registration errors via parseJsonOrThrow on failure
 * Side Effects  : Network POST request to /api/student/olympiad/register
 * ============================================================================
 */
export async function registerStudentDirectOlympiadApi(payload) {
  const response = await fetch(serviceUrl(`/api/student/olympiad/register`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': getCsrfToken()
    },
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getOlympiadQuestionRemindersApi
 * Module / Part : Admin Olympiad Reminders API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Fetches upcoming Olympiad test reminders where question
 *                 sets are due prior to the scheduled exam start date.
 * Parameters    : None
 * Returns       : Promise<Object> - List of Olympiad question upload reminders
 * Conditions    :
 *   - Condition 1: Uses admin auth headers (forAdmin=true) via getAuthHeaders
 *   - Condition 2: Routes to olympiad-service via serviceUrl with credentials
 *   - Condition 3: Parses JSON response or throws via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/admin/olympiad-tests/reminders
 * ============================================================================
 */
export async function getOlympiadQuestionRemindersApi() {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/reminders`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : batchEvaluateOlympiadSubmissionsApi
 * Module / Part : Admin Olympiad Evaluation API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Triggers batch evaluation of submitted Olympiad exams in
 *                 configurable chunks (default 100 students) for a test.
 * Parameters    : testId (string|number), { batchSize (number = 100) }
 * Returns       : Promise<Object> - Batch evaluation counts and results
 * Conditions    :
 *   - Condition 1: Defaults batchSize to 100 when omitted
 *   - Condition 2: URI-encodes testId and attaches admin auth headers
 *   - Condition 3: Validates evaluation response via parseJsonOrThrow
 * Side Effects  : Network POST to /api/admin/olympiad-tests/:id/batch-evaluate
 * ============================================================================
 */
export async function batchEvaluateOlympiadSubmissionsApi(testId, { batchSize = 100 } = {}) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${encodeURIComponent(testId)}/batch-evaluate`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ batchSize })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : generateCertificatesForTestApi
 * Module / Part : Admin Olympiad Certificate API (api.js)
 * Used In Pages : /admin, /technik-portal (OlympiadTestManager.jsx)
 * Description   : Generates digital Olympiad certificates from the configured
 *                 test template for evaluated candidates.
 * Parameters    : testId (string|number) - Target Olympiad test ID
 * Returns       : Promise<Object> - Certificate generation summary payload
 * Conditions    :
 *   - Condition 1: URI-encodes testId into .../generate-certificates path
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Throws backend error via parseJsonOrThrow if template missing
 * Side Effects  : Network POST to .../olympiad-tests/:id/generate-certificates
 * ============================================================================
 */
export async function generateCertificatesForTestApi(testId) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${encodeURIComponent(testId)}/generate-certificates`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({})
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getSchoolCertificatesApi
 * Module / Part : School Olympiad Certificate API (api.js)
 * Used In Pages : /schools (Schools.jsx)
 * Description   : Retrieves all Olympiad certificates issued to students
 *                 enrolled under the authenticated school.
 * Parameters    : schoolId (string = '') - Optional explicit school identifier
 * Returns       : Promise<Object> - List of issued student certificates
 * Conditions    :
 *   - Condition 1: Resolves effectiveSchoolId from arg or sessionStorage
 *   - Condition 2: Appends URI-encoded schoolId query param when non-empty
 *   - Condition 3: Sends school auth headers and parses via parseJsonOrThrow
 * Side Effects  : Network GET to /api/school/certificates; reads sessionStorage
 * ============================================================================
 */
export async function getSchoolCertificatesApi(schoolId = '') {
  const effectiveSchoolId = schoolId || sessionStorage.getItem('technik_school_id') || '';
  const query = effectiveSchoolId ? `?schoolId=${encodeURIComponent(effectiveSchoolId)}` : '';
  const response = await fetch(serviceUrl(`/api/school/certificates${query}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getStudentCertificateApi
 * Module / Part : Student Olympiad Certificate API (api.js)
 * Used In Pages : /dashboard (Dashboard.jsx), /verification, /results
 * Description   : Retrieves a student's issued Olympiad certificate details for
 *                 a specific student ID and test ID.
 * Parameters    : { studentId (string = ''), testId (string = '') }
 * Returns       : Promise<Object> - Certificate metadata and download payload
 * Conditions    :
 *   - Condition 1: Appends studentId and testId params only when truthy
 *   - Condition 2: Routes to olympiad-service with credentials: 'include'
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/student/olympiad/certificate
 * ============================================================================
 */
export async function getStudentCertificateApi({ studentId = '', testId = '' } = {}) {
  const params = new URLSearchParams();
  if (studentId) params.append('studentId', studentId);
  if (testId) params.append('testId', testId);
  const response = await fetch(serviceUrl(`/api/student/olympiad/certificate?${params.toString()}`), {
    method: 'GET',
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createAcademicAssessmentApi
 * Module / Part : Academic Assessment API (api.js)
 * Used In Pages : /schools (AcademicAssessmentEvaluation.jsx)
 * Description   : Creates a new Academic Assessment by uploading a Word file
 *                 (.doc/.docx), extracting questions, and initializing grids.
 * Parameters    : formData (FormData) - Assessment metadata & uploaded document
 * Returns       : Promise<Object> - Created assessment with extracted questions
 * Conditions    :
 *   - Condition 1: Deletes Content-Type header so browser sets multipart boundary
 *   - Condition 2: Uses school auth headers (forAdmin=false) and credentials
 *   - Condition 3: Routes to assessment-service and parses via parseJsonOrThrow
 * Side Effects  : Network POST multipart upload to /api/school/academic-assessment/create
 * ============================================================================
 */
export async function createAcademicAssessmentApi(formData) {
  const headers = getAuthHeaders({}, false);
  delete headers['Content-Type']; // Let browser set multipart boundary
  const response = await fetch(serviceUrl(`/api/school/academic-assessment/create`), {
    method: 'POST',
    headers,
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getAcademicAssessmentsApi
 * Module / Part : Academic Assessment API (api.js)
 * Used In Pages : /schools (AcademicAssessmentEvaluation.jsx)
 * Description   : Fetches all academic assessments created by the school from
 *                 assessment-service.
 * Parameters    : schoolId (string = '') - Optional school ID filter
 * Returns       : Promise<Object> - List of school academic assessments
 * Conditions    :
 *   - Condition 1: Appends URI-encoded schoolId query param when non-empty
 *   - Condition 2: Attaches school auth headers and session credentials
 *   - Condition 3: Validates response and errors via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/school/academic-assessment
 * ============================================================================
 */
export async function getAcademicAssessmentsApi(schoolId = '') {
  const query = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : '';
  const response = await fetch(serviceUrl(`/api/school/academic-assessment${query}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getAcademicAssessmentByIdApi
 * Module / Part : Academic Assessment API (api.js)
 * Used In Pages : /schools (AcademicAssessmentEvaluation.jsx)
 * Description   : Fetches full metadata and extracted sessions/questions for a
 *                 specific academic assessment by ID.
 * Parameters    : assessmentId (string|number) - Target assessment identifier
 * Returns       : Promise<Object> - Assessment details & question structure
 * Conditions    :
 *   - Condition 1: Sends GET to /api/school/academic-assessment/:assessmentId
 *   - Condition 2: Attaches school auth headers and credentials: 'include'
 *   - Condition 3: Parses JSON response or throws via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/school/academic-assessment/:id
 * ============================================================================
 */
export async function getAcademicAssessmentByIdApi(assessmentId) {
  const response = await fetch(serviceUrl(`/api/school/academic-assessment/${assessmentId}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getAssessmentStudentsApi
 * Module / Part : Academic Assessment API (api.js)
 * Used In Pages : /schools (AcademicAssessmentEvaluation.jsx)
 * Description   : Fetches student evaluation records and 6-property answer
 *                 sheet grids for an assessment, optionally filtered by status.
 * Parameters    : assessmentId (string|number), status (string = 'All')
 * Returns       : Promise<Object> - Assessment student evaluation records
 * Conditions    :
 *   - Condition 1: Omits status query param when status is empty or 'All'
 *   - Condition 2: URI-encodes status filter and attaches school auth headers
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network GET to /api/school/academic-assessment/:id/students
 * ============================================================================
 */
export async function getAssessmentStudentsApi(assessmentId, status = 'All') {
  const query = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
  const response = await fetch(serviceUrl(`/api/school/academic-assessment/${assessmentId}/students${query}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : evaluateStudentAssessmentApi
 * Module / Part : Academic Assessment API (api.js)
 * Used In Pages : /schools (AcademicAssessmentEvaluation.jsx)
 * Description   : Saves evaluated answer marks and evaluator notes for each
 *                 question in a student's assessment answer sheet grid.
 * Parameters    : assessmentId, { studentId, gridData, evaluatorNotes='' }
 * Returns       : Promise<Object> - Saved student evaluation record
 * Conditions    :
 *   - Condition 1: Maps camelCase params to snake_case backend payload keys
 *   - Condition 2: Defaults evaluatorNotes to '' when omitted
 *   - Condition 3: Validates POST response via parseJsonOrThrow
 * Side Effects  : Network POST to /api/school/academic-assessment/:id/evaluate
 * ============================================================================
 */
export async function evaluateStudentAssessmentApi(assessmentId, { studentId, gridData, evaluatorNotes = '' }) {
  const response = await fetch(serviceUrl(`/api/school/academic-assessment/${assessmentId}/evaluate`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({
      student_id: studentId,
      grid_data: gridData,
      evaluator_notes: evaluatorNotes
    })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : promoteStudentAssessmentApi
 * Module / Part : Academic Assessment API (api.js)
 * Used In Pages : /schools (AcademicAssessmentEvaluation.jsx)
 * Description   : Marks a student as promoted for an assessment and optionally
 *                 advances their enrolled grade level.
 * Parameters    : assessmentId, { studentId, promoteNextGrade=false, nextGrade='', remarks='' }
 * Returns       : Promise<Object> - Updated student promotion record
 * Conditions    :
 *   - Condition 1: Defaults promoteNextGrade=false, nextGrade='', remarks=''
 *   - Condition 2: Maps fields to snake_case JSON keys with school auth headers
 *   - Condition 3: Throws backend validation error via parseJsonOrThrow on failure
 * Side Effects  : Network POST to /api/school/academic-assessment/:id/promote
 * ============================================================================
 */
export async function promoteStudentAssessmentApi(assessmentId, { studentId, promoteNextGrade = false, nextGrade = '', remarks = '' }) {
  const response = await fetch(serviceUrl(`/api/school/academic-assessment/${assessmentId}/promote`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({
      student_id: studentId,
      promote_next_grade: promoteNextGrade,
      next_grade: nextGrade,
      remarks
    })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : debarStudentAssessmentApi
 * Module / Part : Academic Assessment API (api.js)
 * Used In Pages : /schools (AcademicAssessmentEvaluation.jsx)
 * Description   : Debars a student from an academic assessment and records the
 *                 official debarment reason.
 * Parameters    : assessmentId, { studentId, debarReason }
 * Returns       : Promise<Object> - Updated debarred student record
 * Conditions    :
 *   - Condition 1: Maps studentId and debarReason to snake_case JSON payload
 *   - Condition 2: Attaches JSON Content-Type and school auth headers
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network POST to /api/school/academic-assessment/:id/debar
 * ============================================================================
 */
export async function debarStudentAssessmentApi(assessmentId, { studentId, debarReason }) {
  const response = await fetch(serviceUrl(`/api/school/academic-assessment/${assessmentId}/debar`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({
      student_id: studentId,
      debar_reason: debarReason
    })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : batchActionAssessmentApi
 * Module / Part : Academic Assessment API (api.js)
 * Used In Pages : /schools (AcademicAssessmentEvaluation.jsx)
 * Description   : Applies a batch promote or debar action across multiple
 *                 selected students in an academic assessment.
 * Parameters    : assessmentId, { studentIds, action, debarReason='', nextGrade='' }
 * Returns       : Promise<Object> - Batch operation summary response
 * Conditions    :
 *   - Condition 1: Defaults debarReason and nextGrade to empty strings
 *   - Condition 2: Serializes student_ids, action, debar_reason, next_grade JSON
 *   - Condition 3: Parses response or throws error via parseJsonOrThrow
 * Side Effects  : Network POST to /api/school/academic-assessment/:id/batch
 * ============================================================================
 */
export async function batchActionAssessmentApi(assessmentId, { studentIds, action, debarReason = '', nextGrade = '' }) {
  const response = await fetch(serviceUrl(`/api/school/academic-assessment/${assessmentId}/batch`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({
      student_ids: studentIds,
      action,
      debar_reason: debarReason,
      next_grade: nextGrade
    })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : deleteAcademicAssessmentApi
 * Module / Part : Academic Assessment API (api.js)
 * Used In Pages : /schools (AcademicAssessmentEvaluation.jsx)
 * Description   : Deletes an academic assessment and its associated evaluation
 *                 records from assessment-service.
 * Parameters    : assessmentId (string|number) - Assessment ID to delete
 * Returns       : Promise<Object> - Deletion confirmation response
 * Conditions    :
 *   - Condition 1: Sends DELETE to /api/school/academic-assessment/:assessmentId
 *   - Condition 2: Attaches school auth headers and session credentials
 *   - Condition 3: Throws error via parseJsonOrThrow if deletion fails
 * Side Effects  : Network DELETE to /api/school/academic-assessment/:id
 * ============================================================================
 */
export async function deleteAcademicAssessmentApi(assessmentId) {
  const response = await fetch(serviceUrl(`/api/school/academic-assessment/${assessmentId}`), {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

// ============================================================================
// ACADEMIC INTELLIGENCE & 9-LAYER CLAUDE EVALUATION PLATFORM APIs (V2)
// ============================================================================

/**
 * ============================================================================
 * Function      : getAcademicIntelStructureApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Fetches the school's Academic Intelligence organizational
 *                 structure (academic years, classes, and teachers).
 * Parameters    : None
 * Returns       : Promise<Object> - Academic years, classes, and teachers lists
 * Conditions    :
 *   - Condition 1: Sends GET to /api/school/academic-intel/structure
 *   - Condition 2: Routes to assessment-service with school auth headers
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/school/academic-intel/structure
 * ============================================================================
 */
export async function getAcademicIntelStructureApi() {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/structure`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createAcademicYearApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Creates a new academic year entry in the school's Academic
 *                 Intelligence workspace structure.
 * Parameters    : payload (Object) - Academic year details (e.g. year_label)
 * Returns       : Promise<Object> - Created academic year record
 * Conditions    :
 *   - Condition 1: Sends JSON body with Content-Type and school auth headers
 *   - Condition 2: Routes to assessment-service via serviceUrl
 *   - Condition 3: Throws validation errors via parseJsonOrThrow on failure
 * Side Effects  : Network POST request to /api/school/academic-intel/years
 * ============================================================================
 */
export async function createAcademicYearApi(payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/years`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createSchoolClassApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Creates a new class/section entry under the school's
 *                 Academic Intelligence structure.
 * Parameters    : payload (Object) - Class grade, section, and year linkage
 * Returns       : Promise<Object> - Created school class record
 * Conditions    :
 *   - Condition 1: Sends JSON payload with Content-Type and school auth headers
 *   - Condition 2: Includes session credentials via credentials: 'include'
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/school/academic-intel/classes
 * ============================================================================
 */
export async function createSchoolClassApi(payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/classes`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createSchoolTeacherApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Registers a teacher profile and subject specialization in
 *                 the Academic Intelligence workspace.
 * Parameters    : payload (Object) - Teacher name and subject_specialization
 * Returns       : Promise<Object> - Created teacher record
 * Conditions    :
 *   - Condition 1: Serializes payload JSON with Content-Type & auth headers
 *   - Condition 2: Routes to assessment-service via serviceUrl
 *   - Condition 3: Parses JSON result or throws via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/school/academic-intel/teachers
 * ============================================================================
 */
export async function createSchoolTeacherApi(payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/teachers`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : listIntelExaminationsApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Lists all Academic Intelligence examinations configured for
 *                 the authenticated school.
 * Parameters    : None
 * Returns       : Promise<Object> - List of Academic Intelligence examinations
 * Conditions    :
 *   - Condition 1: Sends GET to /api/school/academic-intel/examinations
 *   - Condition 2: Attaches school auth headers and credentials: 'include'
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET to /api/school/academic-intel/examinations
 * ============================================================================
 */
export async function listIntelExaminationsApi() {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createIntelExaminationApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Creates a new Academic Intelligence examination by posting
 *                 multipart FormData (question paper, rubric, metadata).
 * Parameters    : formData (FormData) - Exam configuration and paper files
 * Returns       : Promise<Object> - Created examination and extracted items
 * Conditions    :
 *   - Condition 1: Passes FormData directly without forcing Content-Type header
 *   - Condition 2: Attaches school auth headers and session credentials
 *   - Condition 3: Parses JSON result or throws via parseJsonOrThrow
 * Side Effects  : Network POST upload to /api/school/academic-intel/examinations
 * ============================================================================
 */
export async function createIntelExaminationApi(formData) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations`), {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getIntelExaminationDetailApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Fetches detailed configuration, extracted questions, and
 *                 mappings for a specific Academic Intelligence examination.
 * Parameters    : examId (string|number) - Target examination identifier
 * Returns       : Promise<Object> - Full examination detail payload
 * Conditions    :
 *   - Condition 1: Targets /api/school/academic-intel/examinations/:examId
 *   - Condition 2: Attaches school auth headers and credentials: 'include'
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network GET to .../academic-intel/examinations/:examId
 * ============================================================================
 */
export async function getIntelExaminationDetailApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : verifyIntelExaminationApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Verifies and locks extracted examination questions/rubric
 *                 edits before topic mapping and grid generation.
 * Parameters    : examId (string|number), payload (Object) - Verified exam data
 * Returns       : Promise<Object> - Verification confirmation response
 * Conditions    :
 *   - Condition 1: Sends PUT to .../examinations/:examId/verify with JSON
 *   - Condition 2: Attaches school auth headers and credentials: 'include'
 *   - Condition 3: Throws validation error via parseJsonOrThrow on failure
 * Side Effects  : Network PUT to .../examinations/:examId/verify
 * ============================================================================
 */
export async function verifyIntelExaminationApi(examId, payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/verify`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : mapExaminationTopicsApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Triggers AI topic/syllabus mapping for examination questions,
 *                 optionally uploading a syllabus file via FormData.
 * Parameters    : examId (string|number), syllabusFile (File|null = null)
 * Returns       : Promise<Object> - Generated question-to-topic mappings
 * Conditions    :
 *   - Condition 1: Appends 'syllabus' file to FormData only if syllabusFile set
 *   - Condition 2: Sends school auth headers without overriding Content-Type
 *   - Condition 3: Validates mapping response via parseJsonOrThrow
 * Side Effects  : Network POST to .../examinations/:examId/map-topics
 * ============================================================================
 */
export async function mapExaminationTopicsApi(examId, syllabusFile = null) {
  const fd = new FormData();
  if (syllabusFile) fd.append('syllabus', syllabusFile);
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/map-topics`), {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: fd
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : verifyQuestionTopicMappingsApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Saves teacher-reviewed and edited question-to-topic mappings
 *                 for an Academic Intelligence examination.
 * Parameters    : examId (string|number), mappings (Array<Object>) - Mappings
 * Returns       : Promise<Object> - Verified mappings confirmation
 * Conditions    :
 *   - Condition 1: Wraps mappings array in { mappings } JSON request body
 *   - Condition 2: Sends PUT with JSON Content-Type and school auth headers
 *   - Condition 3: Parses response or throws via parseJsonOrThrow
 * Side Effects  : Network PUT to .../examinations/:examId/mappings
 * ============================================================================
 */
export async function verifyQuestionTopicMappingsApi(examId, mappings) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/mappings`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ mappings })
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : generateStudentGridSheetsApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Generates printable/scannable student answer grid sheets
 *                 for an examination based on class/student filter criteria.
 * Parameters    : examId (string|number), payload (Object) - Filter/selection
 * Returns       : Promise<Object> - Generated grid sheet metadata list
 * Conditions    :
 *   - Condition 1: Sends JSON payload with Content-Type and school auth headers
 *   - Condition 2: Targets .../examinations/:examId/grids/generate endpoint
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network POST to .../examinations/:examId/grids/generate
 * ============================================================================
 */
export async function generateStudentGridSheetsApi(examId, payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/grids/generate`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : listExamGridSheetsApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Lists all generated student answer grid sheets associated
 *                 with an Academic Intelligence examination.
 * Parameters    : examId (string|number) - Target examination identifier
 * Returns       : Promise<Object> - List of generated grid sheet artifacts
 * Conditions    :
 *   - Condition 1: Sends GET to .../examinations/:examId/grids
 *   - Condition 2: Attaches school auth headers and session credentials
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET to .../examinations/:examId/grids
 * ============================================================================
 */
export async function listExamGridSheetsApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/grids`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : downloadGridArtifactApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Downloads a single student answer grid artifact in PDF, PNG,
 *                 or XLSX format and triggers a browser file download.
 * Parameters    : gridId, format (string='pdf'), filename (string='')
 * Returns       : Promise<void> - Triggers browser download or throws on error
 * Conditions    :
 *   - Condition 1: Throws Error('Failed to download grid sheet') if !response.ok
 *   - Condition 2: Defaults filename to `${gridId}.${format}` when omitted
 *   - Condition 3: Creates and revokes temporary ObjectURL on anchor element
 * Side Effects  : Network GET; creates/clicks temporary <a> in document.body
 * ============================================================================
 */
export async function downloadGridArtifactApi(gridId, format = 'pdf', filename = '') {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/grids/${gridId}/download?format=${encodeURIComponent(format)}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  if (!response.ok) throw new Error('Failed to download grid sheet');
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `${gridId}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * ============================================================================
 * Function      : downloadBulkGridsZipApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Downloads a ZIP archive containing all generated student grid
 *                 sheets for an exam in the requested file format.
 * Parameters    : examId (string|number), format (string = 'pdf')
 * Returns       : Promise<void> - Triggers ZIP download or throws on failure
 * Conditions    :
 *   - Condition 1: URI-encodes format query parameter (default 'pdf')
 *   - Condition 2: Throws Error('Failed to download bulk grid ZIP') if !ok
 *   - Condition 3: Downloads `Student_Grids_${examId}_${format}.zip` & revokes URL
 * Side Effects  : Network GET; creates/clicks temporary <a> in document.body
 * ============================================================================
 */
export async function downloadBulkGridsZipApi(examId, format = 'pdf') {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/grids/bulk-zip?format=${encodeURIComponent(format)}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  if (!response.ok) throw new Error('Failed to download bulk grid ZIP');
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Student_Grids_${examId}_${format}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * ============================================================================
 * Function      : bulkUploadEvaluationsApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Uploads scanned student answer sheets or bulk evaluation
 *                 files via FormData for automated OMR/AI extraction.
 * Parameters    : examId (string|number), formData (FormData) - Uploaded sheets
 * Returns       : Promise<Object> - Bulk upload & extraction status payload
 * Conditions    :
 *   - Condition 1: Passes FormData directly without manual Content-Type header
 *   - Condition 2: Attaches school auth headers and credentials: 'include'
 *   - Condition 3: Validates upload response via parseJsonOrThrow
 * Side Effects  : Network POST upload to .../examinations/:examId/uploads/bulk
 * ============================================================================
 */
export async function bulkUploadEvaluationsApi(examId, formData) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/uploads/bulk`), {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : listExamEvaluationsApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Retrieves all scanned answer sheets and extracted student
 *                 evaluations for an Academic Intelligence examination.
 * Parameters    : examId (string|number) - Target examination identifier
 * Returns       : Promise<Object> - Evaluations and answer_sheets payload
 * Conditions    :
 *   - Condition 1: Sends GET to .../examinations/:examId/evaluations
 *   - Condition 2: Attaches school auth headers and session credentials
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET to .../examinations/:examId/evaluations
 * ============================================================================
 */
export async function listExamEvaluationsApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/evaluations`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : manualCorrectEvaluationApi
 * Module / Part : Academic Intelligence V2 API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Submits manual teacher corrections to an OCR/AI-extracted
 *                 student evaluation record.
 * Parameters    : evalId (string|number), payload (Object) - Corrected marks/rows
 * Returns       : Promise<Object> - Updated evaluation record
 * Conditions    :
 *   - Condition 1: Sends PUT to .../evaluations/:evalId/correct with JSON body
 *   - Condition 2: Attaches school auth headers and credentials: 'include'
 *   - Condition 3: Throws validation error via parseJsonOrThrow on failure
 * Side Effects  : Network PUT to .../evaluations/:evalId/correct
 * ============================================================================
 */
export async function manualCorrectEvaluationApi(evalId, payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/evaluations/${evalId}/correct`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : startAnalysisBatchApi
 * Module / Part : Academic Intelligence 9-Layer Analysis API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Starts the asynchronous 9-layer Claude AI academic analysis
 *                 batch job for an examination's evaluated student sheets.
 * Parameters    : examId (string|number) - Target examination identifier
 * Returns       : Promise<Object> - Created batch job ID and initial status
 * Conditions    :
 *   - Condition 1: Sends POST to .../examinations/:examId/analyze
 *   - Condition 2: Attaches JSON Content-Type and school auth headers
 *   - Condition 3: Validates batch launch via parseJsonOrThrow
 * Side Effects  : Network POST to .../examinations/:examId/analyze
 * ============================================================================
 */
export async function startAnalysisBatchApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/analyze`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getBatchStatusApi
 * Module / Part : Academic Intelligence 9-Layer Analysis API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Polls the live progress, counts, and status of a running
 *                 9-layer analysis batch job.
 * Parameters    : batchId (string|number) - Active analysis batch ID
 * Returns       : Promise<Object> - Current batch state and progress metrics
 * Conditions    :
 *   - Condition 1: Sends GET to /api/school/academic-intel/batches/:batchId
 *   - Condition 2: Attaches school auth headers and session credentials
 *   - Condition 3: Parses JSON status or throws via parseJsonOrThrow
 * Side Effects  : Network GET request to .../academic-intel/batches/:batchId
 * ============================================================================
 */
export async function getBatchStatusApi(batchId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/batches/${batchId}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : controlBatchApi
 * Module / Part : Academic Intelligence 9-Layer Analysis API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Issues a lifecycle control command (e.g. pause, resume,
 *                 cancel) to an active Academic Intelligence analysis batch.
 * Parameters    : batchId (string|number), action (string) - Control action
 * Returns       : Promise<Object> - Updated batch status response
 * Conditions    :
 *   - Condition 1: Interpolates batchId and action into .../batches/:id/:action
 *   - Condition 2: Sends POST with JSON Content-Type and school auth headers
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network POST to .../academic-intel/batches/:batchId/:action
 * ============================================================================
 */
export async function controlBatchApi(batchId, action) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/batches/${batchId}/${action}`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getStudentAnalysisReportApi
 * Module / Part : Academic Intelligence Reports API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Fetches the individualized 9-layer AI diagnostic report for
 *                 a single student in an examination.
 * Parameters    : examId (string|number), studentUuid (string) - Identifiers
 * Returns       : Promise<Object> - Student diagnostic analysis report
 * Conditions    :
 *   - Condition 1: Targets .../examinations/:examId/reports/student/:studentUuid
 *   - Condition 2: Attaches school auth headers and credentials: 'include'
 *   - Condition 3: Validates report availability via parseJsonOrThrow
 * Side Effects  : Network GET to .../reports/student/:studentUuid
 * ============================================================================
 */
export async function getStudentAnalysisReportApi(examId, studentUuid) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/reports/student/${studentUuid}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getTeacherAnalysisReportApi
 * Module / Part : Academic Intelligence Reports API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Fetches the teacher-level pedagogical insights and topic
 *                 mastery report for an examination.
 * Parameters    : examId (string|number) - Target examination identifier
 * Returns       : Promise<Object> - Teacher analysis report payload
 * Conditions    :
 *   - Condition 1: Sends GET to .../examinations/:examId/reports/teacher
 *   - Condition 2: Attaches school auth headers and credentials: 'include'
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET to .../examinations/:examId/reports/teacher
 * ============================================================================
 */
export async function getTeacherAnalysisReportApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/reports/teacher`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getPrincipalAnalysisReportApi
 * Module / Part : Academic Intelligence Reports API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Fetches the executive principal-level summary report for an
 *                 Academic Intelligence examination.
 * Parameters    : examId (string|number) - Target examination identifier
 * Returns       : Promise<Object> - Principal executive analysis report
 * Conditions    :
 *   - Condition 1: Sends GET to .../examinations/:examId/reports/principal
 *   - Condition 2: Attaches school auth headers and session credentials
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network GET to .../examinations/:examId/reports/principal
 * ============================================================================
 */
export async function getPrincipalAnalysisReportApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/reports/principal`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getClassAnalysisReportApi
 * Module / Part : Academic Intelligence Reports API (api.js)
 * Used In Pages : /schools (AcademicIntelligenceWorkspace.jsx)
 * Description   : Fetches the class-wide cohort performance and gap analysis
 *                 report for an Academic Intelligence examination.
 * Parameters    : examId (string|number) - Target examination identifier
 * Returns       : Promise<Object> - Class cohort analysis report payload
 * Conditions    :
 *   - Condition 1: Sends GET to .../examinations/:examId/reports/class
 *   - Condition 2: Attaches school auth headers and credentials: 'include'
 *   - Condition 3: Parses JSON report or throws via parseJsonOrThrow
 * Side Effects  : Network GET to .../examinations/:examId/reports/class
 * ============================================================================
 */
export async function getClassAnalysisReportApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/reports/class`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getStudentAcademicReportsApi
 * Module / Part : Student Academic Reports API (api.js)
 * Used In Pages : /dashboard (Dashboard.jsx)
 * Description   : Retrieves published Academic Intelligence diagnostic reports
 *                 for the currently authenticated student.
 * Parameters    : None
 * Returns       : Promise<Object> - Student's personal academic reports list
 * Conditions    :
 *   - Condition 1: Sends GET to /api/student/academic-reports via assessment-service
 *   - Condition 2: Attaches student auth headers and credentials: 'include'
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/student/academic-reports
 * ============================================================================
 */
export async function getStudentAcademicReportsApi() {
  const response = await fetch(serviceUrl(`/api/student/academic-reports`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

// ============================================================================
// ADMIN STUDY MATERIALS UPLOAD & SCHOOL SECURE PDF READER APIs
// ============================================================================

/**
 * ============================================================================
 * Function      : uploadAdminStudyMaterialApi
 * Module / Part : Admin Study Materials API (api.js)
 * Used In Pages : /admin, /technik-portal (AdminStudyMaterialsManager.jsx)
 * Description   : Uploads a protected PDF study material and metadata from
 *                 the Technik Admin Portal via multipart FormData.
 * Parameters    : formData (FormData) - PDF file, class, subject, and metadata
 * Returns       : Promise<Object> - Uploaded study material record
 * Conditions    :
 *   - Condition 1: Passes FormData directly without overriding Content-Type
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Validates upload response and errors via parseJsonOrThrow
 * Side Effects  : Network POST upload to /api/admin/study-materials
 * ============================================================================
 */
export async function uploadAdminStudyMaterialApi(formData) {
  const response = await fetch(serviceUrl(`/api/admin/study-materials`), {
    method: 'POST',
    headers: getAuthHeaders({}, true),
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getAdminStudyMaterialsApi
 * Module / Part : Admin Study Materials API (api.js)
 * Used In Pages : /admin, /technik-portal (AdminStudyMaterialsManager.jsx)
 * Description   : Fetches all uploaded study materials for admin management,
 *                 filtered by class, subject, status, and search text.
 * Parameters    : { className='', subjectName='', status='', search='' }
 * Returns       : Promise<Object> - Filtered list of admin study materials
 * Conditions    :
 *   - Condition 1: Omits className, subjectName, and status params when 'All'
 *   - Condition 2: Maps parameters to snake_case query keys via URLSearchParams
 *   - Condition 3: Attaches admin auth headers (forAdmin=true) & parses JSON
 * Side Effects  : Network GET request to /api/admin/study-materials
 * ============================================================================
 */
export async function getAdminStudyMaterialsApi({ className = '', subjectName = '', status = '', search = '' } = {}) {
  const params = new URLSearchParams();
  if (className && className !== 'All') params.append('class_name', className);
  if (subjectName && subjectName !== 'All') params.append('subject_name', subjectName);
  if (status && status !== 'All') params.append('status', status);
  if (search) params.append('search', search);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(serviceUrl(`/api/admin/study-materials${qs}`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : updateAdminStudyMaterialApi
 * Module / Part : Admin Study Materials API (api.js)
 * Used In Pages : /admin, /technik-portal (AdminStudyMaterialsManager.jsx)
 * Description   : Updates title, version, description, publish status, and/or
 *                 optional replacement PDF file of an existing study material
 *                 record from the Technik Admin Portal (subject stays locked).
 * Parameters    : id (string|number), payload (FormData | Object) - Updated fields
 * Returns       : Promise<Object> - Updated study material response object
 * Conditions    :
 *   - Condition 1: Detects payload instanceof FormData to send multipart without overriding Content-Type
 *   - Condition 2: Otherwise serializes JSON with Content-Type application/json for quick status toggles
 *   - Condition 3: Uses admin auth headers (forAdmin=true), credentials: 'include', and parseJsonOrThrow
 * Side Effects  : Network PUT request to /api/admin/study-materials/:id
 * ============================================================================
 */
export async function updateAdminStudyMaterialApi(id, payload) {
  const isFormData = typeof FormData !== 'undefined' && payload instanceof FormData;
  const response = await fetch(serviceUrl(`/api/admin/study-materials/${id}`), {
    method: 'PUT',
    headers: getAuthHeaders(isFormData ? {} : { 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: isFormData ? payload : JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : deleteAdminStudyMaterialApi
 * Module / Part : Admin Study Materials API (api.js)
 * Used In Pages : /admin, /technik-portal (AdminStudyMaterialsManager.jsx)
 * Description   : Deletes a study material entry and its protected document
 *                 reference by ID from the admin portal.
 * Parameters    : id (string|number) - Study material identifier to delete
 * Returns       : Promise<Object> - Deletion confirmation payload
 * Conditions    :
 *   - Condition 1: Sends DELETE to /api/admin/study-materials/:id
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) & credentials
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network DELETE request to /api/admin/study-materials/:id
 * ============================================================================
 */
export async function deleteAdminStudyMaterialApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/study-materials/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getSchoolStudyMaterialsApi
 * Module / Part : School Study Materials API (api.js)
 * Used In Pages : /schools (SchoolStudyMaterials.jsx)
 * Description   : Retrieves published study materials available to schools,
 *                 filtered optionally by class, subject, and search term.
 * Parameters    : { className='', subjectName='', search='' } - Filter options
 * Returns       : Promise<Object> - Accessible school study materials list
 * Conditions    :
 *   - Condition 1: Excludes className and subjectName params when set to 'All'
 *   - Condition 2: Appends search param when non-empty and attaches school auth
 *   - Condition 3: Validates response status and body via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/school/study-materials
 * ============================================================================
 */
export async function getSchoolStudyMaterialsApi({ className = '', subjectName = '', search = '' } = {}) {
  const params = new URLSearchParams();
  if (className && className !== 'All') params.append('class_name', className);
  if (subjectName && subjectName !== 'All') params.append('subject_name', subjectName);
  if (search) params.append('search', search);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(serviceUrl(`/api/school/study-materials${qs}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getAuthenticatedAdminIdentity
 * Module / Part : Admin JWT Identity Helper (api.js)
 * Used In Pages : /admin, /technik-portal (AdminStudyMaterialsManager.jsx)
 * Description   : Decodes the stored admin JWT payload in sessionStorage to
 *                 extract the signed-in admin's email or userId for display.
 * Parameters    : None
 * Returns       : string - Decoded admin email/userId, or '' if unavailable
 * Conditions    :
 *   - Condition 1: Returns '' immediately if admin token missing or malformed
 *   - Condition 2: Converts base64url JWT segment to padded base64 for atob()
 *   - Condition 3: Wraps decoding and JSON.parse in try/catch returning ''
 * Side Effects  : Reads 'technik_admin_access_token' from sessionStorage
 * ============================================================================
 */
export function getAuthenticatedAdminIdentity() {
  try {
    const tok = sessionStorage.getItem('technik_admin_access_token');
    if (!tok) return '';
    const parts = tok.split('.');
    if (parts.length < 2) return '';
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonStr = atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '='));
    const payload = JSON.parse(jsonStr);
    return payload?.email || payload?.userId || '';
  } catch {
    return '';
  }
}

/**
 * ============================================================================
 * Function      : requestDocumentViewTokenApi
 * Module / Part : Secure PDF Reader API (api.js)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx)
 * Description   : Requests a short-lived, single-document view token for
 *                 streaming a protected PDF inside SecurePdfViewer.
 * Parameters    : id (string|number), options ({ signal, forAdmin=false })
 * Returns       : Promise<Object> - Short-lived view token payload
 * Conditions    :
 *   - Condition 1: URI-encodes document id and passes AbortSignal when provided
 *   - Condition 2: Uses cache: 'no-store' and selects school or admin auth
 *   - Condition 3: Validates response status and token via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/documents/:id/view-token
 * ============================================================================
 */
export async function requestDocumentViewTokenApi(id, options = {}) {
  const { signal, forAdmin = false } = options || {};
  const response = await fetch(serviceUrl(`/api/documents/${encodeURIComponent(id)}/view-token`), {
    method: 'POST',
    headers: getAuthHeaders({}, forAdmin),
    credentials: 'include',
    cache: 'no-store',
    signal
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : fetchProtectedStudyMaterialBytesApi
 * Module / Part : Secure PDF Streaming API (api.js)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx)
 * Description   : Obtains a short-lived view token (if not prefetched) and
 *                 streams protected PDF bytes with live progress callbacks.
 * Parameters    : id, options ({ signal, onProgress, forAdmin, preFetchedToken })
 * Returns       : Promise<{ buffer: Uint8Array|ArrayBuffer, watermarkHeader: string }>
 * Conditions    :
 *   - Condition 1: Throws if viewToken cannot be obtained or response is !ok
 *   - Condition 2: Streams chunks via ReadableStream reader when onProgress set
 *   - Condition 3: Falls back to arrayBuffer() when stream reader/callback absent
 * Side Effects  : Network POST (token) and GET (stream) with no-store cache
 * ============================================================================
 */
export async function fetchProtectedStudyMaterialBytesApi(id, options = {}) {
  const { signal, onProgress, forAdmin = false, preFetchedToken = '' } = options || {};

  let viewToken = preFetchedToken;
  if (!viewToken) {
    const tokenRes = await requestDocumentViewTokenApi(id, { signal, forAdmin });
    viewToken = tokenRes?.token || '';
  }
  if (!viewToken) {
    throw new Error('Failed to obtain short-lived PDF view token');
  }

  const response = await fetch(
    serviceUrl(`/api/documents/${encodeURIComponent(id)}/file?t=${encodeURIComponent(viewToken)}`),
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      signal
    }
  );
  if (!response.ok) {
    let errMsg = response.status === 401 || response.status === 403
      ? `Document access denied (${response.status})`
      : 'Failed to stream protected PDF material';
    try {
      const data = await response.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore non-json
    }
    const err = new Error(errMsg);
    err.status = response.status;
    throw err;
  }
  const watermarkHeader = response.headers.get('X-Technik-Watermark') || 'TECHNIK';
  const totalBytes = Number(response.headers.get('Content-Length') || 0);

  if (response.body?.getReader && typeof onProgress === 'function') {
    const reader = response.body.getReader();
    const chunks = [];
    let loaded = 0;
    let lastEmit = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        const now = performance.now();
        if (now - lastEmit >= 60 || (totalBytes > 0 && loaded >= totalBytes)) {
          lastEmit = now;
          const percent = totalBytes > 0 ? Math.min(100, Math.round((loaded / totalBytes) * 100)) : null;
          onProgress({ loaded, total: totalBytes, percent });
        }
      }
    }

    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    onProgress({ loaded, total: totalBytes || loaded, percent: 100 });
    return { buffer: merged, watermarkHeader };
  }

  const buffer = await response.arrayBuffer();
  if (typeof onProgress === 'function') {
    onProgress({ loaded: buffer.byteLength, total: buffer.byteLength, percent: 100 });
  }
  return { buffer, watermarkHeader };
}

// ============================================================================
// QUESTION BANK & 4-TIER DIFFICULTY CLASSIFIER APIs (question-paper-service)
// ============================================================================

/**
 * ============================================================================
 * Function      : classifyQuestionsIntoBankApi
 * Module / Part : Question Bank & Classifier API (api.js)
 * Used In Pages : /schools (question-paper-service Question Bank integration)
 * Description   : Sends raw or extracted questions to question-paper-service
 *                 for automated 4-tier difficulty classification and storage.
 * Parameters    : payload (Object) - Questions batch, subject, and class data
 * Returns       : Promise<Object> - Classified question bank entries response
 * Conditions    :
 *   - Condition 1: Routes to QUESTION_PAPER_API_URL via serviceUrl()
 *   - Condition 2: Sends JSON body with Content-Type and school auth headers
 *   - Condition 3: Validates classification result via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/school/question-bank/classify
 * ============================================================================
 */
export async function classifyQuestionsIntoBankApi(payload) {
  const response = await fetch(serviceUrl('/api/school/question-bank/classify'), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : listQuestionBankApi
 * Module / Part : Question Bank & Classifier API (api.js)
 * Used In Pages : /schools (question-paper-service Question Bank integration)
 * Description   : Lists stored school question bank items filtered by subject,
 *                 class, 4-tier difficulty, status, and search text.
 * Parameters    : { subject='', className='', difficulty='', status='', search='' }
 * Returns       : Promise<Object> - Matching question bank items collection
 * Conditions    :
 *   - Condition 1: Omits subject, className, difficulty, status when set to 'All'
 *   - Condition 2: Maps filter params to snake_case query string via URLSearchParams
 *   - Condition 3: Routes to question-paper-service and parses via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/school/question-bank
 * ============================================================================
 */
export async function listQuestionBankApi({ subject = '', className = '', difficulty = '', status = '', search = '' } = {}) {
  const params = new URLSearchParams();
  if (subject && subject !== 'All') params.append('subject', subject);
  if (className && className !== 'All') params.append('class_name', className);
  if (difficulty && difficulty !== 'All') params.append('difficulty', difficulty);
  if (status && status !== 'All') params.append('status', status);
  if (search) params.append('search', search);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(serviceUrl(`/api/school/question-bank${qs}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createQuestionBankItemApi
 * Module / Part : Question Bank & Classifier API (api.js)
 * Used In Pages : /schools (question-paper-service Question Bank integration)
 * Description   : Manually creates a single question bank item in
 *                 question-paper-service for the authenticated school.
 * Parameters    : payload (Object) - Question text, options, marks, difficulty
 * Returns       : Promise<Object> - Created question bank item record
 * Conditions    :
 *   - Condition 1: Routes to QUESTION_PAPER_API_URL via serviceUrl()
 *   - Condition 2: Sends JSON body with Content-Type and school auth headers
 *   - Condition 3: Validates response and errors via parseJsonOrThrow
 * Side Effects  : Network POST request to /api/school/question-bank
 * ============================================================================
 */
export async function createQuestionBankItemApi(payload) {
  const response = await fetch(serviceUrl('/api/school/question-bank'), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : updateQuestionBankOverrideApi
 * Module / Part : Question Bank & Classifier API (api.js)
 * Used In Pages : /schools (question-paper-service Question Bank integration)
 * Description   : Updates a question bank item's manual difficulty override,
 *                 status, or text fields by its ID.
 * Parameters    : id (string|number), payload (Object) - Override & edit fields
 * Returns       : Promise<Object> - Updated question bank record
 * Conditions    :
 *   - Condition 1: Sends PUT to /api/school/question-bank/:id via serviceUrl
 *   - Condition 2: Attaches JSON Content-Type and school auth headers
 *   - Condition 3: Throws backend validation error via parseJsonOrThrow
 * Side Effects  : Network PUT request to /api/school/question-bank/:id
 * ============================================================================
 */
export async function updateQuestionBankOverrideApi(id, payload) {
  const response = await fetch(serviceUrl(`/api/school/question-bank/${id}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : deleteQuestionBankItemApi
 * Module / Part : Question Bank & Classifier API (api.js)
 * Used In Pages : /schools (question-paper-service Question Bank integration)
 * Description   : Deletes a question bank entry by ID from
 *                 question-paper-service.
 * Parameters    : id (string|number) - Question bank item identifier
 * Returns       : Promise<Object> - Deletion confirmation payload
 * Conditions    :
 *   - Condition 1: Sends DELETE to /api/school/question-bank/:id via serviceUrl
 *   - Condition 2: Attaches school auth headers and credentials: 'include'
 *   - Condition 3: Validates HTTP response via parseJsonOrThrow
 * Side Effects  : Network DELETE request to /api/school/question-bank/:id
 * ============================================================================
 */
export async function deleteQuestionBankItemApi(id) {
  const response = await fetch(serviceUrl(`/api/school/question-bank/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

// ============================================================================
// SCHOOL ACCESS MANAGEMENT (Technik Portal) & SCHOOL COORDINATORS (School Portal)
// ============================================================================

/**
 * ============================================================================
 * Function      : getAdminSchoolsApi
 * Module / Part : Admin School Access Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Fetches all non-deleted registered schools along with their
 *                 Olympiad Registration and Pride Award module access flags.
 * Parameters    : None
 * Returns       : Promise<Object> - Response with { success, total, schools }
 * Conditions    :
 *   - Condition 1: Uses getAuthHeaders({}, true) so Technik Admin JWT is sent
 *   - Condition 2: Includes credentials for CSRF/session cookies
 *   - Condition 3: Parses JSON and throws structured errors via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/admin/schools
 * ============================================================================
 */
export async function getAdminSchoolsApi() {
  const response = await fetch(serviceUrl('/api/admin/schools'), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : updateAdminSchoolAccessApi
 * Module / Part : Admin School Access Management API (api.js)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Grants or revokes Olympiad Registration and/or Pride Award
 *                 Nomination permissions for a specific registered school.
 * Parameters    : id (string), payload ({ olympiadAccess?: boolean, prideAwardAccess?: boolean })
 * Returns       : Promise<Object> - Updated access flags for the school
 * Conditions    :
 *   - Condition 1: Sends PATCH to /api/admin/schools/:id/access with JSON body
 *   - Condition 2: Attaches admin auth headers (forAdmin=true) and X-CSRF-Token
 *   - Condition 3: Validates response via parseJsonOrThrow
 * Side Effects  : Network PATCH request updating "SchoolDetails" access columns
 * ============================================================================
 */
export async function updateAdminSchoolAccessApi(id, payload) {
  const response = await fetch(serviceUrl(`/api/admin/schools/${encodeURIComponent(id)}/access`), {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getSchoolCoordinatorsApi
 * Module / Part : School Coordinators API (api.js)
 * Used In Pages : /schools (ManageCoordinators.jsx, Schools.jsx)
 * Description   : Retrieves all active coordinators and principal contacts
 *                 registered under the authenticated school tenant.
 * Parameters    : None
 * Returns       : Promise<Object> - Response containing { success, total, coordinators }
 * Conditions    :
 *   - Condition 1: Uses school auth headers via getAuthHeaders() (forAdmin=false)
 *   - Condition 2: Includes session credentials on cross-origin requests
 *   - Condition 3: Throws readable API error via parseJsonOrThrow if unauthorized/failed
 * Side Effects  : Network GET request to /api/school/coordinators
 * ============================================================================
 */
export async function getSchoolCoordinatorsApi() {
  const response = await fetch(serviceUrl('/api/school/coordinators'), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : createSchoolCoordinatorApi
 * Module / Part : School Coordinators API (api.js)
 * Used In Pages : /schools (ManageCoordinators.jsx)
 * Description   : Creates a new coordinator contact for the authenticated school.
 * Parameters    : payload ({ principalName, coordinatorName, coordinatorDesignation, coordinatorMobile, coordinatorEmail })
 * Returns       : Promise<Object> - Response containing the created coordinator
 * Conditions    :
 *   - Condition 1: Sends JSON POST to /api/school/coordinators with CSRF + JWT
 *   - Condition 2: Validates server response with parseJsonOrThrow
 *   - Condition 3: Uses school token (forAdmin=false) for strict tenant scoping
 * Side Effects  : Network POST request inserting row into CoordinatorDetails
 * ============================================================================
 */
export async function createSchoolCoordinatorApi(payload) {
  const response = await fetch(serviceUrl('/api/school/coordinators'), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : updateSchoolCoordinatorApi
 * Module / Part : School Coordinators API (api.js)
 * Used In Pages : /schools (ManageCoordinators.jsx)
 * Description   : Updates an existing coordinator contact under the logged-in school.
 * Parameters    : id (string), payload ({ principalName, coordinatorName, coordinatorDesignation, coordinatorMobile, coordinatorEmail })
 * Returns       : Promise<Object> - Update confirmation payload
 * Conditions    :
 *   - Condition 1: Encodes id into /api/school/coordinators/:id PUT request
 *   - Condition 2: Includes JSON Content-Type and school Bearer/CSRF headers
 *   - Condition 3: Raises backend errors cleanly via parseJsonOrThrow
 * Side Effects  : Network PUT request updating CoordinatorDetails
 * ============================================================================
 */
export async function updateSchoolCoordinatorApi(id, payload) {
  const response = await fetch(serviceUrl(`/api/school/coordinators/${encodeURIComponent(id)}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : deleteSchoolCoordinatorApi
 * Module / Part : School Coordinators API (api.js)
 * Used In Pages : /schools (ManageCoordinators.jsx)
 * Description   : Soft-deletes a coordinator record belonging to the logged-in school.
 * Parameters    : id (string) - Coordinator record ID
 * Returns       : Promise<Object> - Deletion confirmation payload
 * Conditions    :
 *   - Condition 1: Sends DELETE to /api/school/coordinators/:id with school auth headers
 *   - Condition 2: Attaches CSRF header and session credentials
 *   - Condition 3: Validates response via parseJsonOrThrow
 * Side Effects  : Network DELETE request marking CoordinatorDetails deleted=true
 * ============================================================================
 */
export async function deleteSchoolCoordinatorApi(id) {
  const response = await fetch(serviceUrl(`/api/school/coordinators/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : bulkUploadHandlingTeachersExcelApi
 * Module / Part : School Coordinators API (api.js)
 * Used In Pages : /schools (ManageCoordinators.jsx -> Bulk Import Teachers Modal)
 * Description   : Sends a selected Excel (.xlsx/.xlsm) or CSV file containing Handling
 *                 Teachers either in pre-upload validation mode (?validateOnly=true) or
 *                 to bulk-create teachers tagged to the authenticated school tenant.
 * Parameters    : file (File) - Spreadsheet file; options ({ validateOnly = false })
 * Returns       : Promise<Object> - Validation preview ({ valid, teachers }) or bulk import counts
 * Conditions    :
 *   - Condition 1: Wraps file in multipart FormData under key 'file'
 *   - Condition 2: Appends ?validateOnly=true when options.validateOnly is truthy so zero rows are committed during pre-check
 *   - Condition 3: Relies on parseJsonOrThrow to propagate combined multi-row error arrays via err.errors
 * Side Effects  : Network POST request to /api/school/coordinators/bulk-excel
 * ============================================================================
 */
export async function bulkUploadHandlingTeachersExcelApi(file, { validateOnly = false } = {}) {
  const formData = new FormData();
  formData.append('file', file);
  if (validateOnly) {
    formData.append('validateOnly', 'true');
  }
  const q = validateOnly ? '?validateOnly=true' : '';
  const response = await fetch(serviceUrl(`/api/school/coordinators/bulk-excel${q}`), {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getSchoolExcelUploadsApi
 * Module / Part : School Bulk Excel Audit History API (api.js)
 * Used In Pages : /schools (StudentManager.jsx & ManageCoordinators.jsx)
 * Description   : Retrieves historical bulk Excel/CSV upload metadata (filename,
 *                 size, uploader name/email/role, upload timestamp, and row counts)
 *                 for the authenticated school, filtered optionally by upload type.
 * Parameters    : uploadType (string, optional) - 'STUDENTS' | 'HANDLING_TEACHERS' | ''
 * Returns       : Promise<Object> - { success, total, uploads }
 * Conditions    :
 *   - Condition 1: Appends ?type=... when uploadType is non-empty
 *   - Condition 2: Routes through CORE_API_URL with authenticated JWT headers
 *   - Condition 3: Parses JSON response cleanly via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/school/excel-uploads
 * ============================================================================
 */
export async function getSchoolExcelUploadsApi(uploadType = '') {
  const q = uploadType ? `?type=${encodeURIComponent(uploadType)}` : '';
  const response = await fetch(serviceUrl(`/api/school/excel-uploads${q}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : changeCoordinatorPasswordApi
 * Module / Part : School Coordinators Auth API (api.js)
 * Used In Pages : /login, /school-login (Login.jsx) and /schools (Schools.jsx)
 * Description   : Verifies the coordinator's or handling teacher's current temporary
 *                 password and sets a permanent personal password, clearing the
 *                 first-login mustChangePassword flag in PostgreSQL.
 * Parameters    : payload ({ currentPassword, newPassword, confirmPassword })
 * Returns       : Promise<Object> - { success, message, mustChangePassword: false }
 * Conditions    :
 *   - Condition 1: Sends JSON POST to /api/school/coordinator/change-password with JWT + CSRF
 *   - Condition 2: Validates response via parseJsonOrThrow
 *   - Condition 3: Requires active authenticated school coordinator/teacher session
 * Side Effects  : Updates password hash and clears mustChangePassword in CoordinatorDetails
 * ============================================================================
 */
export async function changeCoordinatorPasswordApi(payload) {
  const response = await fetch(serviceUrl('/api/school/coordinator/change-password'), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : getSchoolAssessmentAnalyticsApi
 * Module / Part : School Dashboard Analytics API (api.js)
 * Used In Pages : /schools (SchoolDashboard.jsx)
 * Description   : Retrieves year-filtered assessment test conduct summaries and
 *                 min/avg/max student marks range distributions across V1 and V2
 *                 assessments for the authenticated school.
 * Parameters    : year (string|number, optional) - 4-digit year filter or 'All'
 * Returns       : Promise<Object> - { success, year, available_years, tests }
 * Conditions    :
 *   - Condition 1: Appends ?year=... query parameter when a year string is passed
 *   - Condition 2: Routes through ASSESSMENT_API_URL via serviceUrl('/api/school/academic-intel/dashboard-analytics')
 *   - Condition 3: Attaches school JWT headers and session credentials via parseJsonOrThrow
 * Side Effects  : Network GET request to /api/school/academic-intel/dashboard-analytics
 * ============================================================================
 */
export async function getSchoolAssessmentAnalyticsApi(year = '') {
  const q = year ? `?year=${encodeURIComponent(year)}` : '';
  const response = await fetch(serviceUrl(`/api/school/academic-intel/dashboard-analytics${q}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * ============================================================================
 * Function      : logoutUserApi
 * Module / Part : Unified Authentication API (api.js)
 * Used In Pages : /schools (Schools.jsx), /admin & /technik-portal (TechnikPortal.jsx), /dashboard (Dashboard.jsx)
 * Description   : Sends a sign-out request to POST /api/auth/logout so server-side
 *                 session flags and HTTP-only JWT/CSRF cookies are invalidated cleanly
 *                 whenever a user logs out from any portal.
 * Parameters    : email (string, optional) - Active user/school email for SessionLog auditing
 * Returns       : Promise<Object> - Logout confirmation response from backend
 * Conditions    :
 *   - Condition 1: Includes Content-Type JSON and active auth/CSRF headers via getAuthHeaders
 *   - Condition 2: Passes credentials: 'include' so server clears HTTP-only access_token cookie
 *   - Condition 3: Sends optional { email } payload when provided
 * Side Effects  : Clears backend session state & cookies and records LOGOUT in SessionLog
 * ============================================================================
 */
export async function logoutUserApi(email = '') {
  const response = await fetch(serviceUrl('/api/auth/logout'), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(email ? { email } : {})
  });
  return parseJsonOrThrow(response);
}

// ============================================================================
// ADMIN CURRICULUM, QUESTION BANK & SCHOOL 3-CATEGORY WORKFLOW APIs
// ============================================================================

/** Upload Book, Concept Summary, PYQ, or Book-Back source material (Admin) */
export async function uploadCurriculumMaterialApi(formData) {
  const headers = getAuthHeaders({}, true);
  delete headers['Content-Type'];
  const response = await fetch(serviceUrl('/api/admin/curriculum-materials'), {
    method: 'POST',
    headers,
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

/** Inspect Class/Subject/Topic ZIP before saving or overwriting existing records (Admin) */
export async function inspectCurriculumZipApi(formData) {
  const headers = getAuthHeaders({}, true);
  delete headers['Content-Type'];
  const response = await fetch(serviceUrl('/api/admin/curriculum-zip/inspect'), {
    method: 'POST',
    headers,
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

/** Upload curriculum ZIP -> extract to server disk & generate per-topic JSON files on disk (Admin) */
export async function uploadCurriculumZipApi(formData) {
  const headers = getAuthHeaders({}, true);
  delete headers['Content-Type'];
  const response = await fetch(serviceUrl('/api/admin/curriculum-zip/upload'), {
    method: 'POST',
    headers,
    credentials: 'include',
    body: formData
  });
  if (response.status === 409) {
    const conflictPayload = await response.json().catch(() => ({}));
    return { ...conflictPayload, success: false, status: 409, has_conflicts: true };
  }
  return parseJsonOrThrow(response);
}

/** List scraped per-class/subject/topic JSON metadata & server paths (Admin) */
export async function getTopicJsonBundlesApi({ className = '', subjectName = '' } = {}) {
  const params = new URLSearchParams();
  if (className && className !== 'All') params.append('class_name', className);
  if (subjectName && subjectName !== 'All') params.append('subject_name', subjectName);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(serviceUrl(`/api/admin/curriculum-topic-json${qs}`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/** Download a scraped topic JSON file from server disk (Admin) */
export async function downloadTopicJsonBundleApi(id, suggestedName = 'topic-curriculum.json') {
  const response = await fetch(serviceUrl(`/api/admin/curriculum-topic-json/${id}/download`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  if (!response.ok) {
    return parseJsonOrThrow(response);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { success: true };
}

/** List uploaded global curriculum source materials (Admin) */
export async function getCurriculumMaterialsApi({ className = '', subjectName = '', sourceType = '' } = {}) {
  const params = new URLSearchParams();
  if (className && className !== 'All') params.append('class_name', className);
  if (subjectName && subjectName !== 'All') params.append('subject_name', subjectName);
  if (sourceType && sourceType !== 'ALL') params.append('source_type', sourceType);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(serviceUrl(`/api/admin/curriculum-materials${qs}`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/** Delete a curriculum source material (Admin) */
export async function deleteCurriculumMaterialApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/curriculum-materials/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/** Generate categorized P1..P4 + Bloom's questions via Anthropic (Admin) */
export async function adminGenerateQuestionBankApi(payload) {
  const response = await fetch(serviceUrl('/api/admin/question-bank/generate'), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/** List global verified Question Bank items (Admin) */
export async function getAdminQuestionBankApi({ className = '', subjectName = '', topicName = '', romanSectionType = '', priorityCode = '' } = {}) {
  const params = new URLSearchParams();
  if (className && className !== 'All') params.append('class_name', className);
  if (subjectName && subjectName !== 'All') params.append('subject_name', subjectName);
  if (topicName) params.append('topic_name', topicName);
  if (romanSectionType && romanSectionType !== 'All') params.append('roman_section_type', romanSectionType);
  if (priorityCode && priorityCode !== 'ALL') params.append('priority_code', priorityCode);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(serviceUrl(`/api/admin/question-bank${qs}`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/** Retrieve Anthropic token usage & execution duration telemetry logs (Admin) */
export async function getAdminAITelemetryApi() {
  const response = await fetch(serviceUrl('/api/admin/ai-telemetry'), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/** List Admin-prepared topics & P1..P4 counts available to schools */
export async function getWorkflowCurriculumCatalogApi() {
  const response = await fetch(serviceUrl('/api/school/workflow/curriculum-catalog'), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/** List existing school section grid sheets available for template reuse */
export async function listWorkflowGridTemplatesApi() {
  const response = await fetch(serviceUrl('/api/school/workflow/grid-templates'), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/** List school's 3-category exams */
export async function listWorkflowExamsApi() {
  const response = await fetch(serviceUrl('/api/school/workflow/examinations'), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/** Create a new 3-category exam workflow */
export async function createWorkflowExamApi(payload) {
  const response = await fetch(serviceUrl('/api/school/workflow/examinations'), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/** Select random non-duplicate questions from Admin DB question_bank & build Paper + Answer Key */
export async function generateWorkflowPaperApi(examId, payload) {
  const response = await fetch(serviceUrl(`/api/school/workflow/examinations/${examId}/generate-paper`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/** Upload an existing school Question Paper (Category 2(ii)) */
export async function uploadWorkflowPaperApi(examId, formData) {
  const headers = getAuthHeaders({}, false);
  delete headers['Content-Type'];
  const response = await fetch(serviceUrl(`/api/school/workflow/examinations/${examId}/upload-paper`), {
    method: 'POST',
    headers,
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

/** Create new (Anthropic) or Reuse existing Section Grid Sheets per section */
export async function generateOrReuseWorkflowGridsApi(examId, payload) {
  const response = await fetch(serviceUrl(`/api/school/workflow/examinations/${examId}/grids`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/** Upload filled Section Grid image (Category 2(i) & 2(ii)) */
export async function uploadFilledWorkflowGridApi(examId, formData) {
  const headers = getAuthHeaders({}, false);
  delete headers['Content-Type'];
  const response = await fetch(serviceUrl(`/api/school/workflow/examinations/${examId}/upload-filled-grid`), {
    method: 'POST',
    headers,
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

/** Upload & AI-evaluate handwritten student answer sheets (Category 3) */
export async function evaluateWorkflowAnswerSheetsApi(examId, formData) {
  const headers = getAuthHeaders({}, false);
  delete headers['Content-Type'];
  const response = await fetch(serviceUrl(`/api/school/workflow/examinations/${examId}/evaluate-sheets`), {
    method: 'POST',
    headers,
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

/** Fetch complete exam results, grids, per-student tokens/time, feedback & upload logs */
export async function getWorkflowExamResultsApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/workflow/examinations/${examId}/results`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/** Submit human verification/correction for <70% readability flagged evaluations */
export async function humanCorrectWorkflowEvalApi(evalId, payload) {
  const response = await fetch(serviceUrl(`/api/school/workflow/evaluations/${evalId}/human-correct`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

/** Authenticated binary download helper for Question Paper PDFs & Section Grid PDF/PNGs */
export async function downloadWorkflowBlobApi(relativePath, fallbackFilename = 'download.pdf') {
  const response = await fetch(serviceUrl(relativePath), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  if (!response.ok) {
    throw new Error('Failed to download file');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}


