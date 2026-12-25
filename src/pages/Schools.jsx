import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  School, 
  Users, 
  Trophy, 
  Search, 
  PlusCircle, 
  CheckCircle2, 
  BookOpen, 
  Award, 
  ShieldCheck, 
  Trash2, 
  Upload, 
  User, 
  ArrowRight, 
  FileCheck,
  Download,
  LogOut,
  Clock,
  Check,
  AlertCircle,
  Loader2,
  Star,
  UserCheck,
  Compass,
  FileText,
  ExternalLink,
  GraduationCap,
  Lock,
  Menu,
  X,
  Bell,
  LayoutDashboard,
  Smartphone,
  Sparkles
} from 'lucide-react';
import logoImg from '../assets/logo.png';
import SkillCompassModal from '../components/SkillCompassModal';
import SchoolStudyMaterials from '../components/SchoolStudyMaterials';
import SchoolAssessmentHub from '../components/SchoolAssessmentHub';
import ManageCoordinators from '../components/ManageCoordinators';
import SchoolDashboard from '../components/SchoolDashboard';
import StudentManager from '../components/StudentManager';
import SearchableSelect from '../components/SearchableSelect';
import {
  API_BASE_URL,
  PRIDE_AWARD_API_URL,
  getSchoolProfileApi,
  getSchoolStudentsApi,
  getPrideNominationsApi,
  nominatePrideStudentsApi,
  uploadNominationDocumentApi,
  registerOlympiadStudentsApi,
  getPublicOlympiadTestsApi,
  getSchoolCertificatesApi,
  requestSelfMfaSetupTokenApi,
  getMfaSetupQrSrc,
  verifyMfaSetupApi,
  changeCoordinatorPasswordApi,
  logoutUserApi
} from '../services/api';

// Helper to determine if class is junior or senior
/**
 * ============================================================================
 * Function      : isJuniorGrade
 * Module / Part : Grade Level Classification Utility (Schools Portal)
 * Used In Pages : `/schools` (Schools.jsx)
 * Description   : Determines whether a student's grade or category string belongs
 *                 to the Junior Level (Grades 3 to 5 / Class III to V) for roster
 *                 filtering in the School Portal.
 * Parameters    : gradeStr (string, default '') - Student grade or class label.
 *                 catStr (string, default '') - Student track or category label.
 * Returns       : (boolean) True if the combined string matches junior indicators
 *                 or Grades/Classes 3, 4, or 5; otherwise false.
 * Conditions    :
 *   - Condition 1: Normalizes gradeStr and catStr to lowercase before matching.
 *   - Condition 2: Checks for 'jr', 'junior', 'grade 3/4/5', 'class 3/4/5', and
 *                  Roman numeral equivalents ('class iii', 'class iv', 'class v').
 *   - Condition 3: Defaults empty arguments to '' to safely handle missing fields.
 * Side Effects  : None
 * ============================================================================
 */
const isJuniorGrade = (gradeStr = '', catStr = '') => {
  const combined = (gradeStr + ' ' + catStr).toLowerCase();
  return combined.includes('jr') ||
    combined.includes('junior') ||
    combined.includes('grade 3') ||
    combined.includes('grade 4') ||
    combined.includes('grade 5') ||
    combined.includes('class 3') ||
    combined.includes('class 4') ||
    combined.includes('class 5') ||
    combined.includes('class iii') ||
    combined.includes('class iv') ||
    combined.includes('class v');
};

// Technik Pride Award: 4 Categories from the official brochure
export const PRIDE_CATEGORIES = [
  {
    id: 'Academics',
    name: '1. Academic Excellence',
    umbrella: 'Academic & Innovative Excellence',
    description: 'Outstanding scholastic achievements, academic mastery, Olympiads & quizzes',
    options: [
      'Academics & Scholastic Mastery',
      'Science & Mathematics Excellence',
      'Olympiads & Competitive Exams',
      'Inter-School Quiz Competitions',
      'Literature & Language Proficiency',
      'Problem-Solving & Critical Thinking'
    ],
    acceptedProof: 'Project report, competition records, mark sheets, teacher observation log'
  },
  {
    id: 'Innovation',
    name: '2. Science & Tech Innovation',
    umbrella: 'Academic & Innovative Excellence',
    description: 'Science & tech projects, working prototypes, robotics, AI & inventions',
    options: [
      'Science & Tech Projects',
      'Working Prototype / Demonstration',
      'Robotics & Automation',
      'Coding, Web & App Development',
      'AI & Machine Learning Projects',
      'Inventions & Innovative Solutions'
    ],
    acceptedProof: 'Project report, working prototype demo photos/videos, research abstract'
  },
  {
    id: 'Talent',
    name: '3. Talent Excellence (Arts, Music & Sports)',
    umbrella: 'Talent & Social Excellence',
    description: 'Arts, vocal/instrumental music, sports, athletics, public speaking & creative talent',
    options: [
      'Sports & Athletics Achievement',
      'Arts, Drawing & Painting',
      'Vocal / Instrumental Music',
      'Dance & Performing Arts',
      'Public Speaking, Debate & Elocution',
      'Creative Writing & Poetry'
    ],
    acceptedProof: 'Event photographs, performance videos, awards, certificates'
  },
  {
    id: 'Social',
    name: '4. Social Service & Leadership',
    umbrella: 'Talent & Social Excellence',
    description: 'Community service, school leadership, environmental initiatives & social impact',
    options: [
      'Community Service & Social Welfare',
      'School & Student Council Leadership',
      'Environmental & Green Initiatives',
      'NGO Collaboration & Volunteering',
      'Peer Mentoring & Inclusivity Projects',
      'Civic Awareness & Community Impact'
    ],
    acceptedProof: 'Evidence of community impact, appreciation letters from NGOs/local bodies, service logs'
  }
];

// 4 Nomination Tiers from brochure (Playschool to Class 12 - up to 2 students in each = 8 students)
export const PRIDE_TIERS = [
  { name: 'Foundation', grades: 'Playschool–Class 2', max: 2, desc: 'Playschool, LKG, UKG, Class 1 & 2' },
  { name: 'Preparatory', grades: 'Classes 3–5', max: 2, desc: 'Class 3, 4 & 5' },
  { name: 'Aspire', grades: 'Classes 6–8', max: 2, desc: 'Class 6, 7 & 8' },
  { name: 'Aspire Plus', grades: 'Classes 9–12', max: 2, desc: 'Class 9, 10, 11 & 12' }
];

/**
 * ============================================================================
 * Function      : getNominationTier
 * Module / Part : Pride Award Tier Classifier Utility (Schools Portal)
 * Used In Pages : `/schools` (Schools.jsx)
 * Description   : Maps a student's class or grade string to one of the four official
 *                 Technik Pride Award nomination tiers defined in the brochure.
 * Parameters    : classStr (string, default '') - Student class label (e.g.
 *                 'Play School', 'LKG', 'Grade 4', 'Class X').
 * Returns       : (string) Tier label with grade range, such as
 *                 'Foundation (Playschool–Class 2)', 'Preparatory (Classes 3–5)',
 *                 'Aspire (Classes 6–8)', or 'Aspire Plus (Classes 9–12)'.
 * Conditions    :
 *   - Condition 1: Matches 'play', 'lkg', 'ukg', grades/classes 1–2, or Roman
 *                  numerals i/ii to the Foundation tier.
 *   - Condition 2: Matches grades/classes 3–5 or Roman numerals iii/iv/v to the
 *                  Preparatory tier.
 *   - Condition 3: Matches grades/classes 6–8 or Roman numerals vi/vii/viii to
 *                  the Aspire tier; all remaining classes default to Aspire Plus.
 * Side Effects  : None
 * ============================================================================
 */
export const getNominationTier = (classStr = '') => {
  const c = classStr.toLowerCase();
  if (c.includes('play') || c.includes('lkg') || c.includes('ukg') || c.includes('grade 1') || c.includes('grade 2') || c.includes('class 1') || c.includes('class 2') || c.includes('class i') || c.includes('class ii')) {
    return 'Foundation (Playschool–Class 2)';
  }
  if (c.includes('grade 3') || c.includes('grade 4') || c.includes('grade 5') || c.includes('class 3') || c.includes('class 4') || c.includes('class 5') || c.includes('class iii') || c.includes('class iv') || c.includes('class v')) {
    return 'Preparatory (Classes 3–5)';
  }
  if (c.includes('grade 6') || c.includes('grade 7') || c.includes('grade 8') || c.includes('class 6') || c.includes('class 7') || c.includes('class 8') || c.includes('class vi') || c.includes('class vii') || c.includes('class viii')) {
    return 'Aspire (Classes 6–8)';
  }
  return 'Aspire Plus (Classes 9–12)';
};

/**
 * ============================================================================
 * Function      : Schools
 * Module / Part : School Portal Page Component (Schools.jsx)
 * Used In Pages : `/schools` (App.jsx route -> Schools.jsx; integrates
 *                 StudentManager, SchoolStudyMaterials, ManageCoordinators,
 *                 SchoolDashboard, SkillCompassModal, SearchableSelect)
 * Description   : Main authenticated School Coordinator dashboard managing enrolled
 *                 student rosters, Technik Pride Award nominations (annual quota
 *                 of 8), Olympiad registrations, and protected LMS Study Materials
 *                 access.
 * Parameters    : None (React route component; reads sessionStorage auth/profile
 *                 keys, URL query/hash `tab` parameter, and API responses).
 * Returns       : (JSX.Element) Full School Portal dashboard layout with header
 *                 metrics, tab navigation, active tab views, and modal dialogs.
 * Conditions    :
 *   - Condition 1: Auth guard redirects to `/login` when sessionStorage key
 *                  `technik_school_authenticated` is not `'true'`.
 *   - Condition 2: Enforces the annual Pride Award quota of 8 nominations per
 *                  school (up to 2 across each of the 4 tiers) during submission.
 *   - Condition 3: Conditionally renders active tab panels ('roster',
 *                  'pride-nominated-list', 'nominate-pride', 'olympiad-reg',
 *                  'academic-assessment', 'study-materials') and SkillCompassModal.
 * Side Effects  : Reads/writes sessionStorage, invokes school profile, student
 *                 roster, Pride nomination, document upload, Olympiad test/reg
 *                 APIs, and navigates via react-router-dom.
 * ============================================================================
 */
