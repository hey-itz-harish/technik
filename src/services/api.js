// Determine API Base URL dynamically with fallback for production
const isLocalhost = typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const defaultBaseUrl = isLocalhost
  ? 'http://localhost:8080'
  : 'https://technik-server.onrender.com';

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
 * Resolves any API path to the exact configured backend microservice URL.
 */
export function serviceUrl(path) {
  if (
    path.startsWith('/api/school/academic-assessment') ||
    path.startsWith('/api/school/academic-intel') ||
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
    path.startsWith('/api/school/paper-generator')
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
 * Retrieves the CSRF token from sessionStorage (set during OTP verification),
 * document.cookie, or cached memory.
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
 * Parses a fetch Response as JSON and throws a readable Error if the
 * request failed, so callers can surface it directly to the user.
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
    throw new Error(message);
  }

  return data;
}

/**
 * Register a school by sending POST request to /api/school/register.
 *
 * @param {Object} payload Registration payload
 * @returns {Promise<Object>} API Response object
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
 * Register a student by sending POST request to /api/student/register.
 * Supports both School Connected mode (with schoolCode / schoolId) and Independent mode.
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
 * Verify a school code or school ID for student connection.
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
 * Activates a school account using the token from the activation email.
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
 * Checks whether an account is activated via backend API.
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
 * Asks the backend to resend a fresh activation email (frontend "Resend" button).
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
 * Builds the <img> src for the MFA setup QR code (a plain GET with query
 * params — no fetch/blob handling needed).
 */
export function getMfaSetupQrSrc(email, actToken, type = 'school') {
  const params = new URLSearchParams({ email, actToken, type });
  return serviceUrl(`/api/auth/mfa/setup?${params.toString()}`);
}

/**
 * Confirms the code entered from the authenticator app during MFA setup.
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
 * Logs a school in with email/password. On success, no session is created
 * yet — a verification code has been emailed, and the caller must proceed
 * to code verification.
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
 * Logs a student in with email/rollNo and password. On success, a verification
 * code has been emailed and the student proceeds to code verification.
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
 * Checks whether Microsoft Authenticator has already been set up for an
 * account, so the Code Verification screen knows which options to offer.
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
 * Helper to build auth headers with both Bearer JWT access token and X-CSRF-Token.
 */
export function getAuthHeaders(customHeaders = {}, forAdmin = false) {
  const headers = { ...customHeaders };
  const csrfToken = getCsrfToken();
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const adminToken = sessionStorage.getItem('technik_admin_access_token');
  const schoolToken = sessionStorage.getItem('technik_access_token');
  const accessToken = forAdmin ? (adminToken || schoolToken) : (schoolToken || adminToken);
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }
  return headers;
}

/**
 * Completes login by verifying the code (mail OTP or MS Authenticator TOTP).
 * On success the backend sets the session (JWT + CSRF) cookies and returns csrfToken & token.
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
 * Gets currently authenticated school profile via the dedicated GET /api/school/details endpoint.
 * Accepts optional schoolId, or reads from sessionStorage.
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
 * Fetches enrolled students list from StudentDetails with optional filters.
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
 * Creates a single student record under the school.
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
 * Updates a student record.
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
 * Deletes a student record (soft delete).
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
 * Bulk deletes multiple student records.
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
 * Imports students from an Excel/CSV file or parsed JSON array.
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
 * Fetches students nominated for Technik Pride Award from TechnikPrideNomination.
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
 * Uploads a supporting document / certificate file to the server.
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
 * Submits nominations for Technik Pride Award (single or batch).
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
 * Registers students for Technik Olympiad tracks.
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
 * Admin Authentication & Technik Portal APIs
 */
export async function loginAdminApi({ email, password }) {
  const response = await fetch(serviceUrl(`/api/admin/login`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ email, password })
  });
  return parseJsonOrThrow(response);
}

export async function verifyAdminOtpApi({ email, otp }) {
  const response = await fetch(serviceUrl(`/api/admin/verify-otp`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ email, otp })
  });
  const data = await parseJsonOrThrow(response);
  if (data && data.token) {
    sessionStorage.setItem('technik_admin_access_token', data.token);
  }
  return data;
}

