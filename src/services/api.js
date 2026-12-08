// Determine API Base URL dynamically with fallback for production
const isLocalhost = typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const defaultBaseUrl = isLocalhost
  ? 'http://localhost:8080'
  : 'https://technik-server.onrender.com';

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL || import.meta.env.API_BASE_URL || defaultBaseUrl).trim();
const normalizedUrl = (!/^https?:\/\//i.test(rawBaseUrl) && rawBaseUrl) ? `http://${rawBaseUrl}` : rawBaseUrl;
export const API_BASE_URL = normalizedUrl.replace(/\/+$/, '');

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

  const response = await fetch(`${API_BASE_URL}/api/school/register`, {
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
  const response = await fetch(`${API_BASE_URL}/api/student/register`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/details?schoolCode=${encodeURIComponent(cleanCode)}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/auth/activate`, {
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

  const response = await fetch(`${API_BASE_URL}/api/auth/activation-status?${params.toString()}`, {
    method: 'GET',
    credentials: 'include'
  });

  return parseJsonOrThrow(response);
}

/**
 * Asks the backend to resend a fresh activation email (frontend "Resend" button).
 */
export async function resendActivationApi({ email, type = 'school' }) {
  const response = await fetch(`${API_BASE_URL}/api/auth/resend-activation`, {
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
  return `${API_BASE_URL}/api/auth/mfa/setup?${params.toString()}`;
}

/**
 * Confirms the code entered from the authenticator app during MFA setup.
 */
export async function verifyMfaSetupApi({ email, code, actToken, type = 'school' }) {
  const response = await fetch(`${API_BASE_URL}/api/auth/mfa/verify-setup`, {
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
export async function loginSchoolApi({ email, password, rememberMe = false }) {
  const response = await fetch(`${API_BASE_URL}/api/school/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password, rememberMe })
  });

  return parseJsonOrThrow(response);
}

/**
 * Logs a student in with email/rollNo and password. On success, a verification
 * code has been emailed and the student proceeds to code verification.
 */
export async function loginStudentApi({ email, password, rememberMe = false }) {
  const response = await fetch(`${API_BASE_URL}/api/student/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password, rememberMe })
  });

  return parseJsonOrThrow(response);
}

/**
 * Checks whether Microsoft Authenticator has already been set up for an
 * account, so the Code Verification screen knows which options to offer.
 */
export async function getMfaStatusApi({ email, type = 'school' }) {
  const params = new URLSearchParams({ email, type });
  const response = await fetch(`${API_BASE_URL}/api/auth/mfa-status?${params.toString()}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/auth/verify-otp?${params.toString()}`, {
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
  let response = await fetch(`${API_BASE_URL}/api/school/details${queryStr}`, {
    method: 'GET',
    headers: getAuthHeaders({}, false),
    credentials: 'include'
  });

  // Fallback to /api/auth/me if /api/school/details returns 404 (e.g. before server restart)
  if (response.status === 404) {
    response = await fetch(`${API_BASE_URL}/api/auth/me`, {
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

  const response = await fetch(`${API_BASE_URL}/api/school/students?${params.toString()}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/students`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/students/${encodeURIComponent(studentId)}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/students/${encodeURIComponent(studentId)}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/students/bulk-delete`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/students/excel`, {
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

  const response = await fetch(`${API_BASE_URL}/api/technik-pride/nominations?${params.toString()}`, {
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

  const response = await fetch(`${API_BASE_URL}/api/school/upload-document`, {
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
  const response = await fetch(`${API_BASE_URL}/api/technik-pride/nominate`, {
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
  const response = await fetch(`${API_BASE_URL}/api/olympiad/register`, {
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
  const response = await fetch(`${API_BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ email, password })
  });
  return parseJsonOrThrow(response);
}

