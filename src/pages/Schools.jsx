import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  GraduationCap
} from 'lucide-react';
import SkillCompassModal from '../components/SkillCompassModal';
import AcademicAssessmentEvaluation from '../components/AcademicAssessmentEvaluation';
import SchoolStudyMaterials from '../components/SchoolStudyMaterials';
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
  getSchoolCertificatesApi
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
 *                 StudentManager, AcademicAssessmentEvaluation,
 *                 SchoolStudyMaterials, SkillCompassModal, SearchableSelect)
 * Description   : Main authenticated School Coordinator dashboard managing enrolled
 *                 student rosters, Technik Pride Award nominations (annual quota
 *                 of 8), Olympiad registrations, Academic Assessment evaluation,
 *                 and protected Study Materials access.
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

  // Auth Guard
  useEffect(() => {
    const isAuthenticated = sessionStorage.getItem('technik_school_authenticated') === 'true';
    if (!isAuthenticated) {
      navigate('/login');
    }
  }, [navigate]);

  /**
   * ============================================================================
   * Function      : handleLogout
   * Module / Part : Session Logout Handler (Schools.jsx)
   * Used In Pages : `/schools` (Schools.jsx)
   * Description   : Signs the school coordinator out of the School Portal by
   *                 clearing all school authentication and profile session keys
   *                 and redirecting back to the login route.
   * Parameters    : None (uses `navigate` from `useNavigate`).
   * Returns       : (void) Clears session state and initiates navigation.
   * Conditions    :
   *   - Condition 1: Triggered when clicking the "Sign Out Portal" button.
   *   - Condition 2: Unconditionally removes auth flags, CSRF token, access
   *                  token, school ID, and cached school details before redirect.
   *   - Condition 3: Navigates directly to `/login` after clearing session keys.
   * Side Effects  : Mutates `sessionStorage` (removes 6 technik_* keys) and
   *                 triggers route navigation to `/login`.
   * ============================================================================
   */
  const handleLogout = () => {
    sessionStorage.removeItem('technik_school_authenticated');
    sessionStorage.removeItem('technik_school_auth_pending');
    sessionStorage.removeItem('technik_csrf_token');
    sessionStorage.removeItem('technik_school_id');
    sessionStorage.removeItem('technik_school_details');
    sessionStorage.removeItem('technik_access_token');
    navigate('/login');
  };

  // Active Tab: 'roster' (All Students) | 'pride-nominated-list' | 'nominate-pride' | 'olympiad-reg' | 'academic-assessment'
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const searchStr = window.location.search || window.location.hash.split('?')[1] || '';
      const params = new URLSearchParams(searchStr);
      const tabParam = params.get('tab');
      if (tabParam === 'academic-assessment' || tabParam === 'assessment' || tabParam === 'evaluation') {
        return 'academic-assessment';
      }
    } catch {
      // fallback
    }
    return 'roster';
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
      coordinatorEmail: ''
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
            coordinatorEmail: data.coordinatorEmail || data.email || ''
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
            academicYear: st.academicYear || ''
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

  return (
    <div style={styles.page}>
      
      {/* Dynamic Keyframes and Mobile Responsiveness */}
      <style>{`
        @keyframes stepCheckPop {
          0% { transform: scale(0.4) rotate(-20deg); opacity: 0; }
          50% { transform: scale(1.3) rotate(8deg); opacity: 1; }
          75% { transform: scale(0.92) rotate(-3deg); }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        .step-check-anim {
          animation: stepCheckPop 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        @media (max-width: 768px) {
          .school-portal-header-box {
            padding: 1.25rem 1rem !important;
          }
          .school-metrics-row {
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 0.65rem !important;
          }
          .school-tab-nav {
            justify-content: flex-start !important;
            overflow-x: auto !important;
            padding-bottom: 0.5rem !important;
            flex-wrap: nowrap !important;
            -webkit-overflow-scrolling: touch;
          }
          .school-tab-btn {
            white-space: nowrap !important;
            flex-shrink: 0 !important;
            padding: 0.65rem 1rem !important;
            font-size: 0.82rem !important;
          }
          .school-filter-bar {
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 0.75rem !important;
          }
          .school-filter-bar > div, .school-filter-bar input, .school-filter-bar select {
            width: 100% !important;
          }
          .school-table-container {
            overflow-x: auto !important;
            -webkit-overflow-scrolling: touch;
          }
          .stepper-steps-wrapper {
            overflow-x: auto !important;
            padding-bottom: 0.5rem !important;
          }
        }
      `}</style>

      {/* HERO BANNER & PORTAL NAVIGATION HEADER (IMAGE 1) */}
      <section style={styles.heroSection}>
        <div className="container" style={styles.heroContainer}>
          
          {/* Top Breadcrumb */}
          <div style={styles.breadcrumbRow}>
            <Link to="/" style={styles.breadcrumbLink}>Home</Link>
            <span style={styles.breadcrumbSep}>&gt;</span>
            <span style={styles.breadcrumbCurrent}>School Portal Dashboard</span>
          </div>

          <div style={styles.portalHeaderBox} className="school-portal-header-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', width: '100%' }}>
              <div style={styles.schoolTitleGroup}>
                <div style={styles.schoolIconCircleLg}>
                  <School size={28} color="#ffffff" />
                </div>
                <div>
                  <div style={styles.portalBadgeRow}>
                    <span className="badge badge-gold">VERIFIED INSTITUTIONAL PARTNER</span>
                    {schoolProfile.schoolCode && (
                      <span style={styles.schoolCodePill}>CODE: {schoolProfile.schoolCode}</span>
                    )}
                  </div>
                  <h1 style={styles.schoolPortalName}>
                    {loadingProfile && !schoolProfile.schoolName ? 'Loading School Details...' : (schoolProfile.schoolName || 'School Dashboard')}
                  </h1>
                  <p style={styles.schoolPortalSub}>
                    {[
                      schoolProfile.city && schoolProfile.state ? `${schoolProfile.city}, ${schoolProfile.state}` : (schoolProfile.city || schoolProfile.state),
                      schoolProfile.principalName ? `Principal: ${schoolProfile.principalName}` : null,
                      coordinator.name ? `Coordinator: ${coordinator.name}` : null
                    ].filter(Boolean).join(' | ')}
                  </p>
                </div>
              </div>

              <button 
                type="button"
                onClick={handleLogout}
                style={{
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  color: '#fca5a5',
                  padding: '0.45rem 0.95rem',
                  borderRadius: '10px',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s'
                }}
              >
                <LogOut size={15} /> Sign Out Portal
              </button>
            </div>

            {/* Quick Metrics Bar */}
            <div style={styles.portalMetricsRow} className="school-metrics-row">
              <div style={styles.metricPill}>
                <Users size={16} color="#38bdf8" />
                <span>Total Enrolled: <strong>{submittedRoster.length} Students</strong></span>
              </div>
              <div style={styles.metricPill}>
                <Trophy size={16} color="#fbbf24" />
                <span>Pride Award Nominations: <strong>{prideNominations.length}</strong></span>
              </div>
              <div style={styles.metricPill}>
                <FileCheck size={16} color="#4ade80" />
                <span>Verified Certificates: <strong>{submittedRoster.filter(r => r.status.includes('Verified')).length}</strong></span>
              </div>
            </div>
          </div>

          {/* DEDICATED SCHOOL PORTAL OPTIONS NAVIGATION TABS (IMAGE 1) */}
          <div style={styles.tabNavRow} className="school-tab-nav">
            <button 
              className="school-tab-btn"
              style={{
                ...styles.tabNavBtn,
                ...(activeTab === 'roster' ? styles.tabNavBtnActiveBlue : {})
              }}
              onClick={() => setActiveTab('roster')}
            >
              <Users size={16} />
              <span>All Students ({submittedRoster.length})</span>
            </button>

            <button 
              className="school-tab-btn"
              style={{
                ...styles.tabNavBtn,
                ...(activeTab === 'pride-nominated-list' ? styles.tabNavBtnActiveGold : {})
              }}
              onClick={() => { setActiveTab('pride-nominated-list'); fetchPrideNominations(); }}
            >
              <Trophy size={16} color={activeTab === 'pride-nominated-list' ? '#041026' : '#fbbf24'} />
              <span>Nominated for Pride Award ({prideNominations.length})</span>
            </button>

            <button 
              className="school-tab-btn"
              style={{
                ...styles.tabNavBtn,
                ...(activeTab === 'nominate-pride' ? styles.tabNavBtnActiveGold : {})
              }}
              onClick={() => { 
                setActiveTab('nominate-pride'); 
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
              }}
            >
              <Trophy size={16} />
              <span>+ Nominate Student</span>
            </button>

            <button 
              className="school-tab-btn"
              style={{
                ...styles.tabNavBtn,
                ...(activeTab === 'olympiad-reg' ? styles.tabNavBtnActiveOrange : {})
              }}
              onClick={() => { setActiveTab('olympiad-reg'); setFormType('olympiad'); setFormSubmitted(false); setSubmitError(''); }}
            >
              <BookOpen size={16} />
              <span>Olympiad Registration</span>
            </button>

            <button 
              className="school-tab-btn"
              style={{
                ...styles.tabNavBtn,
                ...(activeTab === 'academic-assessment' ? styles.tabNavBtnActiveCyan : {})
              }}
              onClick={() => setActiveTab('academic-assessment')}
            >
              <GraduationCap size={16} color={activeTab === 'academic-assessment' ? '#041026' : '#38bdf8'} />
              <span>Academic Assessment</span>
            </button>

            <button 
              className="school-tab-btn"
              style={{
                ...styles.tabNavBtn,
                ...(activeTab === 'study-materials' ? styles.tabNavBtnActiveCyan : {})
              }}
              onClick={() => setActiveTab('study-materials')}
            >
              <BookOpen size={16} color={activeTab === 'study-materials' ? '#041026' : '#fda4af'} />
              <span>Study Materials</span>
            </button>
          </div>

        </div>
      </section>

      {/* ========================================================================= */}
      {/* PART 1: STUDENT MANAGEMENT (ADD MANUAL/EXCEL, UPDATE, DELETE/BULK)        */}
      {/* ========================================================================= */}
      {activeTab === 'roster' && (
        <section style={styles.sectionPadding}>
          <div className="container">
            <StudentManager
              schoolProfile={schoolProfile}
              students={submittedRoster}
              loading={loadingRoster}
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
      {activeTab === 'pride-nominated-list' && (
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
      {activeTab === 'nominate-pride' && (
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
      {activeTab === 'olympiad-reg' && (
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
                  <button 
                    type="button"
                    onClick={() => setActiveTab('roster')}
                    style={styles.backBtn}
                  >
                    &larr; Back to Students List
                  </button>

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
      {/* OPTION 5: ACADEMIC ASSESSMENT & EVALUATION SETUP (AI DOC SCRAPER & GRID)   */}
      {/* ========================================================================= */}
      {activeTab === 'academic-assessment' && (
        <section style={{ ...styles.sectionPadding, background: '#040d1a', minHeight: '80vh' }}>
          <div className="container" style={{ maxWidth: 1200, margin: '0 auto', padding: '0 20px' }}>
            <AcademicAssessmentEvaluation
              schoolProfile={schoolProfile}
              enrolledStudents={submittedRoster}
            />
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* OPTION 6: STUDY MATERIALS LIBRARY (PROTECTED TECHNIK WATERMARKED READER)   */}
      {/* ========================================================================= */}
      {activeTab === 'study-materials' && (
        <section style={{ ...styles.sectionPadding, background: '#040d1a', minHeight: '80vh' }}>
          <div className="container" style={{ maxWidth: 1200, margin: '0 auto', padding: '0 20px' }}>
            <SchoolStudyMaterials schoolProfile={schoolProfile} />
          </div>
        </section>
      )}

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

    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    background: '#f8fafc',
    color: '#0f172a',
    paddingBottom: '2.5rem',
  },
  sectionPadding: {
    padding: '2rem 0',
  },

  /* HERO BANNER & PORTAL NAV HEADER */
  heroSection: {
    position: 'relative',
    background: 'linear-gradient(135deg, #041026 0%, #0c2045 100%)',
    color: '#ffffff',
    padding: '1.5rem 0 2rem 0',
  },
  heroContainer: {
    position: 'relative',
    zIndex: 2,
  },
  breadcrumbRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontSize: '0.8rem',
    marginBottom: '0.85rem',
  },
  breadcrumbLink: {
    color: '#94a3b8',
    textDecoration: 'none',
    fontWeight: 500,
  },
  breadcrumbSep: {
    color: '#64748b',
    fontSize: '0.75rem',
  },
  breadcrumbCurrent: {
    color: '#ffffff',
    fontWeight: 600,
  },

  portalHeaderBox: {
    background: 'rgba(255, 255, 255, 0.06)',
    border: '1px solid rgba(255, 255, 255, 0.15)',
    borderRadius: '16px',
    padding: '1.25rem 1.5rem',
    backdropFilter: 'blur(10px)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1.25rem',
    marginBottom: '1.25rem',
  },
  schoolTitleGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  schoolIconCircleLg: {
    width: '54px',
    height: '54px',
    borderRadius: '14px',
    background: 'linear-gradient(135deg, #1d4ed8 0%, #1e3a8a 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 14px rgba(29, 78, 216, 0.3)',
    flexShrink: 0,
  },
  portalBadgeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
    marginBottom: '0.3rem',
  },
  schoolCodePill: {
    fontSize: '0.72rem',
    fontWeight: 800,
    background: 'rgba(255, 255, 255, 0.15)',
    color: '#cbd5e1',
    padding: '0.15rem 0.5rem',
    borderRadius: '4px',
  },
  schoolPortalName: {
    fontSize: '1.75rem',
    fontWeight: 900,
    color: '#ffffff',
    fontFamily: 'var(--font-heading)',
    lineHeight: '1.15',
    marginBottom: '0.2rem',
  },
  schoolPortalSub: {
    fontSize: '0.82rem',
    color: '#cbd5e1',
  },

  portalMetricsRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexWrap: 'wrap',
  },
  metricPill: {
    background: 'rgba(4, 16, 38, 0.8)',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    borderRadius: '30px',
    padding: '0.4rem 0.85rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
    fontSize: '0.78rem',
    color: '#ffffff',
  },

  /* TAB NAVIGATION ROW */
  tabNavRow: {
    display: 'flex',
    gap: '0.75rem',
    flexWrap: 'wrap',
  },
  tabNavBtn: {
    background: 'rgba(255, 255, 255, 0.08)',
    color: '#cbd5e1',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    padding: '0.65rem 1.25rem',
    borderRadius: '8px',
    fontWeight: 800,
    fontSize: '0.84rem',
    fontFamily: 'var(--font-heading)',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    transition: 'all 0.2s ease',
  },
  tabNavBtnActiveBlue: {
    background: '#38bdf8',
    color: '#041026',
    borderColor: '#38bdf8',
    boxShadow: '0 4px 14px rgba(56, 189, 248, 0.35)',
  },
  tabNavBtnActiveGold: {
    background: '#fbbf24',
    color: '#041026',
    borderColor: '#fbbf24',
    boxShadow: '0 4px 14px rgba(251, 191, 36, 0.35)',
  },
  tabNavBtnActiveOrange: {
    background: '#ea580c',
    color: '#ffffff',
    borderColor: '#ea580c',
    boxShadow: '0 4px 14px rgba(234, 88, 12, 0.35)',
  },
  tabNavBtnActiveCyan: {
    background: '#0284c7',
    color: '#ffffff',
    borderColor: '#38bdf8',
    boxShadow: '0 4px 14px rgba(2, 132, 199, 0.4)',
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
    minWidth: '240px',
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
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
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