export async function getAdminStatsApi() {
  const response = await fetch(serviceUrl(`/api/admin/stats`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getAdminPrideNominationsApi() {
  const response = await fetch(serviceUrl(`/api/admin/pride-nominations`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function updatePrideStatusApi(id, { status, adminStatus = '' }) {
  const response = await fetch(serviceUrl(`/api/admin/pride-nominations/${id}/status`), {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ status, adminStatus })
  });
  return parseJsonOrThrow(response);
}

export async function getAdminOlympiadRegistrationsApi() {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-registrations`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getAdminUsersApi(includeDeleted = false) {
  const queryStr = includeDeleted ? '?includeDeleted=true' : '';
  const response = await fetch(serviceUrl(`/api/admin/users${queryStr}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createAdminUserApi(payload) {
  const response = await fetch(serviceUrl(`/api/admin/users`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function softDeleteAdminUserApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/users/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function restoreAdminUserApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/users/${id}/restore`), {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function assignUserRoleApi(id, { roleId, roleName }) {
  const response = await fetch(serviceUrl(`/api/admin/users/${id}/role`), {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ roleId, roleName })
  });
  return parseJsonOrThrow(response);
}

/**
 * Portal Roles Management APIs (Strictly for Technik Portal users, NOT for schools or students)
 */
export async function getPortalRolesApi() {
  const response = await fetch(serviceUrl(`/api/admin/roles`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createPortalRoleApi(payload) {
  const response = await fetch(serviceUrl(`/api/admin/roles`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function updatePortalRoleApi(id, payload) {
  const response = await fetch(serviceUrl(`/api/admin/roles/${id}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function deletePortalRoleApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/roles/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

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
 * News & Events APIs (For Technik Portal & Frontend Cards)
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

export async function createNewsEventApi(payload) {
  const response = await fetch(serviceUrl(`/api/admin/news-events`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function updateNewsEventApi(id, payload) {
  const response = await fetch(serviceUrl(`/api/admin/news-events/${id}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function deleteNewsEventApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/news-events/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

/**
 * Student Portfolio & Skill Compass APIs
 */
export async function getStudentPortfolioApi(studentId) {
  const response = await fetch(serviceUrl(`/api/student/${studentId}/portfolio`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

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
 * Razorpay Payment Gateway APIs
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
 * Helper to dynamically load Razorpay Checkout script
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
 * Olympiad Proctored Tests & Exam Management APIs
 */

// Admin Test Operations
export async function getAdminOlympiadTestsApi() {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createOlympiadTestApi(payload) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function getOlympiadTestByIdApi(testId) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function updateOlympiadTestApi(testId, payload) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function deleteOlympiadTestApi(testId) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}`), {
    method: 'DELETE',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function uploadOlympiadQuestionsApi(testId, questions) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}/questions`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ questions })
  });
  return parseJsonOrThrow(response);
}

export async function getOlympiadTestStudentsApi(testId) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}/students`), {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function allocateOlympiadStudentsApi(testId, students) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/${testId}/allocate`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ students })
  });
  return parseJsonOrThrow(response);
}

export async function editStudentTimeApi(allocationId, payload) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/student/${allocationId}/time`), {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function resumeStudentTestApi(allocationId, payload) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/student/${allocationId}/resume`), {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function resetStudentTestApi(allocationId, payload = {}) {
  const response = await fetch(serviceUrl(`/api/admin/olympiad-tests/student/${allocationId}/reset`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

// Student Exam Portal Operations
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
 * Fetch exam result and certificate info for a submitted candidate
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
 * Admin: Upload certificate background template image for a test (base64 or URL)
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
 * Admin: Issue or revoke a specific student's certificate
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
 * Public Olympiad Tests listing for open registration.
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
 * Direct Student Olympiad Registration.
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
 * Admin: Get Olympiad Question Reminders before exam start date.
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
 * Admin: Batch evaluate submissions in chunks of 100 students within 3 days of schedule date.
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
 * Admin: Generate certificates from template within 2 days after evaluation.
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
 * School: Retrieve all certificates issued to students of this school.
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
 * Student: Retrieve certificate for a specific test.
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
 * Academic Assessment & Answer Sheet Grid Evaluation APIs (School Login)
 * ============================================================================
 */

/**
 * Creates a new Academic Assessment by uploading a Word document (.doc/.docx),
 * scraping sessions and questions via OpenAI/local engine, and mapping students with the 6-property answer sheet grid.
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
 * Fetches all academic assessments created by the school.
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
 * Fetches full details and extracted sessions/questions for a specific assessment.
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
 * Fetches all student evaluation records for an assessment, including their 6-property answer sheet grid.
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
 * Saves evaluated answer marks for each question in the student's answer sheet grid.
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
 * Promotes a student for this assessment (and optionally advances their grade).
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
 * Debars a student from this assessment with an official debar reason.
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
 * Batch promotes or debars multiple selected students.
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
 * Deletes an academic assessment.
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

export async function getAcademicIntelStructureApi() {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/structure`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createAcademicYearApi(payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/years`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function createSchoolClassApi(payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/classes`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function createSchoolTeacherApi(payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/teachers`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function listIntelExaminationsApi() {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createIntelExaminationApi(formData) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations`), {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

export async function getIntelExaminationDetailApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function verifyIntelExaminationApi(examId, payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/verify`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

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

export async function verifyQuestionTopicMappingsApi(examId, mappings) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/mappings`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ mappings })
  });
  return parseJsonOrThrow(response);
}

export async function generateStudentGridSheetsApi(examId, payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/grids/generate`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function listExamGridSheetsApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/grids`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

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

export async function bulkUploadEvaluationsApi(examId, formData) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/uploads/bulk`), {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

export async function listExamEvaluationsApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/evaluations`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function manualCorrectEvaluationApi(evalId, payload) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/evaluations/${evalId}/correct`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function startAnalysisBatchApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/analyze`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getBatchStatusApi(batchId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/batches/${batchId}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function controlBatchApi(batchId, action) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/batches/${batchId}/${action}`), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getStudentAnalysisReportApi(examId, studentUuid) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/reports/student/${studentUuid}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getTeacherAnalysisReportApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/reports/teacher`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getPrincipalAnalysisReportApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/reports/principal`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getClassAnalysisReportApi(examId) {
  const response = await fetch(serviceUrl(`/api/school/academic-intel/examinations/${examId}/reports/class`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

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

export async function uploadAdminStudyMaterialApi(formData) {
  const response = await fetch(serviceUrl(`/api/admin/study-materials`), {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

export async function getAdminStudyMaterialsApi({ className = '', subjectName = '', status = '', search = '' } = {}) {
  const params = new URLSearchParams();
  if (className && className !== 'All') params.append('class_name', className);
  if (subjectName && subjectName !== 'All') params.append('subject_name', subjectName);
  if (status && status !== 'All') params.append('status', status);
  if (search) params.append('search', search);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(serviceUrl(`/api/admin/study-materials${qs}`), {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function updateAdminStudyMaterialApi(id, payload) {
  const response = await fetch(serviceUrl(`/api/admin/study-materials/${id}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function deleteAdminStudyMaterialApi(id) {
  const response = await fetch(serviceUrl(`/api/admin/study-materials/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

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

export async function logStudyMaterialSecurityEventApi(id, event, details = '') {
  try {
    await fetch(serviceUrl(`/api/school/study-materials/${id}/security-event`), {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'include',
      body: JSON.stringify({ event, details })
    });
  } catch {
    // non-blocking telemetry
  }
}

// ============================================================================
// QUESTION BANK & 4-TIER DIFFICULTY CLASSIFIER APIs (question-paper-service)
// ============================================================================

export async function classifyQuestionsIntoBankApi(payload) {
  const response = await fetch(serviceUrl('/api/school/question-bank/classify'), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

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

export async function createQuestionBankItemApi(payload) {
  const response = await fetch(serviceUrl('/api/school/question-bank'), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function updateQuestionBankOverrideApi(id, payload) {
  const response = await fetch(serviceUrl(`/api/school/question-bank/${id}`), {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function deleteQuestionBankItemApi(id) {
  const response = await fetch(serviceUrl(`/api/school/question-bank/${id}`), {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}


