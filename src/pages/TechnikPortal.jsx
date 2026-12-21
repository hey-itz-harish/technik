import React, { useState, useEffect } from 'react';
import logoImg from '../assets/logo.png';
import {
  ShieldCheck,
  Trophy,
  Users,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  UserCheck,
  Award,
  Sparkles,
  FileText,
  RefreshCw,
  Lock,
  LogOut,
  Check,
  Mail,
  KeyRound,
  UserPlus,
  ArrowRight,
  X,
  AlertCircle,
  Eye,
  EyeOff,
  BellRing,
  CalendarDays,
  PlusCircle,
  Edit3,
  Trash2,
  ExternalLink,
  Globe,
  Tag,
  MapPin,
  Calendar,
  Newspaper,
  Megaphone,
  Star,
  Monitor,
  RotateCcw,
  Shield,
  ShieldAlert,
  BookOpen
} from 'lucide-react';
import OlympiadTestManager from '../components/OlympiadTestManager';
import AdminStudyMaterialsManager from '../components/AdminStudyMaterialsManager';
import {
  API_BASE_URL,
  PRIDE_AWARD_API_URL,
  loginAdminApi,
  verifyAdminOtpApi,
  getAdminPrideNominationsApi,
  updatePrideStatusApi,
  getAdminOlympiadRegistrationsApi,
  getAdminUsersApi,
  createAdminUserApi,
  softDeleteAdminUserApi,
  restoreAdminUserApi,
  assignUserRoleApi,
  getPortalRolesApi,
  createPortalRoleApi,
  updatePortalRoleApi,
  deletePortalRoleApi,
  getNewsEventsApi,
  createNewsEventApi,
  updateNewsEventApi,
  deleteNewsEventApi
} from '../services/api';

/**
 * ============================================================================
 * Function      : TechnikPortal
 * Module / Part : Page Component (Technik Official Administration Portal)
 * Used In Pages : /admin, /technik-portal (App.jsx)
 * Description   : Renders the authenticated Technik Administration Portal and
 *                 its credential + email OTP login gate, managing Pride Award
 *                 nominations, Olympiad registrations, live proctoring, news
 *                 and events, portal-only admin users/roles, and study materials.
 * Parameters    : None (reads sessionStorage, URL hash, and remote APIs)
 * Returns       : JSX.Element (Login Gate view or Full Admin Dashboard shell)
 * Conditions    :
 *   - Condition 1: Renders credential/OTP login view when `!isAuthenticated`
 *   - Condition 2: Syncs `activeTab` with URL hash `?section=` query param
 *   - Condition 3: Loads admin datasets in parallel via `Promise.allSettled`
 * Side Effects  : API calls for auth, nominations, registrations, users,
 *                 roles, news/events; reads/writes `sessionStorage` and history
 * ============================================================================
 */