export async function verifyAdminOtpApi({ email, otp }) {
  const response = await fetch(`${API_BASE_URL}/api/admin/verify-otp`, {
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
  const response = await fetch(`${API_BASE_URL}/api/admin/stats`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getAdminPrideNominationsApi() {
  const response = await fetch(`${API_BASE_URL}/api/admin/pride-nominations`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function updatePrideStatusApi(id, { status, adminStatus = '' }) {
  const response = await fetch(`${API_BASE_URL}/api/admin/pride-nominations/${id}/status`, {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ status, adminStatus })
  });
  return parseJsonOrThrow(response);
}

export async function getAdminOlympiadRegistrationsApi() {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-registrations`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getAdminUsersApi(includeDeleted = false) {
  const queryStr = includeDeleted ? '?includeDeleted=true' : '';
  const response = await fetch(`${API_BASE_URL}/api/admin/users${queryStr}`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createAdminUserApi(payload) {
  const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function softDeleteAdminUserApi(id) {
  const response = await fetch(`${API_BASE_URL}/api/admin/users/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function restoreAdminUserApi(id) {
  const response = await fetch(`${API_BASE_URL}/api/admin/users/${id}/restore`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function assignUserRoleApi(id, { roleId, roleName }) {
  const response = await fetch(`${API_BASE_URL}/api/admin/users/${id}/role`, {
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
  const response = await fetch(`${API_BASE_URL}/api/admin/roles`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createPortalRoleApi(payload) {
  const response = await fetch(`${API_BASE_URL}/api/admin/roles`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function updatePortalRoleApi(id, payload) {
  const response = await fetch(`${API_BASE_URL}/api/admin/roles/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function deletePortalRoleApi(id) {
  const response = await fetch(`${API_BASE_URL}/api/admin/roles/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function submitContactEnquiryApi(payload) {
  const response = await fetch(`${API_BASE_URL}/api/contact`, {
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

  const response = await fetch(`${API_BASE_URL}/api/news-events${queryStr}`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createNewsEventApi(payload) {
  const response = await fetch(`${API_BASE_URL}/api/admin/news-events`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function updateNewsEventApi(id, payload) {
  const response = await fetch(`${API_BASE_URL}/api/admin/news-events/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function deleteNewsEventApi(id) {
  const response = await fetch(`${API_BASE_URL}/api/admin/news-events/${id}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/student/${studentId}/portfolio`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function saveStudentPortfolioApi(studentId, payload) {
  const response = await fetch(`${API_BASE_URL}/api/student/${studentId}/portfolio`, {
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
  const response = await fetch(`${API_BASE_URL}/api/payment/razorpay/create-order`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ studentId, amount })
  });
  return parseJsonOrThrow(response);
}

export async function verifyRazorpayPaymentApi({ studentId, razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  const response = await fetch(`${API_BASE_URL}/api/payment/razorpay/verify`, {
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
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests`, {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createOlympiadTestApi(payload) {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function getOlympiadTestByIdApi(testId) {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/${testId}`, {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function updateOlympiadTestApi(testId, payload) {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/${testId}`, {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function deleteOlympiadTestApi(testId) {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/${testId}`, {
    method: 'DELETE',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function uploadOlympiadQuestionsApi(testId, questions) {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/${testId}/questions`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ questions })
  });
  return parseJsonOrThrow(response);
}

export async function getOlympiadTestStudentsApi(testId) {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/${testId}/students`, {
    method: 'GET',
    headers: getAuthHeaders({}, true),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function allocateOlympiadStudentsApi(testId, students) {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/${testId}/allocate`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify({ students })
  });
  return parseJsonOrThrow(response);
}

export async function editStudentTimeApi(allocationId, payload) {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/student/${allocationId}/time`, {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function resumeStudentTestApi(allocationId, payload) {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/student/${allocationId}/resume`, {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }, true),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function resetStudentTestApi(allocationId, payload = {}) {
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/student/${allocationId}/reset`, {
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
  const response = await fetch(`${API_BASE_URL}/api/olympiad-exam/verify?accessCode=${codeParam}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/olympiad-exam/start`, {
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
  const response = await fetch(`${API_BASE_URL}/api/olympiad-exam/heartbeat`, {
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
      const sent = navigator.sendBeacon(`${API_BASE_URL}/api/olympiad-exam/interrupt`, blob);
      if (sent) return { success: true };
    } catch {
      // Fallback to fetch
    }
  }

  const response = await fetch(`${API_BASE_URL}/api/olympiad-exam/interrupt`, {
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
  const response = await fetch(`${API_BASE_URL}/api/olympiad-exam/block`, {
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
  const response = await fetch(`${API_BASE_URL}/api/olympiad-exam/save-answer`, {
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
  const response = await fetch(`${API_BASE_URL}/api/olympiad-exam/log-event`, {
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
  const response = await fetch(`${API_BASE_URL}/api/olympiad-exam/submit`, {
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
  const response = await fetch(`${API_BASE_URL}/api/olympiad-exam/result?accessCode=${codeParam}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/cert-template`, {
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
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/student/${allocationId}/certificate`, {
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
  const response = await fetch(`${API_BASE_URL}/api/public/olympiad-tests`, {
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
  const response = await fetch(`${API_BASE_URL}/api/student/olympiad/register`, {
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
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/reminders`, {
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
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/${encodeURIComponent(testId)}/batch-evaluate`, {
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
  const response = await fetch(`${API_BASE_URL}/api/admin/olympiad-tests/${encodeURIComponent(testId)}/generate-certificates`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/certificates${query}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/student/olympiad/certificate?${params.toString()}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-assessment/create`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-assessment${query}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-assessment/${assessmentId}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-assessment/${assessmentId}/students${query}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-assessment/${assessmentId}/evaluate`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-assessment/${assessmentId}/promote`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-assessment/${assessmentId}/debar`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-assessment/${assessmentId}/batch`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-assessment/${assessmentId}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/structure`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createAcademicYearApi(payload) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/years`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function createSchoolClassApi(payload) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/classes`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function createSchoolTeacherApi(payload) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/teachers`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function listIntelExaminationsApi() {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function createIntelExaminationApi(formData) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

export async function getIntelExaminationDetailApi(examId) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function verifyIntelExaminationApi(examId, payload) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/verify`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/map-topics`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: fd
  });
  return parseJsonOrThrow(response);
}

export async function verifyQuestionTopicMappingsApi(examId, mappings) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/mappings`, {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ mappings })
  });
  return parseJsonOrThrow(response);
}

export async function generateStudentGridSheetsApi(examId, payload) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/grids/generate`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function listExamGridSheetsApi(examId) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/grids`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function downloadGridArtifactApi(gridId, format = 'pdf', filename = '') {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/grids/${gridId}/download?format=${encodeURIComponent(format)}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/grids/bulk-zip?format=${encodeURIComponent(format)}`, {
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
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/uploads/bulk`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: formData
  });
  return parseJsonOrThrow(response);
}

export async function listExamEvaluationsApi(examId) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/evaluations`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function manualCorrectEvaluationApi(evalId, payload) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/evaluations/${evalId}/correct`, {
    method: 'PUT',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow(response);
}

export async function startAnalysisBatchApi(examId) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/analyze`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getBatchStatusApi(batchId) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/batches/${batchId}`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function controlBatchApi(batchId, action) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/batches/${batchId}/${action}`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getStudentAnalysisReportApi(examId, studentUuid) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/reports/student/${studentUuid}`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getTeacherAnalysisReportApi(examId) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/reports/teacher`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getPrincipalAnalysisReportApi(examId) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/reports/principal`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getClassAnalysisReportApi(examId) {
  const response = await fetch(`${API_BASE_URL}/api/school/academic-intel/examinations/${examId}/reports/class`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

export async function getStudentAcademicReportsApi() {
  const response = await fetch(`${API_BASE_URL}/api/student/academic-reports`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include'
  });
  return parseJsonOrThrow(response);
}