export default function Schools() {
  const navigate = useNavigate();
  const location = useLocation();

  // Auth Guard
  useEffect(() => {
    const isAuthenticated = sessionStorage.getItem('technik_school_authenticated') === 'true';
    if (!isAuthenticated) {
      navigate('/login', { replace: true, state: { role: 'school' } });
    }
  }, [navigate]);

  useEffect(() => {
    if (location.search || (typeof window !== 'undefined' && window.location.hash.includes('?'))) {
      navigate(location.pathname, { replace: true, state: location.state });
    }
  }, [location.search, location.pathname, location.state, navigate]);

  /**
   * ============================================================================
   * Function      : handleLogout
   * Module / Part : Session Logout Handler (Schools.jsx)
   * Used In Pages : `/schools` (Schools.jsx)
   * Description   : Signs the school coordinator out of the School Portal by
   *                 clearing all school authentication and profile session keys,
   *                 invalidating backend cookies, and redirecting to the login page.
   * Parameters    : None (uses `navigate` from `useNavigate`).
   * Returns       : (void) Clears session state and initiates navigation.
   * Conditions    :
   *   - Condition 1: Triggered when clicking any "Sign Out" button in School Portal.
   *   - Condition 2: Invokes logoutUserApi asynchronously and removes all school/token keys from sessionStorage.
   *   - Condition 3: Navigates directly to `/login?role=school` with replace=true.
   * Side Effects  : Calls POST /api/auth/logout, clears sessionStorage keys, and navigates to /login.
   * ============================================================================
   */
  const handleLogout = () => {
    const activeEmail = schoolProfile?.activeUserEmail || schoolProfile?.email || '';
    logoutUserApi(activeEmail).catch(() => {});
    sessionStorage.removeItem('technik_school_authenticated');
    sessionStorage.removeItem('technik_school_auth_pending');
    sessionStorage.removeItem('technik_csrf_token');
    sessionStorage.removeItem('technik_school_id');
    sessionStorage.removeItem('technik_school_details');
    sessionStorage.removeItem('technik_access_token');
    sessionStorage.removeItem('technik_school_active_tab');
    navigate('/login', { replace: true, state: { role: 'school' } });
  };

  // Active Tab: 'roster' (All Students) | 'pride-nominated-list' | 'nominate-pride' | 'olympiad-reg' | 'academic-assessment'
  const [academicSubTab, setAcademicSubTab] = useState('lms');
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const cachedRaw = sessionStorage.getItem('technik_school_details');
      const cachedRole = cachedRaw ? String(JSON.parse(cachedRaw)?.schoolRole || 'SCHOOL_ADMIN').toUpperCase() : 'SCHOOL_ADMIN';
      if (cachedRole === 'TEACHER') {
        return 'academic-assessment';
      }
      if (cachedRole === 'TECHNIK_COORDINATOR') {
        const cachedObj = JSON.parse(cachedRaw);
        return !cachedObj?.olympiadAccess && cachedObj?.prideAwardAccess ? 'pride-nominated-list' : 'olympiad-reg';
      }
      const searchStr = location.search || window.location.hash.split('?')[1] || '';
      const params = new URLSearchParams(searchStr);
      const tabParam = location.state?.tab || params.get('tab');
      if (
        tabParam === 'academic' ||
        tabParam === 'academic-assessment' ||
        tabParam === 'assessment' ||
        tabParam === 'evaluation' ||
        tabParam === 'study-materials' ||
        tabParam === 'lms'
      ) {
        return 'academic-assessment';
      }
      if (tabParam === 'coordinators' || tabParam === 'manage-coordinators') {
        return 'coordinators';
      }
      if (tabParam === 'roster' || tabParam === 'students' || tabParam === 'all-students') {
        return 'roster';
      }
      const savedTab = sessionStorage.getItem('technik_school_active_tab');
      if (savedTab) {
        return savedTab;
      }
    } catch {
      // fallback
    }
    return 'dashboard';
  });

  useEffect(() => {
    try {
      if (activeTab) {
        sessionStorage.setItem('technik_school_active_tab', activeTab);
      }
    } catch {
      // ignore storage errors
    }
  }, [activeTab]); 

  const [coordinatorsCount, setCoordinatorsCount] = useState(0);
  const [forcePassForm, setForcePassForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    saving: false,
    error: ''
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Self-service Authenticator App enrollment modal (for School Admins & Coordinators)
  const [authSetupModalOpen, setAuthSetupModalOpen] = useState(false);
  const [authSetupState, setAuthSetupState] = useState({
    loading: false,
    email: '',
    actToken: '',
    msAuthEnabled: false,
    code: '',
    verifying: false,
    error: '',
    success: ''
  });

  // Form Mode & Filter States
  const [formType, setFormType] = useState('olympiad'); // 'olympiad' | 'pride'

  // Roster Filter State
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterGradeFilter, setRosterGradeFilter] = useState('All');
  const [rosterYearFilter, setRosterYearFilter] = useState('All');

  // Pride Nominations Filter State
  const [prideSearch, setPrideSearch] = useState('');
  const [prideYearFilter, setPrideYearFilter] = useState('All');

  const [loadingProfile, setLoadingProfile] = useState(true);

  // School Profile Data - dynamically populated from GET API
  const [schoolProfile, setSchoolProfile] = useState(() => {
    try {
      const cached = sessionStorage.getItem('technik_school_details');
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Fallback
    }
    return {
      id: sessionStorage.getItem('technik_school_id') || '',
      schoolCode: '',
      schoolName: '',
      city: '',
      state: '',
      principalName: '',
      coordinatorName: '',
      coordinatorDesignation: '',
      coordinatorMobile: '',
      coordinatorEmail: '',
      schoolRole: 'SCHOOL_ADMIN',
      handlingClasses: [],
      handlingSubjects: [],
      mustChangePassword: false,
      activeUserEmail: '',
      olympiadAccess: false,
      prideAwardAccess: false
    };
  });

  // Coordinator Details State for Forms - dynamically populated from GET API
  const [coordinator, setCoordinator] = useState(() => {
    try {
      const cached = sessionStorage.getItem('technik_school_details');
      if (cached) {
        const parsed = JSON.parse(cached);
        return {
          name: parsed.coordinatorName || '',
          designation: parsed.coordinatorDesignation || 'STEM & Olympiad Coordinator',
          mobile: parsed.coordinatorMobile || '',
          email: parsed.coordinatorEmail || ''
        };
      }
    } catch {
      // Fallback
    }
    return {
      name: '',
      designation: '',
      mobile: '',
      email: ''
    };
  });

  // Dynamic Student Nomination / Registration List State
  const [studentList, setStudentList] = useState([
    {
      id: 1,
      name: '',
      studentClass: 'Grade 4',
      gender: 'Select Gender',
      category: 'Robotics Olympiad',
      achievementTitle: '',
      description: '',
      fileName: '',
      filePath: '',
      uploading: false
    }
  ]);

  // Form State & Feedback
  const [declaration, setDeclaration] = useState(true);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [lastSubmittedType, setLastSubmittedType] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Live Backend Data
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [loadingPride, setLoadingPride] = useState(false);
  const [submittedRoster, setSubmittedRoster] = useState([]);
  const [prideNominations, setPrideNominations] = useState([]);
  const [availableTests, setAvailableTests] = useState([]);
  const [selectedOlympiadTestId, setSelectedOlympiadTestId] = useState('');
  // Additional Data & Skill Compass Modal State
  const [selectedStudentForModal, setSelectedStudentForModal] = useState(null);

  // Fetch Public Active Olympiad Tests for registration
  useEffect(() => {
    /**
     * ============================================================================
     * Function      : loadTests
     * Module / Part : Public Olympiad Tests Loader (Schools.jsx)
     * Used In Pages : `/schools` (Schools.jsx)
     * Description   : Fetches publicly active Olympiad tests from the backend so
     *                 the coordinator can select an active examination in the
     *                 Olympiad Registration tab.
     * Parameters    : None (calls `getPublicOlympiadTestsApi` and updates
     *                 `availableTests` and `selectedOlympiadTestId` state).
     * Returns       : (Promise<void>) Resolves after updating test list state.
     * Conditions    :
     *   - Condition 1: Checks that response `res` exists and `res.tests` is an Array.
     *   - Condition 2: Pre-selects `res.tests[0].id` as the default test when at
     *                  least one active test is returned.
     *   - Condition 3: Silently falls back on API error so the form remains usable
     *                  with its default fallback option.
     * Side Effects  : Executes `getPublicOlympiadTestsApi()` network request and
     *                 updates `availableTests` and `selectedOlympiadTestId`.
     * ============================================================================
     */
    async function loadTests() {
      try {
        const res = await getPublicOlympiadTestsApi();
        if (res && Array.isArray(res.tests)) {
          setAvailableTests(res.tests);
          if (res.tests.length > 0) {
            setSelectedOlympiadTestId(res.tests[0].id);
          }
        }
      } catch (e) {
        // Fallback
      }
    }
    loadTests();
  }, []);

  // Fetch School Profile using dedicated GET API
  useEffect(() => {
    let isMounted = true;
    /**
     * ============================================================================
     * Function      : loadProfile
     * Module / Part : School Profile Loader (Schools.jsx)
     * Used In Pages : `/schools` (Schools.jsx)
     * Description   : Loads the authenticated school's institutional and
     *                 coordinator profile from the backend, caches it in
     *                 sessionStorage, and populates `schoolProfile` and `coordinator`.
     * Parameters    : None (uses `isMounted` guard, `sessionStorage`, and
     *                 `getSchoolProfileApi`).
     * Returns       : (Promise<void>) Resolves after profile loading completes.
     * Conditions    :
     *   - Condition 1: Guards all state updates with `isMounted` to avoid updates
     *                  after component unmount.
     *   - Condition 2: Persists `resolvedSchoolId` and `loadedProfile` into
     *                  sessionStorage when present, ignoring storage write errors.
     *   - Condition 3: Populates `coordinator` state only when `data.coordinatorName`
     *                  is provided, and always clears `loadingProfile` in `finally`.
     * Side Effects  : Calls `getSchoolProfileApi(activeSchoolId)`, writes to
     *                 `sessionStorage`, and updates `loadingProfile`, `schoolProfile`,
     *                 and `coordinator` states.
     * ============================================================================
     */
    async function loadProfile() {
      setLoadingProfile(true);
      try {
        const activeSchoolId = sessionStorage.getItem('technik_school_id') || '';
        const data = await getSchoolProfileApi(activeSchoolId);
        if (data && isMounted) {
          const resolvedSchoolId = data.id || activeSchoolId || '';
          if (resolvedSchoolId) {
            sessionStorage.setItem('technik_school_id', resolvedSchoolId);
          }
          const loadedProfile = {
            id: resolvedSchoolId,
            schoolCode: data.schoolCode || '',
            schoolName: data.schoolName || '',
            city: data.city || '',
            state: data.state || '',
            principalName: data.principalName || '',
            coordinatorName: data.coordinatorName || '',
            coordinatorDesignation: data.coordinatorDesignation || 'STEM & Olympiad Coordinator',
            coordinatorMobile: data.coordinatorMobile || '',
            coordinatorEmail: data.coordinatorEmail || data.email || '',
            schoolRole: (data.schoolRole || 'SCHOOL_ADMIN').toUpperCase(),
            handlingClasses: Array.isArray(data.handlingClasses) ? data.handlingClasses : [],
            handlingSubjects: Array.isArray(data.handlingSubjects) ? data.handlingSubjects : [],
            mustChangePassword: Boolean(data.mustChangePassword),
            activeUserEmail: data.activeUserEmail || data.email || '',
            activeUserName: data.activeUserName || data.coordinatorName || data.schoolName || '',
            olympiadAccess: Boolean(data.olympiadAccess),
            prideAwardAccess: Boolean(data.prideAwardAccess)
          };

          setSchoolProfile(loadedProfile);
          try {
            sessionStorage.setItem('technik_school_details', JSON.stringify(loadedProfile));
          } catch {
            // ignore
          }

          if (data.coordinatorName) {
            setCoordinator({
              name: data.coordinatorName,
              designation: data.coordinatorDesignation || 'STEM & Olympiad Coordinator',
              mobile: data.coordinatorMobile || '',
              email: data.coordinatorEmail || data.email || ''
            });
          }
        }
      } catch (err) {
        // Fallback to local profile
      } finally {
        if (isMounted) setLoadingProfile(false);
      }
    }
    loadProfile();
    return () => { isMounted = false; };
  }, []);

  // Fetch All Enrolled Students Roster from Backend
  /**
   * ============================================================================
   * Function      : fetchStudents
   * Module / Part : Enrolled Student Roster Fetcher (Schools.jsx)
   * Used In Pages : `/schools` (Schools.jsx; also passed as `onRefresh` to
   *                 StudentManager and invoked after form submissions)
   * Description   : Retrieves the school's enrolled student roster filtered by
   *                 search query, grade level, and academic year, then normalizes
   *                 each record for the StudentManager and registration selects.
   * Parameters    : None (memoized via `useCallback` depending on `rosterSearch`,
   *                 `rosterGradeFilter`, `rosterYearFilter`, `schoolProfile.id`).
   * Returns       : (Promise<void>) Resolves once `submittedRoster` is updated
   *                 or loading state resets.
   * Conditions    :
   *   - Condition 1: Resolves `activeSchoolId` from `schoolProfile.id` with a
   *                  sessionStorage fallback (`technik_school_id`).
   *   - Condition 2: Maps `res.students` only when `res` is truthy and `students`
   *                  is an Array, formatting `createdAt` in `'en-IN'` locale.
   *   - Condition 3: Retains existing `submittedRoster` on error and always sets
   *                  `loadingRoster` back to `false` in `finally`.
   * Side Effects  : Calls `getSchoolStudentsApi` and updates `loadingRoster` and
   *                 `submittedRoster` states.
   * ============================================================================
   */
  const fetchStudents = useCallback(async () => {
    setLoadingRoster(true);
    const activeSchoolId = schoolProfile.id || sessionStorage.getItem('technik_school_id') || '';
    try {
      const res = await getSchoolStudentsApi({
        search: rosterSearch,
        gradeLevel: rosterGradeFilter,
        year: rosterYearFilter,
        schoolId: activeSchoolId
      });
      if (res && Array.isArray(res.students)) {
        const mapped = res.students.map(st => {
          const d = st.createdAt ? new Date(st.createdAt) : new Date();
          const formattedDate = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
          return {
            id: st.id,
            studentId: st.studentId || st.id,
            name: st.studentName,
            studentName: st.studentName,
            rollNo: st.rollNo || '',
            grade: st.grade,
            section: st.section || '',
            gender: st.gender || 'Not specified',
            fatherName: st.fatherName || '',
            motherName: st.motherName || '',
            parentMobile: st.parentMobile || '',
            email: st.email || '',
            address: st.address || '',
            dob: st.dob || '',
            track: st.track || st.olympiadTrack || '',
            date: formattedDate,
            status: 'Registered & Verified',
            year: st.academicYear || d.getFullYear(),
            academicYear: st.academicYear || '',
            createdYear: d.getFullYear()
          };
        });
        setSubmittedRoster(mapped);
      }
    } catch (err) {
      // Retain existing state
    } finally {
      setLoadingRoster(false);
    }
  }, [rosterSearch, rosterGradeFilter, rosterYearFilter, schoolProfile.id]);

  // Fetch Pride Nominations from Backend
  /**
   * ============================================================================
   * Function      : fetchPrideNominations
   * Module / Part : Pride Award Nominations Fetcher (Schools.jsx)
   * Used In Pages : `/schools` (Schools.jsx; also triggered on tab switch and
   *                 SkillCompassModal updates)
   * Description   : Fetches Technik Pride Award nominations for the current
   *                 school using year and search filters, mapping backend fields
   *                 into display-ready nomination objects.
   * Parameters    : None (memoized via `useCallback` depending on `prideYearFilter`,
   *                 `prideSearch`, `schoolProfile.id`).
   * Returns       : (Promise<void>) Resolves after updating `prideNominations`.
   * Conditions    :
   *   - Condition 1: Resolves `activeSchoolId` from `schoolProfile.id` or
   *                  `sessionStorage.getItem('technik_school_id')`.
   *   - Condition 2: Maps `res.nominations` only when `Array.isArray(res.nominations)`,
   *                  applying default status and category fallbacks.
   *   - Condition 3: Preserves existing state on API error and resets
   *                  `loadingPride` to `false` in `finally`.
   * Side Effects  : Calls `getPrideNominationsApi` and updates `loadingPride` and
   *                 `prideNominations` states.
   * ============================================================================
   */
  const fetchPrideNominations = useCallback(async () => {
    setLoadingPride(true);
    const activeSchoolId = schoolProfile.id || sessionStorage.getItem('technik_school_id') || '';
    try {
      const res = await getPrideNominationsApi({
        year: prideYearFilter,
        search: prideSearch,
        schoolId: activeSchoolId
      });
      if (res && Array.isArray(res.nominations)) {
        const mapped = res.nominations.map(nom => {
          const d = nom.createdAt ? new Date(nom.createdAt) : new Date();
          const formattedDate = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
          return {
            id: nom.id,
            studentName: nom.studentName,
            class: nom.class,
            achievementCategory: nom.achievementCategory || 'Academic & Innovative Excellence',
            achievementTitle: nom.achievementTitle || '',
            dateSubmitted: formattedDate,
            nominationStatus: nom.nominationStatus || 'Submitted & Under Review',
            adminStatus: nom.adminStatus || 'Forwarded to Technik Super Admin',
            academicYear: nom.academicYear || d.getFullYear(),
            supportingDocument: nom.supportingDocument || ''
          };
        });
        setPrideNominations(mapped);
      }
    } catch (err) {
      // Retain existing state
    } finally {
      setLoadingPride(false);
    }
  }, [prideYearFilter, prideSearch, schoolProfile.id]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    fetchPrideNominations();
  }, [fetchPrideNominations]);

  // Quota Computation: Max 8 Nominations per School per Academic Year (4 categories x 2 students)
  const currentYear = 2026;
  const yearNominations = prideNominations.filter(n => (n.academicYear === currentYear || n.dateSubmitted?.includes(String(currentYear))));
  const totalPrideCount = yearNominations.length;

  // Real-time Stepper Completion Validation
  const isCoordStepComplete = Boolean(
    coordinator.name.trim() && 
    coordinator.designation.trim() && 
    coordinator.mobile.trim() && 
    coordinator.email.trim() && 
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(coordinator.email.trim())
  );

  const isPrideStepComplete = studentList.length > 0 && studentList.every(s => 
    s.name.trim() && 
    s.gender !== 'Select Gender' && 
    s.achievementTitle.trim() && 
    s.description.trim()
  );

  const isOlympiadStepComplete = studentList.length > 0 && studentList.every(s => 
    s.name.trim() && 
    s.gender !== 'Select Gender' && 
    s.category
  );

  const isReviewStepComplete = declaration === true;

  /**
   * ============================================================================
   * Function      : clearFormError
   * Module / Part : Form Validation Error Helper (Schools.jsx)
   * Used In Pages : `/schools` (Schools.jsx)
   * Description   : Removes a specific field validation error from `formErrors`
   *                 when the user edits that input field.
   * Parameters    : key (string) - Error key in `formErrors` (e.g., `'coordName'`,
   *                 `'student_name_1'`, `'declaration'`).
   * Returns       : (void) Updates `formErrors` state if the key exists.
   * Conditions    :
   *   - Condition 1: Checks `if (formErrors[key])` before scheduling a state
   *                  update to avoid unnecessary re-renders.
   *   - Condition 2: Clones previous `formErrors` object and deletes `updated[key]`.
   *   - Condition 3: No-op when the requested error key is not present.
   * Side Effects  : Updates `formErrors` React state.
   * ============================================================================
   */
  const clearFormError = (key) => {
    if (formErrors[key]) {
      setFormErrors(prev => {
        const updated = { ...prev };
        delete updated[key];
        return updated;
      });
    }
  };

  // Add another student row dynamically with quota enforcement
  /**
   * ============================================================================
   * Function      : handleAddStudent
   * Module / Part : Dynamic Student Row Adder (Schools.jsx)
   * Used In Pages : `/schools` (Schools.jsx - Nominate Pride & Olympiad Reg tabs)
   * Description   : Appends a new blank student entry card to `studentList` for
   *                 either Pride Award nomination or Olympiad registration,
   *                 enforcing the annual 8-student quota for Pride nominations.
   * Parameters    : None (reads `formType`, `activeTab`, `totalPrideCount`, and
   *                 `studentList.length`).
   * Returns       : (void) Appends a new student object to `studentList` or aborts
   *                 with an alert when the Pride quota is reached.
   * Conditions    :
   *   - Condition 1: Identifies Pride mode via `formType === 'pride'` or
   *                  `activeTab === 'nominate-pride'`.
   *   - Condition 2: Blocks addition and shows an `alert` if in Pride mode and
   *                  `totalPrideCount + studentList.length >= 8`.
   *   - Condition 3: Sets category/achievement defaults based on Pride vs Olympiad
   *                  mode and assigns `Date.now()` as unique row `id`.
   * Side Effects  : May trigger browser `window.alert` and updates `studentList`.
   * ============================================================================
   */
  const handleAddStudent = () => {
    const isPride = formType === 'pride' || activeTab === 'nominate-pride';
    if (isPride) {
      if (totalPrideCount + studentList.length >= 8) {
        alert(`Annual Quota Limit Reached: Maximum 8 nominations allowed per school for the Technik Pride Award in this academic year (up to 2 students across each of the 4 categories: Foundation, Preparatory, Aspire, Aspire Plus). You currently have ${totalPrideCount} registered.`);
        return;
      }
    }

    const defaultGrade = 'Grade 4';
    setStudentList(prev => [
      ...prev,
      {
        id: Date.now(),
        name: '',
        studentClass: defaultGrade,
        gender: 'Select Gender',
        category: isPride ? 'Academics' : 'Robotics Olympiad',
        achievementTitle: isPride ? 'Academics & Scholastic Mastery' : '',
        description: '',
        fileName: '',
        filePath: '',
        uploading: false
      }
    ]);
  };

  // Remove student row
  /**
   * ============================================================================
   * Function      : handleRemoveStudent
   * Module / Part : Dynamic Student Row Remover (Schools.jsx)
   * Used In Pages : `/schools` (Schools.jsx - Nominate Pride & Olympiad Reg tabs)
   * Description   : Removes a student entry row from `studentList` by its row ID
   *                 while ensuring at least one student entry always remains.
   * Parameters    : id (number | string) - Unique identifier of the student row
   *                 to remove.
   * Returns       : (void) Updates `studentList` state.
   * Conditions    :
   *   - Condition 1: Guards against removing the last remaining row (`prev.length <= 1`).
   *   - Condition 2: Filters out only the entry matching `s.id === id`.
   *   - Condition 3: Preserves all other student entries in their original order.
   * Side Effects  : Updates `studentList` React state.
   * ============================================================================
   */
  const handleRemoveStudent = (id) => {
    setStudentList(prev => {
      if (prev.length <= 1) return prev;
      return prev.filter(s => s.id !== id);
    });
  };

  // Update student field
  /**
   * ============================================================================
   * Function      : handleStudentChange
   * Module / Part : Student Form Field Updater (Schools.jsx)
   * Used In Pages : `/schools` (Schools.jsx - Nominate Pride & Olympiad Reg tabs)
   * Description   : Updates a single named property on a specific student row in
   *                 `studentList` without mutating sibling rows.
   * Parameters    : id (number | string) - Target student row ID.
   *                 field (string) - Property key to update on the student object.
   *                 value (any) - New field value.
   * Returns       : (void) Updates `studentList` state via immutable map.
   * Conditions    :
   *   - Condition 1: Matches target row by strict equality `s.id === id`.
   *   - Condition 2: Leaves non-matching student objects unchanged.
   *   - Condition 3: Dynamically assigns `[field]: value` on the matched entry.
   * Side Effects  : Updates `studentList` React state.
   * ============================================================================
   */
  const handleStudentChange = (id, field, value) => {
    setStudentList(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  // Handle file upload to backend server
  /**
   * ============================================================================
   * Function      : handleFileUpload
   * Module / Part : Supporting Document Upload Handler (Schools.jsx)
   * Used In Pages : `/schools` (Schools.jsx - Pride Award Nomination form)
   * Description   : Uploads a supporting proof file for a Pride Award nominee
   *                 to the backend and stores the returned `filePath` and `fileName`
   *                 on the corresponding student row.
   * Parameters    : studentId (number | string) - Row ID in `studentList`.
   *                 file (File) - Selected browser File object from input.
   * Returns       : (Promise<void>) Resolves after upload completes or fails.
   * Conditions    :
   *   - Condition 1: Returns early if `file` is falsy.
   *   - Condition 2: Stores `res.filePath` on the student row when returned by
   *                  `uploadNominationDocumentApi(file)`.
   *   - Condition 3: Catches upload errors to retain the local file reference and
   *                  resets `uploading` to `false` in `finally`.
   * Side Effects  : Calls `uploadNominationDocumentApi(file)` and updates `studentList`
   *                 fields (`fileName`, `filePath`, `uploading`).
   * ============================================================================
   */
  const handleFileUpload = async (studentId, file) => {
    if (!file) return;
    handleStudentChange(studentId, 'fileName', file.name);
    handleStudentChange(studentId, 'uploading', true);

    try {
      const res = await uploadNominationDocumentApi(file);
      if (res && res.filePath) {
        handleStudentChange(studentId, 'filePath', res.filePath);
      }
    } catch (err) {
      // Continue with local file reference
    } finally {
      handleStudentChange(studentId, 'uploading', false);
    }
  };

  // Form Submit Handler for both Pride Award & Olympiad Registration
  /**
   * ============================================================================
   * Function      : handleSubmitForm
   * Module / Part : Unified Pride & Olympiad Form Submit Handler (Schools.jsx)
   * Used In Pages : `/schools` (Schools.jsx - Nominate Pride & Olympiad Reg forms)
   * Description   : Validates coordinator details, per-student fields, declaration
   *                 checkbox, and annual Pride quota, then submits either Pride
   *                 Award nominations or Olympiad student registrations to the API.
   * Parameters    : e (Event) - React form submit event.
   *                 currentType ('pride' | 'olympiad') - Submission workflow type.
   * Returns       : (Promise<void>) Resolves once submission, roster refresh, and
   *                 form reset finish.
   * Conditions    :
   *   - Condition 1: Validates required coordinator fields (`name`, `designation`,
   *                  `mobile`, valid `email`), student fields (`name`, `gender`),
   *                  Pride-only fields (`achievementTitle`, `description`), and
   *                  `declaration`; aborts if `formErrors` are found.
   *   - Condition 2: Enforces remaining Pride quota (`8 - totalPrideCount`) when
   *                  `currentType === 'pride'`, setting `submitError` if exceeded.
   *   - Condition 3: Routes payload to `nominatePrideStudentsApi` (and refreshes
   *                  nominations + roster) or `registerOlympiadStudentsApi`,
   *                  resets `studentList` on success, and catches API errors.
   * Side Effects  : Calls `nominatePrideStudentsApi` or `registerOlympiadStudentsApi`,
   *                 refreshes rosters, and updates `formErrors`, `submitError`,
   *                 `isSubmitting`, `formSubmitted`, `lastSubmittedType`, `studentList`.
   * ============================================================================
   */
  const handleSubmitForm = async (e, currentType) => {
    e.preventDefault();
    setSubmitError('');
    const errs = {};

    // Coordinator validation
    if (!coordinator.name.trim()) errs.coordName = "This field cannot be left empty";
    if (!coordinator.designation.trim()) errs.coordDesignation = "This field cannot be left empty";
    if (!coordinator.mobile.trim()) errs.coordMobile = "This field cannot be left empty";
    if (!coordinator.email.trim()) {
      errs.coordEmail = "This field cannot be left empty";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(coordinator.email.trim())) {
      errs.coordEmail = "Please enter a valid email address";
    }

    // Students validation
    studentList.forEach((s) => {
      if (!s.name.trim()) {
        errs[`student_name_${s.id}`] = "This field cannot be left empty";
      }
      if (s.gender === 'Select Gender') {
        errs[`student_gender_${s.id}`] = "Please select gender";
      }
      if (currentType === 'pride') {
        if (!s.achievementTitle.trim()) {
          errs[`student_ach_${s.id}`] = "This field cannot be left empty";
        }
        if (!s.description.trim()) {
          errs[`student_desc_${s.id}`] = "This field cannot be left empty";
        }
      }
    });

    if (!declaration) {
      errs.declaration = "Please accept the declaration before submitting.";
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setFormErrors({});
    const validStudents = studentList.filter(s => s.name.trim() !== '');

    // Quota validation on submit (Max 8 students across 4 tiers)
    if (currentType === 'pride') {
      const remainingQuota = Math.max(0, 8 - totalPrideCount);
      if (validStudents.length > remainingQuota) {
        setSubmitError(`Annual Quota Limit Reached: Maximum 8 nominations allowed per academic year (up to 2 per category tier: Foundation, Preparatory, Aspire, Aspire Plus). You have ${totalPrideCount} registered and can nominate at most ${remainingQuota} more.`);
        return;
      }
    }

    setIsSubmitting(true);
    const activeSchoolId = schoolProfile.id || sessionStorage.getItem('technik_school_id') || undefined;
    try {
      if (currentType === 'pride') {
        const payload = {
          schoolId: activeSchoolId,
          academicYear: currentYear,
          nominations: validStudents.map(s => {
            const catObj = PRIDE_CATEGORIES.find(c => c.id === s.category || c.name === s.category) || PRIDE_CATEGORIES[0];
            return {
              studentId: s.studentId || '',
              studentName: s.name,
              class: s.studentClass,
              gender: s.gender,
              nominationTier: getNominationTier(s.studentClass),
              achievementCategory: catObj.name,
              awardCategory: catObj.umbrella,
              achievementTitle: s.achievementTitle || catObj.options[0],
              briefDescription: s.description,
              supportingDocument: s.filePath || s.fileName || ''
            };
          })
        };

        await nominatePrideStudentsApi(payload);
        await fetchPrideNominations();
        await fetchStudents();
      } else {
        const payload = {
          schoolId: activeSchoolId,
          testId: selectedOlympiadTestId || '',
          academicYear: currentYear,
          students: validStudents.map(s => ({
            studentId: s.studentId || '',
            studentName: s.name,
            class: s.studentClass,
            gender: s.gender,
            olympiadTrack: s.category || 'Robotics Olympiad'
          }))
        };

        await registerOlympiadStudentsApi(payload);
        await fetchStudents();
      }

      setLastSubmittedType(currentType);
      setFormSubmitted(true);

      // Reset student list
      setStudentList([
        {
          id: Date.now(),
          name: '',
          studentClass: 'Grade 4',
          gender: 'Select Gender',
          category: currentType === 'pride' ? 'Academics' : 'Robotics Olympiad',
          achievementTitle: currentType === 'pride' ? 'Academics & Scholastic Mastery' : '',
          description: '',
          fileName: '',
          filePath: '',
          uploading: false
        }
      ]);
    } catch (err) {
      setSubmitError(err.message || 'Submission failed. Please check details and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered Roster (Image 2)
  const filteredRoster = submittedRoster.filter((st) => {
    const matchesName = st.name.toLowerCase().includes(rosterSearch.toLowerCase()) || 
                        st.track.toLowerCase().includes(rosterSearch.toLowerCase());
    const matchesGrade = rosterGradeFilter === 'All' || 
                         (rosterGradeFilter === 'Jr Level' && (st.grade.includes('Jr') || isJuniorGrade(st.grade))) ||
                         (rosterGradeFilter === 'Sr Level' && (st.grade.includes('Sr') || !isJuniorGrade(st.grade)));
    const matchesYear = rosterYearFilter === 'All' || String(st.year || st.date).includes(rosterYearFilter);
    return matchesName && matchesGrade && matchesYear;
  });

  // Filtered Pride Nominations (Image 3)
  const filteredPride = prideNominations.filter((st) => {
    const matchesName = st.studentName.toLowerCase().includes(prideSearch.toLowerCase()) ||
                        st.achievementCategory.toLowerCase().includes(prideSearch.toLowerCase());
    const matchesYear = prideYearFilter === 'All' || String(st.academicYear || st.dateSubmitted).includes(prideYearFilter);
    return matchesName && matchesYear;
  });

  /**
   * ============================================================================
   * Function      : renderAccessLockedCard
   * Module / Part : Gated Module Prompt Helper (Schools.jsx)
   * Used In Pages : /schools (Schools.jsx -> Pride Award & Olympiad tabs)
   * Description   : Renders a vibrant light-themed lock card when a school has
   *                 not yet been granted access to Olympiad Registration or Pride
   *                 Award modules by Technik Portal Administration.
   * Parameters    : title (string), message (string)
   * Returns       : JSX.Element - Light institutional access-approval notice card
   * Conditions    :
   *   - Condition 1: Displayed only when prideAwardAccess or olympiadAccess is false
   *   - Condition 2: Guides school to default unlocked Academic & Students tabs via button
   *   - Condition 3: Displays active schoolCode cleanly for support reference
   * Side Effects  : None (triggers setActiveTab('academic-assessment') on button click)
   * ============================================================================
   */
  const renderAccessLockedCard = (title, message) => (
    <div
      style={{
        background: 'linear-gradient(145deg, #ffffff 0%, #fffbeb 65%, #eef2ff 100%)',
        border: '1px solid #fde68a',
        borderRadius: '20px',
        padding: '2.5rem 2rem',
        textAlign: 'center',
        boxShadow: '0 14px 36px -14px rgba(217, 119, 6, 0.2)',
        maxWidth: '720px',
        margin: '0 auto'
      }}
    >
      <div
        style={{
          width: 60,
          height: 60,
          borderRadius: '18px',
          background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '14px',
          boxShadow: '0 10px 22px -6px rgba(217, 119, 6, 0.45)'
        }}
      >
        <Lock size={28} />
      </div>
      <h3 style={{ margin: '0 0 8px', fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>{title}</h3>
      <p style={{ margin: '0 auto 18px', maxWidth: '540px', fontSize: '0.92rem', color: '#475569', lineHeight: 1.6 }}>
        {message}
      </p>
      <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <span style={{ padding: '6px 14px', borderRadius: '999px', background: '#fef3c7', color: '#92400e', fontWeight: 700, fontSize: '0.78rem', border: '1px solid #fde68a' }}>
          School Code: {schoolProfile.schoolCode || 'Pending'}
        </span>
        {isSchoolAdminRole && (
          <button
            type="button"
            onClick={() => setActiveTab('academic-assessment')}
            style={{
              padding: '7px 16px',
              borderRadius: '999px',
              border: 'none',
              background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.78rem',
              cursor: 'pointer'
            }}
          >
            Go to Academic Workspace →
          </button>
        )}
      </div>
    </div>
  );

  const schoolRole = (schoolProfile?.schoolRole || 'SCHOOL_ADMIN').toUpperCase();
  const isSchoolAdminRole = schoolRole === 'SCHOOL_ADMIN';
  const isTeacherRole = schoolRole === 'TEACHER';
  const isTechnikCoordinatorRole = schoolRole === 'TECHNIK_COORDINATOR';
  const hasOlympiadOrPrideAccess = Boolean(schoolProfile?.olympiadAccess || schoolProfile?.prideAwardAccess);

  // Enforce role-based portal workspace rules:
  // - SCHOOL_ADMIN: All school modules
  // - TEACHER: Academic section alone
  // - TECHNIK_COORDINATOR: Olympiad & Pride Registration sections alone
  useEffect(() => {
    if (isTeacherRole && activeTab !== 'academic-assessment') {
      setActiveTab('academic-assessment');
    } else if (
      isTechnikCoordinatorRole &&
      !['olympiad-reg', 'pride-nominated-list', 'nominate-pride'].includes(activeTab)
    ) {
      if (!schoolProfile.olympiadAccess && schoolProfile.prideAwardAccess) {
        setActiveTab('pride-nominated-list');
      } else {
        setActiveTab('olympiad-reg');
      }
    }
  }, [isTeacherRole, isTechnikCoordinatorRole, activeTab, schoolProfile.olympiadAccess, schoolProfile.prideAwardAccess]);

  const navItems = isTeacherRole
    ? [{ id: 'academic-assessment', label: 'Academic', icon: GraduationCap }]
    : isTechnikCoordinatorRole
      ? [
          ...(schoolProfile.olympiadAccess
            ? [{ id: 'olympiad-reg', label: 'Olympiad Registration', icon: BookOpen }]
            : []),
          ...(schoolProfile.prideAwardAccess
            ? [
                { id: 'pride-nominated-list', label: 'Pride Nominations', badge: prideNominations.length, icon: Trophy },
                { id: 'nominate-pride', label: '+ Nominate Student', icon: PlusCircle }
              ]
            : [])
        ]
      : [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'roster', label: 'All Students', badge: submittedRoster.length, icon: Users },
          { id: 'academic-assessment', label: 'Academic', icon: GraduationCap },
          {
            id: 'coordinators',
            label: hasOlympiadOrPrideAccess ? 'Manage Coordinators' : 'Handling Teachers',
            badge: hasOlympiadOrPrideAccess ? (coordinatorsCount || (coordinator.name ? 1 : 0)) : coordinatorsCount,
            icon: UserCheck
          },
          ...(schoolProfile.prideAwardAccess
            ? [
                { id: 'pride-nominated-list', label: 'Pride Nominations', badge: prideNominations.length, icon: Trophy },
                { id: 'nominate-pride', label: '+ Nominate Student', icon: PlusCircle }
              ]
            : []),
          ...(schoolProfile.olympiadAccess
            ? [{ id: 'olympiad-reg', label: 'Olympiad Registration', icon: BookOpen }]
            : [])
        ];

  const activeNavLabel = navItems.find((n) => n.id === activeTab)?.label || (isTechnikCoordinatorRole ? 'Olympiad & Pride Registration' : 'School Portal');
  const schoolMenuWrapRef = useRef(null);
  const schoolGlidePillRef = useRef(null);
  const schoolGlideMountedRef = useRef(false);

  /**
   * ============================================================================
   * Effect        : Synchronize Gliding Sidebar Indicator (Schools.jsx)
   * Description   : Smoothly translates the curved active pill along the left
   *                 sidebar across unlocked and locked workspace menu items
   *                 using GPU transforms without triggering extra React renders.
   * ==========================================================================
   */
  useEffect(() => {
    const updateSchoolGlidePill = () => {
      const wrapEl = schoolMenuWrapRef.current;
      const pillEl = schoolGlidePillRef.current;
      if (!wrapEl || !pillEl) return;
      const activeBtn = wrapEl.querySelector(`[data-nav-id="${activeTab}"]`);
      if (!activeBtn) {
        pillEl.style.opacity = '0';
        return;
      }
      if (!schoolGlideMountedRef.current) {
        pillEl.style.transition = 'none';
        pillEl.style.height = `${activeBtn.offsetHeight}px`;
        pillEl.style.transform = `translate3d(0, ${activeBtn.offsetTop}px, 0)`;
        pillEl.style.opacity = '1';
        void pillEl.offsetHeight;
        pillEl.style.transition = '';
        schoolGlideMountedRef.current = true;
      } else {
        pillEl.style.height = `${activeBtn.offsetHeight}px`;
        pillEl.style.transform = `translate3d(0, ${activeBtn.offsetTop}px, 0)`;
        pillEl.style.opacity = '1';
      }
    };

    updateSchoolGlidePill();
    window.addEventListener('resize', updateSchoolGlidePill);
    return () => window.removeEventListener('resize', updateSchoolGlidePill);
  }, [activeTab, navItems.length, schoolProfile.olympiadAccess, schoolProfile.prideAwardAccess, mobileNavOpen]);

  /**
   * ============================================================================
   * Function      : openAuthenticatorSetupModal
   * Module / Part : School Portal 2FA / Authenticator Enrollment Modal Handler
   * Used In Pages : /schools (Schools.jsx top header bar)
   * Description   : Requests a short-lived MFA setup token for the logged-in School Admin,
   *                 Teacher, or Technik Coordinator and displays the scannable TOTP QR code.
   * Parameters    : None
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Opens modal immediately and displays spinner while calling requestSelfMfaSetupTokenApi().
   *   - Condition 2: Stores returned email, mfaSetupToken, and msAuthEnabled status into authSetupState.
   *   - Condition 3: Displays actionable API error if token issuance fails.
   * Side Effects  : Calls POST /api/auth/mfa/self-setup and opens Authenticator enrollment dialog.
   * ============================================================================
   */
  const openAuthenticatorSetupModal = async () => {
    setAuthSetupModalOpen(true);
    setAuthSetupState({
      loading: true,
      email: schoolProfile.activeUserEmail || schoolProfile.coordinatorEmail || '',
      actToken: '',
      msAuthEnabled: false,
      code: '',
      verifying: false,
      error: '',
      success: ''
    });
    try {
      const res = await requestSelfMfaSetupTokenApi();
      setAuthSetupState((prev) => ({
        ...prev,
        loading: false,
        email: res?.email || prev.email,
        actToken: res?.mfaSetupToken || '',
        msAuthEnabled: Boolean(res?.msAuthEnabled)
      }));
    } catch (err) {
      setAuthSetupState((prev) => ({
        ...prev,
        loading: false,
        error: err.message || 'Unable to start Authenticator App setup.'
      }));
    }
  };

  /**
   * ============================================================================
   * Function      : handleVerifyAuthenticatorEnrollment
   * Module / Part : School Portal 2FA / Authenticator Verification Handler
   * Used In Pages : /schools (Schools.jsx Authenticator enrollment modal)
   * Description   : Submits the 6-digit TOTP code generated by the user's Authenticator App
   *                 to finalize linking Authenticator 2FA to their school/coordinator account.
   * Parameters    : e (FormEvent)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Validates 6-digit numeric code before calling verifyMfaSetupApi().
   *   - Condition 2: Marks msAuthEnabled true and shows confirmation on success.
   *   - Condition 3: Renders error feedback if code is expired or invalid.
   * Side Effects  : Calls POST /api/auth/mfa/verify-setup and updates authSetupState.
   * ============================================================================
  */
  const handleVerifyAuthenticatorEnrollment = async (e) => {
    e.preventDefault();
    const cleanCode = (authSetupState.code || '').replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setAuthSetupState((prev) => ({ ...prev, error: 'Please enter the 6-digit code from your Authenticator App.' }));
      return;
    }
    setAuthSetupState((prev) => ({ ...prev, verifying: true, error: '', success: '' }));
    try {
      const res = await verifyMfaSetupApi({
        email: authSetupState.email,
        code: cleanCode,
        actToken: authSetupState.actToken,
        type: 'school'
      });
      setAuthSetupState((prev) => ({
        ...prev,
        verifying: false,
        msAuthEnabled: true,
        code: '',
        success: res?.message || 'Authenticator App linked! You can now choose Email OTP or Authenticator App when logging in.'
      }));
    } catch (err) {
      setAuthSetupState((prev) => ({
        ...prev,
        verifying: false,
        error: err.message || 'Verification failed. Ensure device clock is synced and try the latest code.'
      }));
    }
  };

  /**
   * ============================================================================
   * Function      : handleSelectNav
   * Module / Part : Sidebar Navigation Selector (Schools.jsx)
   * Used In Pages : /schools (Schools.jsx left sidebar drawer & nav items)
   * Description   : Switches the active portal section, closes any open mobile
   *                 navigation drawer, and resets/loads tab-specific state such as
   *                 Pride nominations list or Olympiad/Pride registration form mode.
   * Parameters    : id (string) - Target tab identifier from navItems
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Updates activeTab to id and closes mobileNavOpen drawer immediately.
   *   - Condition 2: Triggers fetchPrideNominations() when switching to 'pride-nominated-list'.
   *   - Condition 3: Synchronizes formType and error state when entering 'nominate-pride' or 'olympiad-reg'.
   * Side Effects  : Updates activeTab, mobileNavOpen, formType, formSubmitted, submitError, or studentList.
   * ============================================================================
   */
  const handleSelectNav = (id) => {
    setActiveTab(id);
    setMobileNavOpen(false);
    if (id === 'pride-nominated-list') {
      fetchPrideNominations();
    } else if (id === 'nominate-pride') {
      setFormType('pride');
      setFormSubmitted(false);
      setSubmitError('');
      if (studentList.length === 1 && !studentList[0].name) {
        setStudentList([{
          ...studentList[0],
          category: 'Academics',
          achievementTitle: 'Academics & Scholastic Mastery'
        }]);
      }
    } else if (id === 'olympiad-reg') {
      setFormType('olympiad');
      setFormSubmitted(false);
      setSubmitError('');
    }
  };

  /**
   * ============================================================================
   * Function      : handleForcePasswordUpdate
   * Module / Part : First-Login Temporary Password Change Gate (Schools.jsx)
   * Used In Pages : /schools (Schools.jsx)
   * Description   : Validates the coordinator or handling teacher's temporary password
   *                 and stores a permanent password when mustChangePassword is active
   *                 so they cannot access portal workspace tabs until updated.
   * Parameters    : e (React.FormEvent) - Form submission event
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Validates non-empty currentPassword, >= 6 char newPassword, and confirmation match.
   *   - Condition 2: Calls changeCoordinatorPasswordApi and clears mustChangePassword on schoolProfile state.
   *   - Condition 3: Syncs updated schoolProfile to sessionStorage on success; displays API errors inline on failure.
   * Side Effects  : Calls POST /api/school/coordinator/change-password and updates schoolProfile & forcePassForm state.
   * ============================================================================
   */
  const handleForcePasswordUpdate = async (e) => {
    e.preventDefault();
    const cur = forcePassForm.currentPassword;
    const nxt = forcePassForm.newPassword.trim();
    const cnf = forcePassForm.confirmPassword.trim();
    if (!cur.trim()) {
      setForcePassForm((prev) => ({ ...prev, error: 'Please enter the temporary password from your email.' }));
      return;
    }
    if (nxt.length < 6) {
      setForcePassForm((prev) => ({ ...prev, error: 'New password must be at least 6 characters.' }));
      return;
    }
    if (nxt !== cnf) {
      setForcePassForm((prev) => ({ ...prev, error: 'New password and confirmation password do not match.' }));
      return;
    }
    setForcePassForm((prev) => ({ ...prev, saving: true, error: '' }));
    try {
      await changeCoordinatorPasswordApi({
        currentPassword: cur,
        newPassword: nxt,
        confirmPassword: cnf
      });
      setSchoolProfile((prev) => {
        const updated = { ...prev, mustChangePassword: false };
        try {
          sessionStorage.setItem('technik_school_details', JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
      setForcePassForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
        saving: false,
        error: ''
      });
    } catch (err) {
      setForcePassForm((prev) => ({
        ...prev,
        saving: false,
        error: err.message || 'Failed to update temporary password.'
      }));
    }
  };

  if (schoolProfile?.mustChangePassword) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 55%, #f0fdfa 100%)',
          color: '#0f172a'
        }}
      >
        <form
          onSubmit={handleForcePasswordUpdate}
          style={{
            width: '100%',
            maxWidth: '460px',
            background: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #cbd5e1',
            padding: '28px',
            boxShadow: '0 24px 48px -14px rgba(15, 23, 42, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Lock size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                Change Temporary Password
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#475569' }}>
                First-time login requires setting a personal password before accessing the School Portal.
              </p>
            </div>
          </div>

          {forcePassForm.error && (
            <div
              role="alert"
              style={{
                padding: '10px 13px',
                borderRadius: '10px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                fontSize: '0.82rem',
                fontWeight: 600
              }}
            >
              {forcePassForm.error}
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
              Temporary Password (from Email) *
            </label>
            <input
              type="password"
              value={forcePassForm.currentPassword}
              onChange={(e) => setForcePassForm((prev) => ({ ...prev, currentPassword: e.target.value, error: '' }))}
              placeholder="Enter temporary password"
              style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a' }}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
              New Password (min 6 characters) *
            </label>
            <input
              type="password"
              minLength={6}
              value={forcePassForm.newPassword}
              onChange={(e) => setForcePassForm((prev) => ({ ...prev, newPassword: e.target.value, error: '' }))}
              placeholder="Create a new personal password"
              style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a' }}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
              Confirm New Password *
            </label>
            <input
              type="password"
              minLength={6}
              value={forcePassForm.confirmPassword}
              onChange={(e) => setForcePassForm((prev) => ({ ...prev, confirmPassword: e.target.value, error: '' }))}
              placeholder="Re-enter new password"
              style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a' }}
              required
            />
          </div>

          <button
            type="submit"
            disabled={forcePassForm.saving}
            style={{
              padding: '11px 18px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: 'pointer'
            }}
          >
            {forcePassForm.saving ? 'Updating Password...' : 'Save Password & Unlock Portal'}
          </button>

          <button
            type="button"
            onClick={() => {
              logoutUserApi();
              sessionStorage.clear();
              navigate('/school-login');
            }}
            style={{
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#475569',
              fontWeight: 600,
              fontSize: '0.82rem',
              cursor: 'pointer'
            }}
          >
            Sign Out &amp; Return to Login
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={styles.page} className="school-jobie-shell">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        @keyframes stepCheckPop {
          0% { transform: scale(0.4) rotate(-20deg); opacity: 0; }
          50% { transform: scale(1.3) rotate(8deg); opacity: 1; }
          75% { transform: scale(0.92) rotate(-3deg); }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes schoolFadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .step-check-anim {
          animation: stepCheckPop 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        .school-jobie-shell,
        .school-jobie-shell * {
          font-family: 'Plus Jakarta Sans', var(--font-sans), system-ui, sans-serif;
        }
        .school-sidebar-glide-pill {
          position: absolute;
          left: 16px;
          right: 0;
          top: 0;
          height: 46px;
          border-radius: 30px 0 0 30px;
          background: #f4f5fa;
          box-shadow: -6px 8px 22px -10px rgba(15, 23, 42, 0.24);
          pointer-events: none;
          opacity: 0;
          z-index: 1;
          will-change: transform, height;
          transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1), height 0.24s ease, opacity 0.18s ease;
        }
        .school-sidebar-glide-pill::before {
          content: '';
          position: absolute;
          right: 0;
          top: -22px;
          width: 22px;
          height: 22px;
          background: transparent;
          border-bottom-right-radius: 22px;
          box-shadow: 6px 6px 0 6px #f4f5fa;
          pointer-events: none;
        }
        .school-sidebar-glide-pill::after {
          content: '';
          position: absolute;
          right: 0;
          bottom: -22px;
          width: 22px;
          height: 22px;
          background: transparent;
          border-top-right-radius: 22px;
          box-shadow: 6px -6px 0 6px #f4f5fa;
          pointer-events: none;
        }
        .school-sidebar-nav-btn {
          position: relative;
          z-index: 2;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 13px 18px 13px 20px;
          border: none;
          background: transparent;
          color: rgba(255, 255, 255, 0.84);
          font-weight: 600;
          font-size: 0.88rem;
          border-radius: 30px 0 0 30px;
          cursor: pointer;
          text-align: left;
          transition: color 0.28s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.22s ease;
        }
        .school-sidebar-nav-btn:hover:not(.school-sidebar-nav-btn-active) {
          background: rgba(255, 255, 255, 0.11);
          color: #ffffff;
          transform: translateX(4px);
        }
        .school-sidebar-nav-btn-active {
          background: transparent !important;
          color: #0c2d6b !important;
          font-weight: 800 !important;
        }
        @keyframes schoolTabEnter {
          from {
            opacity: 0;
            transform: translate3d(0, 10px, 0);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
        .school-tab-panel-enter {
          animation: schoolTabEnter 0.34s cubic-bezier(0.22, 1, 0.36, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          .school-sidebar-glide-pill,
          .school-sidebar-nav-btn,
          .school-tab-panel-enter,
          .school-content-fade {
            transition: none !important;
            animation: none !important;
          }
        }
        .school-signout-btn:hover {
          background: #fee2e2 !important;
          border-color: #f87171 !important;
          transform: translateY(-1px);
        }
        .school-content-fade {
          animation: schoolFadeUp 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .school-mobile-menu-btn {
          display: none !important;
        }
        @media (max-width: 980px) {
          .school-mobile-menu-btn {
            display: inline-flex !important;
          }
          .school-sidebar-aside {
            position: fixed !important;
            left: 0;
            top: 0;
            bottom: 0;
            z-index: 9992 !important;
            transform: translateX(-105%);
            transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
          }
          .school-sidebar-aside.open {
            transform: translateX(0);
          }
          .school-main-canvas {
            margin-left: 0 !important;
            border-radius: 0 !important;
          }
          .school-topbar {
            padding: 14px 16px !important;
          }
          .school-topbar-search {
            display: none !important;
          }
          .school-hero-wrap,
          .school-body-wrap {
            padding-left: 14px !important;
            padding-right: 14px !important;
          }
          .school-portal-header-box {
            padding: 1.25rem 1rem !important;
          }
          .school-metrics-row {
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 0.65rem !important;
          }
        }
        @media (max-width: 640px) {
          .school-topbar {
            gap: 10px !important;
          }
          .school-topbar-title {
            font-size: 1.1rem !important;
          }
          .school-topbar-actions {
            width: 100%;
            justify-content: flex-start;
            gap: 8px !important;
          }
        }
      `}</style>

      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.48)',
            backdropFilter: 'blur(3px)',
            zIndex: 9990
          }}
        />
      )}

      {/* LEFT ROYAL INDIGO SIDEBAR (JOBIE STYLE WITH CURVED ACTIVE CUTOUT) */}
      <aside
        className={`school-sidebar-aside ${mobileNavOpen ? 'open' : ''}`}
        style={styles.sidebarAside}
      >
        <div style={styles.sidebarDotPattern} />

        <div>
          {/* Brand Crest */}
          <div style={styles.sidebarBrandRow}>
            <div style={styles.sidebarLogoTile}>
              <img src={logoImg} alt="Technik Crest" style={{ width: '28px', height: '28px', objectFit: 'contain' }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                TECHNIK
              </div>
              <div style={{ fontSize: '0.67rem', fontWeight: 700, color: '#93c5fd', letterSpacing: '0.1em', textTransform: 'uppercase', marginTop: '2px' }}>
                School Portal
              </div>
            </div>
            <button
              type="button"
              className="school-mobile-menu-btn"
              onClick={() => setMobileNavOpen(false)}
              style={{ marginLeft: 'auto', background: 'rgba(255,255,255,0.14)', border: 'none', borderRadius: '8px', padding: '5px', color: '#ffffff', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>

          <div style={{ padding: '0 22px', marginBottom: '10px', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.12em', color: 'rgba(191, 219, 254, 0.72)', textTransform: 'uppercase' }}>
            Unlocked Workspace
          </div>

          <div ref={schoolMenuWrapRef} style={{ position: 'relative' }}>
            <div ref={schoolGlidePillRef} className="school-sidebar-glide-pill" aria-hidden="true" />
            {/* Unlocked Navigation Items */}
            <nav style={{ paddingLeft: '16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    data-nav-id={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`school-sidebar-nav-btn ${isActive ? 'school-sidebar-nav-btn-active' : ''}`}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                      <Icon
                        size={18}
                        color={isActive ? '#0c2d6b' : '#bfdbfe'}
                        style={{
                          transition: 'color 0.28s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
                          transform: isActive ? 'scale(1.06)' : 'scale(1)',
                          flexShrink: 0
                        }}
                      />
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          background: isActive ? '#dbeafe' : 'rgba(255,255,255,0.16)',
                          color: isActive ? '#1e3a8a' : '#ffffff',
                          transition: 'background-color 0.28s ease, color 0.28s ease'
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Locked Modules Status inside Sidebar Panel (Hidden for Teacher role) */}
            {!isTeacherRole && (!schoolProfile.olympiadAccess || !schoolProfile.prideAwardAccess) && (
              <div style={{ marginTop: '22px' }}>
                <div style={{ position: 'relative', zIndex: 2, padding: '0 22px', marginBottom: '8px', fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.12em', color: 'rgba(253, 230, 138, 0.85)', textTransform: 'uppercase' }}>
                  Locked Modules
                </div>
                <div style={{ paddingLeft: '16px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {!schoolProfile.olympiadAccess && (
                    <button
                      type="button"
                      data-nav-id="olympiad-reg"
                      onClick={() => handleSelectNav('olympiad-reg')}
                      className={`school-sidebar-nav-btn ${activeTab === 'olympiad-reg' ? 'school-sidebar-nav-btn-active' : ''}`}
                      style={activeTab === 'olympiad-reg' ? undefined : { color: 'rgba(255, 255, 255, 0.68)' }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <Lock
                          size={15}
                          color={activeTab === 'olympiad-reg' ? '#d97706' : '#fcd34d'}
                          style={{
                            transition: 'color 0.28s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
                            transform: activeTab === 'olympiad-reg' ? 'scale(1.06)' : 'scale(1)',
                            flexShrink: 0
                          }}
                        />
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Olympiad Portal</span>
                      </span>
                      <span
                        style={{
                          padding: '2px 7px',
                          borderRadius: '999px',
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          background: activeTab === 'olympiad-reg' ? '#fef3c7' : 'rgba(245, 158, 11, 0.22)',
                          color: activeTab === 'olympiad-reg' ? '#92400e' : '#fde68a',
                          border: '1px solid rgba(251, 191, 36, 0.35)',
                          transition: 'background-color 0.28s ease, color 0.28s ease'
                        }}
                      >
                        Locked
                      </span>
                    </button>
                  )}

                  {!schoolProfile.prideAwardAccess && (
                    <button
                      type="button"
                      data-nav-id="pride-nominated-list"
                      onClick={() => handleSelectNav('pride-nominated-list')}
                      className={`school-sidebar-nav-btn ${activeTab === 'pride-nominated-list' ? 'school-sidebar-nav-btn-active' : ''}`}
                      style={activeTab === 'pride-nominated-list' ? undefined : { color: 'rgba(255, 255, 255, 0.68)' }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <Lock
                          size={15}
                          color={activeTab === 'pride-nominated-list' ? '#d97706' : '#fcd34d'}
                          style={{
                            transition: 'color 0.28s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
                            transform: activeTab === 'pride-nominated-list' ? 'scale(1.06)' : 'scale(1)',
                            flexShrink: 0
                          }}
                        />
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Pride Award</span>
                      </span>
                      <span
                        style={{
                          padding: '2px 7px',
                          borderRadius: '999px',
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          background: activeTab === 'pride-nominated-list' ? '#fef3c7' : 'rgba(245, 158, 11, 0.22)',
                          color: activeTab === 'pride-nominated-list' ? '#92400e' : '#fde68a',
                          border: '1px solid rgba(251, 191, 36, 0.35)',
                          transition: 'background-color 0.28s ease, color 0.28s ease'
                        }}
                      >
                        Locked
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom School Session Card */}
        <div style={styles.sidebarFooterCard}>
          <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#93c5fd', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Institution Code
          </div>
          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#ffffff', margin: '3px 0 8px', fontFamily: 'monospace' }}>
            {schoolProfile.schoolCode || 'VERIFIED SCHOOL'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#86efac', fontWeight: 700, marginBottom: '12px' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#4ade80', boxShadow: '0 0 8px #4ade80' }} />
            Session Active • {navItems.length} Modules
          </div>
          <button
            type="button"
            onClick={handleLogout}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              padding: '8px 12px',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              background: 'rgba(255, 255, 255, 0.1)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.78rem',
              cursor: 'pointer'
            }}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </aside>

      {/* RIGHT WORKSPACE CANVAS (#f4f5fa) */}
      <div style={styles.mainCanvas} className="school-main-canvas">
        {/* TOP UTILITY BAR */}
        <header style={styles.topUtilityBar} className="school-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              className="school-mobile-menu-btn"
              onClick={() => setMobileNavOpen(true)}
              style={{
                padding: '8px',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                background: '#ffffff',
                color: '#3b13a1',
                cursor: 'pointer'
              }}
            >
              <Menu size={20} />
            </button>
            <div>
              <h2 className="school-topbar-title" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#1e1b4b', letterSpacing: '-0.02em' }}>
                {activeNavLabel}
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>
                <Link to="/" style={{ color: '#4f46e5', textDecoration: 'none', fontWeight: 700 }}>Home</Link>
                <span>&gt;</span>
                <span>School Portal</span>
                <span>&gt;</span>
                <span style={{ color: '#1e1b4b', fontWeight: 700 }}>{activeNavLabel}</span>
              </div>
            </div>
          </div>

          {/* Search Pill (School Admin only) */}
          {isSchoolAdminRole && (
            <div style={styles.topSearchPill} className="school-topbar-search">
              <Search size={16} color="#64748b" />
              <input
                type="text"
                value={rosterSearch}
                onChange={(e) => {
                  setRosterSearch(e.target.value);
                  if (activeTab !== 'roster') setActiveTab('roster');
                }}
                placeholder="Search student name, grade, or roll no..."
                style={{
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  color: '#0f172a',
                  fontSize: '0.84rem',
                  width: '100%'
                }}
              />
            </div>
          )}

          {/* Right Action Pills + User Avatar */}
          <div className="school-topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div
              title="Unlocked Modules"
              style={{
                position: 'relative',
                width: 40,
                height: 40,
                borderRadius: '14px',
                background: '#ffffff',
                border: '1px solid #e5e7f3',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#3b13a1',
                boxShadow: '0 4px 12px rgba(61, 19, 163, 0.06)'
              }}
            >
              <Bell size={18} />
              <span style={{ position: 'absolute', top: -5, right: -5, background: '#4f46e5', color: '#ffffff', borderRadius: '999px', fontSize: '0.64rem', fontWeight: 800, padding: '1px 5px', border: '2px solid #f4f5fa' }}>
                {navItems.length}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#ffffff', padding: '5px 12px 5px 6px', borderRadius: '999px', border: '1px solid #e5e7f3', boxShadow: '0 4px 12px rgba(61, 19, 163, 0.06)' }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg, #4f46e5 0%, #9333ea 100%)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.84rem' }}>
                {(schoolProfile.activeUserName || coordinator.name || schoolProfile.schoolName || 'S').charAt(0).toUpperCase()}
              </div>
              <div style={{ lineHeight: 1.15 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a' }}>
                  {schoolProfile.activeUserName || coordinator.name || schoolProfile.schoolName || 'Coordinator'}
                </div>
                <div style={{ fontSize: '0.67rem', fontWeight: 700, color: '#4f46e5' }}>
                  {isTeacherRole
                    ? 'Teacher'
                    : isTechnikCoordinatorRole
                      ? 'Technik Coordinator'
                      : 'School Admin'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={openAuthenticatorSetupModal}
              title="Link Authenticator App for Login Verification"
              style={{
                background: '#eef2ff',
                border: '1px solid #c7d2fe',
                color: '#4338ca',
                padding: '0.5rem 0.85rem',
                borderRadius: '12px',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Smartphone size={14} /> Authenticator App
            </button>

            <button
              type="button"
              className="school-signout-btn"
              onClick={handleLogout}
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#b91c1c',
                padding: '0.5rem 0.95rem',
                borderRadius: '12px',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.2s ease'
              }}
            >
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </header>

        <main style={{ padding: '0 28px 40px' }} className="school-body-wrap school-content-fade">
          <div key={activeTab} className="school-tab-panel-enter">

      {/* ========================================================================= */}
      {/* DASHBOARD OVERVIEW & ANALYTICS GRAPHS                                     */}
      {/* ========================================================================= */}
      {isSchoolAdminRole && activeTab === 'dashboard' && (
        <section style={styles.sectionPadding}>
          <SchoolDashboard
            schoolProfile={schoolProfile}
            loadingProfile={loadingProfile}
            coordinator={coordinator}
            coordinatorsCount={coordinatorsCount}
            students={submittedRoster}
            prideNominations={prideNominations}
            onNavigateTab={handleSelectNav}
          />
        </section>
      )}

      {/* ========================================================================= */}
      {/* PART 1: STUDENT MANAGEMENT (ADD MANUAL/EXCEL, UPDATE, DELETE/BULK)        */}
      {/* ========================================================================= */}
      {isSchoolAdminRole && activeTab === 'roster' && (
        <section style={styles.sectionPadding}>
          <div style={{ width: '100%' }}>
            <StudentManager
              schoolProfile={schoolProfile}
              students={submittedRoster}
              loading={loadingRoster}
              externalSearch={rosterSearch}
              onExternalSearchChange={setRosterSearch}
              onRefresh={fetchStudents}
              onOpenSkillCompass={(st) => setSelectedStudentForModal({
                id: st.id,
                studentName: st.studentName || st.name,
                class: st.grade,
                category: 'Robotics Olympiad',
                achievementCategory: 'Robotics Olympiad',
                achievementTitle: 'Robotics Olympiad',
                nominationStatus: 'Registered & Verified',
                schoolName: schoolProfile.schoolName
              })}
              onRegisterOlympiad={() => {
                setActiveTab('olympiad-reg');
                setFormType('olympiad');
                setFormSubmitted(false);
              }}
              onNominatePride={() => {
                setActiveTab('nominate-pride');
                setFormType('pride');
                setFormSubmitted(false);
              }}
            />
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* OPTION 2: NOMINATED FOR PRIDE AWARD LIST VIEW (IMAGE 3)                   */}
      {/* ========================================================================= */}
      {activeTab === 'pride-nominated-list' && !schoolProfile.prideAwardAccess && (
        <section style={styles.sectionPadding}>
          <div className="container">
            {renderAccessLockedCard(
              'Technik Pride Award Nominations',
              `By default, schools start with All Students, Academic, and ${hasOlympiadOrPrideAccess ? 'Manage Coordinators' : 'Handling Teachers'} modules. Please contact Technik Portal Super Admin to unlock Pride Award access under School Access Management.`
            )}
          </div>
        </section>
      )}
      {activeTab === 'pride-nominated-list' && schoolProfile.prideAwardAccess && (
        <section style={styles.sectionPadding}>
          <div className="container">
            <div style={styles.rosterCardWrapper}>
              
              {/* Header Box (IMAGE 3) */}
              <div style={{ 
                background: 'linear-gradient(135deg, #fffbe6 0%, #fef3c7 100%)', 
                padding: '1.25rem 1.5rem', 
                borderRadius: '14px', 
                border: '1px solid #fde047', 
                marginBottom: '1.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '1rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <Trophy size={28} color="#d97706" />
                  <div>
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#92400e', margin: 0 }}>
                      Students Nominated for Technik Pride Award
                    </h2>
                    <p style={{ margin: '4px 0 0 0', fontSize: '0.86rem', color: '#b45309' }}>
                      List of students nominated by {schoolProfile.schoolName}. Submitted for review by Technik Super Admin &amp; Olympiad Committee.
                    </p>
                  </div>
                </div>
                <div>
                  <button 
                    onClick={() => { setActiveTab('nominate-pride'); setFormType('pride'); setFormSubmitted(false); setSubmitError(''); }} 
                    style={styles.actionBtnGold}
                  >
                    <Trophy size={15} /> + Nominate Student
                  </button>
                </div>
              </div>

              {/* Pride Filter Bar */}
              <div style={styles.rosterControlRow}>
                <div style={styles.rosterSearchBox}>
                  <Search size={17} color="#64748b" style={{ marginRight: '0.4rem' }} />
                  <input
                    type="text"
                    placeholder="Search nominated students..."
                    value={prideSearch}
                    onChange={(e) => setPrideSearch(e.target.value)}
                    style={styles.rosterSearchInput}
                  />
                </div>

                <div style={styles.rosterFilterGroup}>
                  <label style={styles.filterLabel}>Academic Year:</label>
                  <select 
                    value={prideYearFilter}
                    onChange={(e) => setPrideYearFilter(e.target.value)}
                    style={styles.selectFilter}
                  >
                    <option value="All">All Years</option>
                    <option value="2026">2026</option>
                    <option value="2025">2025</option>
                    <option value="2024">2024</option>
                  </select>
                </div>
              </div>

              {/* Roster Table (IMAGE 3) */}
              <div style={styles.tableResponsive}>
                {loadingPride ? (
                  <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                    <Loader2 size={28} className="spin" style={{ margin: '0 auto 0.5rem auto' }} />
                    <p>Loading pride nominations...</p>
                  </div>
                ) : (
                  <table style={styles.rosterTable}>
                    <thead>
                      <tr style={styles.tableHeaderRow}>
                        <th style={styles.thCell}>STUDENT NAME</th>
                        <th style={styles.thCell}>CLASS</th>
                        <th style={styles.thCell}>NOMINATED CATEGORY</th>
                        <th style={styles.thCell}>DOCUMENT</th>
                        <th style={styles.thCell}>DATE SUBMITTED</th>
                        <th style={styles.thCell}>NOMINATION STATUS</th>
                        <th style={styles.thCell}>ADMIN STATUS</th>
                        <th style={{ ...styles.thCell, textAlign: 'center' }}>FURTHER DATA & COMPASS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPride.length === 0 ? (
                        <tr>
                          <td colSpan="8" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                            No students nominated for Pride Award yet. Click "+ Nominate Student" above to get started.
                          </td>
                        </tr>
                      ) : (
                        filteredPride.map((st, i) => {
                          const isApproved = 
                            st.nominationStatus === 'Approved' ||
                            st.nominationStatus?.toLowerCase() === 'selected for pride award' ||
                            st.nominationStatus === 'Award Issued' ||
                            st.adminStatus?.toLowerCase().includes('approved');

                          /**
   * ============================================================================
   * Function      : renderAccessLockedCard
   * Module / Part : Gated Module Prompt Helper (Schools.jsx)
   * Used In Pages : /schools (Schools.jsx -> Pride Award & Olympiad tabs)
   * Description   : Renders a vibrant light-themed lock card when a school has
   *                 not yet been granted access to Olympiad Registration or Pride
   *                 Award modules by Technik Portal Administration.
   * Parameters    : title (string), message (string)
   * Returns       : JSX.Element - Light institutional access-approval notice card
   * Conditions    :
   *   - Condition 1: Displayed only when prideAwardAccess or olympiadAccess is false
   *   - Condition 2: Guides school to default unlocked Academic & Students tabs via button
   *   - Condition 3: Displays active schoolCode cleanly for support reference
   * Side Effects  : None (triggers setActiveTab('academic-assessment') on button click)
   * ============================================================================
   */
  const renderAccessLockedCard = (title, message) => (
    <div
      style={{
        background: 'linear-gradient(145deg, #ffffff 0%, #fffbeb 65%, #eef2ff 100%)',
        border: '1px solid #fde68a',
        borderRadius: '20px',
        padding: '2.5rem 2rem',
        textAlign: 'center',
        boxShadow: '0 14px 36px -14px rgba(217, 119, 6, 0.2)',
        maxWidth: '720px',
        margin: '0 auto'
      }}
    >
      <div
        style={{
          width: 60,
          height: 60,
          borderRadius: '18px',
          background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '14px',
          boxShadow: '0 10px 22px -6px rgba(217, 119, 6, 0.45)'
        }}
      >
        <Lock size={28} />
      </div>
      <h3 style={{ margin: '0 0 8px', fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>{title}</h3>
      <p style={{ margin: '0 auto 18px', maxWidth: '540px', fontSize: '0.92rem', color: '#475569', lineHeight: 1.6 }}>
        {message}
      </p>
      <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <span style={{ padding: '6px 14px', borderRadius: '999px', background: '#fef3c7', color: '#92400e', fontWeight: 700, fontSize: '0.78rem', border: '1px solid #fde68a' }}>
          School Code: {schoolProfile.schoolCode || 'Pending'}
        </span>
        <button
          type="button"
          onClick={() => setActiveTab('academic-assessment')}
          style={{
            padding: '7px 16px',
            borderRadius: '999px',
            border: 'none',
            background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '0.78rem',
            cursor: 'pointer'
          }}
        >
          Go to Academic Workspace →
        </button>
      </div>
    </div>
  );

  return (
                          <tr key={st.id || i} style={styles.tableBodyRow}>
                            <td style={styles.tdCellBold}>
                              <div 
                                style={{ 
                                  display: 'flex', 
                                  alignItems: 'center', 
                                  gap: '0.65rem',
                                  cursor: 'pointer'
                                }}
                                onClick={() => {
                                  if (isApproved) {
                                    setSelectedStudentForModal({
                                      ...st,
                                      schoolName: schoolProfile.schoolName
                                    });
                                  } else {
                                    alert(`Student nomination for "${st.studentName}" is currently under review by Technik Admin. Additional data (text & file) and Skill Compass will unlock once approved.`);
                                  }
                                }}
                                title={isApproved ? "Click to view details, add further data & unlock Skill Compass Report" : "Awaiting Technik Admin Approval"}
                              >
                                <div style={{ 
                                  ...styles.avatarCircle, 
                                  background: isApproved ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : '#f59e0b', 
                                  color: '#ffffff',
                                  boxShadow: isApproved ? '0 2px 6px rgba(2, 132, 199, 0.35)' : 'none'
                                }}>
                                  {st.studentName.charAt(0)}
                                </div>
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <span style={{ 
                                      fontWeight: 700, 
                                      color: isApproved ? '#0369a1' : '#0f172a',
                                      textDecoration: isApproved ? 'underline' : 'none',
                                      textUnderlineOffset: '3px'
                                    }}>
                                      {st.studentName}
                                    </span>
                                    {isApproved && (
                                      <span style={{
                                        fontSize: '0.68rem',
                                        background: '#e0f2fe',
                                        color: '#0369a1',
                                        fontWeight: 800,
                                        padding: '0.1rem 0.4rem',
                                        borderRadius: '4px'
                                      }}>
                                        EDIT / COMPASS
                                      </span>
                                    )}
                                  </div>
                                  <span style={{ 
                                    display: 'block', 
                                    fontSize: '0.72rem', 
                                    color: isApproved ? '#0284c7' : '#94a3b8',
                                    fontWeight: 500,
                                    marginTop: '2px'
                                  }}>
                                    {isApproved ? 'Click to add project files, text & view compass' : 'Submitted nomination'}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td style={styles.tdCell}>
                              {st.class}
                            </td>
                            <td style={styles.tdCell}>
                              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#b45309', display: 'block' }}>
                                {st.achievementCategory || 'Academic & Innovative Excellence'}
                              </span>
                              {st.achievementTitle && (
                                <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                                  {st.achievementTitle}
                                </span>
                              )}
                            </td>
                            <td style={styles.tdCell}>
                              {st.supportingDocument ? (
                                <a 
                                  href={st.supportingDocument.startsWith('http') ? st.supportingDocument : `${PRIDE_AWARD_API_URL}${st.supportingDocument}`}
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    background: '#f0f9ff',
                                    color: '#0284c7',
                                    border: '1px solid #bae6fd',
                                    padding: '0.25rem 0.6rem',
                                    borderRadius: '6px',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    textDecoration: 'none',
                                    whiteSpace: 'nowrap'
                                  }}
                                  title="View / Download Supporting Document"
                                >
                                  <FileText size={13} />
                                  <span>View Doc</span>
                                  <ExternalLink size={10} />
                                </a>
                              ) : (
                                <span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>None</span>
                              )}
                            </td>
                            <td style={styles.tdCell}>{st.dateSubmitted}</td>
                            <td style={styles.tdCell}>
                              {(st.nominationStatus?.toLowerCase() === 'selected for pride award') ? (
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  padding: '0.3rem 0.75rem',
                                  borderRadius: '20px',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  background: '#eff6ff',
                                  color: '#2563eb',
                                  border: '1px solid #bfdbfe'
                                }}>
                                  <Star size={13} fill="#2563eb" style={{ marginRight: '5px' }} />
                                  Selected for Pride Award
                                </span>
                              ) : (st.nominationStatus?.toLowerCase() === 'participant') ? (
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  padding: '0.3rem 0.75rem',
                                  borderRadius: '20px',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  background: '#f1f5f9',
                                  color: '#475569',
                                  border: '1px solid #cbd5e1'
                                }}>
                                  <UserCheck size={13} style={{ marginRight: '5px' }} />
                                  Participant
                                </span>
                              ) : st.nominationStatus === 'Approved' ? (
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  padding: '0.3rem 0.75rem',
                                  borderRadius: '20px',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  background: '#ecfdf5',
                                  color: '#059669',
                                  border: '1px solid #a7f3d0'
                                }}>
                                  <CheckCircle2 size={13} style={{ marginRight: '5px' }} />
                                  Approved
                                </span>
                              ) : st.nominationStatus === 'Award Issued' ? (
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  padding: '0.3rem 0.75rem',
                                  borderRadius: '20px',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  background: '#fff7ed',
                                  color: '#ea580c',
                                  border: '1px solid #fed7aa'
                                }}>
                                  <Award size={13} style={{ marginRight: '5px' }} />
                                  Award Issued
                                </span>
                              ) : (
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  padding: '0.3rem 0.75rem',
                                  borderRadius: '20px',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  background: '#fef3c7',
                                  color: '#d97706',
                                  border: '1px solid #fde047'
                                }}>
                                  <Clock size={13} style={{ marginRight: '5px' }} />
                                  {st.nominationStatus || 'Submitted & Under Review'}
                                </span>
                              )}
                            </td>
                            <td style={styles.tdCell}>
                              <span style={{ fontSize: '0.82rem', color: '#0284c7', fontWeight: 600 }}>
                                {st.adminStatus || 'Forwarded to Technik Super Admin'}
                              </span>
                            </td>
                            <td style={{ ...styles.tdCell, textAlign: 'center' }}>
                              {isApproved ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedStudentForModal({
                                    ...st,
                                    schoolName: schoolProfile.schoolName
                                  })}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.45rem',
                                    padding: '0.45rem 0.85rem',
                                    borderRadius: '8px',
                                    fontSize: '0.8rem',
                                    fontWeight: 700,
                                    background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                                    color: '#ffffff',
                                    border: 'none',
                                    cursor: 'pointer',
                                    boxShadow: '0 2px 6px rgba(2, 132, 199, 0.28)',
                                    transition: 'transform 0.15s ease',
                                    whiteSpace: 'nowrap'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
                                  onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                                  title="Add further text & file data, pay via Razorpay and unlock Skill Compass"
                                >
                                  <Compass size={14} />
                                  <span>+ Add Data / Compass</span>
                                </button>
                              ) : (
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0.35rem 0.65rem',
                                  borderRadius: '6px',
                                  fontSize: '0.74rem',
                                  fontWeight: 600,
                                  background: '#f1f5f9',
                                  color: '#94a3b8'
                                }}>
                                  <Clock size={12} /> Pending Approval
                                </span>
                              )}
                            </td>
                          </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                )}
              </div>

            </div>
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* OPTION 3: + NOMINATE STUDENT FOR PRIDE AWARD VIEW (IMAGE 4)               */}
      {/* ========================================================================= */}
      {activeTab === 'nominate-pride' && !schoolProfile.prideAwardAccess && (
        <section style={styles.sectionPadding}>
          <div className="container">
            {renderAccessLockedCard('Submit Pride Award Nomination', 'Pride Award nomination access is currently locked for this school. Once an administrator enables Pride Award access in Technik Portal → School Access Management, you can nominate students here.')}
          </div>
        </section>
      )}
      {activeTab === 'nominate-pride' && schoolProfile.prideAwardAccess && (
        <section style={styles.sectionPadding}>
          <div className="container">
            
            {/* STEPPER PROGRESS BAR (IMAGE 4) WITH TICK COMPLETION ANIMATION */}
            <div style={styles.stepperBar}>
              
              {/* Step 1: Coordinator Details */}
              <div style={{ ...styles.stepItem, opacity: 1 }}>
                <div style={{
                  ...styles.stepCircle,
                  background: isCoordStepComplete ? '#16a34a' : '#d97706',
                  color: '#ffffff',
                  boxShadow: isCoordStepComplete ? '0 2px 8px rgba(22, 163, 74, 0.3)' : '0 2px 8px rgba(217, 119, 6, 0.3)'
                }}>
                  {isCoordStepComplete ? (
                    <Check size={18} strokeWidth={3} className="step-check-anim" />
                  ) : (
                    '1'
                  )}
                </div>
                <div>
                  <div style={styles.stepItemTitle}>Coordinator Details</div>
                  <div style={styles.stepItemSub}>Add contact person</div>
                </div>
              </div>

              <div style={{
                ...styles.stepDivider,
                background: isCoordStepComplete ? '#86efac' : '#e2e8f0'
              }} />

              {/* Step 2: Pride Award Nomination */}
              <div style={{ ...styles.stepItem, opacity: 1 }}>
                <div style={{
                  ...styles.stepCircle,
                  background: isPrideStepComplete ? '#16a34a' : '#d97706',
                  color: '#ffffff',
                  boxShadow: isPrideStepComplete ? '0 2px 8px rgba(22, 163, 74, 0.3)' : '0 2px 8px rgba(217, 119, 6, 0.3)'
                }}>
                  {isPrideStepComplete ? (
                    <Check size={18} strokeWidth={3} className="step-check-anim" />
                  ) : (
                    '2'
                  )}
                </div>
                <div>
                  <div style={styles.stepItemTitle}>Pride Award Nomination</div>
                  <div style={styles.stepItemSub}>Nominate outstanding students</div>
                </div>
              </div>

              <div style={{
                ...styles.stepDivider,
                background: isPrideStepComplete ? '#86efac' : '#e2e8f0'
              }} />

              {/* Step 3: Review & Submit */}
              <div style={{ ...styles.stepItem, opacity: 1 }}>
                <div style={{
                  ...styles.stepCircle,
                  background: isReviewStepComplete ? '#16a34a' : '#94a3b8',
                  color: '#ffffff',
                  boxShadow: isReviewStepComplete ? '0 2px 8px rgba(22, 163, 74, 0.3)' : 'none'
                }}>
                  {isReviewStepComplete ? (
                    <Check size={18} strokeWidth={3} className="step-check-anim" />
                  ) : (
                    '3'
                  )}
                </div>
                <div>
                  <div style={styles.stepItemTitle}>Review &amp; Submit</div>
                  <div style={styles.stepItemSub}>Confirm and submit</div>
                </div>
              </div>

            </div>

            {/* FORM CONTAINER CARD */}
            <div style={styles.mainFormCard}>
              
              {/* Header Box */}
              <div style={styles.formHeaderBoxGold}>
                <Trophy size={26} color="#d97706" />
                <div>
                  <h2 style={styles.formBoxTitle}>Technik Pride Award Nomination Form</h2>
                  <p style={styles.formBoxSub}>Recognise, encourage &amp; inspire. Nominate exceptional students for the national Technik Pride Award.</p>
                </div>
              </div>

              {/* ANNUAL QUOTA NOTICE BANNER: MAX 8 STUDENTS PER SCHOOL (4 TIERS X 2 STUDENTS) */}
              <div style={{
                background: 'linear-gradient(135deg, #fffbe6 0%, #fef3c7 100%)',
                border: '1px solid #fde047',
                borderRadius: '14px',
                padding: '1.25rem 1.4rem',
                marginBottom: '1.5rem',
                boxShadow: '0 4px 14px rgba(217, 119, 6, 0.08)'
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  flexWrap: 'wrap',
                  marginBottom: '1rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <div style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '50%',
                      background: '#d97706',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow: '0 3px 8px rgba(217, 119, 6, 0.3)'
                    }}>
                      <Trophy size={22} color="#ffffff" />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#92400e' }}>
                        Annual Quota: Limit of 8 Students per School ({currentYear})
                      </h4>
                      <p style={{ margin: '3px 0 0 0', fontSize: '0.86rem', color: '#b45309', lineHeight: 1.4 }}>
                        Each school can nominate up to <strong>8 students</strong> in total &mdash; up to <strong>2 students in each</strong> of the 4 nomination tiers.
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div style={{
                      background: '#ffffff',
                      border: '1.5px solid #f59e0b',
                      padding: '0.45rem 0.85rem',
                      borderRadius: '30px',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      color: '#b45309',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 2px 8px rgba(217, 119, 6, 0.12)'
                    }}>
                      <Award size={15} color="#d97706" />
                      <span>Pride Nominations: <strong>{totalPrideCount} / 8 Used</strong></span>
                    </div>
                  </div>
                </div>

                {/* 4 Nomination Tiers Visual Display (from Brochure) */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '0.65rem',
                  marginTop: '0.75rem',
                  paddingTop: '0.75rem',
                  borderTop: '1px dashed #fcd34d'
                }}>
                  {PRIDE_TIERS.map((tier, idx) => (
                    <div key={idx} style={{
                      background: '#ffffff',
                      borderRadius: '8px',
                      padding: '0.6rem 0.75rem',
                      border: '1px solid #fde68a',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 800, fontSize: '0.82rem', color: '#92400e' }}>{tier.name}</span>
                        <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#d97706', background: '#fef3c7', padding: '1px 6px', borderRadius: '4px' }}>Max {tier.max}</span>
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '2px' }}>{tier.grades}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ERROR BANNER */}
              {submitError && (
                <div style={{
                  background: '#fef2f2',
                  border: '1px solid #f87171',
                  borderRadius: '12px',
                  padding: '0.9rem 1.25rem',
                  marginBottom: '1.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  color: '#991b1b'
                }}>
                  <AlertCircle size={20} color="#dc2626" />
                  <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{submitError}</span>
                </div>
              )}

              {/* SUCCESS TOAST BANNER */}
              {formSubmitted && lastSubmittedType === 'pride' && (
                <div style={styles.successBanner}>
                  <CheckCircle2 size={24} color="#16a34a" />
                  <div>
                    <h4 style={styles.successBannerTitle}>Pride Award Nomination Submitted Successfully!</h4>
                    <p style={styles.successBannerSub}>
                      Nominated students have been submitted to Technik Super Admin and added to {schoolProfile.schoolName} roster. Confirmation email sent to <strong>{coordinator.email}</strong>.
                    </p>
                  </div>
                  <button onClick={() => setActiveTab('pride-nominated-list')} style={styles.resetFormBtn}>
                    View Nominated Students &rarr;
                  </button>
                </div>
              )}

              <form onSubmit={(e) => handleSubmitForm(e, 'pride')} noValidate>
                
                {/* SECTION 1: COORDINATOR DETAILS */}
                <div style={styles.formCardSection}>
                  <div style={styles.sectionHeaderRow}>
                    <div style={{ ...styles.sectionHeaderIconCircle, background: '#fef3c7' }}>
                      <User size={22} color="#d97706" />
                    </div>
                    <div>
                      <h3 style={styles.sectionHeaderTitle}>Coordinator Details</h3>
                      <p style={styles.sectionHeaderSub}>Provide details of the person coordinating this nomination.</p>
                    </div>
                  </div>

                  <div style={styles.grid4Col}>
                    <div style={styles.fieldCol}>
                      <label style={styles.fieldLabel}>Coordinator Name <span style={styles.reqStar}>*</span></label>
                      <input 
                        type="text" 
                        style={{
                          ...styles.textInput,
                          ...(formErrors.coordName ? styles.inputError : {})
                        }}
                        value={coordinator.name}
                        onChange={(e) => {
                          setCoordinator({ ...coordinator, name: e.target.value });
                          clearFormError('coordName');
                        }}
                        placeholder="Enter coordinator name"
                      />
                      {formErrors.coordName && (
                        <span style={styles.fieldErrorText}>{formErrors.coordName}</span>
                      )}
                    </div>

                    <div style={styles.fieldCol}>
                      <label style={styles.fieldLabel}>Designation <span style={styles.reqStar}>*</span></label>
                      <input 
                        type="text" 
                        style={{
                          ...styles.textInput,
                          ...(formErrors.coordDesignation ? styles.inputError : {})
                        }}
                        value={coordinator.designation}
                        onChange={(e) => {
                          setCoordinator({ ...coordinator, designation: e.target.value });
                          clearFormError('coordDesignation');
                        }}
                        placeholder="Enter designation"
                      />
                      {formErrors.coordDesignation && (
                        <span style={styles.fieldErrorText}>{formErrors.coordDesignation}</span>
                      )}
                    </div>

                    <div style={styles.fieldCol}>
                      <label style={styles.fieldLabel}>Mobile Number <span style={styles.reqStar}>*</span></label>
                      <input 
                        type="tel" 
                        style={{
                          ...styles.textInput,
                          ...(formErrors.coordMobile ? styles.inputError : {})
                        }}
                        value={coordinator.mobile}
                        onChange={(e) => {
                          setCoordinator({ ...coordinator, mobile: e.target.value });
                          clearFormError('coordMobile');
                        }}
                        placeholder="Enter mobile number"
                      />
                      {formErrors.coordMobile && (
                        <span style={styles.fieldErrorText}>{formErrors.coordMobile}</span>
                      )}
                    </div>

                    <div style={styles.fieldCol}>
                      <label style={styles.fieldLabel}>Email ID <span style={styles.reqStar}>*</span></label>
                      <input 
                        type="email" 
                        style={{
                          ...styles.textInput,
                          ...(formErrors.coordEmail ? styles.inputError : {})
                        }}
                        value={coordinator.email}
                        onChange={(e) => {
                          setCoordinator({ ...coordinator, email: e.target.value });
                          clearFormError('coordEmail');
                        }}
                        placeholder="Enter email address"
                      />
                      {formErrors.coordEmail && (
                        <span style={styles.fieldErrorText}>{formErrors.coordEmail}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* SECTION 2: STUDENT NOMINATION */}
                <div style={styles.formCardSection}>
                  <div style={styles.sectionHeaderRow}>
                    <div style={{ ...styles.sectionHeaderIconCircle, background: '#fef3c7' }}>
                      <Trophy size={22} color="#d97706" />
                    </div>
                    <div>
                      <h3 style={styles.sectionHeaderTitle}>Student Nomination Details</h3>
                      <p style={styles.sectionHeaderSub}>Nominate outstanding students for the Technik Pride Award (Limit 8 students per school across the 4 tiers).</p>
                    </div>
                  </div>

                  {/* DYNAMIC STUDENT CARDS LIST */}
                  <div style={styles.studentCardsList}>
                    {studentList.map((student, index) => {
                      const selectedCat = PRIDE_CATEGORIES.find(c => c.id === student.category || c.name === student.category) || PRIDE_CATEGORIES[0];
                      const studentTier = getNominationTier(student.studentClass);

                      /**
   * ============================================================================
   * Function      : renderAccessLockedCard
   * Module / Part : Gated Module Prompt Helper (Schools.jsx)
   * Used In Pages : /schools (Schools.jsx -> Pride Award & Olympiad tabs)
   * Description   : Renders a vibrant light-themed lock card when a school has
   *                 not yet been granted access to Olympiad Registration or Pride
   *                 Award modules by Technik Portal Administration.
   * Parameters    : title (string), message (string)
   * Returns       : JSX.Element - Light institutional access-approval notice card
   * Conditions    :
   *   - Condition 1: Displayed only when prideAwardAccess or olympiadAccess is false
   *   - Condition 2: Guides school to default unlocked Academic & Students tabs via button
   *   - Condition 3: Displays active schoolCode cleanly for support reference
   * Side Effects  : None (triggers setActiveTab('academic-assessment') on button click)
   * ============================================================================
   */
  const renderAccessLockedCard = (title, message) => (
    <div
      style={{
        background: 'linear-gradient(145deg, #ffffff 0%, #fffbeb 65%, #eef2ff 100%)',
        border: '1px solid #fde68a',
        borderRadius: '20px',
        padding: '2.5rem 2rem',
        textAlign: 'center',
        boxShadow: '0 14px 36px -14px rgba(217, 119, 6, 0.2)',
        maxWidth: '720px',
        margin: '0 auto'
      }}
    >
      <div
        style={{
          width: 60,
          height: 60,
          borderRadius: '18px',
          background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '14px',
          boxShadow: '0 10px 22px -6px rgba(217, 119, 6, 0.45)'
        }}
      >
        <Lock size={28} />
      </div>
      <h3 style={{ margin: '0 0 8px', fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>{title}</h3>
      <p style={{ margin: '0 auto 18px', maxWidth: '540px', fontSize: '0.92rem', color: '#475569', lineHeight: 1.6 }}>
        {message}
      </p>
      <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <span style={{ padding: '6px 14px', borderRadius: '999px', background: '#fef3c7', color: '#92400e', fontWeight: 700, fontSize: '0.78rem', border: '1px solid #fde68a' }}>
          School Code: {schoolProfile.schoolCode || 'Pending'}
        </span>
        <button
          type="button"
          onClick={() => setActiveTab('academic-assessment')}
          style={{
            padding: '7px 16px',
            borderRadius: '999px',
            border: 'none',
            background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '0.78rem',
            cursor: 'pointer'
          }}
        >
          Go to Academic Workspace →
        </button>
      </div>
    </div>
  );

  return (
                      <div key={student.id} style={styles.studentEntryCard}>
                        
                        <div style={styles.studentEntryHeader}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                            <h4 style={styles.studentEntryTitleGold}>Student {index + 1}</h4>
                            <span style={{
                              fontSize: '0.74rem',
                              color: '#92400e',
                              background: '#fef3c7',
                              border: '1px solid #fde68a',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              fontWeight: 700
                            }}>
                              Tier: {studentTier} (Max 2)
                            </span>
                          </div>
                          {studentList.length > 1 && (
                            <button 
                              type="button" 
                              onClick={() => handleRemoveStudent(student.id)}
                              style={styles.removeStudentBtn}
                            >
                              <Trash2 size={14} />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>

                        <div style={styles.grid4Col}>
                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Select Enrolled Student <span style={styles.reqStar}>*</span></label>
                            {submittedRoster.length > 0 ? (
                              <SearchableSelect
                                options={submittedRoster.map(s => ({
                                  label: `${s.studentName || s.name} (${s.grade || s.studentClass || 'N/A'})${s.rollNo ? ` - Roll: ${s.rollNo}` : ''}`,
                                  value: s.id
                                }))}
                                value={student.studentId || ''}
                                placeholder="Choose enrolled student from roster..."
                                onChange={(selectedId) => {
                                  const chosen = submittedRoster.find(s => s.id === selectedId);
                                  if (chosen) {
                                    handleStudentChange(student.id, 'studentId', chosen.id);
                                    handleStudentChange(student.id, 'name', chosen.studentName || chosen.name);
                                    handleStudentChange(student.id, 'studentClass', chosen.grade || 'Grade 4');
                                    handleStudentChange(student.id, 'gender', chosen.gender || 'Male');
                                    clearFormError(`student_name_${student.id}`);
                                    clearFormError(`student_gender_${student.id}`);
                                  } else {
                                    handleStudentChange(student.id, 'studentId', '');
                                  }
                                }}
                              />
                            ) : (
                              <input 
                                type="text" 
                                placeholder="Enter student name"
                                style={{
                                  ...styles.textInput,
                                  ...(formErrors[`student_name_${student.id}`] ? styles.inputError : {})
                                }}
                                value={student.name}
                                onChange={(e) => {
                                  handleStudentChange(student.id, 'name', e.target.value);
                                  clearFormError(`student_name_${student.id}`);
                                }}
                              />
                            )}
                            {formErrors[`student_name_${student.id}`] && (
                              <span style={styles.fieldErrorText}>{formErrors[`student_name_${student.id}`]}</span>
                            )}
                          </div>

                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Class <span style={styles.reqStar}>*</span></label>
                            <select 
                              style={styles.selectInput}
                              value={student.studentClass}
                              onChange={(e) => handleStudentChange(student.id, 'studentClass', e.target.value)}
                            >
                              <option value="Play School">Play School</option>
                              <option value="LKG">LKG</option>
                              <option value="UKG">UKG</option>
                              <option value="Grade 1">Grade 1 (Class I)</option>
                              <option value="Grade 2">Grade 2 (Class II)</option>
                              <option value="Grade 3">Grade 3 (Class III)</option>
                              <option value="Grade 4">Grade 4 (Class IV)</option>
                              <option value="Grade 5">Grade 5 (Class V)</option>
                              <option value="Grade 6">Grade 6 (Class VI)</option>
                              <option value="Grade 7">Grade 7 (Class VII)</option>
                              <option value="Grade 8">Grade 8 (Class VIII)</option>
                              <option value="Grade 9">Grade 9 (Class IX)</option>
                              <option value="Grade 10">Grade 10 (Class X)</option>
                              <option value="Grade 11">Grade 11 (Class XI)</option>
                              <option value="Grade 12">Grade 12 (Class XII)</option>
                            </select>
                          </div>

                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Gender <span style={styles.reqStar}>*</span></label>
                            <select 
                              style={{
                                ...styles.selectInput,
                                ...(formErrors[`student_gender_${student.id}`] ? styles.inputError : {})
                              }}
                              value={student.gender}
                              onChange={(e) => {
                                handleStudentChange(student.id, 'gender', e.target.value);
                                clearFormError(`student_gender_${student.id}`);
                              }}
                            >
                              <option value="Select Gender">Select Gender</option>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                            {formErrors[`student_gender_${student.id}`] && (
                              <span style={styles.fieldErrorText}>{formErrors[`student_gender_${student.id}`]}</span>
                            )}
                          </div>

                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Pride Award Category <span style={styles.reqStar}>*</span></label>
                            <select 
                              style={styles.selectInput}
                              value={student.category || selectedCat.id}
                              onChange={(e) => {
                                const selectedCatId = e.target.value;
                                const catObj = PRIDE_CATEGORIES.find(c => c.id === selectedCatId || c.name === selectedCatId) || PRIDE_CATEGORIES[0];
                                setStudentList(prev => prev.map(s => s.id === student.id ? {
                                  ...s,
                                  category: catObj.id,
                                  achievementCategory: catObj.name,
                                  awardTrack: catObj.umbrella,
                                  achievementTitle: catObj.options[0]
                                } : s));
                                clearFormError(`student_cat_${student.id}`);
                                clearFormError(`student_ach_${student.id}`);
                              }}
                            >
                              {PRIDE_CATEGORIES.map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div style={styles.grid3Col}>
                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Achievement / Talent Focus <span style={styles.reqStar}>*</span></label>
                            <select
                              style={{
                                ...styles.selectInput,
                                ...(formErrors[`student_ach_${student.id}`] ? styles.inputError : {})
                              }}
                              value={student.achievementTitle || selectedCat.options[0]}
                              onChange={(e) => {
                                handleStudentChange(student.id, 'achievementTitle', e.target.value);
                                clearFormError(`student_ach_${student.id}`);
                              }}
                            >
                              {selectedCat.options.map(opt => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                            {formErrors[`student_ach_${student.id}`] && (
                              <span style={styles.fieldErrorText}>{formErrors[`student_ach_${student.id}`]}</span>
                            )}
                          </div>

                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Brief Description <span style={styles.reqStar}>*</span></label>
                            <textarea 
                              placeholder="Describe the achievement / talent (Max 300 characters)"
                              style={{
                                ...styles.textAreaInput,
                                ...(formErrors[`student_desc_${student.id}`] ? styles.inputError : {})
                              }}
                              value={student.description}
                              onChange={(e) => {
                                handleStudentChange(student.id, 'description', e.target.value);
                                clearFormError(`student_desc_${student.id}`);
                              }}
                              maxLength={300}
                            />
                            {formErrors[`student_desc_${student.id}`] && (
                              <span style={styles.fieldErrorText}>{formErrors[`student_desc_${student.id}`]}</span>
                            )}
                          </div>

                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Supporting Document / Proof</label>
                            <div style={styles.fileUploadBox}>
                              <input 
                                type="file" 
                                id={`file-${student.id}`} 
                                style={{ display: 'none' }}
                                accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
                                onChange={(e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    handleFileUpload(student.id, e.target.files[0]);
                                  }
                                }}
                              />
                              <label htmlFor={`file-${student.id}`} style={styles.fileChooseBtn}>
                                {student.uploading ? <Loader2 size={13} className="spin" /> : <Upload size={13} />}
                                <span>{student.uploading ? 'Uploading...' : 'Choose File'}</span>
                              </label>
                              <span style={styles.fileNameDisplay}>
                                {student.fileName || 'No file chosen'}
                              </span>
                            </div>
                            <span style={styles.fileHelpText}>Upload proof (JPG, PNG, PDF | Max 5 MB)</span>
                            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px', fontStyle: 'italic', lineHeight: 1.3 }}>
                              {selectedCat.acceptedProof}
                            </div>
                          </div>
                        </div>

                      </div>
                    );
                    })}
                  </div>

                  <div style={styles.addBtnRow}>
                    <button 
                      type="button" 
                      onClick={handleAddStudent}
                      disabled={totalPrideCount + studentList.length >= 8}
                      style={{
                        ...styles.addAnotherBtnGold,
                        ...(totalPrideCount + studentList.length >= 8 ? {
                          opacity: 0.6,
                          cursor: 'not-allowed',
                          background: '#f1f5f9',
                          color: '#64748b',
                          borderColor: '#cbd5e1'
                        } : {})
                      }}
                    >
                      <PlusCircle size={18} />
                      <span>
                        {totalPrideCount + studentList.length >= 8
                          ? 'MAX QUOTA REACHED (8/8 STUDENTS)'
                          : '+ ADD ANOTHER STUDENT'
                        }
                      </span>
                    </button>
                  </div>
                </div>

                {/* SECTION 3: DECLARATION */}
                <div style={styles.formCardSection}>
                  <div style={styles.sectionHeaderRow}>
                    <div style={{ ...styles.sectionHeaderIconCircle, background: '#fef3c7' }}>
                      <ShieldCheck size={22} color="#d97706" />
                    </div>
                    <div>
                      <h3 style={styles.sectionHeaderTitle}>Declaration</h3>
                    </div>
                  </div>

                  <label style={styles.declarationCheckLabel}>
                    <input 
                      type="checkbox"
                      checked={declaration}
                      onChange={(e) => {
                        setDeclaration(e.target.checked);
                        clearFormError('declaration');
                      }}
                      style={styles.checkboxInput}
                    />
                    <span>
                      We hereby confirm that the information provided is true and correct. We have obtained the consent from the students and parents/guardians to nominate them for the Technik Pride Award.
                    </span>
                  </label>
                  {formErrors.declaration && (
                    <span style={styles.fieldErrorText}>{formErrors.declaration}</span>
                  )}
                </div>

                <div style={styles.formFooterRow}>
                  <button 
                    type="button"
                    onClick={() => setActiveTab('pride-nominated-list')}
                    style={styles.backBtn}
                  >
                    &larr; View Nominated Students List
                  </button>

                  <button 
                    type="submit"
                    disabled={isSubmitting}
                    style={{
                      ...styles.submitReviewBtnGold,
                      ...(isSubmitting ? { opacity: 0.7, cursor: 'not-allowed' } : {})
                    }}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={18} className="spin" />
                        <span>Submitting Nominations...</span>
                      </>
                    ) : (
                      <>
                        <span>Submit Pride Award Nomination</span>
                        <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                </div>

              </form>
            </div>

          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* OPTION 4: OLYMPIAD REGISTRATION VIEW                                      */}
      {/* ========================================================================= */}
      {activeTab === 'olympiad-reg' && !schoolProfile.olympiadAccess && (
        <section style={styles.sectionPadding}>
          <div className="container">
            {renderAccessLockedCard('Olympiad Student Registration', 'Olympiad Registration is currently locked for this school. Contact Technik Administration to grant Olympiad access from Technik Portal → School Access Management.')}
          </div>
        </section>
      )}
      {activeTab === 'olympiad-reg' && schoolProfile.olympiadAccess && (
        <section style={styles.sectionPadding}>
          <div className="container">
            
            {/* STEPPER PROGRESS BAR WITH TICK COMPLETION ANIMATION */}
            <div style={styles.stepperBar}>
              
              {/* Step 1: Coordinator Details */}
              <div style={{ ...styles.stepItem, opacity: 1 }}>
                <div style={{
                  ...styles.stepCircle,
                  background: isCoordStepComplete ? '#16a34a' : '#ea580c',
                  color: '#ffffff',
                  boxShadow: isCoordStepComplete ? '0 2px 8px rgba(22, 163, 74, 0.3)' : '0 2px 8px rgba(234, 88, 12, 0.3)'
                }}>
                  {isCoordStepComplete ? (
                    <Check size={18} strokeWidth={3} className="step-check-anim" />
                  ) : (
                    '1'
                  )}
                </div>
                <div>
                  <div style={styles.stepItemTitle}>Coordinator Details</div>
                  <div style={styles.stepItemSub}>Add contact person</div>
                </div>
              </div>

              <div style={{
                ...styles.stepDivider,
                background: isCoordStepComplete ? '#86efac' : '#e2e8f0'
              }} />

              {/* Step 2: Olympiad Registration */}
              <div style={{ ...styles.stepItem, opacity: 1 }}>
                <div style={{
                  ...styles.stepCircle,
                  background: isOlympiadStepComplete ? '#16a34a' : '#ea580c',
                  color: '#ffffff',
                  boxShadow: isOlympiadStepComplete ? '0 2px 8px rgba(22, 163, 74, 0.3)' : '0 2px 8px rgba(234, 88, 12, 0.3)'
                }}>
                  {isOlympiadStepComplete ? (
                    <Check size={18} strokeWidth={3} className="step-check-anim" />
                  ) : (
                    '2'
                  )}
                </div>
                <div>
                  <div style={styles.stepItemTitle}>Olympiad Registration</div>
                  <div style={styles.stepItemSub}>Register students for 8 tracks</div>
                </div>
              </div>

              <div style={{
                ...styles.stepDivider,
                background: isOlympiadStepComplete ? '#86efac' : '#e2e8f0'
              }} />

              {/* Step 3: Review & Submit */}
              <div style={{ ...styles.stepItem, opacity: 1 }}>
                <div style={{
                  ...styles.stepCircle,
                  background: isReviewStepComplete ? '#16a34a' : '#94a3b8',
                  color: '#ffffff',
                  boxShadow: isReviewStepComplete ? '0 2px 8px rgba(22, 163, 74, 0.3)' : 'none'
                }}>
                  {isReviewStepComplete ? (
                    <Check size={18} strokeWidth={3} className="step-check-anim" />
                  ) : (
                    '3'
                  )}
                </div>
                <div>
                  <div style={styles.stepItemTitle}>Review &amp; Submit</div>
                  <div style={styles.stepItemSub}>Confirm and submit</div>
                </div>
              </div>

            </div>

            {/* FORM CONTAINER CARD */}
            <div style={styles.mainFormCard}>
              
              {/* Header Box */}
              <div style={styles.formHeaderBoxOrange}>
                <BookOpen size={26} color="#ea580c" />
                <div>
                  <h2 style={styles.formBoxTitle}>Technik Olympiad Registration Form 2026</h2>
                  <p style={styles.formBoxSub}>Register students from Grade 3 to 8 across 8 STEM, Robotics &amp; AI Olympiad tracks.</p>
                </div>
              </div>

              {/* ERROR BANNER */}
              {submitError && (
                <div style={{
                  background: '#fef2f2',
                  border: '1px solid #f87171',
                  borderRadius: '12px',
                  padding: '0.9rem 1.25rem',
                  marginBottom: '1.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  color: '#991b1b'
                }}>
                  <AlertCircle size={20} color="#dc2626" />
                  <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{submitError}</span>
                </div>
              )}

              {/* SUCCESS TOAST BANNER */}
              {formSubmitted && lastSubmittedType === 'olympiad' && (
                <div style={styles.successBanner}>
                  <CheckCircle2 size={24} color="#16a34a" />
                  <div>
                    <h4 style={styles.successBannerTitle}>Olympiad Registration Submitted Successfully!</h4>
                    <p style={styles.successBannerSub}>
                      Students have been registered into {schoolProfile.schoolName} roster. Confirmation email sent to <strong>{coordinator.email}</strong>.
                    </p>
                  </div>
                  <button onClick={() => setActiveTab('roster')} style={styles.resetFormBtn}>
                    View Enrolled Students List &rarr;
                  </button>
                </div>
              )}

              <form onSubmit={(e) => handleSubmitForm(e, 'olympiad')} noValidate>
                
                {/* SECTION 1: COORDINATOR DETAILS */}
                <div style={styles.formCardSection}>
                  <div style={styles.sectionHeaderRow}>
                    <div style={{ ...styles.sectionHeaderIconCircle, background: '#ffedd5' }}>
                      <User size={22} color="#ea580c" />
                    </div>
                    <div>
                      <h3 style={styles.sectionHeaderTitle}>Coordinator Details</h3>
                      <p style={styles.sectionHeaderSub}>Provide details of the person coordinating this Olympiad registration.</p>
                    </div>
                  </div>

                  <div style={styles.grid4Col}>
                    <div style={styles.fieldCol}>
                      <label style={styles.fieldLabel}>Coordinator Name <span style={styles.reqStar}>*</span></label>
                      <input 
                        type="text" 
                        style={{
                          ...styles.textInput,
                          ...(formErrors.coordName ? styles.inputError : {})
                        }}
                        value={coordinator.name}
                        onChange={(e) => {
                          setCoordinator({ ...coordinator, name: e.target.value });
                          clearFormError('coordName');
                        }}
                        placeholder="Enter coordinator name"
                      />
                      {formErrors.coordName && (
                        <span style={styles.fieldErrorText}>{formErrors.coordName}</span>
                      )}
                    </div>

                    <div style={styles.fieldCol}>
                      <label style={styles.fieldLabel}>Designation <span style={styles.reqStar}>*</span></label>
                      <input 
                        type="text" 
                        style={{
                          ...styles.textInput,
                          ...(formErrors.coordDesignation ? styles.inputError : {})
                        }}
                        value={coordinator.designation}
                        onChange={(e) => {
                          setCoordinator({ ...coordinator, designation: e.target.value });
                          clearFormError('coordDesignation');
                        }}
                        placeholder="Enter designation"
                      />
                      {formErrors.coordDesignation && (
                        <span style={styles.fieldErrorText}>{formErrors.coordDesignation}</span>
                      )}
                    </div>

                    <div style={styles.fieldCol}>
                      <label style={styles.fieldLabel}>Mobile Number <span style={styles.reqStar}>*</span></label>
                      <input 
                        type="tel" 
                        style={{
                          ...styles.textInput,
                          ...(formErrors.coordMobile ? styles.inputError : {})
                        }}
                        value={coordinator.mobile}
                        onChange={(e) => {
                          setCoordinator({ ...coordinator, mobile: e.target.value });
                          clearFormError('coordMobile');
                        }}
                        placeholder="Enter mobile number"
                      />
                      {formErrors.coordMobile && (
                        <span style={styles.fieldErrorText}>{formErrors.coordMobile}</span>
                      )}
                    </div>

                    <div style={styles.fieldCol}>
                      <label style={styles.fieldLabel}>Email ID <span style={styles.reqStar}>*</span></label>
                      <input 
                        type="email" 
                        style={{
                          ...styles.textInput,
                          ...(formErrors.coordEmail ? styles.inputError : {})
                        }}
                        value={coordinator.email}
                        onChange={(e) => {
                          setCoordinator({ ...coordinator, email: e.target.value });
                          clearFormError('coordEmail');
                        }}
                        placeholder="Enter email address"
                      />
                      {formErrors.coordEmail && (
                        <span style={styles.fieldErrorText}>{formErrors.coordEmail}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* SECTION 2: STUDENT REGISTRATION & LEVEL SELECTION */}
                <div style={styles.formCardSection}>
                  <div style={styles.sectionHeaderRowBetween}>
                    <div style={styles.sectionHeaderRow}>
                      <div style={{ ...styles.sectionHeaderIconCircle, background: '#ffedd5' }}>
                        <Users size={22} color="#ea580c" />
                      </div>
                      <div>
                        <h3 style={styles.sectionHeaderTitle}>Student Registration Details</h3>
                        <p style={styles.sectionHeaderSub}>Add details of the students registering for Olympiad tracks.</p>
                      </div>
                    </div>
                  </div>

                  {/* Active Olympiad Test Selection */}
                  <div style={{ margin: '1rem 0 1.5rem 0', background: '#fff7ed', padding: '1rem 1.25rem', borderRadius: '12px', border: '1px solid #ffedd5' }}>
                    <label style={{ display: 'block', fontWeight: 700, fontSize: '0.86rem', color: '#9a3412', marginBottom: '0.4rem' }}>
                      Select Active Olympiad Test / Examination <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <select
                      style={{ ...styles.selectInput, background: '#ffffff', width: '100%', maxWidth: '600px' }}
                      value={selectedOlympiadTestId}
                      onChange={(e) => setSelectedOlympiadTestId(e.target.value)}
                    >
                      {availableTests.length === 0 ? (
                        <option value="">National Robotics Olympiad 2026 - Phase 1 (Open for All Schools)</option>
                      ) : (
                        availableTests.map(t => (
                          <option key={t.id} value={t.id}>
                            {t.title} ({t.track || 'All Tracks'}) {t.registrationEndDate ? `[Reg Closes: ${new Date(t.registrationEndDate).toLocaleDateString()}]` : ''}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  {/* DYNAMIC STUDENT CARDS LIST */}
                  <div style={styles.studentCardsList}>
                    {studentList.map((student, index) => (
                      <div key={student.id} style={styles.studentEntryCard}>
                        
                        <div style={styles.studentEntryHeader}>
                          <h4 style={styles.studentEntryTitleOrange}>Student {index + 1}</h4>
                          {studentList.length > 1 && (
                            <button 
                              type="button"
                              onClick={() => handleRemoveStudent(student.id)}
                              style={styles.removeStudentBtn}
                            >
                              <Trash2 size={14} />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>

                        <div style={styles.grid4Col}>
                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Select Enrolled Student <span style={styles.reqStar}>*</span></label>
                            {submittedRoster.length > 0 ? (
                              <SearchableSelect
                                options={submittedRoster.map(s => ({
                                  label: `${s.studentName || s.name} (${s.grade || s.studentClass || 'N/A'})${s.rollNo ? ` - Roll: ${s.rollNo}` : ''}`,
                                  value: s.id
                                }))}
                                value={student.studentId || ''}
                                placeholder="Choose enrolled student from roster..."
                                onChange={(selectedId) => {
                                  const chosen = submittedRoster.find(s => s.id === selectedId);
                                  if (chosen) {
                                    handleStudentChange(student.id, 'studentId', chosen.id);
                                    handleStudentChange(student.id, 'name', chosen.studentName || chosen.name);
                                    handleStudentChange(student.id, 'studentClass', chosen.grade || 'Grade 4');
                                    handleStudentChange(student.id, 'gender', chosen.gender || 'Male');
                                    clearFormError(`student_name_${student.id}`);
                                    clearFormError(`student_gender_${student.id}`);
                                  } else {
                                    handleStudentChange(student.id, 'studentId', '');
                                  }
                                }}
                              />
                            ) : (
                              <input 
                                type="text" 
                                placeholder="Enter student name"
                                style={{
                                  ...styles.textInput,
                                  ...(formErrors[`student_name_${student.id}`] ? styles.inputError : {})
                                }}
                                value={student.name}
                                onChange={(e) => {
                                  handleStudentChange(student.id, 'name', e.target.value);
                                  clearFormError(`student_name_${student.id}`);
                                }}
                              />
                            )}
                            {formErrors[`student_name_${student.id}`] && (
                              <span style={styles.fieldErrorText}>{formErrors[`student_name_${student.id}`]}</span>
                            )}
                          </div>

                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Class <span style={styles.reqStar}>*</span></label>
                            <select 
                              style={styles.selectInput}
                              value={student.studentClass}
                              onChange={(e) => handleStudentChange(student.id, 'studentClass', e.target.value)}
                            >
                              <option value="Grade 3">Grade 3 (Class III)</option>
                              <option value="Grade 4">Grade 4 (Class IV)</option>
                              <option value="Grade 5">Grade 5 (Class V)</option>
                              <option value="Grade 6">Grade 6 (Class VI)</option>
                              <option value="Grade 7">Grade 7 (Class VII)</option>
                              <option value="Grade 8">Grade 8 (Class VIII)</option>
                            </select>
                          </div>

                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Gender <span style={styles.reqStar}>*</span></label>
                            <select 
                              style={{
                                ...styles.selectInput,
                                ...(formErrors[`student_gender_${student.id}`] ? styles.inputError : {})
                              }}
                              value={student.gender}
                              onChange={(e) => {
                                handleStudentChange(student.id, 'gender', e.target.value);
                                clearFormError(`student_gender_${student.id}`);
                              }}
                            >
                              <option value="Select Gender">Select Gender</option>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                            {formErrors[`student_gender_${student.id}`] && (
                              <span style={styles.fieldErrorText}>{formErrors[`student_gender_${student.id}`]}</span>
                            )}
                          </div>

                          <div style={styles.fieldCol}>
                            <label style={styles.fieldLabel}>Olympiad Track <span style={styles.reqStar}>*</span></label>
                            <select 
                              style={styles.selectInput}
                              value={student.category}
                              onChange={(e) => handleStudentChange(student.id, 'category', e.target.value)}
                            >
                              <option value="Robotics Olympiad">Robotics Olympiad</option>
                              <option value="Coding Olympiad">Coding Olympiad</option>
                              <option value="AI Olympiad">AI Olympiad</option>
                              <option value="English Olympiad">English Olympiad</option>
                              <option value="Art Olympiad">Art Olympiad</option>
                              <option value="Speaking Olympiad">Speaking Olympiad</option>
                              <option value="Abacus Olympiad">Abacus Olympiad</option>
                              <option value="Mental Maths Olympiad">Mental Maths Olympiad</option>
                            </select>
                          </div>
                        </div>

                      </div>
                    ))}
                  </div>

                  <div style={styles.addBtnRow}>
                    <button 
                      type="button" 
                      onClick={handleAddStudent}
                      style={styles.addAnotherBtnOrange}
                    >
                      <PlusCircle size={18} />
                      <span>+ ADD ANOTHER STUDENT</span>
                    </button>
                  </div>
                </div>

                {/* SECTION 3: DECLARATION */}
                <div style={styles.formCardSection}>
                  <div style={styles.sectionHeaderRow}>
                    <div style={{ ...styles.sectionHeaderIconCircle, background: '#ffedd5' }}>
                      <ShieldCheck size={22} color="#ea580c" />
                    </div>
                    <div>
                      <h3 style={styles.sectionHeaderTitle}>Declaration</h3>
                    </div>
                  </div>

                  <label style={styles.declarationCheckLabel}>
                    <input 
                      type="checkbox"
                      checked={declaration}
                      onChange={(e) => {
                        setDeclaration(e.target.checked);
                        clearFormError('declaration');
                      }}
                      style={styles.checkboxInput}
                    />
                    <span>
                      We hereby confirm that the information provided is true and correct. We have obtained the consent from the students and parents/guardians to register them for the Technik Olympiad.
                    </span>
                  </label>
                  {formErrors.declaration && (
                    <span style={styles.fieldErrorText}>{formErrors.declaration}</span>
                  )}
                </div>

                <div style={styles.formFooterRow}>
                  {isSchoolAdminRole && (
                    <button 
                      type="button"
                      onClick={() => setActiveTab('roster')}
                      style={styles.backBtn}
                    >
                      &larr; Back to Students List
                    </button>
                  )}

                  <button 
                    type="submit"
                    disabled={isSubmitting}
                    style={{
                      ...styles.submitReviewBtnOrange,
                      ...(isSubmitting ? { opacity: 0.7, cursor: 'not-allowed' } : {})
                    }}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={18} className="spin" />
                        <span>Submitting Registrations...</span>
                      </>
                    ) : (
                      <>
                        <span>Register Students for Olympiad</span>
                        <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                </div>

              </form>
            </div>

          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* OPTION 5: ACADEMIC (LMS STUDY MATERIALS + PAPER/GRID/EVAL WORKFLOW HUB)   */}
      {/* ========================================================================= */}
      {(isSchoolAdminRole || isTeacherRole) && activeTab === 'academic-assessment' && (
        <section style={{ ...styles.sectionPadding, background: 'transparent', minHeight: '75vh' }}>
          <div style={{ width: '100%' }}>
            <div style={{ display: 'inline-flex', gap: '8px', flexWrap: 'wrap', padding: '6px', borderRadius: '14px', background: '#ffffff', border: '1px solid #dbeafe', marginBottom: '18px' }}>
              <button
                type="button"
                onClick={() => setAcademicSubTab('lms')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '9px 16px', borderRadius: '10px',
                  border: academicSubTab === 'lms' ? '1px solid #e11d48' : '1px solid transparent',
                  background: academicSubTab === 'lms' ? 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)' : 'transparent',
                  color: academicSubTab === 'lms' ? '#ffffff' : '#475569', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer'
                }}
              >
                <BookOpen size={14} /> LMS Study Materials
              </button>
              <button
                type="button"
                onClick={() => setAcademicSubTab('hub')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '9px 16px', borderRadius: '10px',
                  border: academicSubTab === 'hub' ? '1px solid #4f46e5' : '1px solid transparent',
                  background: academicSubTab === 'hub' ? 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)' : 'transparent',
                  color: academicSubTab === 'hub' ? '#ffffff' : '#475569', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer'
                }}
              >
                <Sparkles size={14} /> Question Paper, Grids &amp; AI Evaluation
              </button>
            </div>
            {academicSubTab === 'hub' ? (
              <SchoolAssessmentHub />
            ) : (
              <SchoolStudyMaterials schoolProfile={schoolProfile} />
            )}
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* OPTION 6: MANAGE COORDINATORS                                             */}
      {/* ========================================================================= */}
      {isSchoolAdminRole && activeTab === 'coordinators' && (
        <section style={{ ...styles.sectionPadding, background: 'transparent', minHeight: '70vh' }}>
          <div style={{ width: '100%' }}>
            <ManageCoordinators
              schoolProfile={schoolProfile}
              onCoordinatorUpdated={(list) => {
                if (!Array.isArray(list)) {
                  setCoordinatorsCount(0);
                  return;
                }
                setCoordinatorsCount(
                  hasOlympiadOrPrideAccess
                    ? list.length
                    : list.filter((item) => String(item?.role || '').toUpperCase() === 'TEACHER').length
                );
              }}
            />
          </div>
        </section>
      )}
          </div>

        </main>
      </div>

      {/* Technik Skill Compass & Student Further Data Modal */}
      {selectedStudentForModal && (
        <SkillCompassModal
          student={selectedStudentForModal}
          onClose={() => setSelectedStudentForModal(null)}
          onUpdated={() => {
            fetchPrideNominations();
            fetchStudents();
          }}
        />
      )}

      {/* Self-Service Authenticator App Setup Modal */}
      {authSetupModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Authenticator App Setup"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9995,
            background: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '460px',
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: '20px',
              border: '1px solid #e2e8f0',
              padding: '24px',
              boxShadow: '0 24px 48px rgba(15, 23, 42, 0.22)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', paddingBottom: '10px', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Smartphone size={20} color="#4338ca" />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Authenticator App 2FA</h3>
              </div>
              <button
                type="button"
                onClick={() => setAuthSetupModalOpen(false)}
                style={{ padding: '6px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: '#475569', lineHeight: 1.5 }}>
              Scan this QR code in Microsoft Authenticator or Google Authenticator for{' '}
              <strong style={{ color: '#0f172a' }}>{authSetupState.email}</strong>. At login, you can choose either{' '}
              <strong>Email OTP</strong> or your <strong>Authenticator App</strong>.
            </p>

            {authSetupState.loading ? (
              <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                <Loader2 size={26} className="spin" style={{ margin: '0 auto 8px', color: '#4338ca' }} />
                Generating QR setup code...
              </div>
            ) : (
              <>
                {authSetupState.actToken && (
                  <div style={{ textAlign: 'center', marginBottom: '14px' }}>
                    <img
                      src={getMfaSetupQrSrc(authSetupState.email, authSetupState.actToken, 'school')}
                      alt="Authenticator QR Code"
                      style={{
                        width: '190px',
                        height: '190px',
                        borderRadius: '12px',
                        border: '1px solid #cbd5e1',
                        padding: '8px',
                        background: '#ffffff'
                      }}
                    />
                  </div>
                )}

                {authSetupState.error && (
                  <div style={{ marginBottom: '12px', padding: '10px 12px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '0.82rem', fontWeight: 600 }}>
                    {authSetupState.error}
                  </div>
                )}

                {authSetupState.success && (
                  <div style={{ marginBottom: '12px', padding: '10px 12px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '0.82rem', fontWeight: 600 }}>
                    {authSetupState.success}
                  </div>
                )}

                <form onSubmit={handleVerifyAuthenticatorEnrollment} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>
                    Enter 6-digit Authenticator Code to Confirm *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={authSetupState.code}
                    onChange={(e) => setAuthSetupState((prev) => ({ ...prev, code: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                    placeholder="e.g. 482910"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      fontSize: '1rem',
                      fontWeight: 800,
                      letterSpacing: '0.2em',
                      textAlign: 'center'
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setAuthSetupModalOpen(false)}
                      style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontWeight: 600, fontSize: '0.84rem', cursor: 'pointer' }}
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={authSetupState.verifying || !authSetupState.actToken}
                      style={{
                        padding: '8px 16px',
                        borderRadius: '9px',
                        border: 'none',
                        background: 'linear-gradient(135deg, #4f46e5, #6366f1)',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                        cursor: 'pointer'
                      }}
                    >
                      {authSetupState.verifying ? 'Verifying...' : 'Verify & Link Authenticator'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    background: 'radial-gradient(140% 42% at 20% 0%, rgba(56, 189, 248, 0.24) 0%, rgba(37, 99, 235, 0.22) 38%, transparent 72%), linear-gradient(180deg, #0d3d91 0%, #0a2d6e 26%, #071c47 52%, #040d21 78%, #020306 100%)',
    color: '#0f172a',
    colorScheme: 'light',
    overflowX: 'clip',
  },
  sidebarAside: {
    position: 'fixed',
    top: 0,
    left: 0,
    bottom: 0,
    width: '264px',
    height: '100vh',
    flexShrink: 0,
    background: 'radial-gradient(140% 42% at 20% 0%, rgba(56, 189, 248, 0.24) 0%, rgba(37, 99, 235, 0.22) 38%, transparent 72%), linear-gradient(180deg, #0d3d91 0%, #0a2d6e 26%, #071c47 52%, #040d21 78%, #020306 100%)',
    color: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '26px 0 22px 0',
    overflowY: 'auto',
    overflowX: 'hidden',
    zIndex: 9980,
  },
  sidebarDotPattern: {
    position: 'absolute',
    bottom: '14px',
    left: '14px',
    width: '90px',
    height: '60px',
    backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.25) 1.5px, transparent 1.5px)',
    backgroundSize: '11px 11px',
    pointerEvents: 'none',
  },
  sidebarBrandRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '0 22px 24px',
  },
  sidebarLogoTile: {
    width: '44px',
    height: '44px',
    borderRadius: '14px',
    background: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 10px 24px rgba(15, 23, 42, 0.24)',
    flexShrink: 0,
  },
  sidebarFooterCard: {
    position: 'relative',
    zIndex: 2,
    margin: '18px 18px 0',
    padding: '14px 16px',
    borderRadius: '16px',
    background: 'rgba(255, 255, 255, 0.09)',
    border: '1px solid rgba(255, 255, 255, 0.16)',
    backdropFilter: 'blur(8px)',
  },
  mainCanvas: {
    flex: 1,
    minWidth: 0,
    marginLeft: '264px',
    minHeight: '100vh',
    background: '#f4f5fa',
    borderTopLeftRadius: '30px',
    borderBottomLeftRadius: '30px',
    boxShadow: '-12px 0 36px rgba(15, 23, 42, 0.16)',
    display: 'flex',
    flexDirection: 'column',
  },
  topUtilityBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '16px',
    padding: '20px 28px 16px',
    flexWrap: 'wrap',
  },
  topSearchPill: {
    flex: '1 1 260px',
    maxWidth: '420px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    background: '#e9ecf5',
    border: '1px solid #dfe3f0',
    borderRadius: '999px',
    padding: '9px 18px',
  },
  sectionPadding: {
    padding: '0.25rem 0',
  },

  /* HERO BANNER & PORTAL NAV HEADER (LIGHT VIBRANT DESIGN) */
  heroSection: {
    position: 'relative',
    background: 'transparent',
    color: '#0f172a',
    padding: '1.25rem 0 0.75rem 0',
  },
  heroContainer: {
    position: 'relative',
    zIndex: 2,
  },
  breadcrumbRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
    fontSize: '0.78rem',
    marginBottom: '0.85rem',
  },
  breadcrumbLink: {
    color: '#4f46e5',
    textDecoration: 'none',
    fontWeight: 600,
  },
  breadcrumbSep: {
    color: '#94a3b8',
    fontSize: '0.75rem',
  },
  breadcrumbCurrent: {
    color: '#334155',
    fontWeight: 700,
  },

  portalHeaderBox: {
    position: 'relative',
    overflow: 'hidden',
    background: 'linear-gradient(145deg, #ffffff 0%, #f8faff 100%)',
    border: '1px solid #dbeafe',
    borderRadius: '22px',
    padding: '1.5rem 1.75rem',
    boxShadow: '0 20px 44px -18px rgba(79, 70, 229, 0.16), 0 4px 12px rgba(15, 23, 42, 0.04)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1.15rem',
    marginBottom: '1.15rem',
  },
  headerRainbowBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '5px',
    background: 'linear-gradient(90deg, #0ea5e9 0%, #6366f1 35%, #ec4899 70%, #f59e0b 100%)',
  },
  schoolTitleGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '1.1rem',
  },
  schoolIconCircleLg: {
    width: '58px',
    height: '58px',
    borderRadius: '16px',
    background: 'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 10px 24px -4px rgba(79, 70, 229, 0.35)',
    flexShrink: 0,
  },
  portalBadgeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    flexWrap: 'wrap',
    marginBottom: '0.35rem',
  },
  schoolCodePill: {
    fontSize: '0.72rem',
    fontWeight: 800,
    letterSpacing: '0.03em',
    background: '#e0f2fe',
    border: '1px solid #bae6fd',
    color: '#0369a1',
    padding: '0.18rem 0.65rem',
    borderRadius: '999px',
  },
  schoolPortalName: {
    fontSize: '1.8rem',
    fontWeight: 800,
    color: '#0f172a',
    fontFamily: "'Plus Jakarta Sans', var(--font-sans), sans-serif",
    letterSpacing: '-0.02em',
    textTransform: 'capitalize',
    lineHeight: '1.18',
    marginBottom: '0.25rem',
  },
  schoolPortalSub: {
    fontSize: '0.84rem',
    color: '#475569',
    fontWeight: 500,
  },

  portalMetricsRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexWrap: 'wrap',
    width: '100%',
    paddingTop: '0.9rem',
    borderTop: '1px solid #e2e8f0',
  },
  metricPill: {
    background: '#f8fafc',
    border: '1px solid #cbd5e1',
    borderRadius: '12px',
    padding: '0.48rem 0.9rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.8rem',
    color: '#334155',
  },

  /* TAB NAVIGATION ROW */
  tabNavRow: {
    display: 'flex',
    gap: '0.45rem',
    flexWrap: 'wrap',
    background: '#ffffff',
    border: '1px solid #dbeafe',
    borderRadius: '16px',
    padding: '7px',
    boxShadow: '0 8px 24px -10px rgba(79, 70, 229, 0.14)',
    maxWidth: '100%',
  },
  tabNavBtn: {
    background: 'transparent',
    color: '#475569',
    border: '1px solid transparent',
    padding: '0.62rem 1.1rem',
    borderRadius: '11px',
    fontWeight: 700,
    fontSize: '0.83rem',
    fontFamily: "'Plus Jakarta Sans', var(--font-sans), sans-serif",
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    transition: 'all 0.2s ease',
  },
  tabNavBtnActiveBlue: {
    background: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)',
    color: '#ffffff',
    boxShadow: '0 6px 18px -4px rgba(37, 99, 235, 0.4)',
  },
  tabNavBtnActiveCyan: {
    background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
    color: '#ffffff',
    boxShadow: '0 6px 18px -4px rgba(79, 70, 229, 0.45)',
  },
  tabNavBtnActiveTeal: {
    background: 'linear-gradient(135deg, #0d9488 0%, #059669 100%)',
    color: '#ffffff',
    boxShadow: '0 6px 18px -4px rgba(13, 148, 136, 0.42)',
  },
  tabNavBtnActiveGold: {
    background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
    color: '#ffffff',
    boxShadow: '0 6px 18px -4px rgba(217, 119, 6, 0.4)',
  },
  tabNavBtnActiveRose: {
    background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
    color: '#ffffff',
    boxShadow: '0 6px 18px -4px rgba(225, 29, 72, 0.4)',
  },
  tabNavBtnActiveOrange: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    boxShadow: '0 6px 18px -4px rgba(234, 88, 12, 0.4)',
  },

  /* STEPPER PROGRESS BAR */
  stepperBar: {
    background: '#ffffff',
    borderRadius: '14px',
    padding: '1rem 1.5rem',
    border: '1px solid #e2e8f0',
    boxShadow: '0 3px 12px rgba(0,0,0,0.025)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginBottom: '1.25rem',
    flexWrap: 'wrap',
    gap: '0.75rem',
  },
  stepItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  stepCircle: {
    width: '34px',
    height: '34px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 800,
    fontSize: '0.9rem',
    fontFamily: 'var(--font-heading)',
    transition: 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  },
  stepItemTitle: {
    fontSize: '0.88rem',
    fontWeight: 700,
    color: '#0f172a',
    fontFamily: 'var(--font-heading)',
  },
  stepItemSub: {
    fontSize: '0.75rem',
    color: '#64748b',
  },
  stepDivider: {
    width: '60px',
    height: '2px',
    background: '#e2e8f0',
    transition: 'background 0.3s ease',
  },

  /* ROSTER TABLE CARD */
  rosterCardWrapper: {
    background: '#ffffff',
    borderRadius: '16px',
    border: '1px solid #e2e8f0',
    padding: '1.75rem',
    boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
  },
  rosterHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1rem',
    marginBottom: '1.5rem',
  },
  rosterTitle: {
    fontSize: '1.35rem',
    fontWeight: 800,
    color: '#0f172a',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.2rem',
  },
  rosterSub: {
    fontSize: '0.85rem',
    color: '#64748b',
  },
  actionBtnOrange: {
    background: '#ea580c',
    color: '#ffffff',
    border: 'none',
    padding: '0.55rem 1.1rem',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '0.82rem',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
    boxShadow: '0 4px 12px rgba(234, 88, 12, 0.25)',
  },
  actionBtnGold: {
    background: '#f59e0b',
    color: '#041026',
    border: 'none',
    padding: '0.55rem 1.1rem',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '0.82rem',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
    boxShadow: '0 4px 12px rgba(245, 158, 11, 0.25)',
  },

  /* CONTROLS: SEARCH & FILTER */
  rosterControlRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1rem',
    marginBottom: '1.25rem',
    background: '#f8fafc',
    padding: '0.75rem 1rem',
    borderRadius: '10px',
    border: '1px solid #e2e8f0',
  },
  rosterSearchBox: {
    display: 'flex',
    alignItems: 'center',
    background: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    padding: '0.45rem 0.85rem',
    flex: '1',
    minWidth: 'min(100%, 220px)',
    maxWidth: '400px',
  },
  rosterSearchInput: {
    border: 'none',
    outline: 'none',
    fontSize: '0.84rem',
    color: '#0f172a',
    width: '100%',
  },
  rosterFilterGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    flexWrap: 'wrap',
  },
  filterLabel: {
    fontSize: '0.8rem',
    fontWeight: 700,
    color: '#64748b',
  },
  selectFilter: {
    padding: '0.4rem 0.75rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#0f172a',
    outline: 'none',
  },

  /* TABLE STYLES */
  tableResponsive: {
    overflowX: 'auto',
    borderRadius: '10px',
    border: '1px solid #e2e8f0',
  },
  rosterTable: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  tableHeaderRow: {
    background: '#f1f5f9',
    borderBottom: '1px solid #e2e8f0',
  },
  thCell: {
    padding: '0.85rem 1rem',
    fontSize: '0.76rem',
    fontWeight: 800,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    fontFamily: 'var(--font-heading)',
  },
  tableBodyRow: {
    borderBottom: '1px solid #f1f5f9',
    transition: 'background 0.15s ease',
  },
  tdCell: {
    padding: '0.85rem 1rem',
    fontSize: '0.84rem',
    color: '#334155',
    verticalAlign: 'middle',
  },
  tdCellBold: {
    padding: '0.85rem 1rem',
    fontSize: '0.84rem',
    color: '#0f172a',
    verticalAlign: 'middle',
  },
  avatarCircle: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    background: '#041026',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 800,
    fontSize: '0.82rem',
    flexShrink: 0,
  },
  trackBadgeBlue: {
    display: 'inline-block',
    padding: '0.25rem 0.65rem',
    borderRadius: '6px',
    fontSize: '0.78rem',
    fontWeight: 700,
    background: '#e0f2fe',
    color: '#0284c7',
  },
  trackBadgeGold: {
    display: 'inline-block',
    padding: '0.25rem 0.65rem',
    borderRadius: '6px',
    fontSize: '0.78rem',
    fontWeight: 700,
    background: '#fef3c7',
    color: '#b45309',
  },
  rosterStatusTag: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0.25rem 0.65rem',
    borderRadius: '20px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  tableActionBtn: {
    background: '#f8fafc',
    border: '1px solid #cbd5e1',
    color: '#0284c7',
    padding: '0.35rem 0.75rem',
    borderRadius: '6px',
    fontSize: '0.78rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    transition: 'all 0.2s',
  },

  /* MAIN FORM CARD */
  mainFormCard: {
    background: '#ffffff',
    borderRadius: '16px',
    border: '1px solid #e2e8f0',
    padding: '2rem',
    boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
    marginBottom: '2rem',
  },
  formHeaderBoxGold: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    background: '#fffbeb',
    border: '1px solid #fef08a',
    padding: '1rem 1.25rem',
    borderRadius: '12px',
    marginBottom: '1.5rem',
  },
  formHeaderBoxOrange: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    background: '#fff7ed',
    border: '1px solid #ffedd5',
    padding: '1rem 1.25rem',
    borderRadius: '12px',
    marginBottom: '1.5rem',
  },
  formBoxTitle: {
    fontSize: '1.25rem',
    fontWeight: 800,
    color: '#0f172a',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.15rem',
  },
  formBoxSub: {
    fontSize: '0.85rem',
    color: '#64748b',
  },

  /* SUCCESS BANNER */
  successBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    background: '#f0fdf4',
    border: '1px solid #bbf7d0',
    padding: '1rem 1.25rem',
    borderRadius: '12px',
    marginBottom: '1.5rem',
    flexWrap: 'wrap',
  },
  successBannerTitle: {
    fontSize: '0.95rem',
    fontWeight: 800,
    color: '#166534',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.15rem',
  },
  successBannerSub: {
    fontSize: '0.82rem',
    color: '#15803d',
  },
  resetFormBtn: {
    marginLeft: 'auto',
    background: '#16a34a',
    color: '#ffffff',
    border: 'none',
    padding: '0.45rem 0.9rem',
    borderRadius: '6px',
    fontSize: '0.78rem',
    fontWeight: 700,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },

  formCardSection: {
    marginBottom: '1.75rem',
    paddingBottom: '1.5rem',
    borderBottom: '1px solid #f1f5f9',
  },
  sectionHeaderRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
    marginBottom: '1.25rem',
  },
  sectionHeaderRowBetween: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '1rem',
    marginBottom: '1.25rem',
  },
  sectionHeaderIconCircle: {
    width: '44px',
    height: '44px',
    borderRadius: '10px',
    background: '#e0f2fe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderTitle: {
    fontSize: '1.15rem',
    fontWeight: 800,
    color: '#0f172a',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.15rem',
  },
  sectionHeaderSub: {
    fontSize: '0.82rem',
    color: '#64748b',
  },

  /* FORM INPUT GRIDS */
  grid4Col: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
    gap: '1.25rem',
  },
  grid3Col: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
    gap: '1.25rem',
    marginTop: '1rem',
  },
  fieldCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.4rem',
  },
  fieldLabel: {
    fontSize: '0.82rem',
    fontWeight: 700,
    color: '#1e293b',
    fontFamily: 'var(--font-heading)',
  },
  reqStar: {
    color: '#ef4444',
  },
  textInput: {
    padding: '0.65rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.88rem',
    color: '#0f172a',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
  },
  selectInput: {
    padding: '0.65rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.88rem',
    color: '#0f172a',
    outline: 'none',
    background: '#ffffff',
    width: '100%',
    boxSizing: 'border-box',
  },
  textAreaInput: {
    padding: '0.65rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.85rem',
    color: '#0f172a',
    outline: 'none',
    minHeight: '75px',
    resize: 'vertical',
    fontFamily: 'inherit',
    width: '100%',
    boxSizing: 'border-box',
  },
  inputError: {
    borderColor: '#ef4444 !important',
    background: '#fef2f2 !important',
    boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.12)'
  },
  fieldErrorText: {
    color: '#dc2626',
    fontSize: '0.75rem',
    fontWeight: 600,
    marginTop: '0.2rem',
    display: 'block'
  },

  /* STUDENT ENTRY CARDS */
  studentCardsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
  },
  studentEntryCard: {
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '1.25rem',
  },
  studentEntryHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  studentEntryTitleGold: {
    fontSize: '1rem',
    fontWeight: 800,
    color: '#d97706',
    fontFamily: 'var(--font-heading)',
  },
  studentEntryTitleOrange: {
    fontSize: '1rem',
    fontWeight: 800,
    color: '#ea580c',
    fontFamily: 'var(--font-heading)',
  },
  removeStudentBtn: {
    background: 'transparent',
    border: 'none',
    color: '#ef4444',
    fontSize: '0.8rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
  },

  fileUploadBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    padding: '0.35rem 0.5rem',
    background: '#ffffff',
  },
  fileChooseBtn: {
    background: '#f1f5f9',
    border: '1px solid #cbd5e1',
    padding: '0.35rem 0.75rem',
    borderRadius: '6px',
    fontSize: '0.78rem',
    fontWeight: 700,
    color: '#334155',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  fileNameDisplay: {
    fontSize: '0.78rem',
    color: '#64748b',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  fileHelpText: {
    fontSize: '0.72rem',
    color: '#94a3b8',
    marginTop: '0.2rem',
  },

  addBtnRow: {
    marginTop: '1.25rem',
  },
  addAnotherBtnGold: {
    width: '100%',
    padding: '0.85rem',
    borderRadius: '10px',
    border: '2px dashed #d97706',
    background: '#fffbeb',
    color: '#d97706',
    fontWeight: 800,
    fontSize: '0.88rem',
    fontFamily: 'var(--font-heading)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  },
  addAnotherBtnOrange: {
    width: '100%',
    padding: '0.85rem',
    borderRadius: '10px',
    border: '2px dashed #ea580c',
    background: '#fff7ed',
    color: '#ea580c',
    fontWeight: 800,
    fontSize: '0.88rem',
    fontFamily: 'var(--font-heading)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  },

  declarationCheckLabel: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.75rem',
    fontSize: '0.88rem',
    color: '#334155',
    lineHeight: '1.5',
    cursor: 'pointer',
  },
  checkboxInput: {
    marginTop: '0.2rem',
    width: '18px',
    height: '18px',
    accentColor: '#041026',
  },

  formFooterRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '1.5rem',
    flexWrap: 'wrap',
    gap: '1rem',
  },
  backBtn: {
    background: '#ffffff',
    color: '#475569',
    border: '1px solid #cbd5e1',
    padding: '0.75rem 1.25rem',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '0.85rem',
    cursor: 'pointer',
  },
  submitReviewBtnGold: {
    background: '#d97706',
    color: '#ffffff',
    border: 'none',
    padding: '0.75rem 1.75rem',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '0.9rem',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    boxShadow: '0 4px 14px rgba(217, 119, 6, 0.3)',
    transition: 'all 0.2s ease',
  },
  submitReviewBtnOrange: {
    background: '#ea580c',
    color: '#ffffff',
    border: 'none',
    padding: '0.75rem 1.75rem',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '0.9rem',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    boxShadow: '0 4px 14px rgba(234, 88, 12, 0.3)',
    transition: 'all 0.2s ease',
  },
};