export default function TechnikPortal() {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem('technik_admin_authenticated') === 'true';
  });

  // Login Flow State: 'credentials' | 'otp'
  const [authStep, setAuthStep] = useState('credentials');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpValue, setOtpValue] = useState('');
  const [authError, setAuthError] = useState('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);

  // Active Main Tab synced with HashRouter URL hash query (?section=...)
  const validPortalTabs = ['pride-nominations', 'olympiad-registrations', 'olympiad-test', 'news-events', 'admin-users', 'study-materials'];
  /**
   * ============================================================================
   * Function      : getTabFromHash
   * Module / Part : Inner URL Helper (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Parses `window.location.hash` to extract the active portal
   *                 section from `?section=...`, falling back to the default tab.
   * Parameters    : None (reads `window.location.hash` and `validPortalTabs`)
   * Returns       : string (validated tab key from `validPortalTabs`)
   * Conditions    :
   *   - Condition 1: Checks for query delimiter `?` inside `window.location.hash`
   *   - Condition 2: Validates extracted `section` against `validPortalTabs`
   *   - Condition 3: Catches URL parsing errors and defaults to 'pride-nominations'
   * Side Effects  : None (pure hash reader)
   * ============================================================================
   */
  const getTabFromHash = () => {
    try {
      const hash = window.location.hash || '';
      const qIdx = hash.indexOf('?');
      if (qIdx !== -1) {
        const params = new URLSearchParams(hash.slice(qIdx + 1));
        const sec = params.get('section');
        if (sec && validPortalTabs.includes(sec)) return sec;
      }
    } catch (_) {}
    return 'pride-nominations';
  };
  const [activeTab, setActiveTab] = useState(getTabFromHash);

  /**
   * ============================================================================
   * Function      : handleSwitchTab
   * Module / Part : Inner Event Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Switches the active portal module tab and synchronizes the
   *                 URL hash `?section=` query parameter via `history.replaceState`.
   * Parameters    : tabKey (string - target tab key in `validPortalTabs`)
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Updates `activeTab` state immediately to `tabKey`
   *   - Condition 2: Preserves existing hash base path and non-section params
   *   - Condition 3: Calls `replaceState` only if `nextHash` differs from current
   * Side Effects  : Updates `activeTab` state and mutates browser URL hash
   * ============================================================================
   */
  const handleSwitchTab = (tabKey) => {
    setActiveTab(tabKey);
    try {
      const hash = window.location.hash || '#/portal';
      const basePath = hash.split('?')[0] || '#/portal';
      const qIdx = hash.indexOf('?');
      const params = new URLSearchParams(qIdx !== -1 ? hash.slice(qIdx + 1) : '');
      params.set('section', tabKey);
      const nextHash = `${basePath}?${params.toString()}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    } catch (_) {}
  };

  useEffect(() => {
    /**
     * ==========================================================================
     * Function      : syncFromHash
     * Module / Part : Inner Event Listener (TechnikPortal)
     * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
     * Description   : Synchronizes `activeTab` state whenever the browser fires
     *                 a `hashchange` event so back/forward navigation stays aligned.
     * Parameters    : None
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Registered on `window` `hashchange` event
     *   - Condition 2: Delegates tab resolution to `getTabFromHash()`
     *   - Condition 3: Removed on component unmount via effect cleanup
     * Side Effects  : Updates `activeTab` state
     * ==========================================================================
     */
    const syncFromHash = () => setActiveTab(getTabFromHash());
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  // Filter & Search State
  const [searchTerm, setSearchTerm] = useState('');
  const [gradeFilter, setGradeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [trackFilter, setTrackFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');

  // Modal State for "+ Add User"
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newAdminUser, setNewAdminUser] = useState({
    name: '',
    email: '',
    mobile: '',
    role: 'Super Admin',
    roleId: '',
    zone: 'South Zone (Chennai)'
  });

  // Portal Roles strictly for Technik Portal users (not schools or students)
  const [portalRolesList, setPortalRolesList] = useState([]);
  const [showDeactivatedUsers, setShowDeactivatedUsers] = useState(false);
  const [showRolesModal, setShowRolesModal] = useState(false);
  const [newPortalRole, setNewPortalRole] = useState({
    name: '',
    code: '',
    description: '',
    permissions: []
  });
  const [isCreatingRole, setIsCreatingRole] = useState(false);

  // Roster of Technik Conducting Professionals & Admins
  const [adminUsersList, setAdminUsersList] = useState([]);

  // Live State for Pride Award Nominations
  const [prideNominations, setPrideNominations] = useState([]);

  // Live State for Olympiad Registered Students
  const [olympiadRegistrations, setOlympiadRegistrations] = useState([]);

  // Live State for Latest News & Upcoming Events
  const [newsEventsList, setNewsEventsList] = useState([]);
  const [newsTypeFilter, setNewsTypeFilter] = useState('All');
  const [newsStatusFilter, setNewsStatusFilter] = useState('All');
  const [newsSearchTerm, setNewsSearchTerm] = useState('');
  const [showNewsEventModal, setShowNewsEventModal] = useState(false);
  const [isEditingNewsEvent, setIsEditingNewsEvent] = useState(false);
  const [isSavingNewsEvent, setIsSavingNewsEvent] = useState(false);
  const [newsEventForm, setNewsEventForm] = useState({
    id: '',
    type: 'NEWS',
    title: '',
    category: 'Olympiad Announcement',
    date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    location: '',
    description: '',
    imageUrl: '',
    linkUrl: '/catalog',
    isPublished: true
  });

  /**
   * ============================================================================
   * Function      : reloadAdminUsers
   * Module / Part : Inner Async Helper (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Fetches the latest Technik Portal conducting professionals
   *                 and admin roster from the backend and normalizes display fields.
   * Parameters    : includeDeleted (boolean, defaults to `showDeactivatedUsers`)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Passes `includeDeleted` flag to `getAdminUsersApi`
   *   - Condition 2: Maps status to 'Deactivated (Deleted)' when `u.deleted` is true
   *   - Condition 3: Formats `createdAt` using `en-IN` locale or falls back to '—'
   * Side Effects  : Calls `getAdminUsersApi` and updates `adminUsersList` state
   * ============================================================================
   */
  const reloadAdminUsers = async (includeDeleted = showDeactivatedUsers) => {
    try {
      const res = await getAdminUsersApi(includeDeleted);
      if (res?.users) {
        const mappedUsers = res.users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          mobile: u.mobile || '',
          role: u.role || 'Super Admin',
          roleId: u.roleId || '',
          zone: u.zone || '',
          status: u.deleted ? 'Deactivated (Deleted)' : (u.status || 'Active & Verified'),
          deleted: !!u.deleted,
          deletedAt: u.deletedAt,
          addedDate: u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
        }));
        setAdminUsersList(mappedUsers);
      }
    } catch (err) {
      // Handled
    }
  };

  /**
   * ============================================================================
   * Function      : reloadPortalRoles
   * Module / Part : Inner Async Helper (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Fetches portal-only roles from the backend and initializes
   *                 the default role selection for the Add User form if unset.
   * Parameters    : None
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Updates `portalRolesList` only when `res?.roles` is present
   *   - Condition 2: Populates `newAdminUser` default `roleId`/`role` if empty
   *   - Condition 3: Silently handles fetch failures without crashing UI
   * Side Effects  : Calls `getPortalRolesApi` and updates role/form state
   * ============================================================================
   */
  const reloadPortalRoles = async () => {
    try {
      const res = await getPortalRolesApi();
      if (res?.roles) {
        setPortalRolesList(res.roles);
        if (res.roles.length > 0) {
          setNewAdminUser(prev => prev.roleId ? prev : { ...prev, roleId: res.roles[0].id, role: res.roles[0].name });
        }
      }
    } catch (err) {
      // Handled
    }
  };

  /**
   * ============================================================================
   * Function      : openAddUserModal
   * Module / Part : Inner Event Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Ensures a default portal role is pre-selected from
   *                 `portalRolesList` and opens the "+ Add User" creation modal.
   * Parameters    : None (reads `portalRolesList` and `newAdminUser.roleId`)
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Checks if `portalRolesList.length > 0` and `!newAdminUser.roleId`
   *   - Condition 2: Assigns first available role's `id` and `name` as defaults
   *   - Condition 3: Sets `showAddUserModal` to `true` unconditionally
   * Side Effects  : Updates `newAdminUser` and `showAddUserModal` states
   * ============================================================================
   */
  const openAddUserModal = () => {
    if (portalRolesList.length > 0 && !newAdminUser.roleId) {
      setNewAdminUser(prev => ({
        ...prev,
        roleId: portalRolesList[0].id,
        role: portalRolesList[0].name
      }));
    }
    setShowAddUserModal(true);
  };

  // Keyboard accessibility: Close active modals on Escape key
  useEffect(() => {
    /**
     * ==========================================================================
     * Function      : handleKeyDown
     * Module / Part : Inner Event Listener (TechnikPortal)
     * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
     * Description   : Provides keyboard accessibility by closing all open portal
     *                 modals when the user presses the `Escape` key.
     * Parameters    : e (KeyboardEvent)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Acts only when `e.key === 'Escape'`
     *   - Condition 2: Closes Add User, Portal Roles, and News/Event modals
     *   - Condition 3: Cleaned up from `window` on component unmount
     * Side Effects  : Updates modal visibility states to `false`
     * ==========================================================================
     */
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowAddUserModal(false);
        setShowRolesModal(false);
        setShowNewsEventModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Live Data Fetching for Technik Portal Dashboard
  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;

    /**
     * ==========================================================================
     * Function      : loadAdminData
     * Module / Part : Inner Async Loader (TechnikPortal)
     * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
     * Description   : Fetches all primary portal datasets (Pride nominations,
     *                 Olympiad registrations, admin users, news/events, and roles)
     *                 concurrently upon authentication.
     * Parameters    : None (uses `isMounted` guard and `showDeactivatedUsers`)
     * Returns       : Promise<void>
     * Conditions    :
     *   - Condition 1: Runs only when `isAuthenticated` is true
     *   - Condition 2: Guards state updates with `isMounted` to avoid leaks
     *   - Condition 3: Checks each `Promise.allSettled` result independently
     * Side Effects  : Invokes 5 admin API endpoints and hydrates dashboard state
     * ==========================================================================
     */
    async function loadAdminData() {
      try {
        const [nomsRes, olymRes, usersRes, newsRes, rolesRes] = await Promise.allSettled([
          getAdminPrideNominationsApi(),
          getAdminOlympiadRegistrationsApi(),
          getAdminUsersApi(showDeactivatedUsers),
          getNewsEventsApi(),
          getPortalRolesApi()
        ]);

        if (isMounted) {
          if (nomsRes.status === 'fulfilled' && nomsRes.value?.nominations) {
            setPrideNominations(nomsRes.value.nominations);
          }
          if (olymRes.status === 'fulfilled' && olymRes.value?.registrations) {
            setOlympiadRegistrations(olymRes.value.registrations);
          }
          if (usersRes.status === 'fulfilled' && usersRes.value?.users) {
            const mappedUsers = usersRes.value.users.map((u) => ({
              id: u.id,
              name: u.name,
              email: u.email,
              mobile: u.mobile || '',
              role: u.role || 'Super Admin',
              roleId: u.roleId || '',
              zone: u.zone || '',
              status: u.deleted ? 'Deactivated (Deleted)' : (u.status || 'Active & Verified'),
              deleted: !!u.deleted,
              deletedAt: u.deletedAt,
              addedDate: u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
            }));
            setAdminUsersList(mappedUsers);
          }
          if (rolesRes.status === 'fulfilled' && rolesRes.value?.roles) {
            setPortalRolesList(rolesRes.value.roles);
            if (rolesRes.value.roles.length > 0) {
              setNewAdminUser(prev => prev.roleId ? prev : { ...prev, roleId: rolesRes.value.roles[0].id, role: rolesRes.value.roles[0].name });
            }
          }
          if (newsRes.status === 'fulfilled' && newsRes.value?.items) {
            setNewsEventsList(newsRes.value.items);
          }
        }
      } catch (err) {
        // Handled gracefully
      }
    }

    loadAdminData();
    return () => { isMounted = false; };
  }, [isAuthenticated]);

  // Toast Alert Notification State
  const [toast, setToast] = useState(null); // { type: 'success' | 'error' | 'info', title: string, message: string, id: number }
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  /**
   * ============================================================================
   * Function      : showToast
   * Module / Part : Inner Helper (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Displays a bottom-right dark notification toast banner with
   *                 a unique ID and auto-dismisses it after 5 seconds if active.
   * Parameters    : type ('success' | 'error' | 'info'), title (string), message (string)
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Generates timestamp-based `id` to avoid race dismissals
   *   - Condition 2: Clears toast after 5000ms only if `prev?.id === id` matches
   *   - Condition 3: Supports concurrent replacement by newer toast calls
   * Side Effects  : Updates `toast` state and schedules a 5000ms setTimeout
   * ============================================================================
   */
  const showToast = (type, title, message) => {
    const id = Date.now();
    setToast({ type, title, message, id });
    setTimeout(() => {
      setToast(prev => (prev?.id === id ? null : prev));
    }, 5000);
  };

  // Submit Credentials -> Move to OTP
  /**
   * ============================================================================
   * Function      : handleSendOtp
   * Module / Part : Inner Async Form Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Authenticates admin email and password, triggers email OTP
   *                 dispatch on the backend, and advances the login gate to OTP step.
   * Parameters    : e (React.FormEvent)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Validates non-empty `loginEmail` and `loginPassword`
   *   - Condition 2: Switches `authStep` to 'otp' and clears `otpValue` on success
   *   - Condition 3: Captures credential errors into `authError` and resets loader
   * Side Effects  : Calls `loginAdminApi`, updates auth UI state, shows toast
   * ============================================================================
   */
  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
      setAuthError('Please enter your official admin email and password.');
      return;
    }
    setAuthError('');
    setIsSendingOtp(true);
    try {
      await loginAdminApi({ email: loginEmail, password: loginPassword });
      setAuthStep('otp');
      setOtpValue('');
      showToast('info', 'OTP Sent', `Verification code sent to ${loginEmail}`);
    } catch (err) {
      setAuthError(err.message || 'Invalid admin credentials.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Submit OTP Verification -> Unlock Portal
  /**
   * ============================================================================
   * Function      : handleVerifyOtp
   * Module / Part : Inner Async Form Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Verifies the 6-digit email OTP with the backend, persists
   *                 admin authentication in `sessionStorage`, and unlocks portal.
   * Parameters    : e (React.FormEvent)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Rejects empty or < 4 character trimmed `otpValue`
   *   - Condition 2: Persists `technik_admin_authenticated = 'true'` on success
   *   - Condition 3: Displays backend error in `authError` and clears spinner
   * Side Effects  : Calls `verifyAdminOtpApi`, writes `sessionStorage`, shows toast
   * ============================================================================
   */
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otpValue || otpValue.trim().length < 4) {
      setAuthError('Please enter valid 6-digit OTP code received on email.');
      return;
    }
    setAuthError('');
    setIsVerifyingOtp(true);
    try {
      await verifyAdminOtpApi({ email: loginEmail, otp: otpValue.trim() });
      sessionStorage.setItem('technik_admin_authenticated', 'true');
      setIsAuthenticated(true);
      showToast('success', 'Portal Access Unlocked', 'Welcome to Technik Official Conducting Professionals Portal.');
    } catch (err) {
      setAuthError(err.message || 'OTP verification failed.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Logout Handler
  /**
   * ============================================================================
   * Function      : handleLogout
   * Module / Part : Inner Event Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Signs the administrator out by clearing session tokens and
   *                 resetting all login form states back to the credentials gate.
   * Parameters    : None
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Removes authentication flag and access token from storage
   *   - Condition 2: Resets `isAuthenticated`, `authStep`, email, password, and OTP
   *   - Condition 3: Notifies user with an informational logout toast
   * Side Effects  : Clears `sessionStorage` keys, updates auth state, shows toast
   * ============================================================================
   */
  const handleLogout = () => {
    sessionStorage.removeItem('technik_admin_authenticated');
    sessionStorage.removeItem('technik_admin_access_token');
    setIsAuthenticated(false);
    setAuthStep('credentials');
    setLoginEmail('');
    setLoginPassword('');
    setOtpValue('');
    showToast('info', 'Logged Out', 'You have been signed out of Technik Portal.');
  };

  // Submit "+ Add User" Form (Enforces Unique Username / Email!)
  /**
   * ============================================================================
   * Function      : handleCreateUserSubmit
   * Module / Part : Inner Async Form Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Registers a new Technik conducting professional or admin
   *                 user via API, prepends them to `adminUsersList`, and resets modal.
   * Parameters    : e (React.FormEvent)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Validates non-empty `newAdminUser.name` and `email`
   *   - Condition 2: Falls back to generated `ADM-*` ID if response omits `id`
   *   - Condition 3: Shows registration error toast if duplicate email/API fails
   * Side Effects  : Calls `createAdminUserApi`, dispatches email passcode via
   *                 backend, updates `adminUsersList`, closes modal, shows toast
   * ============================================================================
   */
  const handleCreateUserSubmit = async (e) => {
    e.preventDefault();
    if (!newAdminUser.name || !newAdminUser.email) {
      showToast('error', 'Validation Error', 'Please provide Full Name and Official Email.');
      return;
    }

    setIsCreatingUser(true);
    try {
      const res = await createAdminUserApi({
        name: newAdminUser.name,
        email: newAdminUser.email,
        mobile: newAdminUser.mobile,
        role: newAdminUser.role,
        roleId: newAdminUser.roleId || '',
        zone: newAdminUser.zone
      });

      const newUserObj = res.user || res;
      const created = {
        id: newUserObj.id || `ADM-${Math.floor(100 + Math.random() * 900)}`,
        name: newUserObj.name || newAdminUser.name,
        email: newUserObj.email || newAdminUser.email,
        mobile: newAdminUser.mobile || '',
        role: newUserObj.role || newAdminUser.role,
        roleId: newUserObj.roleId || newAdminUser.roleId || '',
        zone: newAdminUser.zone,
        status: 'Active & Verified',
        deleted: false,
        addedDate: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      };

      setAdminUsersList(prev => [created, ...prev]);
      setShowAddUserModal(false);
      setNewAdminUser({
        name: '',
        email: '',
        mobile: '',
        role: portalRolesList[0]?.name || 'Super Admin',
        roleId: portalRolesList[0]?.id || '',
        zone: 'South Zone (Chennai)'
      });
      showToast('success', 'User Registered & Email Dispatched!', `Registered ${created.name}. Official portal passcode has been emailed to ${created.email} from noreply@technikolympiad.com.`);
    } catch (err) {
      showToast('error', 'Registration Failed', err.message || 'Failed to create user. Ensure the username / email is unique.');
    } finally {
      setIsCreatingUser(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleSoftDeleteUser
   * Module / Part : Inner Async Action Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Prompts for confirmation and soft-deletes (deactivates) a
   *                 portal admin user so they can no longer log in.
   * Parameters    : user (Object - admin user record with `id` and `name`)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Cancels immediately if user declines `window.confirm`
   *   - Condition 2: Reloads roster via `reloadAdminUsers()` after API success
   *   - Condition 3: Catches API errors and surfaces failure toast
   * Side Effects  : Shows browser confirm dialog, calls `softDeleteAdminUserApi`,
   *                 reloads admin users, and displays toast notification
   * ============================================================================
   */
  const handleSoftDeleteUser = async (user) => {
    if (!window.confirm(`Are you sure you want to deactivate (soft-delete) portal user "${user.name}"? They will no longer be able to log in to the Technik Portal.`)) {
      return;
    }
    try {
      await softDeleteAdminUserApi(user.id);
      showToast('success', 'User Deactivated', `Portal user ${user.name} has been soft-deleted.`);
      reloadAdminUsers();
    } catch (err) {
      showToast('error', 'Deactivation Failed', err.message || 'Failed to soft delete user');
    }
  };

  /**
   * ============================================================================
   * Function      : handleRestoreUser
   * Module / Part : Inner Async Action Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Restores a previously soft-deleted portal admin user account
   *                 and refreshes the active/deactivated users roster.
   * Parameters    : user (Object - deactivated user record with `id` and `name`)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Invokes `restoreAdminUserApi(user.id)`
   *   - Condition 2: Triggers `reloadAdminUsers()` and success toast on fulfill
   *   - Condition 3: Catches API errors and displays restore failure toast
   * Side Effects  : Calls `restoreAdminUserApi`, refreshes roster, shows toast
   * ============================================================================
   */
  const handleRestoreUser = async (user) => {
    try {
      await restoreAdminUserApi(user.id);
      showToast('success', 'User Restored', `Portal user ${user.name} access has been restored.`);
      reloadAdminUsers();
    } catch (err) {
      showToast('error', 'Restore Failed', err.message || 'Failed to restore user');
    }
  };

  /**
   * ============================================================================
   * Function      : handleAssignRole
   * Module / Part : Inner Async Action Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Assigns a new portal-only access role to an existing admin
   *                 user and reloads the user table to reflect the change.
   * Parameters    : userId (string), roleId (string), roleName (string)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sends `{ roleId, roleName }` payload to `assignUserRoleApi`
   *   - Condition 2: Refreshes `adminUsersList` via `reloadAdminUsers()` on success
   *   - Condition 3: Catches errors and notifies admin with an error toast
   * Side Effects  : Calls `assignUserRoleApi`, reloads users, shows toast
   * ============================================================================
   */
  const handleAssignRole = async (userId, roleId, roleName) => {
    try {
      await assignUserRoleApi(userId, { roleId, roleName });
      showToast('success', 'Role Updated', `Portal user role assigned to "${roleName}".`);
      reloadAdminUsers();
    } catch (err) {
      showToast('error', 'Role Assignment Failed', err.message || 'Failed to update user role');
    }
  };

  /**
   * ============================================================================
   * Function      : handleCreatePortalRole
   * Module / Part : Inner Async Form Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Validates and creates a new portal-only RBAC role in the
   *                 backend, resets the role form, and reloads `portalRolesList`.
   * Parameters    : e (React.FormEvent)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Rejects submission if `name` or `code` is empty
   *   - Condition 2: Resets `newPortalRole` and calls `reloadPortalRoles()` on ok
   *   - Condition 3: Always clears `isCreatingRole` loading flag in `finally`
   * Side Effects  : Calls `createPortalRoleApi`, refreshes roles, shows toast
   * ============================================================================
   */
  const handleCreatePortalRole = async (e) => {
    e.preventDefault();
    if (!newPortalRole.name || !newPortalRole.code) {
      showToast('error', 'Validation Error', 'Please specify Role Name and Role Code');
      return;
    }
    setIsCreatingRole(true);
    try {
      await createPortalRoleApi(newPortalRole);
      showToast('success', 'Role Created', `Portal role "${newPortalRole.name}" created successfully.`);
      setNewPortalRole({ name: '', code: '', description: '', permissions: [] });
      reloadPortalRoles();
    } catch (err) {
      showToast('error', 'Creation Failed', err.message || 'Failed to create portal role');
    } finally {
      setIsCreatingRole(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleDeletePortalRole
   * Module / Part : Inner Async Action Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Protects the system `SUPER_ADMIN` role from deletion and
   *                 soft-deletes custom portal roles after admin confirmation.
   * Parameters    : role (Object - role record with `id`, `name`, and `code`)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Blocks deletion with error toast if `role.code === 'SUPER_ADMIN'`
   *   - Condition 2: Requires affirmative `window.confirm` before deleting
   *   - Condition 3: Reloads roles on success or shows deletion error toast
   * Side Effects  : Calls `deletePortalRoleApi`, reloads roles, shows toast
   * ============================================================================
   */
  const handleDeletePortalRole = async (role) => {
    if (role.code === 'SUPER_ADMIN') {
      showToast('error', 'Action Restricted', 'The Super Admin system role cannot be deleted.');
      return;
    }
    if (!window.confirm(`Are you sure you want to delete role "${role.name}"?`)) {
      return;
    }
    try {
      await deletePortalRoleApi(role.id);
      showToast('success', 'Role Removed', `Role "${role.name}" soft-deleted.`);
      reloadPortalRoles();
    } catch (err) {
      showToast('error', 'Deletion Failed', err.message || 'Failed to delete role');
    }
  };

  // Action Handlers
  /**
   * ============================================================================
   * Function      : handleApproveNomination
   * Module / Part : Inner Async Action Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Approves a pending Pride Award nomination via API and
   *                 updates the nomination row's local status to 'Approved'.
   * Parameters    : id (string - unique nomination identifier)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sets row-specific `actionLoadingId` (`approve-${id}`)
   *   - Condition 2: Updates matching nomination item in `prideNominations` state
   *   - Condition 3: Catches errors to show error toast and clears loading ID
   * Side Effects  : Calls `updatePrideStatusApi`, updates state, shows toast
   * ============================================================================
   */
  const handleApproveNomination = async (id) => {
    setActionLoadingId(`approve-${id}`);
    try {
      await updatePrideStatusApi(id, { status: 'Approved', adminStatus: 'Approved by Technik Admin' });
      setPrideNominations(prev =>
        prev.map(item => item.id === id ? { ...item, status: 'Approved' } : item)
      );
      showToast('success', 'Nomination Approved', `Nomination ${id} approved successfully!`);
    } catch (err) {
      showToast('error', 'Action Failed', err.message || `Could not approve nomination ${id}.`);
    } finally {
      setActionLoadingId(null);
    }
  };

  /**
   * ============================================================================
   * Function      : handleIssueAward
   * Module / Part : Inner Async Action Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Marks a shortlisted Pride Award nomination as 'Award Issued'
   *                 in both backend storage and local dashboard state.
   * Parameters    : id (string - unique nomination identifier)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sets row-specific `actionLoadingId` (`award-${id}`)
   *   - Condition 2: Updates status to 'Award Issued' upon API fulfillment
   *   - Condition 3: Resets `actionLoadingId` in `finally` regardless of outcome
   * Side Effects  : Calls `updatePrideStatusApi`, updates state, shows toast
   * ============================================================================
   */
  const handleIssueAward = async (id) => {
    setActionLoadingId(`award-${id}`);
    try {
      await updatePrideStatusApi(id, { status: 'Award Issued', adminStatus: 'Technik Pride Award Issued' });
      setPrideNominations(prev =>
        prev.map(item => item.id === id ? { ...item, status: 'Award Issued' } : item)
      );
      showToast('success', 'Pride Award Issued', `Technik Pride Award & Certificate issued for ${id}!`);
    } catch (err) {
      showToast('error', 'Action Failed', err.message || `Could not issue award for ${id}.`);
    } finally {
      setActionLoadingId(null);
    }
  };

  /**
   * ============================================================================
   * Function      : handleShortlistNomination
   * Module / Part : Inner Async Action Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Shortlists an approved or participant nomination by updating
   *                 its status to 'Selected for Pride Award'.
   * Parameters    : id (string - unique nomination identifier)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sets `actionLoadingId` to `shortlist-${id}` while pending
   *   - Condition 2: Updates both `status` and `adminStatus` on backend
   *   - Condition 3: Displays success or error toast and clears loading state
   * Side Effects  : Calls `updatePrideStatusApi`, updates state, shows toast
   * ============================================================================
   */
  const handleShortlistNomination = async (id) => {
    setActionLoadingId(`shortlist-${id}`);
    try {
      await updatePrideStatusApi(id, {
        status: 'Selected for Pride Award',
        adminStatus: 'Selected for Pride Award'
      });
      setPrideNominations(prev =>
        prev.map(item => item.id === id ? { ...item, status: 'Selected for Pride Award' } : item)
      );
      showToast('success', 'Shortlisted for Pride Award', `Student status updated to "Selected for Pride Award" for ${id}!`);
    } catch (err) {
      showToast('error', 'Action Failed', err.message || `Could not shortlist nomination ${id}.`);
    } finally {
      setActionLoadingId(null);
    }
  };

  /**
   * ============================================================================
   * Function      : handleRejectNomination
   * Module / Part : Inner Async Action Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Reclassifies a Pride Award nomination as 'Participant' in
   *                 the backend and updates the local nomination status.
   * Parameters    : id (string - unique nomination identifier)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Tracks row loading state via `reject-${id}`
   *   - Condition 2: Sets `status` and `adminStatus` to 'Participant' on API
   *   - Condition 3: Surfaces info/error toast and clears `actionLoadingId`
   * Side Effects  : Calls `updatePrideStatusApi`, updates state, shows toast
   * ============================================================================
   */
  const handleRejectNomination = async (id) => {
    setActionLoadingId(`reject-${id}`);
    try {
      await updatePrideStatusApi(id, {
        status: 'Participant',
        adminStatus: 'Participant'
      });
      setPrideNominations(prev =>
        prev.map(item => item.id === id ? { ...item, status: 'Participant' } : item)
      );
      showToast('info', 'Status Set to Participant', `Student marked as "Participant" for ${id}.`);
    } catch (err) {
      showToast('error', 'Action Failed', err.message || `Could not update status for ${id}.`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // News & Events Management Handlers
  /**
   * ============================================================================
   * Function      : handleOpenAddNewsEvent
   * Module / Part : Inner Event Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Resets the News & Event form to clean creation defaults
   *                 and opens the News/Event modal in add mode.
   * Parameters    : None
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Sets `isEditingNewsEvent` to `false`
   *   - Condition 2: Pre-fills current `en-IN` formatted date and `/catalog` link
   *   - Condition 3: Defaults `type` to 'NEWS' and `isPublished` to `true`
   * Side Effects  : Updates `isEditingNewsEvent`, `newsEventForm`, and modal state
   * ============================================================================
   */
  const handleOpenAddNewsEvent = () => {
    setIsEditingNewsEvent(false);
    setNewsEventForm({
      id: '',
      type: 'NEWS',
      title: '',
      category: 'Olympiad Announcement',
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      location: '',
      description: '',
      imageUrl: '',
      linkUrl: '/catalog',
      isPublished: true
    });
    setShowNewsEventModal(true);
  };

  /**
   * ============================================================================
   * Function      : handleOpenEditNewsEvent
   * Module / Part : Inner Event Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Populates the News & Event modal form with an existing item's
   *                 fields and opens the modal in edit mode.
   * Parameters    : item (Object - existing news or event record)
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Sets `isEditingNewsEvent` to `true`
   *   - Condition 2: Provides fallback defaults for optional fields (`type`, `category`)
   *   - Condition 3: Preserves explicit `false` on `isPublished` via `!== undefined`
   * Side Effects  : Updates `isEditingNewsEvent`, `newsEventForm`, and modal state
   * ============================================================================
   */
  const handleOpenEditNewsEvent = (item) => {
    setIsEditingNewsEvent(true);
    setNewsEventForm({
      id: item.id,
      type: item.type || 'NEWS',
      title: item.title || '',
      category: item.category || 'Olympiad Announcement',
      date: item.date || '',
      location: item.location || '',
      description: item.description || '',
      imageUrl: item.imageUrl || '',
      linkUrl: item.linkUrl || '',
      isPublished: item.isPublished !== undefined ? item.isPublished : true
    });
    setShowNewsEventModal(true);
  };

  /**
   * ============================================================================
   * Function      : handleSaveNewsEventSubmit
   * Module / Part : Inner Async Form Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Creates a new News/Event item via POST or updates an existing
   *                 one via PUT, syncs `newsEventsList`, and closes the modal.
   * Parameters    : e (React.FormEvent)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Rejects empty trimmed `newsEventForm.title` with toast
   *   - Condition 2: Branches between `updateNewsEventApi` (edit) and
   *                  `createNewsEventApi` (create) using `isEditingNewsEvent`
   *   - Condition 3: Always clears `isSavingNewsEvent` inside `finally` block
   * Side Effects  : Calls `createNewsEventApi`/`updateNewsEventApi`, updates
   *                 `newsEventsList`, closes modal, and triggers toast
   * ============================================================================
   */
  const handleSaveNewsEventSubmit = async (e) => {
    e.preventDefault();
    if (!newsEventForm.title.trim()) {
      showToast('error', 'Validation Error', 'Please enter an announcement / event title.');
      return;
    }

    setIsSavingNewsEvent(true);
    try {
      if (isEditingNewsEvent && newsEventForm.id) {
        // PUT API: Update existing news/event
        const res = await updateNewsEventApi(newsEventForm.id, newsEventForm);
        const updatedItem = res.item || { ...newsEventForm };
        setNewsEventsList(prev =>
          prev.map(item => item.id === newsEventForm.id ? { ...item, ...updatedItem } : item)
        );
        showToast('success', 'Update Saved', `"${updatedItem.title}" updated successfully! Changes reflect on the website live.`);
      } else {
        // POST API: Create new news/event
        const res = await createNewsEventApi(newsEventForm);
        const newItem = res.item || {
          ...newsEventForm,
          id: `${newsEventForm.type.toLowerCase()}-${Date.now()}`,
          createdAt: new Date().toISOString()
        };
        setNewsEventsList(prev => [newItem, ...prev]);
        showToast('success', 'Published Successfully', `New ${newsEventForm.type === 'EVENT' ? 'Upcoming Event' : 'Latest News'} published to website!`);
      }
      setShowNewsEventModal(false);
    } catch (err) {
      showToast('error', 'Save Failed', err.message || 'Failed to save update in database.');
    } finally {
      setIsSavingNewsEvent(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleDeleteNewsEvent
   * Module / Part : Inner Async Action Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Confirms deletion with the administrator, removes the news or
   *                 event item from the backend, and filters it from local state.
   * Parameters    : id (string - item ID), title (string - display title)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Aborts immediately if `window.confirm` is cancelled
   *   - Condition 2: Tracks row spinner using `delete-news-${id}`
   *   - Condition 3: Filters removed item from `newsEventsList` on success
   * Side Effects  : Shows confirm prompt, calls `deleteNewsEventApi`, updates
   *                 `newsEventsList`, and shows info/error toast
   * ============================================================================
   */
  const handleDeleteNewsEvent = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"?`)) {
      return;
    }
    setActionLoadingId(`delete-news-${id}`);
    try {
      await deleteNewsEventApi(id);
      setNewsEventsList(prev => prev.filter(item => item.id !== id));
      showToast('info', 'Deleted', `"${title}" has been removed.`);
    } catch (err) {
      showToast('error', 'Deletion Failed', err.message || `Could not remove "${title}".`);
    } finally {
      setActionLoadingId(null);
    }
  };

  /**
   * ============================================================================
   * Function      : handleTogglePublishStatus
   * Module / Part : Inner Async Action Handler (TechnikPortal)
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
   * Description   : Toggles the `isPublished` live visibility flag of a news
   *                 or event item between Published (live on home) and Draft.
   * Parameters    : item (Object - news/event record with `id`, `title`, `isPublished`)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Computes inverted boolean `updatedStatus = !item.isPublished`
   *   - Condition 2: Tracks item loading via `toggle-publish-${item.id}`
   *   - Condition 3: Updates `newsEventsList` on success or shows error toast
   * Side Effects  : Calls `updateNewsEventApi`, updates `newsEventsList`, shows toast
   * ============================================================================
   */
  const handleTogglePublishStatus = async (item) => {
    const updatedStatus = !item.isPublished;
    setActionLoadingId(`toggle-publish-${item.id}`);
    try {
      await updateNewsEventApi(item.id, { ...item, isPublished: updatedStatus });
      setNewsEventsList(prev =>
        prev.map(i => i.id === item.id ? { ...i, isPublished: updatedStatus } : i)
      );
      showToast('success', updatedStatus ? 'Published Live' : 'Moved to Draft', `"${item.title}" is now ${updatedStatus ? 'visible live on homepage' : 'hidden (draft)'}.`);
    } catch (err) {
      showToast('error', 'Update Failed', err.message || `Could not update visibility for "${item.title}".`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filter Logic
  const filteredPride = prideNominations.filter(item => {
    const matchesSearch =
      item.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.schoolName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGrade = gradeFilter === 'All' || item.grade === gradeFilter;
    const matchesStatus = statusFilter === 'All' ||
      (statusFilter === 'Selected for Pride Award' ? (item.status?.toLowerCase() === 'selected for pride award') :
        statusFilter === 'Participant' ? (item.status?.toLowerCase() === 'participant') :
          item.status === statusFilter);
    const matchesYear = yearFilter === 'All' || item.submissionDate.includes(yearFilter);
    return matchesSearch && matchesGrade && matchesStatus && matchesYear;
  });

  const filteredOlympiad = olympiadRegistrations.filter(item => {
    const matchesSearch =
      item.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.schoolName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.rollNo.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGrade = gradeFilter === 'All' || item.grade === gradeFilter;
    const matchesTrack = trackFilter === 'All' || item.track.includes(trackFilter);
    const matchesYear = yearFilter === 'All' || item.registeredDate.includes(yearFilter);
    return matchesSearch && matchesGrade && matchesTrack && matchesYear;
  });

  const filteredNewsEvents = newsEventsList.filter(item => {
    const matchesSearch =
      (item.title || '').toLowerCase().includes(newsSearchTerm.toLowerCase()) ||
      (item.category || '').toLowerCase().includes(newsSearchTerm.toLowerCase()) ||
      (item.location || '').toLowerCase().includes(newsSearchTerm.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(newsSearchTerm.toLowerCase());
    const matchesType = newsTypeFilter === 'All' || item.type === newsTypeFilter;
    const matchesStatus =
      newsStatusFilter === 'All' ||
      (newsStatusFilter === 'Published' && item.isPublished) ||
      (newsStatusFilter === 'Draft' && !item.isPublished);
    return matchesSearch && matchesType && matchesStatus;
  });

  const totalPrideCount = prideNominations.length;
  const pendingPrideCount = prideNominations.filter(i => i.status === 'Pending Review').length;
  const totalOlympiadCount = olympiadRegistrations.length;
  const totalNewsCount = newsEventsList.filter(i => i.type === 'NEWS').length;
  const totalEventsCount = newsEventsList.filter(i => i.type === 'EVENT').length;

  // =========================================================================
  // VIEW 1: UNAUTHENTICATED LOGIN & EMAIL OTP VERIFICATION SCREEN
  // =========================================================================
  if (!isAuthenticated) {
    return (
      <div className="technik-portal-login-gate" style={styles.loginPageOverlay}>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
          .technik-portal-login-gate,
          .technik-portal-login-gate * {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
          }
          .technik-portal-login-gate input::-ms-reveal,
          .technik-portal-login-gate input::-ms-clear {
            display: none;
          }
          @keyframes spinSlow {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          .spin-loader {
            animation: spinSlow 0.8s linear infinite;
          }
          @keyframes slideInToast {
            from { opacity: 0; transform: translateY(16px) scale(0.96); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
          @keyframes portalGridDrift {
            0% { background-position: 0 0; }
            100% { background-position: 36px 36px; }
          }
          @keyframes portalAuroraBreathe {
            0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.78; }
            50% { transform: translate3d(24px, 18px, 0) scale(1.08); opacity: 1; }
          }
          @keyframes portalAuroraCounter {
            0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.72; }
            50% { transform: translate3d(-22px, -16px, 0) scale(1.07); opacity: 0.96; }
          }
          @keyframes portalBeamSweepX {
            0% { transform: translateX(-25%); opacity: 0; }
            15% { opacity: 0.65; }
            85% { opacity: 0.65; }
            100% { transform: translateX(125%); opacity: 0; }
          }
          @keyframes portalBeamSweepY {
            0% { transform: translateY(-25%); opacity: 0; }
            15% { opacity: 0.5; }
            85% { opacity: 0.5; }
            100% { transform: translateY(125%); opacity: 0; }
          }
          .portal-pro-backdrop {
            position: fixed;
            inset: 0;
            z-index: 0;
            pointer-events: none;
            overflow: hidden;
          }
          .portal-pro-grid {
            position: absolute;
            inset: -36px;
            background-image:
              linear-gradient(to right, rgba(99, 102, 241, 0.055) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(99, 102, 241, 0.055) 1px, transparent 1px);
            background-size: 36px 36px;
            animation: portalGridDrift 22s linear infinite;
            -webkit-mask-image: radial-gradient(ellipse 85% 80% at 50% 45%, #000 35%, transparent 100%);
            mask-image: radial-gradient(ellipse 85% 80% at 50% 45%, #000 35%, transparent 100%);
          }
          .portal-pro-aurora-indigo {
            position: absolute;
            top: -14%;
            left: 8%;
            width: 560px;
            height: 560px;
            border-radius: 50%;
            background: radial-gradient(circle, rgba(99, 102, 241, 0.16) 0%, rgba(99, 102, 241, 0.04) 45%, transparent 72%);
            animation: portalAuroraBreathe 16s ease-in-out infinite;
          }
          .portal-pro-aurora-violet {
            position: absolute;
            bottom: -16%;
            right: -6%;
            width: 620px;
            height: 620px;
            border-radius: 50%;
            background: radial-gradient(circle, rgba(168, 85, 247, 0.14) 0%, rgba(217, 70, 239, 0.05) 45%, transparent 72%);
            animation: portalAuroraCounter 20s ease-in-out infinite;
          }
          .portal-pro-aurora-sky {
            position: absolute;
            top: 28%;
            right: 14%;
            width: 380px;
            height: 380px;
            border-radius: 50%;
            background: radial-gradient(circle, rgba(56, 189, 248, 0.09) 0%, transparent 70%);
            animation: portalAuroraBreathe 24s ease-in-out 3s infinite;
          }
          .portal-pro-beam-h1 {
            position: absolute;
            top: 22%;
            left: 0;
            width: 32%;
            height: 1px;
            background: linear-gradient(90deg, transparent, rgba(99, 102, 241, 0.45), rgba(139, 92, 246, 0.2), transparent);
            animation: portalBeamSweepX 12s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          }
          .portal-pro-beam-h2 {
            position: absolute;
            top: 72%;
            left: 0;
            width: 28%;
            height: 1px;
            background: linear-gradient(90deg, transparent, rgba(139, 92, 246, 0.35), rgba(56, 189, 248, 0.25), transparent);
            animation: portalBeamSweepX 15s cubic-bezier(0.4, 0, 0.2, 1) 5s infinite;
          }
          .portal-pro-beam-v1 {
            position: absolute;
            left: 62%;
            top: 0;
            width: 1px;
            height: 30%;
            background: linear-gradient(180deg, transparent, rgba(99, 102, 241, 0.35), transparent);
            animation: portalBeamSweepY 14s cubic-bezier(0.4, 0, 0.2, 1) 2.5s infinite;
          }
          @media (prefers-reduced-motion: reduce) {
            *, *::before, *::after {
              animation: none !important;
              transition: none !important;
            }
          }
        `}</style>

        {/* Executive Ambient Background Layer (Precision Grid, Soft Auroras & Subtle Light Beams) */}
      <div className="portal-pro-backdrop" aria-hidden="true">
        <div className="portal-pro-grid" />
        <div className="portal-pro-aurora-indigo" />
        <div className="portal-pro-aurora-violet" />
        <div className="portal-pro-aurora-sky" />
        <div className="portal-pro-beam-h1" />
        <div className="portal-pro-beam-h2" />
        <div className="portal-pro-beam-v1" />
      </div>

      {/* Dark Toast Notification Banner (Bottom-Right) */}
        {toast && (
          <div style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 99999,
            minWidth: '300px',
            maxWidth: '420px',
            background: '#0f172a',
            color: '#ffffff',
            border: '1px solid rgba(255,255,255,0.08)',
            borderLeft: `4px solid ${toast.type === 'success' ? '#10b981' : toast.type === 'error' ? '#f43f5e' : '#6366f1'}`,
            borderRadius: '14px',
            padding: '0.85rem 1.1rem',
            boxShadow: '0 18px 40px -8px rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem',
            animation: 'slideInToast 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
          }}>
            <div style={{ marginTop: '2px', flexShrink: 0 }}>
              {toast.type === 'success' && <CheckCircle2 size={22} color="#34d399" />}
              {toast.type === 'error' && <AlertCircle size={22} color="#f87171" />}
              {toast.type === 'info' && <Sparkles size={22} color="#38bdf8" />}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: '0.95rem', marginBottom: '0.2rem', color: '#ffffff' }}>
                {toast.title}
              </div>
              <div style={{ fontSize: '0.84rem', color: '#e2e8f0', lineHeight: '1.45' }}>
                {toast.message}
              </div>
            </div>
            <button
              onClick={() => setToast(null)}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '2px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <X size={16} />
            </button>
          </div>
        )}

        <div style={styles.loginCard}>

          {/* Header */}
          <div style={styles.loginHeader}>
            <div style={styles.loginLogoBox}>
              <img
                src={logoImg}
                alt="Technik Olympiad Crest"
                style={{ width: '40px', height: '40px', objectFit: 'contain' }}
              />
            </div>
            <h2 style={styles.loginTitle}>Technik Olympiad Administration Portal</h2>
            <p style={styles.loginSub}>
              Authorized Access for Official Olympiad Conductors, Regional Coordinators &amp; Super Admins
            </p>
          </div>

          {authError && (
            <div style={styles.errorBox}>
              <AlertCircle size={16} color="#ef4444" style={{ marginRight: '6px' }} />
              <span>{authError}</span>
            </div>
          )}

          {/* STEP 1: ADMIN CREDENTIALS INPUT */}
          {authStep === 'credentials' && (
            <form onSubmit={handleSendOtp} style={styles.loginForm}>
              <div style={styles.formField}>
                <label style={styles.formLabel}>Official Admin Email Address</label>
                <div style={styles.inputWrapper}>
                  <Mail size={16} color="#2563eb" style={{ marginLeft: '12px' }} />
                  <input
                    type="email"
                    placeholder="e.g. admin@technikolympiad.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    style={styles.authInput}
                    required
                  />
                </div>
              </div>

              <div style={styles.formField}>
                <label style={styles.formLabel}>Security Password</label>
                <div style={{ ...styles.inputWrapper, position: 'relative' }}>
                  <Lock size={16} color="#2563eb" style={{ marginLeft: '12px', flexShrink: 0 }} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter security password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    style={{ ...styles.authInput, paddingRight: '2.5rem' }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    title={showPassword ? 'Hide Password' : 'Show Password'}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      position: 'absolute',
                      right: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#64748b',
                      padding: '4px'
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div style={{ marginBottom: '1.25rem' }}></div>

              <button
                type="submit"
                disabled={isSendingOtp}
                style={{
                  ...styles.primaryAuthBtn,
                  opacity: isSendingOtp ? 0.75 : 1,
                  cursor: isSendingOtp ? 'wait' : 'pointer'
                }}
              >
                {isSendingOtp ? (
                  <>
                    <RefreshCw size={18} className="spin-loader" />
                    <span>Sending Email OTP...</span>
                  </>
                ) : (
                  <>
                    <span>Send Verification OTP to Email</span>
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP 2: EMAIL OTP VERIFICATION */}
          {authStep === 'otp' && (
            <form onSubmit={handleVerifyOtp} style={styles.loginForm}>
              <div style={styles.otpNoticeBox}>
                <Mail size={18} color="#2563eb" />
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>OTP Code Sent to Email</div>
                  <div style={{ fontSize: '0.78rem', color: '#0284c7', fontWeight: 600 }}>{loginEmail}</div>
                </div>
              </div>

              <div style={styles.formField}>
                <label style={styles.formLabel}>Enter 6-Digit Verification OTP</label>
                <div style={styles.inputWrapper}>
                  <KeyRound size={18} color="#2563eb" style={{ marginLeft: '12px' }} />
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={otpValue}
                    onChange={(e) => setOtpValue(e.target.value)}
                    style={{ ...styles.authInput, letterSpacing: '0.25em', fontSize: '1.1rem', fontWeight: 800 }}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <button
                  type="button"
                  onClick={() => setAuthStep('credentials')}
                  style={styles.secondaryAuthBtn}
                >
                  &larr; Back to Email
                </button>
              </div>

              <button
                type="submit"
                disabled={isVerifyingOtp}
                style={{
                  ...styles.primaryAuthBtn,
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  opacity: isVerifyingOtp ? 0.75 : 1,
                  cursor: isVerifyingOtp ? 'wait' : 'pointer'
                }}
              >
                {isVerifyingOtp ? (
                  <>
                    <RefreshCw size={18} className="spin-loader" />
                    <span>Verifying OTP &amp; Accessing...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={18} />
                    <span>Verify OTP &amp; Access Technik Portal</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: AUTHENTICATED TECHNIK PORTAL DASHBOARD
  // =========================================================================
  return (
    <div className="technik-admin-portal technik-portal-bg" style={styles.pageBackground}>
      <style>{`
        @keyframes spinSlow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .spin-loader {
          animation: spinSlow 0.8s linear infinite;
        }
        @keyframes slideInToast {
          from { opacity: 0; transform: translateY(16px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes portalFadeUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulseDot {
          0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.55); }
          70% { box-shadow: 0 0 0 6px rgba(16, 185, 129, 0); }
          100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
        }
        @keyframes pulseIndigo {
          0% { box-shadow: 0 0 0 0 rgba(99, 102, 241, 0.5); }
          70% { box-shadow: 0 0 0 6px rgba(99, 102, 241, 0); }
          100% { box-shadow: 0 0 0 0 rgba(99, 102, 241, 0); }
        }
        @keyframes growBar {
          from { width: 0%; }
        }
        @keyframes portalGridDrift {
          0% { background-position: 0 0; }
          100% { background-position: 36px 36px; }
        }
        @keyframes portalAuroraBreathe {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.78; }
          50% { transform: translate3d(24px, 18px, 0) scale(1.08); opacity: 1; }
        }
        @keyframes portalAuroraCounter {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.72; }
          50% { transform: translate3d(-22px, -16px, 0) scale(1.07); opacity: 0.96; }
        }
        @keyframes portalBeamSweepX {
          0% { transform: translateX(-25%); opacity: 0; }
          15% { opacity: 0.65; }
          85% { opacity: 0.65; }
          100% { transform: translateX(125%); opacity: 0; }
        }
        @keyframes portalBeamSweepY {
          0% { transform: translateY(-25%); opacity: 0; }
          15% { opacity: 0.5; }
          85% { opacity: 0.5; }
          100% { transform: translateY(125%); opacity: 0; }
        }

        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600&display=swap');

        /* Force Plus Jakarta Sans Typography Across the Portal */
        .technik-portal-bg,
        .technik-portal-bg * {
          font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        }

        .technik-portal-bg h1,
        .technik-portal-bg h2,
        .technik-portal-bg h3,
        .technik-portal-bg h4,
        .portal-brand-title,
        .portal-kpi-num,
        .header-title-modern {
          font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
          letter-spacing: -0.025em !important;
        }

        /* Full-Page Light Airy Canvas with Subtle Professional Animated Layer */
        .technik-portal-bg {
          min-height: 100vh;
          width: 100%;
          background-color: #f5f7fb !important;
          padding: 0 !important;
          margin: 0;
          position: relative;
          overflow-x: clip;
          isolation: isolate;
        }

        /* Fixed Precision Ambient Backdrop Layer */
        .portal-pro-backdrop {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }

        .portal-pro-grid {
          position: absolute;
          inset: -36px;
          background-image:
            linear-gradient(to right, rgba(99, 102, 241, 0.055) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(99, 102, 241, 0.055) 1px, transparent 1px);
          background-size: 36px 36px;
          animation: portalGridDrift 22s linear infinite;
          -webkit-mask-image: radial-gradient(ellipse 85% 80% at 60% 45%, #000 35%, transparent 100%);
          mask-image: radial-gradient(ellipse 85% 80% at 60% 45%, #000 35%, transparent 100%);
        }

        .portal-pro-aurora-indigo {
          position: absolute;
          top: -14%;
          left: 8%;
          width: 560px;
          height: 560px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(99, 102, 241, 0.16) 0%, rgba(99, 102, 241, 0.04) 45%, transparent 72%);
          animation: portalAuroraBreathe 16s ease-in-out infinite;
        }

        .portal-pro-aurora-violet {
          position: absolute;
          bottom: -16%;
          right: -6%;
          width: 620px;
          height: 620px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(168, 85, 247, 0.14) 0%, rgba(217, 70, 239, 0.05) 45%, transparent 72%);
          animation: portalAuroraCounter 20s ease-in-out infinite;
        }

        .portal-pro-aurora-sky {
          position: absolute;
          top: 28%;
          right: 14%;
          width: 380px;
          height: 380px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(56, 189, 248, 0.09) 0%, transparent 70%);
          animation: portalAuroraBreathe 24s ease-in-out 3s infinite;
        }

        .portal-pro-beam-h1 {
          position: absolute;
          top: 22%;
          left: 0;
          width: 32%;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(99, 102, 241, 0.45), rgba(139, 92, 246, 0.2), transparent);
          animation: portalBeamSweepX 12s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }

        .portal-pro-beam-h2 {
          position: absolute;
          top: 68%;
          left: 0;
          width: 28%;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(139, 92, 246, 0.35), rgba(56, 189, 248, 0.25), transparent);
          animation: portalBeamSweepX 15s cubic-bezier(0.4, 0, 0.2, 1) 5s infinite;
        }

        .portal-pro-beam-v1 {
          position: absolute;
          left: 58%;
          top: 0;
          width: 1px;
          height: 30%;
          background: linear-gradient(180deg, transparent, rgba(99, 102, 241, 0.35), transparent);
          animation: portalBeamSweepY 14s cubic-bezier(0.4, 0, 0.2, 1) 2.5s infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .portal-pro-grid,
          .portal-pro-aurora-indigo,
          .portal-pro-aurora-violet,
          .portal-pro-aurora-sky,
          .portal-pro-beam-h1,
          .portal-pro-beam-h2,
          .portal-pro-beam-v1 {
            animation: none !important;
          }
        }

        /* Edge-to-Edge Full-Page App Shell */
        .portal-glass-sheet {
          position: relative;
          z-index: 1;
          width: 100%;
          max-width: none;
          min-height: 100vh;
          margin: 0;
          background: transparent;
          border: none;
          border-radius: 0;
          box-shadow: none;
          overflow: visible;
          display: flex;
          align-items: stretch;
        }

        /* Left Dark Gradient Sidebar (270px, fixed full viewport height) */
        .portal-icon-rail {
          width: 270px;
          box-sizing: border-box;
          flex-shrink: 0;
          padding: 22px 16px 18px 16px;
          border-right: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          background:
            radial-gradient(circle at 20% 0%, rgba(99, 102, 241, 0.26) 0%, transparent 48%),
            radial-gradient(circle at 90% 95%, rgba(139, 92, 246, 0.16) 0%, transparent 45%),
            linear-gradient(178deg, #1b1746 0%, #10132e 52%, #080c1c 100%);
          color: #f8fafc;
          border-radius: 0;
          position: fixed;
          top: 0;
          left: 0;
          bottom: 0;
          z-index: 40;
          overflow-y: auto;
          box-shadow: 6px 0 32px -8px rgba(15, 23, 42, 0.35);
        }

        .portal-icon-rail::-webkit-scrollbar {
          width: 4px;
        }
        .portal-icon-rail::-webkit-scrollbar-thumb {
          background: rgba(165, 180, 252, 0.25);
          border-radius: 4px;
        }

        .portal-rail-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 12px;
          background: linear-gradient(135deg, rgba(255, 255, 255, 0.07) 0%, rgba(99, 102, 241, 0.08) 100%);
          border: 1px solid rgba(255, 255, 255, 0.11);
          border-radius: 15px;
          margin-bottom: 20px;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 10px 24px -10px rgba(0, 0, 0, 0.45);
        }

        .portal-brand-logo {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: #ffffff;
          border: 2px solid rgba(251, 191, 36, 0.65);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 3px;
          box-shadow: 0 6px 18px -4px rgba(251, 191, 36, 0.35), 0 4px 12px rgba(0, 0, 0, 0.25);
          flex-shrink: 0;
          position: relative;
          overflow: hidden;
        }

        .portal-brand-text {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .portal-brand-title {
          font-size: 0.94rem;
          font-weight: 800;
          letter-spacing: 0.04em !important;
          color: #ffffff;
          line-height: 1.15;
          white-space: nowrap;
        }

        .portal-brand-subtitle {
          font-size: 0.63rem;
          font-weight: 700;
          color: #a5b4fc;
          text-transform: uppercase;
          letter-spacing: 0.14em;
          margin-top: 3px;
        }

        .portal-rail-section-title {
          font-size: 10px;
          font-weight: 800;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.13em;
          padding: 0 8px 10px 8px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .portal-rail-btn {
          position: relative;
          width: 100%;
          min-height: 45px;
          border-radius: 13px;
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 8px 11px;
          cursor: pointer;
          border: 1px solid transparent;
          background: transparent;
          color: #cbd5e1;
          transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
          text-align: left;
          margin-bottom: 6px;
        }

        .portal-rail-btn:hover {
          background: rgba(255, 255, 255, 0.075);
          color: #ffffff;
          border-color: rgba(255, 255, 255, 0.09);
          transform: translateX(4px);
        }

        .portal-rail-btn.active {
          background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.26);
          box-shadow: 0 12px 24px -8px rgba(99, 102, 241, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.25);
          transform: translateX(0);
        }

        .portal-rail-btn.active::before {
          content: '';
          position: absolute;
          left: -16px;
          top: 9px;
          bottom: 9px;
          width: 4px;
          border-radius: 0 4px 4px 0;
          background: linear-gradient(180deg, #fbbf24 0%, #f97316 100%);
          box-shadow: 0 0 10px rgba(251, 191, 36, 0.7);
        }

        .portal-rail-icon-box {
          width: 32px;
          height: 32px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.11);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          flex-shrink: 0;
          transition: all 0.2s ease;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
        }

        .portal-rail-btn:hover .portal-rail-icon-box {
          background: rgba(255, 255, 255, 0.14);
          border-color: rgba(165, 180, 252, 0.35);
          transform: scale(1.04);
        }

        .portal-rail-btn.active .portal-rail-icon-box {
          background: rgba(255, 255, 255, 0.22);
          border-color: rgba(255, 255, 255, 0.35);
        }

        .portal-rail-label {
          font-size: 0.83rem;
          font-weight: 600;
          color: inherit;
          white-space: nowrap;
          flex: 1;
        }

        .portal-rail-btn.active .portal-rail-label {
          font-weight: 700;
          color: #ffffff;
        }

        .portal-rail-count {
          font-size: 0.68rem;
          font-weight: 700;
          padding: 2px 7px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.09);
          color: #cbd5e1;
          border: 1px solid rgba(255, 255, 255, 0.08);
          font-variant-numeric: tabular-nums;
          flex-shrink: 0;
        }

        .portal-rail-btn.active .portal-rail-count {
          background: rgba(255, 255, 255, 0.22);
          color: #ffffff;
          border-color: rgba(255, 255, 255, 0.25);
        }

        .portal-rail-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #fbbf24;
          box-shadow: 0 0 0 2px rgba(30, 27, 75, 0.9);
          flex-shrink: 0;
        }

        .portal-rail-btn.active .portal-rail-dot {
          background: #fef08a;
          box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.9);
        }

        .portal-rail-footer {
          margin-top: auto;
          padding-top: 14px;
          border-top: 1px solid rgba(255, 255, 255, 0.09);
        }

        .portal-user-badge {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 11px 12px;
          background: linear-gradient(135deg, rgba(255, 255, 255, 0.07) 0%, rgba(99, 102, 241, 0.08) 100%);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 14px;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }

        .portal-user-avatar {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
          border: 1px solid rgba(255, 255, 255, 0.25);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 4px 12px rgba(99, 102, 241, 0.45);
        }

        .portal-user-meta {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .portal-user-title {
          font-size: 0.8rem;
          font-weight: 700;
          color: #ffffff;
          line-height: 1.2;
        }

        .portal-user-status {
          font-size: 0.69rem;
          color: #6ee7b7;
          display: flex;
          align-items: center;
          gap: 6px;
          font-weight: 600;
          margin-top: 2px;
        }

        .portal-status-dot-green {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #10b981;
          animation: pulseDot 2s infinite;
          flex-shrink: 0;
        }

        .portal-pulse-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #6366f1;
          animation: pulseIndigo 2s infinite;
          display: inline-block;
          flex-shrink: 0;
        }

        /* Main Content Area (34px top/bottom, 40px sides, full height) */
        .portal-main-content {
          flex: 1;
          min-width: 0;
          margin-left: 270px;
          min-height: 100vh;
          padding: 34px 40px;
          display: flex;
          flex-direction: column;
          background: transparent;
          border-radius: 0;
        }

        .portal-header-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 24px;
          flex-wrap: nowrap;
        }
        .portal-header-title-group {
          flex: 1 1 auto;
          min-width: 0;
          max-width: 580px;
        }
        .portal-header-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
          flex-wrap: nowrap;
        }
        .portal-header-actions button {
          white-space: nowrap;
        }
        @media (max-width: 980px) {
          .portal-header-row {
            flex-direction: column;
            align-items: flex-start;
          }
          .portal-header-actions {
            flex-wrap: wrap;
          }
        }

        .portal-header-btn-outline:hover {
          border-color: #c7d2fe !important;
          color: #4338ca !important;
          transform: translateY(-2px);
          box-shadow: 0 6px 16px -4px rgba(99, 102, 241, 0.16) !important;
        }
        .portal-header-btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 26px -4px rgba(99, 102, 241, 0.55) !important;
        }
        .portal-header-btn-ghost:hover {
          background: #eef2ff !important;
          color: #4338ca !important;
        }

        /* Compact 4-Card KPI Metric Grid (stays on one line on desktop) */
        .portal-kpi-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
          margin: 18px 0 24px 0;
        }

        .portal-kpi-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          padding: 10px 12px;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease, border-color 0.25s ease;
          position: relative;
          overflow: hidden;
          animation: portalFadeUp 0.5s ease both;
        }

        .portal-kpi-card:nth-child(1) { animation-delay: 0.03s; }
        .portal-kpi-card:nth-child(2) { animation-delay: 0.08s; }
        .portal-kpi-card:nth-child(3) { animation-delay: 0.13s; }
        .portal-kpi-card:nth-child(4) { animation-delay: 0.18s; }

        .portal-kpi-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 26px -8px rgba(99, 102, 241, 0.22);
          border-color: #c7d2fe;
        }

        .portal-kpi-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          margin-bottom: 4px;
        }

        .portal-kpi-label {
          font-size: 10px;
          font-weight: 700;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          line-height: 1.25;
        }

        .portal-kpi-icon {
          width: 26px;
          height: 26px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .kpi-icon-indigo { background: #eef2ff; color: #4338ca; border: 1px solid #c7d2fe; }
        .kpi-icon-emerald { background: #d1fae5; color: #059669; border: 1px solid #a7f3d0; }
        .kpi-icon-blue { background: #dbeafe; color: #2563eb; border: 1px solid #bfdbfe; }
        .kpi-icon-purple { background: #f3e8ff; color: #9333ea; border: 1px solid #e9d5ff; }

        .portal-kpi-num {
          font-size: 22px;
          font-weight: 800;
          color: #0f172a;
          line-height: 1.15;
          letter-spacing: -0.02em;
          margin-bottom: 6px;
        }

        .portal-kpi-badge {
          display: inline-flex;
          align-items: center;
          font-size: 10px;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 999px;
          width: fit-content;
          line-height: 1.35;
        }

        .kpi-badge-amber { background: #fef3c7; color: #d97706; }
        .kpi-badge-indigo { background: #eef2ff; color: #4338ca; }
        .kpi-badge-emerald { background: #d1fae5; color: #059669; }
        .kpi-badge-blue { background: #dbeafe; color: #2563eb; }
        .kpi-badge-purple { background: #f3e8ff; color: #9333ea; }

        /* Compact Small Card Grid & Mini Cards */
        .portal-mini-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 10px;
        }

        .portal-mini-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          padding: 12px 14px;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 8px;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease, border-color 0.25s ease;
          animation: portalFadeUp 0.5s ease both;
        }

        .portal-mini-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 26px -8px rgba(99, 102, 241, 0.22);
          border-color: #c7d2fe;
        }

        .portal-anim-fade {
          animation: portalFadeUp 0.5s ease both;
        }

        .portal-progress-track {
          height: 6px;
          width: 100%;
          border-radius: 999px;
          background: #e2e8f0;
          overflow: hidden;
        }
        .portal-progress-fill {
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, #6366f1 0%, #8b5cf6 100%);
          animation: growBar 0.7s ease both;
        }

        /* Monospace Code Tag for IDs */
        .portal-code-tag {
          font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace !important;
          font-size: 0.72rem;
          color: #4338ca;
          background: #eef2ff;
          padding: 2px 7px;
          border-radius: 6px;
          border: 1px solid #e0e7ff;
          display: inline-block;
          margin-top: 3px;
          max-width: 165px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        /* Table & Row Hover Tint + Fade Up */
        .portal-row {
          transition: background-color 0.15s ease;
          animation: portalFadeUp 0.45s ease both;
        }

        .portal-row:hover {
          background-color: #f5f7ff !important;
        }

        .btn-deactivate:hover {
          background: #fff1f2 !important;
          border-color: #fecdd3 !important;
          color: #e11d48 !important;
        }

        @media (prefers-reduced-motion: reduce) {
          .portal-kpi-card,
          .portal-mini-card,
          .portal-anim-fade,
          .portal-row,
          .portal-status-dot-green,
          .portal-pulse-dot,
          .portal-progress-fill,
          .spin-loader {
            animation: none !important;
          }
          .portal-kpi-card,
          .portal-mini-card,
          .portal-rail-btn,
          .portal-header-btn-outline,
          .portal-header-btn-primary,
          .portal-header-btn-ghost {
            transition: none !important;
            transform: none !important;
          }
          .portal-kpi-card:hover,
          .portal-mini-card:hover,
          .portal-rail-btn:hover {
            transform: none !important;
          }
        }

        /* Responsive Breakpoints */
        @media (max-width: 1100px) {
          .portal-icon-rail {
            width: 220px;
          }
          .portal-main-content {
            margin-left: 220px;
            padding: 26px 24px;
          }
          .portal-kpi-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 820px) {
          .portal-glass-sheet {
            flex-direction: column;
            border-radius: 0;
          }
          .portal-icon-rail {
            width: 100%;
            height: auto;
            min-height: auto;
            max-height: none;
            bottom: auto;
            left: auto;
            flex-direction: row;
            justify-content: flex-start;
            border-right: none;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
            padding: 0.75rem 1rem;
            overflow-x: auto;
            gap: 0.55rem;
            position: sticky;
            top: 0;
            z-index: 20;
            border-radius: 0;
          }
          .portal-rail-brand,
          .portal-rail-section-title,
          .portal-rail-footer {
            display: none;
          }
          .portal-rail-btn {
            width: auto;
            flex-shrink: 0;
            padding: 0.5rem 0.85rem;
            margin-bottom: 0;
          }
          .portal-main-content {
            margin-left: 0;
            min-height: auto;
            padding: 22px 18px;
            border-radius: 0;
          }
          .portal-kpi-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Executive Ambient Background Layer (Precision Grid, Soft Auroras & Subtle Light Beams) */}
      <div className="portal-pro-backdrop" aria-hidden="true">
        <div className="portal-pro-grid" />
        <div className="portal-pro-aurora-indigo" />
        <div className="portal-pro-aurora-violet" />
        <div className="portal-pro-aurora-sky" />
        <div className="portal-pro-beam-h1" />
        <div className="portal-pro-beam-h2" />
        <div className="portal-pro-beam-v1" />
      </div>

      {/* Dark Toast Notification Banner (Bottom-Right) */}
      {toast && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          zIndex: 99999,
          minWidth: '300px',
          maxWidth: '420px',
          background: '#0f172a',
          color: '#ffffff',
          border: '1px solid rgba(255,255,255,0.08)',
          borderLeft: `4px solid ${toast.type === 'success' ? '#10b981' : toast.type === 'error' ? '#f43f5e' : '#6366f1'}`,
          borderRadius: '14px',
          padding: '0.85rem 1.1rem',
          boxShadow: '0 18px 40px -8px rgba(15, 23, 42, 0.45)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.75rem',
          animation: 'slideInToast 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
        }}>
          <div style={{ marginTop: '2px', flexShrink: 0 }}>
            {toast.type === 'success' && <CheckCircle2 size={22} color="#34d399" />}
            {toast.type === 'error' && <AlertCircle size={22} color="#f87171" />}
            {toast.type === 'info' && <Sparkles size={22} color="#38bdf8" />}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800, fontSize: '0.95rem', marginBottom: '0.2rem', color: '#ffffff' }}>
              {toast.title}
            </div>
            <div style={{ fontSize: '0.84rem', color: '#e2e8f0', lineHeight: '1.45' }}>
              {toast.message}
            </div>
          </div>
          <button
            onClick={() => setToast(null)}
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '2px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* One Large Frosted Glass Sheet Container */}
      <div className="portal-glass-sheet">
        {/* Left Icon Rail Navigation */}
        <nav className="portal-icon-rail" aria-label="Section navigation">
          <div>
            <div className="portal-rail-brand">
              <div className="portal-brand-logo">
                <img
                  src={logoImg}
                  alt="Technik Olympiad Crest"
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              </div>
              <div className="portal-brand-text">
                <div className="portal-brand-title">
                  TECHNIK <span style={{ color: '#f97316' }}>OLYMPIAD</span>
                </div>
                <div className="portal-brand-subtitle">Administration Portal</div>
              </div>
            </div>

            <div className="portal-rail-section-title">
              <span>NAVIGATION</span>
              <span style={{ fontSize: '9px', color: '#818cf8', letterSpacing: '0.08em' }}>6 MODULES</span>
            </div>

            <button
              type="button"
              onClick={() => handleSwitchTab('pride-nominations')}
              className={`portal-rail-btn ${activeTab === 'pride-nominations' ? 'active' : ''}`}
              title="Pride Award Nominated Students"
              aria-label="Pride Award Nominated Students"
            >
              <div className="portal-rail-icon-box" aria-hidden="true">🏆</div>
              <span className="portal-rail-label">Pride Nominations</span>
              {pendingPrideCount > 0 ? (
                <span className="portal-rail-dot" />
              ) : (
                <span className="portal-rail-count">{prideNominations.length}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSwitchTab('olympiad-registrations')}
              className={`portal-rail-btn ${activeTab === 'olympiad-registrations' ? 'active' : ''}`}
              title="Olympiad Registered Students"
              aria-label="Olympiad Registered Students"
            >
              <div className="portal-rail-icon-box" aria-hidden="true">🎓</div>
              <span className="portal-rail-label">Olympiad Students</span>
              <span className="portal-rail-count">{olympiadRegistrations.length}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchTab('olympiad-test')}
              className={`portal-rail-btn ${activeTab === 'olympiad-test' ? 'active' : ''}`}
              title="Olympiad Test & Proctoring Portal"
              aria-label="Olympiad Test & Proctoring Portal"
            >
              <div className="portal-rail-icon-box" aria-hidden="true">🖥️</div>
              <span className="portal-rail-label">Test &amp; Proctoring</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchTab('news-events')}
              className={`portal-rail-btn ${activeTab === 'news-events' ? 'active' : ''}`}
              title="Latest News & Upcoming Events"
              aria-label="Latest News & Upcoming Events"
            >
              <div className="portal-rail-icon-box" aria-hidden="true">📢</div>
              <span className="portal-rail-label">News &amp; Events</span>
              {newsEventsList.length > 0 ? (
                <span className="portal-rail-count">{newsEventsList.length}</span>
              ) : (
                <span className="portal-rail-count">0</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSwitchTab('admin-users')}
              className={`portal-rail-btn ${activeTab === 'admin-users' ? 'active' : ''}`}
              title="Conducting Professionals & Admins"
              aria-label="Conducting Professionals & Admins"
            >
              <div className="portal-rail-icon-box" aria-hidden="true">🛡️</div>
              <span className="portal-rail-label">Portal Admins</span>
              <span className="portal-rail-count">{adminUsersList.length}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchTab('study-materials')}
              className={`portal-rail-btn ${activeTab === 'study-materials' ? 'active' : ''}`}
              title="Class & Subject Study Materials"
              aria-label="Class & Subject Study Materials"
            >
              <div className="portal-rail-icon-box" aria-hidden="true">📚</div>
              <span className="portal-rail-label">Study Materials</span>
            </button>
          </div>

          <div className="portal-rail-footer">
            <div className="portal-user-badge">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <div className="portal-user-avatar">
                  <UserCheck size={16} />
                </div>
                <div className="portal-user-meta">
                  <div className="portal-user-title">Super Admin</div>
                  <div className="portal-user-status">
                    <span className="portal-status-dot-green" />
                    <span>Session Active</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  background: 'rgba(255, 255, 255, 0.06)',
                  color: '#cbd5e1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <LogOut size={14} />
              </button>
            </div>
          </div>
        </nav>

        {/* Main Content Area */}
        <main className="portal-main-content">
          {/* Header Action Bar */}
          <header style={{ ...styles.headerCard, paddingBottom: '14px' }}>
            <div className="portal-header-row" style={{ justifyContent: 'flex-end' }}>
              {/* Action Buttons: "+ Add news / event", "+ Add user" & "Sign out" */}
              <div className="portal-header-actions">
                <button
                  onClick={handleOpenAddNewsEvent}
                  className="portal-header-btn-outline"
                  style={styles.addNewsHeaderBtn}
                >
                  <Megaphone size={15} />
                  <span>+ Add news / event</span>
                </button>

                <button
                  onClick={openAddUserModal}
                  className="portal-header-btn-primary"
                  style={styles.addUserHeaderBtn}
                >
                  <UserPlus size={15} />
                  <span>+ Add user</span>
                </button>

                <button
                  onClick={handleLogout}
                  className="portal-header-btn-ghost"
                  style={styles.signOutHeaderBtn}
                >
                  <LogOut size={15} />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </header>

          {/* 4 Compact Small KPI Metric Cards */}
          <section className="portal-kpi-grid" aria-label="Portal statistics">
            <div className="portal-kpi-card">
              <div className="portal-kpi-top">
                <span className="portal-kpi-label">Pride award nominations</span>
                <div className="portal-kpi-icon kpi-icon-indigo"><Trophy size={14} /></div>
              </div>
              <div className="portal-kpi-num">{totalPrideCount}</div>
              <div className={`portal-kpi-badge ${pendingPrideCount > 0 ? 'kpi-badge-amber' : 'kpi-badge-emerald'}`}>
                {pendingPrideCount > 0 ? `${pendingPrideCount} pending review` : 'All reviewed'}
              </div>
            </div>

            <div className="portal-kpi-card">
              <div className="portal-kpi-top">
                <span className="portal-kpi-label">Olympiad registered students</span>
                <div className="portal-kpi-icon kpi-icon-emerald"><UserCheck size={14} /></div>
              </div>
              <div className="portal-kpi-num">{totalOlympiadCount}</div>
              <div className="portal-kpi-badge kpi-badge-emerald">Active registry</div>
            </div>

            <div className="portal-kpi-card">
              <div className="portal-kpi-top">
                <span className="portal-kpi-label">News &amp; event updates</span>
                <div className="portal-kpi-icon kpi-icon-blue"><BellRing size={14} /></div>
              </div>
              <div className="portal-kpi-num">{newsEventsList.length}</div>
              <div className="portal-kpi-badge kpi-badge-blue">{totalNewsCount} news • {totalEventsCount} events</div>
            </div>

            <div className="portal-kpi-card">
              <div className="portal-kpi-top">
                <span className="portal-kpi-label">Conducting professionals</span>
                <div className="portal-kpi-icon kpi-icon-purple"><Users size={14} /></div>
              </div>
              <div className="portal-kpi-num">{adminUsersList.length}</div>
              <div className="portal-kpi-badge kpi-badge-purple">Verified conductors</div>
            </div>
          </section>

          {/* Section Heading (omitted for olympiad-test since OlympiadTestManager renders its own portal header) */}
          {activeTab !== 'olympiad-test' && (
            <div style={styles.sectionHeader} className="portal-anim-fade">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{ fontSize: '22px', lineHeight: 1 }} aria-hidden="true">
                  {activeTab === 'pride-nominations' && '🏆'}
                  {activeTab === 'olympiad-registrations' && '🎓'}
                  {activeTab === 'news-events' && '📢'}
                  {activeTab === 'admin-users' && '🛡️'}
                  {activeTab === 'study-materials' && '📚'}
                </span>
                <h2 style={styles.sectionTitle}>
                  {activeTab === 'pride-nominations' && `Pride award nominated students (${totalPrideCount})`}
                  {activeTab === 'olympiad-registrations' && `Olympiad registered students (${totalOlympiadCount})`}
                  {activeTab === 'news-events' && `Latest news & upcoming events updates (${newsEventsList.length})`}
                  {activeTab === 'admin-users' && `Conducting professionals & admins (${adminUsersList.length})`}
                  {activeTab === 'study-materials' && 'Class & subject curriculum materials (PDF)'}
                </h2>
              </div>
              <p style={styles.sectionDesc}>
                {activeTab === 'pride-nominations' && 'Review school submissions, examine achievement proof files, and issue awards.'}
                {activeTab === 'olympiad-registrations' && 'Review verified student candidates, competition tracks, and exam center allocations.'}
                {activeTab === 'news-events' && 'Add, update, publish and manage announcements that appear live on the website cards.'}
                {activeTab === 'admin-users' && 'Authorized administrators and exam conducting officers. Soft delete & portal-only roles supported.'}
                {activeTab === 'study-materials' && 'Upload protected PDF curriculum materials by class and subject for read-only, TECHNIK-watermarked viewing in school portals.'}
              </p>
            </div>
          )}

          {/* Filter Control Bar for News & Events */}
          {activeTab === 'news-events' && (
            <div style={styles.filterBar}>
              <div style={styles.searchWrapper}>
                <Search size={16} color="#94a3b8" style={{ marginLeft: '10px' }} />
                <input
                  type="text"
                  placeholder="Search news & events by title, category or venue..."
                  value={newsSearchTerm}
                  onChange={(e) => setNewsSearchTerm(e.target.value)}
                  style={styles.searchInput}
                />
              </div>

              <div style={styles.filterGroup}>
                <span style={styles.filterLabel}><Filter size={13} /> Type:</span>
                <select
                  value={newsTypeFilter}
                  onChange={(e) => setNewsTypeFilter(e.target.value)}
                  style={styles.selectInput}
                >
                  <option value="All">All Updates ({newsEventsList.length})</option>
                  <option value="NEWS">Latest News Only ({totalNewsCount})</option>
                  <option value="EVENT">Upcoming Events Only ({totalEventsCount})</option>
                </select>

                <span style={styles.filterLabel}>Visibility:</span>
                <select
                  value={newsStatusFilter}
                  onChange={(e) => setNewsStatusFilter(e.target.value)}
                  style={styles.selectInput}
                >
                  <option value="All">All Visibility</option>
                  <option value="Published">Published Live on Home</option>
                  <option value="Draft">Draft (Hidden)</option>
                </select>
              </div>
            </div>
          )}

          {/* Filter Control Bar for Nominations & Registrations */}
          {activeTab !== 'admin-users' && activeTab !== 'news-events' && activeTab !== 'olympiad-test' && activeTab !== 'study-materials' && (
            <div style={styles.filterBar}>
              <div style={styles.searchWrapper}>
                <Search size={16} color="#94a3b8" style={{ marginLeft: '10px' }} />
                <input
                  type="text"
                  placeholder="Search by student name, school name or ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={styles.searchInput}
                />
              </div>

              <div style={styles.filterGroup}>
                <span style={styles.filterLabel}><Filter size={13} /> Grade:</span>
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  style={styles.selectInput}
                >
                  <option value="All">All Grades</option>
                  <option value="Grade 3">Grade 3</option>
                  <option value="Grade 4">Grade 4</option>
                  <option value="Grade 5">Grade 5</option>
                  <option value="Grade 6">Grade 6</option>
                  <option value="Grade 7">Grade 7</option>
                  <option value="Grade 8">Grade 8</option>
                  <option value="Grade 9">Grade 9</option>
                  <option value="Grade 10">Grade 10</option>
                  <option value="Grade 11">Grade 11</option>
                  <option value="Grade 12">Grade 12</option>
                </select>

                <span style={styles.filterLabel}>Year:</span>
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  style={styles.selectInput}
                >
                  <option value="All">All Years</option>
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                </select>

                {activeTab === 'pride-nominations' ? (
                  <>
                    <span style={styles.filterLabel}>Status:</span>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      style={styles.selectInput}
                    >
                      <option value="All">All Statuses</option>
                      <option value="Pending Review">Pending Review</option>
                      <option value="Approved">Approved</option>
                      <option value="Selected for Pride Award">Selected for Pride Award</option>
                      <option value="Participant">Participant</option>
                      <option value="Award Issued">Award Issued</option>
                    </select>
                  </>
                ) : (
                  <>
                    <span style={styles.filterLabel}>Track:</span>
                    <select
                      value={trackFilter}
                      onChange={(e) => setTrackFilter(e.target.value)}
                      style={styles.selectInput}
                    >
                      <option value="All">All Tracks</option>
                      <option value="Robotics">Robotics</option>
                      <option value="Coding">Coding</option>
                      <option value="Mental Maths">Mental Maths</option>
                      <option value="AI">AI &amp; Machine Learning</option>
                    </select>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB CONTENT 1: PRIDE AWARD NOMINATIONS */}
          {activeTab === 'pride-nominations' && (
            <div style={styles.tableCard} className="portal-anim-fade">
              <div style={styles.tableHeader}>
                <h3 style={styles.tableTitle}>
                  <Trophy size={17} color="#6366f1" style={{ marginRight: '8px' }} />
                  Students Nominated for Technik Pride Award
                </h3>
                <span style={styles.tableSubtitle}>Review school submissions, examine achievement proof files, and issue awards.</span>
              </div>

              <div style={styles.tableResponsive}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th style={styles.th}>ID &amp; Student Name</th>
                      <th style={styles.th}>School &amp; Location</th>
                      <th style={styles.th}>Grade</th>
                      <th style={styles.th}>Achievement Category</th>
                      <th style={styles.th}>Proof Document</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Admin Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPride.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={styles.emptyTd}>No nominated students found matching filter criteria.</td>
                      </tr>
                    ) : (
                      filteredPride.map((item) => (
                        <tr key={item.id} className="portal-row" style={styles.tr}>
                          <td style={styles.td}>
                            <div style={styles.studentNameText}>{item.studentName}</div>
                            <div className="portal-code-tag">{item.id}</div>
                          </td>
                          <td style={styles.td}>
                            <div style={styles.schoolNameText}>{item.schoolName}</div>
                            <div style={styles.subText}>{item.schoolCity}</div>
                          </td>
                          <td style={styles.td}>
                            <span style={styles.gradeBadge}>{item.grade}</span>
                          </td>
                          <td style={styles.td}>
                            <div style={styles.categoryText}>{item.category}</div>
                            <div style={styles.achievementDesc} title={item.achievementTitle}>{item.achievementTitle}</div>
                          </td>
                          <td style={styles.td}>
                            {item.proofFile ? (
                              <a
                                href={item.proofFile.startsWith('http') ? item.proofFile : `${PRIDE_AWARD_API_URL}${item.proofFile}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={styles.fileLink}
                                title="Click to view/download uploaded proof"
                              >
                                <FileText size={13} style={{ marginRight: '4px' }} />
                                <span>{item.proofFile.split('/').pop()}</span>
                                <ExternalLink size={11} style={{ marginLeft: '4px' }} />
                              </a>
                            ) : (
                              <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>No file</span>
                            )}
                          </td>
                          <td style={styles.td}>
                            {(item.status === 'Selected for Pride Award' || item.status === 'selected for pride award') && (
                              <span style={{ ...styles.statusBadge, background: '#dbeafe', color: '#2563eb', border: '1px solid #bfdbfe' }}>
                                <Star size={12} style={{ marginRight: '4px' }} fill="#2563eb" /> Selected for Pride Award
                              </span>
                            )}
                            {(item.status === 'Participant' || item.status === 'participant') && (
                              <span style={{ ...styles.statusBadge, background: '#ffe4e6', color: '#e11d48', border: '1px solid #fecdd3' }}>
                                <X size={12} style={{ marginRight: '4px' }} /> Participant
                              </span>
                            )}
                            {item.status === 'Approved' && (
                              <span style={{ ...styles.statusBadge, background: '#d1fae5', color: '#059669', border: '1px solid #a7f3d0' }}>
                                <CheckCircle2 size={12} style={{ marginRight: '4px' }} /> Approved
                              </span>
                            )}
                            {item.status === 'Award Issued' && (
                              <span style={{ ...styles.statusBadge, background: '#f3e8ff', color: '#9333ea', border: '1px solid #e9d5ff' }}>
                                <Award size={12} style={{ marginRight: '4px' }} /> Award Issued
                              </span>
                            )}
                            {(item.status === 'Pending Review' || item.status === 'Submitted & Under Review' || (!item.status)) && (
                              <span style={{ ...styles.statusBadge, background: '#fef3c7', color: '#d97706', border: '1px solid #fde68a' }}>
                                <Clock size={12} style={{ marginRight: '4px' }} /> Pending Review
                              </span>
                            )}
                          </td>
                          <td style={styles.td}>
                            <div style={styles.actionBtnGroup}>
                              {/* 1. Pending Review: Admin approves or rejects nomination */}
                              {(item.status === 'Pending Review' || item.status === 'Submitted & Under Review' || !item.status) && (
                                <>
                                  <button
                                    onClick={() => handleApproveNomination(item.id)}
                                    disabled={actionLoadingId === `approve-${item.id}`}
                                    style={{
                                      ...styles.approveBtn,
                                      opacity: actionLoadingId === `approve-${item.id}` ? 0.7 : 1,
                                      cursor: actionLoadingId === `approve-${item.id}` ? 'wait' : 'pointer'
                                    }}
                                    title="Approve Nomination"
                                  >
                                    {actionLoadingId === `approve-${item.id}` ? (
                                      <RefreshCw size={13} className="spin-loader" />
                                    ) : (
                                      <Check size={13} />
                                    )}
                                    <span>{actionLoadingId === `approve-${item.id}` ? 'Approving...' : 'Approve'}</span>
                                  </button>

                                  <button
                                    onClick={() => handleRejectNomination(item.id)}
                                    disabled={actionLoadingId === `reject-${item.id}`}
                                    style={{
                                      ...styles.rejectBtn,
                                      opacity: actionLoadingId === `reject-${item.id}` ? 0.7 : 1,
                                      cursor: actionLoadingId === `reject-${item.id}` ? 'wait' : 'pointer'
                                    }}
                                    title="Reject - Mark as Participant"
                                  >
                                    {actionLoadingId === `reject-${item.id}` ? (
                                      <RefreshCw size={13} className="spin-loader" />
                                    ) : (
                                      <X size={13} />
                                    )}
                                    <span>{actionLoadingId === `reject-${item.id}` ? 'Rejecting...' : 'Reject'}</span>
                                  </button>
                                </>
                              )}

                              {/* 2. After Approval: Shortlist and Reject buttons */}
                              {item.status === 'Approved' && (
                                <>
                                  <button
                                    onClick={() => handleShortlistNomination(item.id)}
                                    disabled={actionLoadingId === `shortlist-${item.id}`}
                                    style={{
                                      ...styles.shortlistBtn,
                                      opacity: actionLoadingId === `shortlist-${item.id}` ? 0.7 : 1,
                                      cursor: actionLoadingId === `shortlist-${item.id}` ? 'wait' : 'pointer'
                                    }}
                                    title="Shortlist - Selected for Pride Award"
                                  >
                                    {actionLoadingId === `shortlist-${item.id}` ? (
                                      <RefreshCw size={13} className="spin-loader" />
                                    ) : (
                                      <Star size={13} fill="#ffffff" />
                                    )}
                                    <span>{actionLoadingId === `shortlist-${item.id}` ? 'Shortlisting...' : 'Shortlist'}</span>
                                  </button>

                                  <button
                                    onClick={() => handleRejectNomination(item.id)}
                                    disabled={actionLoadingId === `reject-${item.id}`}
                                    style={{
                                      ...styles.rejectBtn,
                                      opacity: actionLoadingId === `reject-${item.id}` ? 0.7 : 1,
                                      cursor: actionLoadingId === `reject-${item.id}` ? 'wait' : 'pointer'
                                    }}
                                    title="Reject - Mark as Participant"
                                  >
                                    {actionLoadingId === `reject-${item.id}` ? (
                                      <RefreshCw size={13} className="spin-loader" />
                                    ) : (
                                      <X size={13} />
                                    )}
                                    <span>{actionLoadingId === `reject-${item.id}` ? 'Rejecting...' : 'Reject'}</span>
                                  </button>
                                </>
                              )}

                              {/* 3. Shortlisted (Selected for Pride Award): Option to Issue Award or Reject to Participant */}
                              {(item.status === 'Selected for Pride Award' || item.status === 'selected for pride award') && (
                                <>
                                  <button
                                    onClick={() => handleIssueAward(item.id)}
                                    disabled={actionLoadingId === `award-${item.id}`}
                                    style={{
                                      ...styles.awardBtn,
                                      opacity: actionLoadingId === `award-${item.id}` ? 0.7 : 1,
                                      cursor: actionLoadingId === `award-${item.id}` ? 'wait' : 'pointer'
                                    }}
                                    title="Issue Pride Award"
                                  >
                                    {actionLoadingId === `award-${item.id}` ? (
                                      <RefreshCw size={13} className="spin-loader" />
                                    ) : (
                                      <Trophy size={13} />
                                    )}
                                    <span>{actionLoadingId === `award-${item.id}` ? 'Issuing...' : 'Issue Award'}</span>
                                  </button>

                                  <button
                                    onClick={() => handleRejectNomination(item.id)}
                                    disabled={actionLoadingId === `reject-${item.id}`}
                                    style={{
                                      ...styles.rejectBtn,
                                      opacity: actionLoadingId === `reject-${item.id}` ? 0.7 : 1,
                                      cursor: actionLoadingId === `reject-${item.id}` ? 'wait' : 'pointer'
                                    }}
                                    title="Change to Participant"
                                  >
                                    {actionLoadingId === `reject-${item.id}` ? (
                                      <RefreshCw size={13} className="spin-loader" />
                                    ) : (
                                      <X size={13} />
                                    )}
                                    <span>{actionLoadingId === `reject-${item.id}` ? 'Rejecting...' : 'Reject'}</span>
                                  </button>
                                </>
                              )}

                              {/* 4. Participant (Rejected): Option to Shortlist if reconsidered */}
                              {(item.status === 'Participant' || item.status === 'participant') && (
                                <button
                                  onClick={() => handleShortlistNomination(item.id)}
                                  disabled={actionLoadingId === `shortlist-${item.id}`}
                                  style={{
                                    ...styles.shortlistBtn,
                                    opacity: actionLoadingId === `shortlist-${item.id}` ? 0.7 : 1,
                                    cursor: actionLoadingId === `shortlist-${item.id}` ? 'wait' : 'pointer'
                                  }}
                                  title="Shortlist for Pride Award"
                                >
                                  {actionLoadingId === `shortlist-${item.id}` ? (
                                    <RefreshCw size={13} className="spin-loader" />
                                  ) : (
                                    <Star size={13} fill="#ffffff" />
                                  )}
                                  <span>{actionLoadingId === `shortlist-${item.id}` ? 'Shortlisting...' : 'Reopen'}</span>
                                </button>
                              )}

                              {/* 5. Award Issued */}
                              {item.status === 'Award Issued' && (
                                <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 700 }}>Completed</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB CONTENT 2: OLYMPIAD REGISTERED STUDENTS */}
          {activeTab === 'olympiad-registrations' && (
            <div className="portal-anim-fade">
              {filteredOlympiad.length === 0 ? (
                <div style={{ ...styles.tableCard, ...styles.emptyTd }}>
                  No registered students found matching filter criteria.
                </div>
              ) : (
                <div className="portal-mini-grid">
                  {filteredOlympiad.map((item, idx) => (
                    <div
                      key={item.rollNo || idx}
                      className="portal-mini-card"
                      style={{ animationDelay: `${Math.min(idx * 0.04, 0.35)}s` }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a', lineHeight: 1.25 }}>
                            {item.studentName}
                          </div>
                          <div className="portal-code-tag">{item.rollNo}</div>
                        </div>
                        <span style={{ ...styles.gradeBadge, fontSize: '10px', padding: '2px 7px', flexShrink: 0 }}>
                          {item.grade}
                        </span>
                      </div>

                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.78rem', color: '#1e293b' }}>{item.schoolName}</div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                          Track: <strong style={{ color: '#4338ca' }}>{item.track}</strong>
                        </div>
                        <div style={{ fontSize: '0.71rem', color: '#64748b', marginTop: '2px' }}>
                          Hub: {item.examCenter} • Reg: {item.registeredDate}
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid #f1f5f9' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: '#d1fae5',
                          color: '#059669'
                        }}>
                          <CheckCircle2 size={11} /> {item.verificationStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB CONTENT: OLYMPIAD TEST & PROCTORING PORTAL */}
          {activeTab === 'olympiad-test' && (
            <OlympiadTestManager
              registeredStudents={olympiadRegistrations.flatMap(reg => reg.students || [])}
              onShowToast={showToast}
            />
          )}

          {/* TAB CONTENT 3: ADMIN USERS ROSTER */}
          {activeTab === 'admin-users' && (
            <div style={styles.tableCard} className="portal-anim-fade">
              <div style={{ ...styles.tableHeader, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h3 style={styles.tableTitle}>
                    <Users size={17} color="#6366f1" style={{ marginRight: '8px' }} />
                    Registered Technik Conducting Professionals &amp; Admins
                  </h3>
                  <span style={styles.tableSubtitle}>
                    Authorized administrators and exam conducting officers. Soft delete &amp; portal-only roles supported.
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: '#475569', cursor: 'pointer', background: '#f1f5f9', padding: '0.4rem 0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <input
                      type="checkbox"
                      checked={showDeactivatedUsers}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setShowDeactivatedUsers(checked);
                        reloadAdminUsers(checked);
                      }}
                      style={{ cursor: 'pointer' }}
                    />
                    Show Deactivated ({adminUsersList.filter(u => u.deleted).length})
                  </label>

                  <button
                    onClick={() => {
                      reloadPortalRoles();
                      setShowRolesModal(true);
                    }}
                    style={{
                      ...styles.addUserBtnSmall,
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      color: '#1e293b',
                      boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)'
                    }}
                  >
                    <Shield size={14} color="#64748B" /> Portal Roles
                  </button>

                  <button
                    onClick={openAddUserModal}
                    style={styles.addUserBtnSmall}
                  >
                    <UserPlus size={14} /> + Add User
                  </button>
                </div>
              </div>

              <div style={styles.tableResponsive}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th style={styles.th}>Admin ID &amp; Full Name</th>
                      <th style={styles.th}>Official Email &amp; Contact</th>
                      <th style={styles.th}>Access Role</th>
                      <th style={styles.th}>Assigned Zone</th>
                      <th style={styles.th}>Date Registered</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminUsersList.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={styles.emptyTd}>No portal users found.</td>
                      </tr>
                    ) : (
                      adminUsersList.map((usr) => (
                        <tr key={usr.id} className="portal-row" style={{ ...styles.tr, opacity: usr.deleted ? 0.65 : 1 }}>
                          <td style={styles.td}>
                            <div style={styles.studentNameText}>{usr.name}</div>
                            <div className="portal-code-tag">{usr.id}</div>
                          </td>
                          <td style={styles.td}>
                            <div style={styles.schoolNameText}>{usr.email}</div>
                            <div style={styles.subText}>{usr.mobile}</div>
                          </td>
                          <td style={styles.td}>
                            <select
                              value={usr.roleId || usr.role}
                              disabled={usr.deleted}
                              onChange={(e) => {
                                const val = e.target.value;
                                const selectedRole = portalRolesList.find(r => r.id === val || r.code === val || r.name === val);
                                const rId = selectedRole ? selectedRole.id : '';
                                const rName = selectedRole ? selectedRole.name : val;
                                handleAssignRole(usr.id, rId, rName);
                              }}
                              style={styles.roleSelect}
                            >
                              {portalRolesList.length > 0 ? (
                                portalRolesList.map(r => (
                                  <option key={r.id} value={r.id}>{r.name}</option>
                                ))
                              ) : (
                                <>
                                  <option value="Super Admin">Super Admin</option>
                                  <option value="Regional Olympiad Admin">Regional Olympiad Admin</option>
                                  <option value="Pride Award Evaluator">Pride Award Evaluator</option>
                                  <option value="Academic Evaluator">Academic Evaluator</option>
                                  <option value="Exam Center Inspector">Exam Center Inspector</option>
                                </>
                              )}
                            </select>
                          </td>
                          <td style={styles.td}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>{usr.zone}</div>
                          </td>
                          <td style={styles.td}>
                            <div style={styles.subText}>{usr.addedDate}</div>
                          </td>
                          <td style={styles.td}>
                            {usr.deleted ? (
                              <span style={styles.statusBadgeDeleted}>
                                <AlertCircle size={12} style={{ marginRight: '4px' }} /> Deactivated
                              </span>
                            ) : (
                              <span style={styles.statusBadgeActive}>
                                <CheckCircle2 size={12} style={{ marginRight: '4px' }} /> Active &amp; Verified
                              </span>
                            )}
                          </td>
                          <td style={styles.td}>
                            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                              {usr.deleted ? (
                                <button
                                  onClick={() => handleRestoreUser(usr)}
                                  title="Restore deactivated portal user"
                                  style={{
                                    padding: '0.35rem 0.65rem',
                                    fontSize: '0.75rem',
                                    fontWeight: 600,
                                    borderRadius: '6px',
                                    border: '1px solid #A7F3D0',
                                    background: '#ECFDF5',
                                    color: '#065F46',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px'
                                  }}
                                >
                                  <RotateCcw size={12} /> Restore
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleSoftDeleteUser(usr)}
                                  title="Deactivate (soft-delete) portal user"
                                  className="btn-deactivate"
                                  style={styles.deactivateBtn}
                                >
                                  <Trash2 size={12} /> Deactivate
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB CONTENT 4: LATEST NEWS & UPCOMING EVENTS MANAGEMENT */}
          {activeTab === 'news-events' && (
            <div className="portal-anim-fade">
              <div style={{ ...styles.tableCard, marginBottom: '12px' }}>
                <div style={{ ...styles.tableHeader, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', borderBottom: 'none' }}>
                  <div>
                    <h3 style={styles.tableTitle}>
                      <BellRing size={17} color="#8b5cf6" style={{ marginRight: '8px' }} />
                      Latest News &amp; Upcoming Events Updates
                    </h3>
                    <span style={styles.tableSubtitle}>
                      Add, update, publish and manage announcements that appear live on the website cards.
                    </span>
                  </div>
                  <button
                    onClick={handleOpenAddNewsEvent}
                    className="portal-header-btn-primary"
                    style={styles.addUserBtnSmall}
                  >
                    <PlusCircle size={15} /> + Add News / Event
                  </button>
                </div>
              </div>

              {filteredNewsEvents.length === 0 ? (
                <div style={{ ...styles.tableCard, ...styles.emptyTd }}>
                  No news or events found matching filter criteria. Click "+ Add News / Event" to publish an update.
                </div>
              ) : (
                <div className="portal-mini-grid">
                  {filteredNewsEvents.map((item, idx) => (
                    <div
                      key={item.id}
                      className="portal-mini-card"
                      style={{ animationDelay: `${Math.min(idx * 0.04, 0.35)}s` }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '10px',
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          textTransform: 'uppercase',
                          background: item.type === 'EVENT' ? '#fef3c7' : '#f3e8ff',
                          color: item.type === 'EVENT' ? '#d97706' : '#9333ea',
                          border: `1px solid ${item.type === 'EVENT' ? '#fde68a' : '#e9d5ff'}`
                        }}>
                          {item.type === 'EVENT' ? <CalendarDays size={10} /> : <Newspaper size={10} />}
                          {item.type}
                        </span>
                        <span style={{ fontSize: '11px', fontWeight: 600, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={11} /> {item.date || 'Active / Live'}
                        </span>
                      </div>

                      <div>
                        <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.88rem', lineHeight: 1.3 }}>
                          {item.title}
                        </div>
                        {item.description && (
                          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px', lineHeight: 1.4 }}>
                            {item.description.length > 90 ? `${item.description.substring(0, 90)}...` : item.description}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                        <span style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          color: '#2563eb',
                          background: '#dbeafe',
                          padding: '2px 7px',
                          borderRadius: '6px'
                        }}>
                          {item.category || 'General'}
                        </span>
                        <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
                          {item.location || (item.linkUrl ? `Link: ${item.linkUrl}` : 'Website Homepage')}
                        </span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                        <button
                          onClick={() => handleTogglePublishStatus(item)}
                          disabled={actionLoadingId === `toggle-publish-${item.id}`}
                          style={{
                            background: item.isPublished ? '#d1fae5' : '#f1f5f9',
                            color: item.isPublished ? '#059669' : '#64748b',
                            border: `1px solid ${item.isPublished ? '#a7f3d0' : '#e2e8f0'}`,
                            padding: '3px 9px',
                            borderRadius: '999px',
                            fontSize: '10px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                          title="Click to toggle live website visibility"
                        >
                          {item.isPublished ? (
                            <>
                              <CheckCircle2 size={11} /> Live on Home
                            </>
                          ) : (
                            <>
                              <Clock size={11} /> Draft (Hidden)
                            </>
                          )}
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            onClick={() => handleOpenEditNewsEvent(item)}
                            style={{
                              background: '#eef2ff',
                              border: '1px solid #c7d2fe',
                              borderRadius: '7px',
                              padding: '4px 8px',
                              color: '#4338ca',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 700
                            }}
                            title="Edit News / Event (PUT)"
                          >
                            <Edit3 size={12} /> Edit
                          </button>
                          <button
                            onClick={() => handleDeleteNewsEvent(item.id, item.title)}
                            disabled={actionLoadingId === `delete-news-${item.id}`}
                            style={{
                              background: '#ffe4e6',
                              border: '1px solid #fecdd3',
                              borderRadius: '7px',
                              padding: '4px 8px',
                              color: '#e11d48',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 700
                            }}
                            title="Delete item"
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB CONTENT 6: STUDY MATERIALS UPLOAD & CATALOG */}
          {activeTab === 'study-materials' && (
            <AdminStudyMaterialsManager adminEmail={loginEmail} />
          )}

        </main>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: "+ ADD / EDIT NEWS & EVENT" (Add / Update via POST / PUT API)       */}
      {/* ========================================================================= */}
      {showNewsEventModal && (
        <div style={styles.modalOverlay}>
          <div style={{ ...styles.addUserModalCard, maxWidth: '640px' }}>
            <div style={styles.modalHeaderRow}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Megaphone size={20} color="#6366f1" />
                <h3 style={styles.modalHeaderTitle}>
                  {isEditingNewsEvent ? 'Update News / Event Announcement' : 'Add Latest News or Upcoming Event'}
                </h3>
              </div>
              <button
                onClick={() => setShowNewsEventModal(false)}
                style={styles.closeModalBtn}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveNewsEventSubmit} style={styles.modalForm}>
              {/* Type selector */}
              <div style={styles.formField}>
                <label style={styles.formLabel}>Update Category Type <span style={{ color: '#ef4444' }}>*</span></label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => setNewsEventForm({ ...newsEventForm, type: 'NEWS' })}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '10px',
                      border: newsEventForm.type === 'NEWS' ? '2px solid #8b5cf6' : '1px solid #cbd5e1',
                      background: newsEventForm.type === 'NEWS' ? '#f5f3ff' : '#ffffff',
                      color: newsEventForm.type === 'NEWS' ? '#6d28d9' : '#475569',
                      fontWeight: 800,
                      fontSize: '0.88rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      cursor: 'pointer'
                    }}
                  >
                    <Newspaper size={16} /> Latest News Article
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewsEventForm({ ...newsEventForm, type: 'EVENT' })}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '10px',
                      border: newsEventForm.type === 'EVENT' ? '2px solid #ea580c' : '1px solid #cbd5e1',
                      background: newsEventForm.type === 'EVENT' ? '#fff7ed' : '#ffffff',
                      color: newsEventForm.type === 'EVENT' ? '#c2410c' : '#475569',
                      fontWeight: 800,
                      fontSize: '0.88rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      cursor: 'pointer'
                    }}
                  >
                    <CalendarDays size={16} /> Upcoming Event Schedule
                  </button>
                </div>
              </div>

              {/* Title */}
              <div style={styles.formField}>
                <label style={styles.formLabel}>Title / Headline <span style={{ color: '#ef4444' }}>*</span></label>
                <input
                  type="text"
                  placeholder={newsEventForm.type === 'EVENT' ? 'e.g. National Robotics Championship 2026' : 'e.g. Technik Pride Award 2026 Registrations Open'}
                  value={newsEventForm.title}
                  onChange={(e) => setNewsEventForm({ ...newsEventForm, title: e.target.value })}
                  style={styles.modalInput}
                  required
                />
              </div>

              {/* Category & Date in 2 cols */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '1rem' }}>
                <div style={styles.formField}>
                  <label style={styles.formLabel}>Category Tag</label>
                  <select
                    value={newsEventForm.category}
                    onChange={(e) => setNewsEventForm({ ...newsEventForm, category: e.target.value })}
                    style={styles.modalSelect}
                  >
                    <option value="Olympiad Announcement">Olympiad Announcement</option>
                    <option value="Technik Pride Award">Technik Pride Award</option>
                    <option value="National Championship">National Championship</option>
                    <option value="District Level Schedule">District Level Schedule</option>
                    <option value="State Level Competition">State Level Competition</option>
                    <option value="Results & Merit List">Results &amp; Merit List</option>
                    <option value="Curriculum & Guidelines">Curriculum &amp; Guidelines</option>
                    <option value="Webinar & Workshop">Webinar &amp; Workshop</option>
                  </select>
                </div>

                <div style={styles.formField}>
                  <label style={styles.formLabel}>Date / Timeline Display</label>
                  <input
                    type="text"
                    placeholder="e.g. 15 Oct 2026 or Ongoing"
                    value={newsEventForm.date}
                    onChange={(e) => setNewsEventForm({ ...newsEventForm, date: e.target.value })}
                    style={styles.modalInput}
                  />
                </div>
              </div>

              {/* Location & Link in 2 cols */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '1rem' }}>
                <div style={styles.formField}>
                  <label style={styles.formLabel}>Venue / Location {newsEventForm.type === 'EVENT' ? '(For Event)' : '(Optional)'}</label>
                  <input
                    type="text"
                    placeholder="e.g. Online & State Centers"
                    value={newsEventForm.location}
                    onChange={(e) => setNewsEventForm({ ...newsEventForm, location: e.target.value })}
                    style={styles.modalInput}
                  />
                </div>

                <div style={styles.formField}>
                  <label style={styles.formLabel}>Action Link / Route</label>
                  <input
                    type="text"
                    placeholder="e.g. /catalog, /awards, /verification"
                    value={newsEventForm.linkUrl}
                    onChange={(e) => setNewsEventForm({ ...newsEventForm, linkUrl: e.target.value })}
                    style={styles.modalInput}
                  />
                </div>
              </div>

              {/* Description */}
              <div style={styles.formField}>
                <label style={styles.formLabel}>Summary / Description</label>
                <textarea
                  rows={3}
                  placeholder="Enter detailed description or announcement details..."
                  value={newsEventForm.description}
                  onChange={(e) => setNewsEventForm({ ...newsEventForm, description: e.target.value })}
                  style={{ ...styles.modalInput, resize: 'vertical', minHeight: '75px' }}
                />
              </div>

              {/* Is Published Toggle */}
              <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <input
                  type="checkbox"
                  id="publishLiveCheck"
                  checked={newsEventForm.isPublished}
                  onChange={(e) => setNewsEventForm({ ...newsEventForm, isPublished: e.target.checked })}
                  style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#8b5cf6' }}
                />
                <label htmlFor="publishLiveCheck" style={{ fontSize: '0.86rem', fontWeight: 700, color: '#1e293b', cursor: 'pointer' }}>
                  Publish immediately and display live on Homepage cards
                </label>
              </div>

              <div style={styles.modalFooterRow}>
                <button
                  type="button"
                  onClick={() => setShowNewsEventModal(false)}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSavingNewsEvent}
                  style={{
                    ...styles.submitUserBtn,
                    background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
                    boxShadow: '0 4px 14px rgba(139, 92, 246, 0.35)',
                    opacity: isSavingNewsEvent ? 0.75 : 1,
                    cursor: isSavingNewsEvent ? 'wait' : 'pointer'
                  }}
                >
                  {isSavingNewsEvent ? (
                    <>
                      <RefreshCw size={16} className="spin-loader" />
                      <span>Saving Update in PostgreSQL...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      <span>{isEditingNewsEvent ? 'Update & Save Changes (PUT)' : 'Publish Update to PostgreSQL (POST)'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: "+ ADD USER" (Add Technik Conducting Professional / Admin)       */}
      {/* ========================================================================= */}
      {showAddUserModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.addUserModalCard}>

            <div style={styles.modalHeaderRow}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <UserPlus size={20} color="#6366f1" />
                <h3 style={styles.modalHeaderTitle}>Add Technik Conducting Professional / Admin</h3>
              </div>
              <button
                onClick={() => setShowAddUserModal(false)}
                style={styles.closeModalBtn}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateUserSubmit} style={styles.modalForm}>
              <div style={styles.formField}>
                <label style={styles.formLabel}>Full Name <span style={{ color: '#ef4444' }}>*</span></label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Sunita Kulkarni"
                  value={newAdminUser.name}
                  onChange={(e) => setNewAdminUser({ ...newAdminUser, name: e.target.value })}
                  style={styles.modalInput}
                  required
                />
              </div>

              <div style={styles.formField}>
                <label style={styles.formLabel}>Official Email Address <span style={{ color: '#ef4444' }}>*</span></label>
                <input
                  type="email"
                  placeholder="e.g. sunita.k@technikolympiad.com"
                  value={newAdminUser.email}
                  onChange={(e) => setNewAdminUser({ ...newAdminUser, email: e.target.value })}
                  style={styles.modalInput}
                  required
                />
              </div>

              <div style={styles.formField}>
                <label style={styles.formLabel}>Mobile Number</label>
                <input
                  type="text"
                  placeholder="e.g. +91 98450 67890"
                  value={newAdminUser.mobile}
                  onChange={(e) => setNewAdminUser({ ...newAdminUser, mobile: e.target.value })}
                  style={styles.modalInput}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '1rem' }}>
                <div style={styles.formField}>
                  <label style={styles.formLabel}>Assigned Access Role</label>
                  <select
                    value={newAdminUser.roleId || newAdminUser.role}
                    onChange={(e) => {
                      const selectedVal = e.target.value;
                      const selectedR = portalRolesList.find(r => r.id === selectedVal || r.name === selectedVal || r.code === selectedVal);
                      setNewAdminUser({
                        ...newAdminUser,
                        role: selectedR ? selectedR.name : selectedVal,
                        roleId: selectedR ? selectedR.id : ''
                      });
                    }}
                    style={styles.modalSelect}
                  >
                    {portalRolesList.length > 0 ? (
                      portalRolesList.map(r => (
                        <option key={r.id} value={r.id}>{r.name} ({r.code})</option>
                      ))
                    ) : (
                      <>
                        <option value="Super Admin">Super Admin</option>
                        <option value="Regional Olympiad Admin">Regional Olympiad Admin</option>
                        <option value="Pride Award Evaluator">Pride Award Evaluator</option>
                        <option value="Academic Evaluator">Academic Evaluator</option>
                        <option value="Exam Center Inspector">Exam Center Inspector</option>
                      </>
                    )}
                  </select>
                </div>

                <div style={styles.formField}>
                  <label style={styles.formLabel}>Assigned Zone / Region</label>
                  <select
                    value={newAdminUser.zone}
                    onChange={(e) => setNewAdminUser({ ...newAdminUser, zone: e.target.value })}
                    style={styles.modalSelect}
                  >
                    <option value="South Zone (Chennai)">South Zone (Chennai)</option>
                    <option value="North Zone (Delhi)">North Zone (Delhi)</option>
                    <option value="West Zone (Mumbai)">West Zone (Mumbai)</option>
                    <option value="East Zone (Kolkata)">East Zone (Kolkata)</option>
                    <option value="Central Headquarters">Central Headquarters</option>
                  </select>
                </div>
              </div>

              <div style={styles.modalFooterRow}>
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isCreatingUser}
                  style={{
                    ...styles.submitUserBtn,
                    opacity: isCreatingUser ? 0.75 : 1,
                    cursor: isCreatingUser ? 'wait' : 'pointer'
                  }}
                >
                  {isCreatingUser ? (
                    <>
                      <RefreshCw size={16} className="spin-loader" />
                      <span>Registering User...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus size={16} />
                      <span>Register &amp; Issue Passcode</span>
                    </>
                  )}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: PORTAL ROLES MANAGEMENT (Strictly for Technik Portal users)       */}
      {/* ========================================================================= */}
      {showRolesModal && (
        <div style={styles.modalOverlay}>
          <div style={{ ...styles.addUserModalCard, maxWidth: '720px' }}>
            <div style={styles.modalHeaderRow}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Shield size={22} color="#6366f1" />
                <div>
                  <h3 style={styles.modalHeaderTitle}>Technik Portal Roles Management</h3>
                  <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                    Roles created here apply ONLY to Technik Portal staff/admin accounts and not to schools or students.
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowRolesModal(false)}
                style={styles.closeModalBtn}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              marginBottom: '1.25rem',
              fontSize: '0.8rem',
              color: '#1e40af',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <ShieldAlert size={18} color="#2563eb" />
              <span>
                <strong>Portal Isolation Enforced:</strong> These roles are marked <code>portal_only = TRUE</code> in the database. School logins (<code>SchoolDetails</code>) and student logins (<code>StudentDetails</code>) cannot be assigned these roles.
              </span>
            </div>

            {/* List of Roles */}
            <div style={{ maxHeight: '260px', overflowY: 'auto', marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {portalRolesList.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#64748b', padding: '1rem', fontSize: '0.85rem' }}>
                  No roles found. Loading roles...
                </div>
              ) : (
                portalRolesList.map(role => (
                  <div key={role.id} style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.75rem 1rem',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc'
                  }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>{role.name}</span>
                        <span style={{ fontSize: '0.72rem', background: '#e0e7ff', color: '#4338ca', padding: '0.15rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>{role.code}</span>
                        <span style={{ fontSize: '0.68rem', background: '#dcfce7', color: '#15803d', padding: '0.15rem 0.4rem', borderRadius: '4px', fontWeight: 700 }}>PORTAL ONLY</span>
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px' }}>{role.description || 'Standard portal role for Technik Olympiad operations.'}</div>
                    </div>
                    {role.code !== 'SUPER_ADMIN' && (
                      <button
                        onClick={() => handleDeletePortalRole(role)}
                        title="Delete Role"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#ef4444',
                          cursor: 'pointer',
                          padding: '0.25rem'
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Create New Portal Role Form */}
            <form onSubmit={handleCreatePortalRole} style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a', marginBottom: '0.75rem' }}>
                + Add New Technik Portal Role
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div>
                  <label style={styles.formLabel}>Role Name <span style={{ color: '#ef4444' }}>*</span></label>
                  <input
                    type="text"
                    placeholder="e.g. Lead Academic Auditor"
                    value={newPortalRole.name}
                    onChange={(e) => setNewPortalRole({ ...newPortalRole, name: e.target.value })}
                    style={styles.modalInput}
                    required
                  />
                </div>
                <div>
                  <label style={styles.formLabel}>Role Code <span style={{ color: '#ef4444' }}>*</span></label>
                  <input
                    type="text"
                    placeholder="e.g. ACADEMIC_AUDITOR"
                    value={newPortalRole.code}
                    onChange={(e) => setNewPortalRole({ ...newPortalRole, code: e.target.value.toUpperCase().replace(/\s+/g, '_') })}
                    style={styles.modalInput}
                    required
                  />
                </div>
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={styles.formLabel}>Description</label>
                <input
                  type="text"
                  placeholder="e.g. Audits question papers and student evaluation records"
                  value={newPortalRole.description}
                  onChange={(e) => setNewPortalRole({ ...newPortalRole, description: e.target.value })}
                  style={styles.modalInput}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowRolesModal(false)}
                  style={styles.cancelBtn}
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isCreatingRole}
                  style={{
                    ...styles.submitUserBtn,
                    background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                    opacity: isCreatingRole ? 0.7 : 1
                  }}
                >
                  {isCreatingRole ? 'Creating...' : '+ Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

const styles = {
  // Login Screen Styles
  loginPageOverlay: {
    position: 'relative',
    isolation: 'isolate',
    minHeight: '100vh',
    backgroundColor: '#f5f7fb',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2.5rem 1.5rem',
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
  },
  loginCard: {
    position: 'relative',
    zIndex: 1,
    background: '#FFFFFF',
    border: '1px solid #e2e8f0',
    borderRadius: '20px',
    padding: '2.5rem',
    maxWidth: '460px',
    width: '100%',
    boxShadow: '0 24px 60px -16px rgba(15, 23, 42, 0.12)',
  },
  loginHeader: {
    textAlign: 'center',
    marginBottom: '1.75rem',
  },
  loginLogoBox: {
    width: '60px',
    height: '60px',
    borderRadius: '16px',
    background: '#ffffff',
    border: '2px solid rgba(251, 191, 36, 0.65)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 1.15rem auto',
    boxShadow: '0 8px 22px -6px rgba(99, 102, 241, 0.28)',
  },
  loginTitle: {
    fontSize: '1.35rem',
    fontWeight: 800,
    color: '#0F172A',
    marginBottom: '0.4rem',
    letterSpacing: '-0.02em',
  },
  loginSub: {
    fontSize: '0.84rem',
    color: '#64748B',
    lineHeight: '1.45',
  },
  errorBox: {
    background: '#FEF2F2',
    border: '1px solid #FECACA',
    borderRadius: '10px',
    padding: '0.75rem 1rem',
    fontSize: '0.84rem',
    color: '#991B1B',
    display: 'flex',
    alignItems: 'center',
    marginBottom: '1.25rem',
  },
  loginForm: {
    display: 'flex',
    flexDirection: 'column',
  },
  formField: {
    marginBottom: '1.25rem',
    display: 'flex',
    flexDirection: 'column',
  },
  formLabel: {
    fontSize: '0.82rem',
    fontWeight: 700,
    color: '#0F172A',
    marginBottom: '0.45rem',
  },
  inputWrapper: {
    display: 'flex',
    alignItems: 'center',
    background: '#F8FAFC',
    border: '1px solid #CBD5E1',
    borderRadius: '10px',
    overflow: 'hidden',
    boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.02)',
    transition: 'all 0.2s ease',
  },
  authInput: {
    width: '100%',
    background: 'transparent',
    border: 'none',
    padding: '0.8rem 0.95rem',
    color: '#0F172A',
    fontSize: '0.9rem',
    fontWeight: 600,
    outline: 'none',
  },
  primaryAuthBtn: {
    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '12px',
    padding: '0.85rem 1.35rem',
    fontSize: '0.92rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    boxShadow: '0 8px 20px -4px rgba(99, 102, 241, 0.45)',
    transition: 'all 0.2s ease',
  },
  secondaryAuthBtn: {
    background: '#FFFFFF',
    color: '#64748B',
    border: '1px solid #CBD5E1',
    borderRadius: '10px',
    padding: '0.7rem 1.15rem',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  otpNoticeBox: {
    background: '#F0FDF4',
    border: '1px solid #BBF7D0',
    borderRadius: '10px',
    padding: '0.85rem 1.15rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    marginBottom: '1.25rem',
  },

  // Authenticated Portal Dashboard Styles
  container: {
    minHeight: '100vh',
    padding: '2.5rem 1.5rem',
    fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },
  pageBackground: {
    minHeight: '100vh',
    width: '100%',
    padding: 0,
    margin: 0,
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    backgroundColor: '#f5f7fb',
  },
  headerCard: {
    background: 'transparent',
    borderRadius: '0',
    padding: '0 0 8px 0',
    color: '#0f172a',
    marginBottom: '0',
    boxShadow: 'none',
    border: 'none',
  },
  headerContent: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: '1.25rem',
  },
  headerTitleGroup: {
    maxWidth: '760px',
  },
  adminBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '11px',
    fontWeight: 800,
    color: '#4338ca',
    background: '#eef2ff',
    padding: '5px 12px',
    borderRadius: '999px',
    border: '1px solid #c7d2fe',
    letterSpacing: '0.08em',
    marginBottom: '12px',
    textTransform: 'uppercase',
  },
  headerTitle: {
    fontSize: '44px',
    fontWeight: 800,
    lineHeight: 1.08,
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important",
    margin: '0 0 8px 0',
    background: 'linear-gradient(135deg, #0f172a 0%, #4338ca 55%, #8b5cf6 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    color: '#0f172a',
    letterSpacing: '-0.03em',
  },
  headerDesc: {
    fontSize: '0.92rem',
    color: '#64748b',
    lineHeight: '1.55',
    margin: 0,
  },
  headerActionsBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
  },
  addNewsHeaderBtn: {
    background: '#ffffff',
    color: '#0f172a',
    border: '1px solid #e2e8f0',
    padding: '0.65rem 1.15rem',
    borderRadius: '12px',
    fontSize: '0.84rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
    transition: 'all 0.2s ease',
  },
  addUserHeaderBtn: {
    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
    color: '#ffffff',
    border: 'none',
    padding: '0.65rem 1.2rem',
    borderRadius: '12px',
    fontSize: '0.84rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    boxShadow: '0 8px 20px -4px rgba(99, 102, 241, 0.45)',
    transition: 'all 0.2s ease',
  },
  signOutHeaderBtn: {
    background: 'transparent',
    color: '#64748b',
    border: '1px solid transparent',
    padding: '0.65rem 1rem',
    borderRadius: '12px',
    fontSize: '0.84rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    transition: 'all 0.2s ease',
  },

  // Active Section Header Inside Main Area
  sectionHeader: {
    margin: '0 0 14px 0',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  sectionTitle: {
    fontSize: '24px',
    fontWeight: 800,
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important",
    color: '#0f172a',
    letterSpacing: '-0.02em',
    margin: 0,
  },
  sectionDesc: {
    fontSize: '0.85rem',
    color: '#64748b',
    margin: 0,
    lineHeight: '1.45',
  },

  // Legacy metric / tab fallbacks for safety
  metricsGrid: { display: 'none' },
  metricCard: { display: 'none' },
  metricIcon: { display: 'none' },
  metricVal: { display: 'none' },
  metricLbl: { display: 'none' },
  tabBar: { display: 'none' },
  tabBtn: { display: 'none' },

  filterBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.85rem',
    background: '#ffffff',
    padding: '12px 16px',
    borderRadius: '14px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
    marginBottom: '16px',
  },
  searchWrapper: {
    display: 'flex',
    alignItems: 'center',
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    flex: '1 1 280px',
    maxWidth: '420px',
  },
  searchInput: {
    border: 'none',
    background: 'transparent',
    padding: '0.65rem 0.85rem',
    fontSize: '0.86rem',
    width: '100%',
    color: '#0F172A',
    outline: 'none',
  },
  filterGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
    flexWrap: 'wrap',
  },
  filterLabel: {
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#64748B',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
  selectInput: {
    padding: '0.5rem 0.8rem',
    borderRadius: '10px',
    border: '1px solid #e2e8f0',
    fontSize: '0.82rem',
    outline: 'none',
    background: '#f8fafc',
    color: '#0f172a',
    fontWeight: 600,
    cursor: 'pointer',
  },
  tableCard: {
    background: '#ffffff',
    borderRadius: '16px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 4px 16px -4px rgba(15, 23, 42, 0.04)',
    overflow: 'hidden',
  },
  tableHeader: {
    padding: '16px 20px',
    borderBottom: '1px solid #e2e8f0',
    background: '#ffffff',
  },
  tableTitle: {
    fontSize: '1rem',
    fontWeight: 800,
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important",
    color: '#0f172a',
    letterSpacing: '-0.02em',
    display: 'flex',
    alignItems: 'center',
    marginBottom: '0.2rem',
  },
  tableSubtitle: {
    fontSize: '0.8rem',
    color: '#64748b',
  },
  tableResponsive: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  thRow: {
    background: '#f8fafc',
    borderBottom: '1px solid #e2e8f0',
  },
  th: {
    padding: '11px 16px',
    fontSize: '11px',
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
  },
  tr: {
    borderBottom: '1px solid #F1F5F9',
    transition: 'background-color 0.15s ease',
  },
  td: {
    padding: '1rem 1.25rem',
    verticalAlign: 'middle',
  },
  studentNameText: {
    fontWeight: 700,
    fontSize: '0.9rem',
    color: '#0F172A',
  },
  schoolNameText: {
    fontWeight: 600,
    fontSize: '0.85rem',
    color: '#1E293B',
  },
  subText: {
    fontSize: '0.76rem',
    color: '#64748B',
    fontWeight: 500,
    marginTop: '0.15rem',
  },
  gradeBadge: {
    display: 'inline-block',
    fontSize: '0.74rem',
    fontWeight: 700,
    color: '#4338ca',
    background: '#eef2ff',
    border: '1px solid #c7d2fe',
    padding: '0.24rem 0.6rem',
    borderRadius: '8px',
  },
  rollNoBadge: {
    display: 'inline-block',
    fontSize: '0.74rem',
    fontWeight: 600,
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    color: '#0F172A',
    background: '#F1F5F9',
    border: '1px solid #CBD5E1',
    padding: '0.2rem 0.55rem',
    borderRadius: '6px',
    marginTop: '0.2rem',
  },
  categoryText: {
    fontSize: '0.84rem',
    fontWeight: 700,
    color: '#0F172A',
  },
  achievementDesc: {
    fontSize: '0.76rem',
    color: '#64748B',
    maxWidth: '260px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  trackText: {
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#0F172A',
  },
  fileLink: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#4338ca',
    textDecoration: 'none',
  },
  statusBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '0.74rem',
    fontWeight: 700,
    padding: '0.28rem 0.65rem',
    borderRadius: '9999px',
    whiteSpace: 'nowrap',
  },
  statusBadgeActive: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '0.74rem',
    fontWeight: 700,
    padding: '0.28rem 0.65rem',
    borderRadius: '9999px',
    whiteSpace: 'nowrap',
    background: '#ECFDF5',
    border: '1px solid #A7F3D0',
    color: '#065F46',
  },
  statusBadgeDeleted: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '0.74rem',
    fontWeight: 700,
    padding: '0.28rem 0.65rem',
    borderRadius: '9999px',
    whiteSpace: 'nowrap',
    background: '#FEF2F2',
    border: '1px solid #FECACA',
    color: '#991B1B',
  },
  roleSelect: {
    fontSize: '0.78rem',
    fontWeight: 600,
    color: '#0F172A',
    background: '#F8FAFC',
    border: '1px solid #CBD5E1',
    borderRadius: '8px',
    padding: '0.35rem 0.65rem',
    cursor: 'pointer',
    outline: 'none',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
    transition: 'border-color 0.15s ease',
  },
  deactivateBtn: {
    padding: '0.35rem 0.65rem',
    fontSize: '0.75rem',
    fontWeight: 600,
    borderRadius: '6px',
    border: '1px solid #E2E8F0',
    background: '#FFFFFF',
    color: '#64748B',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    transition: 'all 0.15s ease',
  },
  actionBtnGroup: {
    display: 'flex',
    gap: '0.45rem',
    alignItems: 'center',
  },
  approveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    background: '#059669',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.38rem 0.72rem',
    fontSize: '0.73rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(5, 150, 105, 0.25)',
  },
  awardBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    background: '#9333ea',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.38rem 0.72rem',
    fontSize: '0.73rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(147, 51, 234, 0.25)',
  },
  shortlistBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    background: '#4338ca',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.38rem 0.72rem',
    fontSize: '0.73rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(67, 56, 202, 0.25)',
  },
  rejectBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    background: '#e11d48',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.38rem 0.72rem',
    fontSize: '0.73rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(225, 29, 72, 0.22)',
  },
  addUserBtnSmall: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
    color: '#ffffff',
    border: 'none',
    borderRadius: '10px',
    padding: '0.5rem 0.95rem',
    fontSize: '0.8rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 6px 16px -4px rgba(99, 102, 241, 0.45)',
  },
  emptyTd: {
    padding: '3rem',
    textAlign: 'center',
    color: '#64748B',
    fontSize: '0.9rem',
    fontWeight: 500,
  },

  // Modal Styles (Clean Crisp Modals)
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(15, 23, 42, 0.45)',
    backdropFilter: 'blur(6px)',
    WebkitBackdropFilter: 'blur(6px)',
    zIndex: 9999,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1.5rem',
  },
  addUserModalCard: {
    background: '#FFFFFF',
    borderRadius: '20px',
    maxWidth: '540px',
    width: '100%',
    padding: '2rem 2.25rem',
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.12)',
    border: '1px solid #E2E8F0',
    maxHeight: '90vh',
    overflowY: 'auto',
  },
  modalHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1.5rem',
    paddingBottom: '1rem',
    borderBottom: '1px solid #E2E8F0',
  },
  modalHeaderTitle: {
    fontSize: '1.2rem',
    fontWeight: 800,
    color: '#0F172A',
    margin: 0,
    letterSpacing: '-0.01em',
  },
  closeModalBtn: {
    background: '#F1F5F9',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    color: '#64748B',
    padding: '0.35rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.2s ease',
  },
  modalForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  modalInput: {
    width: '100%',
    padding: '0.7rem 0.95rem',
    borderRadius: '10px',
    border: '1px solid #CBD5E1',
    fontSize: '0.86rem',
    outline: 'none',
    color: '#0F172A',
    background: '#F8FAFC',
    boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.02)',
  },
  modalSelect: {
    width: '100%',
    padding: '0.7rem 0.95rem',
    borderRadius: '10px',
    border: '1px solid #CBD5E1',
    fontSize: '0.84rem',
    outline: 'none',
    background: '#F8FAFC',
    color: '#0F172A',
    fontWeight: 600,
  },
  modalFooterRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '1.5rem',
    paddingTop: '1.25rem',
    borderTop: '1px solid #E2E8F0',
  },
  cancelBtn: {
    background: '#FFFFFF',
    color: '#64748B',
    border: '1px solid #CBD5E1',
    borderRadius: '10px',
    padding: '0.7rem 1.25rem',
    fontSize: '0.84rem',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  submitUserBtn: {
    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '0.7rem 1.35rem',
    fontSize: '0.86rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    boxShadow: '0 8px 20px -4px rgba(99, 102, 241, 0.45)',
    transition: 'all 0.2s ease',
  }
};
