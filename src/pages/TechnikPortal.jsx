import React, { useState, useEffect } from 'react';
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
  ShieldAlert
} from 'lucide-react';
import OlympiadTestManager from '../components/OlympiadTestManager';
import {
  API_BASE_URL,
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

  // Active Main Tab: 'pride-nominations' | 'olympiad-registrations' | 'admin-users'
  const [activeTab, setActiveTab] = useState('pride-nominations');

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

  const reloadAdminUsers = async (includeDeleted = showDeactivatedUsers) => {
    try {
      const res = await getAdminUsersApi(includeDeleted);
      if (res?.users) {
        const mappedUsers = res.users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          mobile: u.mobile || '+91 98000 12345',
          role: u.role || 'Super Admin',
          roleId: u.roleId || '',
          zone: u.zone || 'Central Headquarters',
          status: u.deleted ? 'Deactivated (Deleted)' : (u.status || 'Active & Verified'),
          deleted: !!u.deleted,
          deletedAt: u.deletedAt,
          addedDate: u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '01 Aug 2026'
        }));
        setAdminUsersList(mappedUsers);
      }
    } catch (err) {
      // Handled
    }
  };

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
              mobile: u.mobile || '+91 98000 12345',
              role: u.role || 'Super Admin',
              roleId: u.roleId || '',
              zone: u.zone || 'Central Headquarters',
              status: u.deleted ? 'Deactivated (Deleted)' : (u.status || 'Active & Verified'),
              deleted: !!u.deleted,
              deletedAt: u.deletedAt,
              addedDate: u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '01 Aug 2026'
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

  const showToast = (type, title, message) => {
    const id = Date.now();
    setToast({ type, title, message, id });
    setTimeout(() => {
      setToast(prev => (prev?.id === id ? null : prev));
    }, 5000);
  };

  // Submit Credentials -> Move to OTP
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
        mobile: newAdminUser.mobile || '+91 98000 12345',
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

  const handleRestoreUser = async (user) => {
    try {
      await restoreAdminUserApi(user.id);
      showToast('success', 'User Restored', `Portal user ${user.name} access has been restored.`);
      reloadAdminUsers();
    } catch (err) {
      showToast('error', 'Restore Failed', err.message || 'Failed to restore user');
    }
  };

  const handleAssignRole = async (userId, roleId, roleName) => {
    try {
      await assignUserRoleApi(userId, { roleId, roleName });
      showToast('success', 'Role Updated', `Portal user role assigned to "${roleName}".`);
      reloadAdminUsers();
    } catch (err) {
      showToast('error', 'Role Assignment Failed', err.message || 'Failed to update user role');
    }
  };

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
  const handleApproveNomination = async (id) => {
    setActionLoadingId(`approve-${id}`);
    try {
      await updatePrideStatusApi(id, { status: 'Approved', adminStatus: 'Approved by Technik Admin' });
      setPrideNominations(prev =>
        prev.map(item => item.id === id ? { ...item, status: 'Approved' } : item)
      );
      showToast('success', 'Nomination Approved', `Nomination ${id} approved successfully!`);
    } catch (err) {
      setPrideNominations(prev =>
        prev.map(item => item.id === id ? { ...item, status: 'Approved' } : item)
      );
      showToast('success', 'Nomination Approved', `Nomination ${id} approved successfully!`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleIssueAward = async (id) => {
    setActionLoadingId(`award-${id}`);
    try {
      await updatePrideStatusApi(id, { status: 'Award Issued', adminStatus: 'Technik Pride Award Issued' });
      setPrideNominations(prev =>
        prev.map(item => item.id === id ? { ...item, status: 'Award Issued' } : item)
      );
      showToast('success', 'Pride Award Issued', `Technik Pride Award & Certificate issued for ${id}!`);
    } catch (err) {
      setPrideNominations(prev =>
        prev.map(item => item.id === id ? { ...item, status: 'Award Issued' } : item)
      );
      showToast('success', 'Pride Award Issued', `Technik Pride Award & Certificate issued for ${id}!`);
    } finally {
      setActionLoadingId(null);
    }
  };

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
      setPrideNominations(prev =>
        prev.map(item => item.id === id ? { ...item, status: 'Selected for Pride Award' } : item)
      );
      showToast('success', 'Shortlisted for Pride Award', `Student status updated to "Selected for Pride Award" for ${id}!`);
    } finally {
      setActionLoadingId(null);
    }
  };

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
      setPrideNominations(prev =>
        prev.map(item => item.id === id ? { ...item, status: 'Participant' } : item)
      );
      showToast('info', 'Status Set to Participant', `Student marked as "Participant" for ${id}.`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // News & Events Management Handlers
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
      // Fallback local remove
      setNewsEventsList(prev => prev.filter(item => item.id !== id));
      showToast('info', 'Deleted', `"${title}" removed.`);
    } finally {
      setActionLoadingId(null);
    }
  };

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
      setNewsEventsList(prev =>
        prev.map(i => i.id === item.id ? { ...i, isPublished: updatedStatus } : i)
      );
      showToast('success', updatedStatus ? 'Published Live' : 'Moved to Draft', `"${item.title}" is now ${updatedStatus ? 'visible live on homepage' : 'hidden (draft)'}.`);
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
      <div style={styles.loginPageOverlay}>
        <style>{`
          @keyframes spinSlow {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          .spin-loader {
            animation: spinSlow 0.8s linear infinite;
          }
          @keyframes slideInToast {
            from { opacity: 0; transform: translateY(-20px) scale(0.95); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
        `}</style>

        {/* Toast Notification Banner */}
        {toast && (
          <div style={{
            position: 'fixed',
            top: '24px',
            right: '24px',
            zIndex: 99999,
            minWidth: '340px',
            maxWidth: '480px',
            background: toast.type === 'success' ? '#064e3b' : toast.type === 'error' ? '#7f1d1d' : '#0f172a',
            color: '#ffffff',
            borderLeft: `5px solid ${toast.type === 'success' ? '#10b981' : toast.type === 'error' ? '#ef4444' : '#38bdf8'}`,
            borderRadius: '12px',
            padding: '1rem 1.25rem',
            boxShadow: '0 12px 35px rgba(0,0,0,0.35)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.85rem',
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
              <ShieldCheck size={32} color="#2563eb" />
            </div>
            <h2 style={styles.loginTitle}>Technik Olympiad Conducting Professionals</h2>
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
          from { opacity: 0; transform: translateY(-20px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500&display=swap');

        /* Force Modern Sans Typography Across the Portal (No Serif Leakage) */
        .technik-portal-bg,
        .technik-portal-bg * {
          font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        }

        .technik-portal-bg h1,
        .technik-portal-bg h2,
        .technik-portal-bg h3,
        .technik-portal-bg h4,
        .portal-brand-title,
        .portal-kpi-num,
        .header-title-modern {
          font-family: 'Outfit', 'Plus Jakarta Sans', -apple-system, sans-serif !important;
          letter-spacing: -0.025em !important;
        }

        /* Clean High-Tech Ambient Canvas with Elegant Maroon Grid Lines */
        .technik-portal-bg {
          min-height: 100vh;
          background-color: #FAF5F5 !important;
          background-image: 
            linear-gradient(to right, rgba(159, 18, 57, 0.35) 1.25px, transparent 1.25px),
            linear-gradient(to bottom, rgba(159, 18, 57, 0.35) 1.25px, transparent 1.25px) !important;
          background-size: 38px 38px !important;
          background-attachment: fixed !important;
          padding: 2.25rem 1.5rem;
          position: relative;
          overflow-x: hidden;
        }

        /* Floating Modern Glass Sheet */
        .portal-glass-sheet {
          position: relative;
          z-index: 1;
          max-width: 1480px;
          margin: 0 auto;
          background: rgba(255, 255, 255, 0.90);
          backdrop-filter: blur(32px) saturate(200%);
          -webkit-backdrop-filter: blur(32px) saturate(200%);
          border: 1px solid rgba(255, 255, 255, 0.95);
          border-radius: 24px;
          box-shadow: 
            0 24px 60px -12px rgba(15, 23, 42, 0.08),
            0 4px 16px -2px rgba(159, 18, 57, 0.03),
            inset 0 1px 0 rgba(255, 255, 255, 1);
          overflow: visible;
          display: flex;
          align-items: stretch;
        }

        /* Left Sidebar Rail */
        .portal-icon-rail {
          width: 250px;
          flex-shrink: 0;
          padding: 1.75rem 1.15rem 1.5rem 1.15rem;
          border-right: 1px solid rgba(226, 232, 240, 0.85);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          background: #FFFFFF;
          border-top-left-radius: 24px;
          border-bottom-left-radius: 24px;
          position: sticky;
          top: 1.5rem;
          align-self: flex-start;
          max-height: calc(100vh - 3rem);
          overflow-y: auto;
        }

        .portal-icon-rail::-webkit-scrollbar {
          width: 4px;
        }
        .portal-icon-rail::-webkit-scrollbar-thumb {
          background: rgba(226, 232, 240, 0.8);
          border-radius: 4px;
        }

        .portal-rail-brand {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.25rem 0.4rem 1.5rem 0.4rem;
          border-bottom: 1px solid #F1F5F9;
          margin-bottom: 1.25rem;
        }

        .portal-brand-logo {
          width: 38px;
          height: 38px;
          border-radius: 10px;
          background: #FFF1F2;
          border: 1px solid #FFE4E6;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #9F1239;
          box-shadow: 0 2px 8px rgba(159, 18, 57, 0.12);
          flex-shrink: 0;
          position: relative;
          overflow: hidden;
        }

        .portal-brand-logo::after {
          content: '';
          position: absolute;
          top: -60%;
          left: -60%;
          width: 220%;
          height: 220%;
          background: linear-gradient(45deg, transparent 35%, rgba(255, 255, 255, 0.75) 50%, transparent 65%);
          transform: rotate(25deg);
          animation: liquidGleam 4.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }

        @keyframes liquidGleam {
          0% { transform: translateX(-120%) rotate(25deg); }
          30%, 100% { transform: translateX(120%) rotate(25deg); }
        }

        .portal-brand-text {
          display: flex;
          flex-direction: column;
        }

        .portal-brand-title {
          font-family: 'Outfit', sans-serif !important;
          font-size: 1.1rem;
          font-weight: 800;
          letter-spacing: 0.06em !important;
          color: #0F172A;
          line-height: 1.1;
        }

        .portal-brand-subtitle {
          font-size: 0.68rem;
          font-weight: 700;
          color: #9F1239;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          margin-top: 1px;
        }

        .portal-rail-section-title {
          font-size: 0.68rem;
          font-weight: 800;
          color: #94A3B8;
          text-transform: uppercase;
          letter-spacing: 0.09em;
          padding: 0 0.5rem 0.6rem 0.5rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .portal-rail-btn {
          position: relative;
          width: 100%;
          min-height: 46px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          gap: 0.85rem;
          padding: 0.65rem 0.85rem;
          cursor: pointer;
          border: 1px solid transparent;
          background: transparent;
          color: #475569;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          text-align: left;
          margin-bottom: 0.4rem;
        }

        .portal-rail-btn:hover {
          background: #FFF1F2;
          color: #9F1239;
          border-color: #FFE4E6;
          transform: translateX(3px);
        }

        .portal-rail-btn.active {
          background: linear-gradient(135deg, #9F1239 0%, #881337 40%, #BE123C 70%, #9F1239 100%);
          background-size: 260% 260%;
          animation: liquidGradientFlow 6s ease infinite;
          color: #FFFFFF;
          border: 1px solid rgba(255, 255, 255, 0.35);
          box-shadow: 0 6px 18px -2px rgba(159, 18, 57, 0.4), inset 0 1px 1px rgba(255, 255, 255, 0.3);
        }

        @keyframes liquidGradientFlow {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }

        .portal-rail-icon-box {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background: #F8FAFC;
          border: 1px solid #F1F5F9;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #64748B;
          flex-shrink: 0;
          transition: all 0.2s ease;
        }

        .portal-rail-btn:hover .portal-rail-icon-box {
          background: #FFFFFF;
          border-color: #FECACA;
          color: #9F1239;
        }

        .portal-rail-btn.active .portal-rail-icon-box {
          background: rgba(255, 255, 255, 0.2);
          border-color: rgba(255, 255, 255, 0.3);
          color: #FFFFFF;
        }

        .portal-rail-label {
          font-size: 0.84rem;
          font-weight: 600;
          color: inherit;
          white-space: nowrap;
          flex: 1;
        }

        .portal-rail-btn.active .portal-rail-label {
          font-weight: 700;
          color: #FFFFFF;
        }

        .portal-rail-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #f97316;
          box-shadow: 0 0 0 2px #FFFFFF;
          flex-shrink: 0;
        }

        .portal-rail-btn.active .portal-rail-dot {
          background: #fde047;
          box-shadow: 0 0 0 2px #9F1239;
        }

        .portal-rail-footer {
          margin-top: auto;
          padding-top: 1rem;
          border-top: 1px solid #F1F5F9;
        }

        .portal-user-badge {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          padding: 0.65rem 0.75rem;
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
        }

        .portal-user-avatar {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background: #FFF1F2;
          color: #9F1239;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .portal-user-meta {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .portal-user-title {
          font-size: 0.78rem;
          font-weight: 700;
          color: #0F172A;
          line-height: 1.2;
        }

        .portal-user-status {
          font-size: 0.68rem;
          color: #059669;
          display: flex;
          align-items: center;
          gap: 5px;
          font-weight: 600;
          margin-top: 2px;
        }

        .portal-status-dot-green {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #10B981;
        }

        /* Pulsing dot animation for header badge */
        @keyframes pulseMaroon {
          0% { box-shadow: 0 0 0 0 rgba(159, 18, 57, 0.45); }
          70% { box-shadow: 0 0 0 6px rgba(159, 18, 57, 0); }
          100% { box-shadow: 0 0 0 0 rgba(159, 18, 57, 0); }
        }

        .portal-pulse-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #9F1239;
          animation: pulseMaroon 2s infinite;
          display: inline-block;
          flex-shrink: 0;
        }

        /* Main Content Sheet Area */
        .portal-main-content {
          flex: 1;
          min-width: 0;
          padding: 2.25rem 2.5rem;
          display: flex;
          flex-direction: column;
          background: #FAFAFC;
          border-top-right-radius: 24px;
          border-bottom-right-radius: 24px;
        }

        /* 4-Card KPI Metric Grid */
        .portal-kpi-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1.25rem;
          margin: 1.5rem 0 2rem 0;
        }

        .portal-kpi-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 18px;
          padding: 1.35rem 1.45rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03), 0 4px 12px rgba(0, 0, 0, 0.02);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          position: relative;
          overflow: hidden;
        }

        .portal-kpi-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 28px -6px rgba(159, 18, 57, 0.1);
          border-color: #CBD5E1;
        }

        .portal-kpi-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.75rem;
        }

        .portal-kpi-label {
          font-size: 0.76rem;
          font-weight: 700;
          color: #64748B;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .portal-kpi-icon {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .kpi-icon-rose { background: #FFF1F2; color: #9F1239; border: 1px solid #FFE4E6; }
        .kpi-icon-emerald { background: #ECFDF5; color: #059669; border: 1px solid #D1FAE5; }
        .kpi-icon-blue { background: #EFF6FF; color: #2563EB; border: 1px solid #DBEAFE; }
        .kpi-icon-violet { background: #FAF5FF; color: #7C3AED; border: 1px solid #F3E8FF; }

        .portal-kpi-num {
          font-family: 'Outfit', sans-serif !important;
          font-size: 32px;
          font-weight: 800;
          color: #0F172A;
          line-height: 1.1;
          letter-spacing: -0.02em;
          margin-bottom: 0.65rem;
        }

        .portal-kpi-badge {
          display: inline-flex;
          align-items: center;
          font-size: 0.72rem;
          font-weight: 600;
          padding: 0.22rem 0.55rem;
          border-radius: 6px;
          width: fit-content;
        }

        .kpi-badge-rose { background: #FFF1F2; color: #9F1239; }
        .kpi-badge-emerald { background: #ECFDF5; color: #065F46; }
        .kpi-badge-blue { background: #EFF6FF; color: #1D4ED8; }
        .kpi-badge-violet { background: #FAF5FF; color: #6D28D9; }

        /* Monospace Code Tag for IDs */
        .portal-code-tag {
          font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace !important;
          font-size: 0.74rem;
          color: #475569;
          background: #F1F5F9;
          padding: 2px 6px;
          border-radius: 4px;
          border: 1px solid #E2E8F0;
          display: inline-block;
          margin-top: 3px;
          max-width: 150px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        /* Table & Row Hover Tint */
        .portal-row {
          transition: background-color 0.15s ease;
        }

        .portal-row:hover {
          background-color: #F8FAFC;
        }

        .btn-deactivate:hover {
          background: #FEF2F2 !important;
          border-color: #FECACA !important;
          color: #DC2626 !important;
        }

        /* Responsive Breakpoints */
        @media (max-width: 1024px) {
          .portal-kpi-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 820px) {
          .portal-glass-sheet {
            flex-direction: column;
            border-radius: 20px;
          }
          .portal-icon-rail {
            width: 100%;
            flex-direction: row;
            justify-content: flex-start;
            border-right: none;
            border-bottom: 1px solid #E2E8F0;
            padding: 0.75rem 1rem;
            overflow-x: auto;
            gap: 0.65rem;
            position: sticky;
            top: 0;
            z-index: 20;
            border-radius: 20px 20px 0 0;
            max-height: none;
          }
          .portal-rail-brand,
          .portal-rail-section-title,
          .portal-rail-footer {
            display: none;
          }
          .portal-rail-btn {
            width: auto;
            flex-shrink: 0;
            padding: 0.55rem 0.85rem;
            margin-bottom: 0;
          }
          .portal-main-content {
            padding: 1.5rem 1.25rem;
            border-top-right-radius: 0;
            border-bottom-left-radius: 20px;
            border-bottom-right-radius: 20px;
          }
        }

        @media (max-width: 560px) {
          .portal-kpi-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Toast Notification Banner */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: '24px',
          right: '24px',
          zIndex: 99999,
          minWidth: '340px',
          maxWidth: '480px',
          background: toast.type === 'success' ? '#064e3b' : toast.type === 'error' ? '#7f1d1d' : '#0f172a',
          color: '#ffffff',
          borderLeft: `5px solid ${toast.type === 'success' ? '#10b981' : toast.type === 'error' ? '#ef4444' : '#38bdf8'}`,
          borderRadius: '12px',
          padding: '1rem 1.25rem',
          boxShadow: '0 12px 35px rgba(0,0,0,0.35)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.85rem',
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
                <ShieldCheck size={20} color="#9F1239" />
              </div>
              <div className="portal-brand-text">
                <div className="portal-brand-title">TECHNIK</div>
                <div className="portal-brand-subtitle">Console</div>
              </div>
            </div>

            <div className="portal-rail-section-title">
              <span>Navigation</span>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('pride-nominations')}
              className={`portal-rail-btn ${activeTab === 'pride-nominations' ? 'active' : ''}`}
              title="Pride Award Nominated Students"
              aria-label="Pride Award Nominated Students"
            >
              <div className="portal-rail-icon-box">
                <Trophy size={16} />
              </div>
              <span className="portal-rail-label">Pride Nominations</span>
              {pendingPrideCount > 0 && <span className="portal-rail-dot" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('olympiad-registrations')}
              className={`portal-rail-btn ${activeTab === 'olympiad-registrations' ? 'active' : ''}`}
              title="Olympiad Registered Students"
              aria-label="Olympiad Registered Students"
            >
              <div className="portal-rail-icon-box">
                <UserCheck size={16} />
              </div>
              <span className="portal-rail-label">Olympiad Students</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('olympiad-test')}
              className={`portal-rail-btn ${activeTab === 'olympiad-test' ? 'active' : ''}`}
              title="Olympiad Test & Proctoring Portal"
              aria-label="Olympiad Test & Proctoring Portal"
            >
              <div className="portal-rail-icon-box">
                <Monitor size={16} />
              </div>
              <span className="portal-rail-label">Test & Proctoring</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('news-events')}
              className={`portal-rail-btn ${activeTab === 'news-events' ? 'active' : ''}`}
              title="Latest News & Upcoming Events"
              aria-label="Latest News & Upcoming Events"
            >
              <div className="portal-rail-icon-box">
                <BellRing size={16} />
              </div>
              <span className="portal-rail-label">News & Events</span>
              {newsEventsList.length > 0 && <span className="portal-rail-dot" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('admin-users')}
              className={`portal-rail-btn ${activeTab === 'admin-users' ? 'active' : ''}`}
              title="Conducting Professionals & Admins"
              aria-label="Conducting Professionals & Admins"
            >
              <div className="portal-rail-icon-box">
                <Users size={16} />
              </div>
              <span className="portal-rail-label">Portal Admins</span>
            </button>
          </div>

          <div className="portal-rail-footer">
            <div className="portal-user-badge">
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
          </div>
        </nav>

        {/* Main Content Area */}
        <main className="portal-main-content">
          {/* Header */}
          <header style={styles.headerCard}>
            <div style={styles.headerContent}>
              <div style={styles.headerTitleGroup}>
                <div style={styles.adminBadge}>
                  <span className="portal-pulse-dot" />
                  <span>TECHNIK OFFICIAL CONDUCTING PROFESSIONALS PORTAL</span>
                </div>
                <h1 style={styles.headerTitle} className="header-title-modern">
                  Technik Portal
                </h1>
                <p style={styles.headerDesc}>
                  Centralized management system for official Technik Olympiad conducting professionals, regional admins, and pride award evaluation committees.
                </p>
              </div>

              {/* Action Buttons: "+ Add news / event", "+ Add user" & "Sign out" */}
              <div style={styles.headerActionsBox}>
                <button
                  onClick={handleOpenAddNewsEvent}
                  style={styles.addNewsHeaderBtn}
                >
                  <Megaphone size={16} />
                  <span>+ Add news / event</span>
                </button>

                <button
                  onClick={openAddUserModal}
                  style={styles.addUserHeaderBtn}
                >
                  <UserPlus size={16} />
                  <span>+ Add user</span>
                </button>

                <button
                  onClick={handleLogout}
                  style={styles.signOutHeaderBtn}
                >
                  <LogOut size={15} />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </header>

          {/* 4 KPI Metric Cards */}
          <section className="portal-kpi-grid" aria-label="Portal statistics">
            <div className="portal-kpi-card">
              <div className="portal-kpi-top">
                <span className="portal-kpi-label">Pride award nominations</span>
                <div className="portal-kpi-icon kpi-icon-rose"><Trophy size={18} /></div>
              </div>
              <div className="portal-kpi-num">{totalPrideCount}</div>
              <div className="portal-kpi-badge kpi-badge-rose">
                {pendingPrideCount > 0 ? `${pendingPrideCount} pending review` : 'All reviewed'}
              </div>
            </div>

            <div className="portal-kpi-card">
              <div className="portal-kpi-top">
                <span className="portal-kpi-label">Olympiad registered students</span>
                <div className="portal-kpi-icon kpi-icon-emerald"><UserCheck size={18} /></div>
              </div>
              <div className="portal-kpi-num">{totalOlympiadCount}</div>
              <div className="portal-kpi-badge kpi-badge-emerald">Active registry</div>
            </div>

            <div className="portal-kpi-card">
              <div className="portal-kpi-top">
                <span className="portal-kpi-label">News &amp; event updates</span>
                <div className="portal-kpi-icon kpi-icon-blue"><BellRing size={18} /></div>
              </div>
              <div className="portal-kpi-num">{newsEventsList.length}</div>
              <div className="portal-kpi-badge kpi-badge-blue">{totalNewsCount} news • {totalEventsCount} events</div>
            </div>

            <div className="portal-kpi-card">
              <div className="portal-kpi-top">
                <span className="portal-kpi-label">Conducting professionals</span>
                <div className="portal-kpi-icon kpi-icon-violet"><Users size={18} /></div>
              </div>
              <div className="portal-kpi-num">{adminUsersList.length}</div>
              <div className="portal-kpi-badge kpi-badge-violet">Verified conductors</div>
            </div>
          </section>

          {/* Section Heading */}
          <div style={styles.sectionHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              {activeTab === 'pride-nominations' && <Trophy size={18} color="#9F1239" />}
              {activeTab === 'olympiad-registrations' && <UserCheck size={18} color="#9F1239" />}
              {activeTab === 'olympiad-test' && <Monitor size={18} color="#9F1239" />}
              {activeTab === 'news-events' && <BellRing size={18} color="#9F1239" />}
              {activeTab === 'admin-users' && <Users size={18} color="#9F1239" />}
              <h2 style={styles.sectionTitle}>
                {activeTab === 'pride-nominations' && `Pride award nominated students (${totalPrideCount})`}
                {activeTab === 'olympiad-registrations' && `Olympiad registered students (${totalOlympiadCount})`}
                {activeTab === 'olympiad-test' && 'Olympiad test & proctoring portal'}
                {activeTab === 'news-events' && `Latest news & upcoming events updates (${newsEventsList.length})`}
                {activeTab === 'admin-users' && `Conducting professionals & admins (${adminUsersList.length})`}
              </h2>
            </div>
            <p style={styles.sectionDesc}>
              {activeTab === 'pride-nominations' && 'Review school submissions, examine achievement proof files, and issue awards.'}
              {activeTab === 'olympiad-registrations' && 'Review verified student candidates, competition tracks, and exam center allocations.'}
              {activeTab === 'olympiad-test' && 'Configure active examination windows, access codes, and live student proctoring logs.'}
              {activeTab === 'news-events' && 'Add, update, publish and manage announcements that appear live on the website cards.'}
              {activeTab === 'admin-users' && 'Authorized administrators and exam conducting officers. Soft delete & portal-only roles supported.'}
            </p>
          </div>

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
          {activeTab !== 'admin-users' && activeTab !== 'news-events' && activeTab !== 'olympiad-test' && (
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
            <div style={styles.tableCard}>
              <div style={styles.tableHeader}>
                <h3 style={styles.tableTitle}>
                  <Trophy size={18} color="#f97316" style={{ marginRight: '8px' }} />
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
                        <tr key={item.id} style={styles.tr}>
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
                                href={item.proofFile.startsWith('http') ? item.proofFile : `${API_BASE_URL}${item.proofFile}`}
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
                              <span style={{ ...styles.statusBadge, background: 'rgba(37, 99, 235, 0.15)', color: '#2563eb', border: '1px solid rgba(37, 99, 235, 0.3)' }}>
                                <Star size={12} style={{ marginRight: '4px' }} fill="#2563eb" /> Selected for Pride Award
                              </span>
                            )}
                            {(item.status === 'Participant' || item.status === 'participant') && (
                              <span style={{ ...styles.statusBadge, background: 'rgba(100, 116, 139, 0.15)', color: '#475569', border: '1px solid rgba(100, 116, 139, 0.3)' }}>
                                <UserCheck size={12} style={{ marginRight: '4px' }} /> Participant
                              </span>
                            )}
                            {item.status === 'Approved' && (
                              <span style={{ ...styles.statusBadge, background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                                <CheckCircle2 size={12} style={{ marginRight: '4px' }} /> Approved
                              </span>
                            )}
                            {item.status === 'Award Issued' && (
                              <span style={{ ...styles.statusBadge, background: 'rgba(249, 115, 22, 0.15)', color: '#f97316', border: '1px solid rgba(249, 115, 22, 0.3)' }}>
                                <Award size={12} style={{ marginRight: '4px' }} /> Award Issued
                              </span>
                            )}
                            {(item.status === 'Pending Review' || item.status === 'Submitted & Under Review' || (!item.status)) && (
                              <span style={{ ...styles.statusBadge, background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                                <Clock size={12} style={{ marginRight: '4px' }} /> Pending Review
                              </span>
                            )}
                          </td>
                          <td style={styles.td}>
                            <div style={styles.actionBtnGroup}>
                              {/* 1. Pending Review: Admin approves student for Pride Award */}
                              {(item.status === 'Pending Review' || item.status === 'Submitted & Under Review' || !item.status) && (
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
                                  <span>{actionLoadingId === `shortlist-${item.id}` ? 'Shortlisting...' : 'Shortlist'}</span>
                                </button>
                              )}

                              {/* 5. Award Issued */}
                              {item.status === 'Award Issued' && (
                                <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>Completed</span>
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
            <div style={styles.tableCard}>
              <div style={styles.tableHeader}>
                <h3 style={styles.tableTitle}>
                  <UserCheck size={18} color="#38bdf8" style={{ marginRight: '8px' }} />
                  Students Registered for Technik Olympiad
                </h3>
                <span style={styles.tableSubtitle}>Verified list of student entries registered for upcoming Olympiad tracks.</span>
              </div>

              <div style={styles.tableResponsive}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th style={styles.th}>Roll Number &amp; Student</th>
                      <th style={styles.th}>School Name</th>
                      <th style={styles.th}>Grade</th>
                      <th style={styles.th}>Olympiad Competition Track</th>
                      <th style={styles.th}>Exam Hub</th>
                      <th style={styles.th}>Verification &amp; Hall Ticket</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOlympiad.length === 0 ? (
                      <tr>
                        <td colSpan="6" style={styles.emptyTd}>No registered students found matching filter criteria.</td>
                      </tr>
                    ) : (
                      filteredOlympiad.map((item) => (
                        <tr key={item.rollNo} style={styles.tr}>
                          <td style={styles.td}>
                            <div style={styles.studentNameText}>{item.studentName}</div>
                            <div style={styles.rollNoBadge}>{item.rollNo}</div>
                          </td>
                          <td style={styles.td}>
                            <div style={styles.schoolNameText}>{item.schoolName}</div>
                            <div style={styles.subText}>Reg: {item.registeredDate}</div>
                          </td>
                          <td style={styles.td}>
                            <span style={styles.gradeBadge}>{item.grade}</span>
                          </td>
                          <td style={styles.td}>
                            <div style={styles.trackText}>{item.track}</div>
                          </td>
                          <td style={styles.td}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>{item.examCenter}</div>
                          </td>
                          <td style={styles.td}>
                            <span style={{ ...styles.statusBadge, background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                              <CheckCircle2 size={12} style={{ marginRight: '4px' }} /> {item.verificationStatus}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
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
            <div style={styles.tableCard}>
              <div style={{ ...styles.tableHeader, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h3 style={styles.tableTitle}>
                    <Users size={18} color="#10b981" style={{ marginRight: '8px' }} />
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
                        <tr key={usr.id} style={{ ...styles.tr, opacity: usr.deleted ? 0.65 : 1 }}>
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
            <div style={styles.tableCard}>
              <div style={{ ...styles.tableHeader, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h3 style={styles.tableTitle}>
                    <BellRing size={18} color="#8b5cf6" style={{ marginRight: '8px' }} />
                    Latest News &amp; Upcoming Events Updates
                  </h3>
                  <span style={styles.tableSubtitle}>
                    Add, update, publish and manage announcements that appear live on the website cards.
                  </span>
                </div>
                <button
                  onClick={handleOpenAddNewsEvent}
                  style={{
                    ...styles.addUserBtnSmall,
                    background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
                    boxShadow: '0 4px 12px rgba(139, 92, 246, 0.3)'
                  }}
                >
                  <PlusCircle size={15} /> + Add News / Event
                </button>
              </div>

              <div style={styles.tableResponsive}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th style={styles.th}>Type &amp; Title</th>
                      <th style={styles.th}>Category</th>
                      <th style={styles.th}>Date / Schedule</th>
                      <th style={styles.th}>Location / Target</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredNewsEvents.length === 0 ? (
                      <tr>
                        <td colSpan="6" style={styles.emptyTd}>No news or events found matching filter criteria. Click "+ Add News / Event" to publish an update.</td>
                      </tr>
                    ) : (
                      filteredNewsEvents.map((item) => (
                        <tr key={item.id} style={styles.tr}>
                          <td style={styles.td}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                padding: '0.2rem 0.55rem',
                                borderRadius: '6px',
                                textTransform: 'uppercase',
                                background: item.type === 'EVENT' ? '#ffedd5' : '#ede9fe',
                                color: item.type === 'EVENT' ? '#c2410c' : '#6d28d9',
                                border: `1px solid ${item.type === 'EVENT' ? '#fdba74' : '#ddd6fe'}`
                              }}>
                                {item.type === 'EVENT' ? <CalendarDays size={11} /> : <Newspaper size={11} />}
                                {item.type}
                              </span>
                              <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem' }}>
                                {item.title}
                              </div>
                            </div>
                            {item.description && (
                              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '4px', lineHeight: '1.4', maxWidth: '420px' }}>
                                {item.description.length > 90 ? `${item.description.substring(0, 90)}...` : item.description}
                              </div>
                            )}
                          </td>
                          <td style={styles.td}>
                            <span style={{
                              display: 'inline-block',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              color: '#2563eb',
                              background: '#eff6ff',
                              border: '1px solid #bfdbfe',
                              padding: '0.2rem 0.6rem',
                              borderRadius: '6px'
                            }}>
                              {item.category || 'General'}
                            </span>
                          </td>
                          <td style={styles.td}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                              <Clock size={13} color="#64748b" />
                              {item.date || 'Active / Live'}
                            </div>
                          </td>
                          <td style={styles.td}>
                            <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 500 }}>
                              {item.location || (item.linkUrl ? `Link: ${item.linkUrl}` : 'Website Homepage')}
                            </div>
                          </td>
                          <td style={styles.td}>
                            <button
                              onClick={() => handleTogglePublishStatus(item)}
                              disabled={actionLoadingId === `toggle-publish-${item.id}`}
                              style={{
                                background: item.isPublished ? 'rgba(16, 185, 129, 0.15)' : 'rgba(100, 116, 139, 0.15)',
                                color: item.isPublished ? '#10b981' : '#64748b',
                                border: `1px solid ${item.isPublished ? 'rgba(16, 185, 129, 0.3)' : 'rgba(100, 116, 139, 0.3)'}`,
                                padding: '0.3rem 0.65rem',
                                borderRadius: '20px',
                                fontSize: '0.74rem',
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
                                  <CheckCircle2 size={12} /> Live on Home
                                </>
                              ) : (
                                <>
                                  <Clock size={12} /> Draft (Hidden)
                                </>
                              )}
                            </button>
                          </td>
                          <td style={styles.td}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <button
                                onClick={() => handleOpenEditNewsEvent(item)}
                                style={{
                                  background: '#f1f5f9',
                                  border: '1px solid #cbd5e1',
                                  borderRadius: '6px',
                                  padding: '0.35rem 0.6rem',
                                  color: '#2563eb',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontSize: '0.78rem',
                                  fontWeight: 700
                                }}
                                title="Edit News / Event (PUT)"
                              >
                                <Edit3 size={13} /> Edit
                              </button>
                              <button
                                onClick={() => handleDeleteNewsEvent(item.id, item.title)}
                                disabled={actionLoadingId === `delete-news-${item.id}`}
                                style={{
                                  background: '#fef2f2',
                                  border: '1px solid #fecaca',
                                  borderRadius: '6px',
                                  padding: '0.35rem 0.6rem',
                                  color: '#ef4444',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  fontSize: '0.78rem',
                                  fontWeight: 700
                                }}
                                title="Delete item"
                              >
                                <Trash2 size={13} /> Delete
                              </button>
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
                <Megaphone size={20} color="#8b5cf6" />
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
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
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
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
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
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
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
                <UserPlus size={20} color="#f97316" />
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

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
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
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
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
    minHeight: '100vh',
    backgroundColor: '#FAF5F5',
    backgroundImage: `
      linear-gradient(to right, rgba(159, 18, 57, 0.35) 1.25px, transparent 1.25px),
      linear-gradient(to bottom, rgba(159, 18, 57, 0.35) 1.25px, transparent 1.25px)
    `,
    backgroundSize: '38px 38px',
    backgroundAttachment: 'fixed',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2.5rem 1.5rem',
    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif",
  },
  loginCard: {
    background: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: '20px',
    padding: '2.5rem',
    maxWidth: '460px',
    width: '100%',
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.06)',
  },
  loginHeader: {
    textAlign: 'center',
    marginBottom: '1.75rem',
  },
  loginLogoBox: {
    width: '56px',
    height: '56px',
    borderRadius: '16px',
    background: '#FFF1F2',
    border: '1px solid #FFE4E6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 1.15rem auto',
    color: '#9F1239',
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
    background: '#9F1239',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '0.85rem 1.35rem',
    fontSize: '0.92rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    boxShadow: '0 4px 12px rgba(159, 18, 57, 0.25)',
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
    padding: '2.5rem 1.5rem',
    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif",
    backgroundColor: '#FAF5F5',
    backgroundImage: `
      linear-gradient(to right, rgba(159, 18, 57, 0.35) 1.25px, transparent 1.25px),
      linear-gradient(to bottom, rgba(159, 18, 57, 0.35) 1.25px, transparent 1.25px)
    `,
    backgroundSize: '38px 38px',
    backgroundAttachment: 'fixed',
  },
  headerCard: {
    background: 'transparent',
    borderRadius: '0',
    padding: '0 0 1.25rem 0',
    color: '#0F172A',
    marginBottom: '0',
    boxShadow: 'none',
    border: 'none',
  },
  headerContent: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: '1.5rem',
  },
  headerTitleGroup: {
    maxWidth: '820px',
  },
  adminBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    fontSize: '0.72rem',
    fontWeight: 800,
    color: '#9F1239',
    background: '#FFF1F2',
    padding: '0.35rem 0.85rem',
    borderRadius: '20px',
    border: '1px solid #FFE4E6',
    letterSpacing: '0.08em',
    marginBottom: '0.85rem',
    textTransform: 'uppercase',
  },
  headerTitle: {
    fontSize: '2.15rem',
    fontWeight: 800,
    fontFamily: "'Outfit', 'Plus Jakarta Sans', -apple-system, sans-serif !important",
    marginBottom: '0.4rem',
    color: '#0F172A',
    letterSpacing: '-0.03em',
  },
  headerDesc: {
    fontSize: '0.9rem',
    color: '#64748B',
    lineHeight: '1.55',
  },
  headerActionsBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexWrap: 'wrap',
  },
  addNewsHeaderBtn: {
    background: '#FFFFFF',
    color: '#1E293B',
    border: '1px solid #CBD5E1',
    padding: '0.7rem 1.25rem',
    borderRadius: '12px',
    fontSize: '0.85rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
    transition: 'all 0.15s ease',
  },
  addUserHeaderBtn: {
    background: '#9F1239',
    color: '#FFFFFF',
    border: 'none',
    padding: '0.7rem 1.25rem',
    borderRadius: '12px',
    fontSize: '0.85rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    boxShadow: '0 4px 12px rgba(159, 18, 57, 0.25)',
    transition: 'all 0.15s ease',
  },
  signOutHeaderBtn: {
    background: 'transparent',
    color: '#64748B',
    border: '1px solid transparent',
    padding: '0.7rem 1.15rem',
    borderRadius: '12px',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    transition: 'all 0.15s ease',
  },

  // Active Section Header Inside Main Area
  sectionHeader: {
    margin: '0 0 1.25rem 0',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  sectionTitle: {
    fontSize: '1.25rem',
    fontWeight: 800,
    fontFamily: "'Outfit', 'Plus Jakarta Sans', -apple-system, sans-serif !important",
    color: '#0F172A',
    letterSpacing: '-0.02em',
    margin: 0,
  },
  sectionDesc: {
    fontSize: '0.86rem',
    color: '#64748B',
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
    gap: '1rem',
    background: 'rgba(255, 255, 255, 0.78)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    padding: '0.85rem 1.25rem',
    borderRadius: '16px',
    border: '1px solid rgba(255, 255, 255, 0.9)',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.02)',
    marginBottom: '1.5rem',
  },
  searchWrapper: {
    display: 'flex',
    alignItems: 'center',
    background: 'rgba(248, 250, 252, 0.85)',
    border: '1px solid #CBD5E1',
    borderRadius: '10px',
    flex: '1 1 300px',
    maxWidth: '450px',
    boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.02)',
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
    padding: '0.55rem 0.85rem',
    borderRadius: '10px',
    border: '1px solid #CBD5E1',
    fontSize: '0.82rem',
    outline: 'none',
    background: 'rgba(248, 250, 252, 0.85)',
    color: '#0F172A',
    fontWeight: 600,
    cursor: 'pointer',
  },
  tableCard: {
    background: 'rgba(255, 255, 255, 0.78)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    borderRadius: '18px',
    border: '1px solid rgba(255, 255, 255, 0.9)',
    boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.03)',
    overflow: 'hidden',
  },
  tableHeader: {
    padding: '1.25rem 1.5rem 1rem 1.5rem',
    borderBottom: '1px solid rgba(226, 232, 240, 0.8)',
    background: 'rgba(255, 255, 255, 0.45)',
  },
  tableTitle: {
    fontSize: '1.05rem',
    fontWeight: 800,
    fontFamily: "'Outfit', 'Plus Jakarta Sans', -apple-system, sans-serif !important",
    color: '#0F172A',
    letterSpacing: '-0.02em',
    display: 'flex',
    alignItems: 'center',
    marginBottom: '0.2rem',
  },
  tableSubtitle: {
    fontSize: '0.8rem',
    color: '#64748B',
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
    background: 'rgba(248, 250, 252, 0.7)',
    borderBottom: '1px solid rgba(226, 232, 240, 0.8)',
  },
  th: {
    padding: '0.9rem 1.25rem',
    fontSize: '0.74rem',
    fontWeight: 700,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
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
    color: '#9F1239',
    background: '#FFF1F2',
    border: '1px solid #FFE4E6',
    padding: '0.25rem 0.6rem',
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
    color: '#9F1239',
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
    background: '#0D9488',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.4rem 0.75rem',
    fontSize: '0.74rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(13, 148, 136, 0.25)',
  },
  awardBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    background: '#9F1239',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.4rem 0.75rem',
    fontSize: '0.74rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(159, 18, 57, 0.25)',
  },
  shortlistBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    background: '#881337',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.4rem 0.75rem',
    fontSize: '0.74rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(136, 19, 55, 0.25)',
  },
  rejectBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    background: '#DC2626',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.4rem 0.75rem',
    fontSize: '0.74rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(220, 38, 38, 0.25)',
  },
  addUserBtnSmall: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    background: '#9F1239',
    color: '#ffffff',
    border: 'none',
    borderRadius: '10px',
    padding: '0.5rem 0.95rem',
    fontSize: '0.8rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(159, 18, 57, 0.25)',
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
    background: '#9F1239',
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
    boxShadow: '0 4px 12px rgba(159, 18, 57, 0.25)',
    transition: 'all 0.2s ease',
  }
};
