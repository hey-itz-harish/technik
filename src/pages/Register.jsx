import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { registerSchoolApi, registerStudentApi, verifySchoolCodeApi } from '../services/api';
import SearchableSelect from '../components/SearchableSelect';
import { 
  Building2, 
  User, 
  FileText, 
  ArrowRight, 
  ArrowLeft, 
  CheckCircle,
  Check,
  Loader2, 
  AlertCircle,
  Eye,
  EyeOff,
  GraduationCap,
  Sparkles,
  ShieldCheck,
  Search,
  School,
  Info,
  CheckCircle2,
  Lock,
  Phone,
  Mail
} from 'lucide-react';

const GRADE_OPTIONS = [
  'Grade 1 (Class 1)',
  'Grade 2 (Class 2)',
  'Grade 3 (Class 3)',
  'Grade 4 (Class 4)',
  'Grade 5 (Class 5)',
  'Grade 6 (Class 6)',
  'Grade 7 (Class 7)',
  'Grade 8 (Class 8)',
  'Grade 9 (Class 9)',
  'Grade 10 (Class 10)',
  'Grade 11 (Class 11)',
  'Grade 12 (Class 12)'
];

const STATE_DISTRICT_MAP = {
  'Tamil Nadu': [
    'Ariyalur',
    'Chengalpattu',
    'Chennai',
    'Coimbatore',
    'Cuddalore',
    'Dharmapuri',
    'Dindigul',
    'Erode',
    'Kallakurichi',
    'Kanchipuram',
    'Kanyakumari',
    'Karur',
    'Krishnagiri',
    'Madurai',
    'Mayiladuthurai',
    'Nagapattinam',
    'Namakkal',
    'Nilgiris',
    'Perambalur',
    'Pudukkottai',
    'Ramanathapuram',
    'Ranipet',
    'Salem',
    'Sivaganga',
    'Tenkasi',
    'Thanjavur',
    'Theni',
    'Thoothukudi',
    'Tiruchirappalli',
    'Tirunelveli',
    'Tirupathur',
    'Tiruppur',
    'Tiruvallur',
    'Tiruvannamalai',
    'Tiruvarur',
    'Vellore',
    'Viluppuram',
    'Virudhunagar',
    'Other'
  ],
  'Andhra Pradesh': [
    'Alluri Sitharama Raju',
    'Anakapalli',
    'Ananthapuramu',
    'Annamayya',
    'Bapatla',
    'Chittoor',
    'Dr. B.R. Ambedkar Konaseema',
    'East Godavari',
    'Eluru',
    'Guntur',
    'Kakinada',
    'Krishna / Vijayawada',
    'Kurnool',
    'Nandyal',
    'NTR District',
    'Palnadu',
    'Parvathipuram Manyam',
    'Prakasam',
    'Sri Potti Sriramulu Nellore',
    'Sri Sathya Sai',
    'Srikakulam',
    'Tirupati',
    'Visakhapatnam',
    'Vizianagaram',
    'West Godavari',
    'YSR (Kadapa)',
    'Other'
  ],
  'Karnataka': [
    'Bagalkot',
    'Ballari',
    'Belagavi',
    'Bengaluru Rural',
    'Bengaluru Urban',
    'Bidar',
    'Chamarajanagar',
    'Chikkaballapur',
    'Chikkamagaluru',
    'Chitradurga',
    'Dakshina Kannada',
    'Davanagere',
    'Dharwad',
    'Gadag',
    'Hassan',
    'Haveri',
    'Kalaburagi',
    'Kodagu',
    'Kolar',
    'Koppal',
    'Mandya',
    'Mysuru',
    'Raichur',
    'Ramanagara',
    'Shivamogga',
    'Tumakuru',
    'Udupi',
    'Uttara Kannada',
    'Vijayapura',
    'Vijayanagara',
    'Yadgir',
    'Other'
  ]
};

const BOARD_OPTIONS = [
  'CBSE',
  'ICSE',
  'State Board',
  'IB',
  'IGCSE',
  'Other'
];

const STATE_OPTIONS = [
  'Tamil Nadu',
  'Karnataka',
  'Andhra Pradesh'
];

const FIELD_CONFIG = {
  schoolName: { label: 'School Name', id: 'input-school-name' },
  board: { label: 'Board', id: 'school-board-select' },
  state: { label: 'State', id: 'school-state-select' },
  district: { label: 'District', id: 'school-district-select' },
  city: { label: 'City', id: 'input-city' },
  address: { label: 'School Address', id: 'input-address' },
  schoolEmail: { label: 'School Email', id: 'input-school-email' },
  schoolMobile: { label: 'School Mobile', id: 'input-school-mobile' },
  principalName: { label: 'Principal Name', id: 'input-principal-name' },
  password: { label: 'Account Password', id: 'input-password' },
  confirmPassword: { label: 'Confirm Password', id: 'input-confirm-password' },
  coordName: { label: 'Coordinator Name', id: 'input-coord-name' },
  coordDesignation: { label: 'Portal Role', id: 'input-coord-designation' },
  coordMobile: { label: 'Coordinator Mobile', id: 'input-coord-mobile' },
  coordEmail: { label: 'Coordinator Email', id: 'input-coord-email' },
  declaration: { label: 'School Declaration', id: 'declaration-chk' }
};

/**
 * ============================================================================
 * Function      : Register
 * Module / Part : Registration Page Component
 * Used In Pages : /register (rendered by App.jsx)
 * Description   : Renders the unified School & Coordinator Registration and
 *                 Student Registration workflows with step indicators, live
 *                 mistake summaries, school code verification, and submission modals.
 * Parameters    : { onRegisterSuccess, clearSelectedTrack } - optional callback
 *                 props from App.jsx for updating registrations and clearing track.
 * Returns       : JSX.Element - Full registration page with category switcher,
 *                 forms, validation summaries, and status/error modals.
 * Conditions    :
 *   - Condition 1: Reads query params (?type, ?level, ?role) to initialize
 *     activeCategory to 'student' when value equals 'student', else 'school'.
 *   - Condition 2: Switches between School and Student forms and computes step
 *     completion states and activeMistakes / activeStudentMistakes via useMemo.
 *   - Condition 3: Renders student success modal, school confirmation modal, or
 *     error popup modal based on modal and errorMessage state.
 * Side Effects  : Calls verifySchoolCodeApi, registerStudentApi, registerSchoolApi,
 *                 navigates to /activation-pending or /login?role=student, and
 *                 injects CSS keyframes/responsive styles into document.head.
 * ============================================================================
 */
export default function Register({ onRegisterSuccess, clearSelectedTrack }) {
  const navigate = useNavigate();
  const location = useLocation();

  // Read navigation state first (clean URLs), with one-time query param fallback stripped immediately
  const queryParams = new URLSearchParams(location.search);
  const resolvedLevel = String(
    location.state?.level || location.state?.type || location.state?.role || queryParams.get('type') || queryParams.get('level') || queryParams.get('role') || ''
  ).toLowerCase();
  const initialCategory = resolvedLevel === 'student' ? 'student' : 'school';
  const [activeCategory, setActiveCategory] = useState(initialCategory);

  useEffect(() => {
    if (location.search) {
      navigate(location.pathname, {
        replace: true,
        state: { ...(location.state || {}), level: initialCategory },
      });
    }
  }, [location.search, location.pathname, location.state, navigate, initialCategory]);

  // ==========================================
  // STUDENT REGISTRATION FORM STATE
  // ==========================================
  const [studentMode, setStudentMode] = useState('school'); // 'school' | 'independent'

  const [studentDetails, setStudentDetails] = useState({
    studentName: '',
    email: '',
    phone: '',
    grade: 'Grade 6 (Class 6)',
    section: '',
    rollNo: '',
    gender: 'Male',
    fatherName: '',
    motherName: '',
    parentPhone: '',
    address: '',
    city: '',
    state: 'Tamil Nadu',
    schoolCode: '',
    schoolName: ''
  });

  const [studentPassword, setStudentPassword] = useState('');
  const [studentConfirmPassword, setStudentConfirmPassword] = useState('');
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [showStudentConfirmPassword, setShowStudentConfirmPassword] = useState(false);
  const [studentDeclarationConfirmed, setStudentDeclarationConfirmed] = useState(false);
  const [studentDeclarationError, setStudentDeclarationError] = useState(false);

  // School Code Verification State
  const [isVerifyingSchool, setIsVerifyingSchool] = useState(false);
  const [verifiedSchool, setVerifiedSchool] = useState(null);
  const [schoolVerifyError, setSchoolVerifyError] = useState('');

  // Student Modals & Processing
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [isStudentProcessing, setIsStudentProcessing] = useState(false);
  const [registeredStudentData, setRegisteredStudentData] = useState(null);

  // Dynamic Step Completion for Student Flow
  const isStudentStep1Complete = Boolean(
    studentMode === 'school'
      ? (studentDetails.schoolCode.trim() && verifiedSchool && studentDetails.grade)
      : (studentDetails.grade)
  );

  const isStudentStep2Complete = Boolean(
    studentDetails.studentName.trim() &&
    studentDetails.email.trim() &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentDetails.email.trim()) &&
    studentDetails.parentPhone.trim() &&
    studentDetails.fatherName.trim() &&
    studentDetails.city.trim()
  );

  const isStudentStep3Complete = Boolean(
    studentPassword &&
    studentConfirmPassword &&
    studentPassword === studentConfirmPassword &&
    studentDeclarationConfirmed
  );

  /**
   * ============================================================================
   * Function      : handleVerifySchool
   * Module / Part : Student Registration Handler (inside Register)
   * Used In Pages : /register (Register.jsx)
   * Description   : Validates the entered school code and queries the backend to
   *                 verify and load partner school metadata for linked students.
   * Parameters    : Uses studentDetails.schoolCode state; accepts no arguments.
   * Returns       : Promise<void> - Updates verifiedSchool, schoolVerifyError,
   *                 isVerifyingSchool, and fieldErrors state.
   * Conditions    :
   *   - Condition 1: If trimmed schoolCode is empty, sets studentSchoolCode
   *     field error and returns early without calling the API.
   *   - Condition 2: If API returns school data with schoolName, name, or
   *     schoolCode, populates verifiedSchool and clears studentSchoolCode error.
   *   - Condition 3: On missing school fields or thrown error, sets
   *     schoolVerifyError and always resets isVerifyingSchool in finally.
   * Side Effects  : Calls verifySchoolCodeApi(code) and updates React state.
   * ============================================================================
   */
  const handleVerifySchool = async () => {
    const code = studentDetails.schoolCode.trim();
    if (!code) {
      setFieldErrors(prev => ({ ...prev, studentSchoolCode: 'Please enter a School Code to verify' }));
      return;
    }
    setIsVerifyingSchool(true);
    setSchoolVerifyError('');
    setVerifiedSchool(null);
    clearFieldError('studentSchoolCode');

    try {
      const res = await verifySchoolCodeApi(code);
      const s = res.school || res.data || res;
      if (s && (s.schoolName || s.name || s.schoolCode)) {
        setVerifiedSchool({
          id: s.id || s.ID || '',
          schoolCode: s.schoolCode || code,
          schoolName: s.schoolName || s.name || 'Technik Partner School',
          city: s.city || '',
          state: s.state || '',
          board: s.board || 'CBSE'
        });
        clearFieldError('studentSchoolCode');
      } else {
        setSchoolVerifyError("School code not recognized. Please check with your teacher, or select Independent Mode.");
      }
    } catch (err) {
      setSchoolVerifyError(err.message || "School code not found. You can switch to Independent Mode to register without a school code.");
    } finally {
      setIsVerifyingSchool(false);
    }
  };

  /**
   * ============================================================================
   * Function      : validateStudentForm
   * Module / Part : Student Form Validation Helper (inside Register)
   * Used In Pages : /register (Register.jsx)
   * Description   : Validates all required student registration fields including
   *                 school mode verification, grade, email, parent details,
   *                 10-digit phone numbers, password rules, and declaration.
   * Parameters    : Reads studentMode, studentDetails, verifiedSchool,
   *                 studentPassword, studentConfirmPassword, and
   *                 studentDeclarationConfirmed from component state.
   * Returns       : boolean - True when no validation errors exist, else false.
   * Conditions    :
   *   - Condition 1: When studentMode is 'school', requires non-empty
   *     schoolCode and a truthy verifiedSchool object.
   *   - Condition 2: Checks email regex, non-empty fatherName/city, 10-digit
   *     numeric parentPhone (and optional phone), and password >= 6 chars match.
   *   - Condition 3: Sets studentDeclarationError if declaration is unchecked
   *     and stores all errors in fieldErrors state.
   * Side Effects  : Updates studentDeclarationError and fieldErrors React state.
   * ============================================================================
   */
  const validateStudentForm = () => {
    const errs = {};

    // Academic & Mode Validations
    if (studentMode === 'school') {
      if (!studentDetails.schoolCode.trim()) {
        errs.studentSchoolCode = "Please provide your registered School Code";
      } else if (!verifiedSchool) {
        errs.studentSchoolCode = "Please click 'Verify School' to confirm your school code";
      }
    }

    if (!studentDetails.grade) {
      errs.studentGrade = "Please select your Grade / Class";
    }

    // Student Information Validations
    if (!studentDetails.studentName.trim()) {
      errs.studentName = "Student full name cannot be left empty";
    }

    if (!studentDetails.email.trim()) {
      errs.studentEmail = "Student email cannot be left empty";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentDetails.email.trim())) {
      errs.studentEmail = "Invalid student email address format";
    }

    if (!studentDetails.fatherName.trim()) {
      errs.studentFatherName = "Parent / Guardian name cannot be left empty";
    }

    const cleanParentMob = studentDetails.parentPhone.trim().replace(/[\s+-]/g, '');
    if (!studentDetails.parentPhone.trim()) {
      errs.studentParentPhone = "Parent contact number cannot be left empty";
    } else if (cleanParentMob.length !== 10 || isNaN(cleanParentMob)) {
      errs.studentParentPhone = "Parent contact number must be exactly 10 digits";
    }

    if (studentDetails.phone.trim()) {
      const cleanStudentMob = studentDetails.phone.trim().replace(/[\s+-]/g, '');
      if (cleanStudentMob.length !== 10 || isNaN(cleanStudentMob)) {
        errs.studentPhone = "Student mobile must be 10 digits";
      }
    }

    if (!studentDetails.city.trim()) {
      errs.studentCity = "City cannot be left empty";
    }

    // Passwords
    if (!studentPassword) {
      errs.studentPassword = "Password cannot be left empty";
    } else if (studentPassword.length < 6) {
      errs.studentPassword = "Password must be at least 6 characters long";
    }

    if (!studentConfirmPassword) {
      errs.studentConfirmPassword = "Confirm password cannot be left empty";
    } else if (studentConfirmPassword !== studentPassword) {
      errs.studentConfirmPassword = "Passwords do not match";
    }

    // Declaration
    if (!studentDeclarationConfirmed) {
      errs.studentDeclaration = "Please accept the student declaration to proceed";
      setStudentDeclarationError(true);
    } else {
      setStudentDeclarationError(false);
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  /**
   * ============================================================================
   * Function      : handleStudentRegisterSubmit
   * Module / Part : Student Registration Submit Handler (inside Register)
   * Used In Pages : /register (Register.jsx)
   * Description   : Handles student registration form submission, runs
   *                 validation, builds the API payload, submits registration,
   *                 and notifies parent callbacks upon success.
   * Parameters    : e (React.FormEvent) - Form submit event from student form.
   * Returns       : Promise<void> - Updates processing/modal/error states.
   * Conditions    :
   *   - Condition 1: Marks submitAttempted true; if validateStudentForm() fails,
   *     scrolls smoothly to #student-mistakes-summary after 50ms and aborts.
   *   - Condition 2: Builds school-linked or independent payload with fallback
   *     phone and schoolName values before calling registerStudentApi.
   *   - Condition 3: Invokes onRegisterSuccess and clearSelectedTrack if passed;
   *     on API error closes modal, stops processing, and sets errorMessage.
   * Side Effects  : Calls registerStudentApi(payload), setTimeout, DOM
   *                 scrollIntoView on #student-mistakes-summary, and React state.
   * ============================================================================
   */
  const handleStudentRegisterSubmit = async (e) => {
    e.preventDefault();
    setSubmitAttempted(true);

    if (!validateStudentForm()) {
      setTimeout(() => {
        const mistakeBox = document.getElementById('student-mistakes-summary');
        if (mistakeBox) {
          mistakeBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 50);
      return;
    }

    setStudentDeclarationError(false);
    setErrorMessage('');
    setIsStudentProcessing(true);
    setShowStudentModal(true);

    try {
      const payload = {
        studentName: studentDetails.studentName.trim(),
        email: studentDetails.email.trim().toLowerCase(),
        password: studentPassword,
        phone: studentDetails.phone.trim() || studentDetails.parentPhone.trim(),
        grade: studentDetails.grade,
        section: studentDetails.section.trim(),
        rollNo: studentDetails.rollNo.trim(),
        gender: studentDetails.gender,
        fatherName: studentDetails.fatherName.trim(),
        motherName: studentDetails.motherName.trim(),
        parentName: studentDetails.fatherName.trim(),
        parentPhone: studentDetails.parentPhone.trim(),
        address: studentDetails.address.trim(),
        city: studentDetails.city.trim(),
        state: studentDetails.state.trim(),
        mode: studentMode,
        schoolCode: studentMode === 'school' ? studentDetails.schoolCode.trim() : '',
        schoolId: (studentMode === 'school' && verifiedSchool) ? verifiedSchool.id : '',
        schoolName: studentMode === 'school' 
          ? (verifiedSchool ? verifiedSchool.schoolName : studentDetails.schoolCode.trim())
          : (studentDetails.schoolName.trim() || 'Independent Student'),
        academicYear: 2026
      };

      const res = await registerStudentApi(payload);
      setRegisteredStudentData(res.student || res.data || payload);
      setIsStudentProcessing(false);

      if (onRegisterSuccess) {
        onRegisterSuccess({
          id: (res.student && res.student.rollNo) || ('STU-' + Math.floor(100000 + Math.random() * 900000)),
          studentName: studentDetails.studentName,
          email: studentDetails.email,
          phone: studentDetails.phone || studentDetails.parentPhone,
          grade: studentDetails.grade,
          date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        });
      }
      if (clearSelectedTrack) clearSelectedTrack();
    } catch (err) {
      setShowStudentModal(false);
      setIsStudentProcessing(false);
      setErrorMessage(err.message || 'Student registration failed. Please try again.');
    }
  };

  // ==========================================
  // SCHOOL REGISTRATION FORM STATE
  // ==========================================
  const [schoolDetails, setSchoolDetails] = useState({
    schoolName: '',
    board: '',
    state: '',
    district: '',
    city: '',
    address: '',
    email: '',
    mobile: '',
    principalName: ''
  });

  const [coordinatorDetails, setCoordinatorDetails] = useState({
    name: '',
    designation: 'School Admin',
    mobile: '',
    email: ''
  });

  // Account Credentials
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [declarationConfirmed, setDeclarationConfirmed] = useState(false);
  const [declarationError, setDeclarationError] = useState(false);
  const declarationRef = useRef(null);

  // Dynamic Step Completion Calculation for interactive checkmarks
  const isStep1Complete = Boolean(
    schoolDetails.schoolName.trim() &&
    schoolDetails.board &&
    schoolDetails.state.trim() &&
    schoolDetails.district.trim() &&
    schoolDetails.city.trim() &&
    schoolDetails.address.trim() &&
    schoolDetails.email.trim() &&
    schoolDetails.mobile.trim() &&
    schoolDetails.principalName.trim() &&
    password &&
    confirmPassword &&
    password === confirmPassword
  );

  const isStep2Complete = Boolean(
    coordinatorDetails.name.trim() &&
    coordinatorDetails.designation.trim() &&
    coordinatorDetails.mobile.trim() &&
    coordinatorDetails.email.trim()
  );

  const isStep3Complete = Boolean(declarationConfirmed);


  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(true);

  // Error Popup State
  const [errorMessage, setErrorMessage] = useState('');

  // Submit attempt state
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Field-level Validation Errors State
  const [fieldErrors, setFieldErrors] = useState({});

  /**
   * ============================================================================
   * Function      : clearFieldError
   * Module / Part : Form Error State Helper (inside Register)
   * Used In Pages : /register (Register.jsx)
   * Description   : Removes a single validation error entry from fieldErrors
   *                 when the user updates the corresponding input field.
   * Parameters    : key (string) - Error key in fieldErrors to clear.
   * Returns       : void - Updates fieldErrors state if the key exists.
   * Conditions    :
   *   - Condition 1: Checks if prev[key] exists; if absent, returns prev
   *     unchanged to avoid unnecessary state object clones.
   *   - Condition 2: Clones prev and deletes updated[key] when present.
   *   - Condition 3: Safe for any school or student field key string.
   * Side Effects  : Updates fieldErrors React state via setFieldErrors.
   * ============================================================================
   */
  const clearFieldError = (key) => {
    setFieldErrors(prev => {
      if (!prev[key]) return prev;
      const updated = { ...prev };
      delete updated[key];
      return updated;
    });
  };

  /**
   * ============================================================================
   * Function      : handleFocusField
   * Module / Part : DOM Focus Helper (inside Register)
   * Used In Pages : /register (Register.jsx)
   * Description   : Scrolls smoothly to and focuses a form input identified by
   *                 DOM element ID when clicked in the mistakes summary box.
   * Parameters    : fieldId (string) - Target DOM element ID to focus.
   * Returns       : void - Performs DOM scroll and focus if element exists.
   * Conditions    :
   *   - Condition 1: Returns immediately if fieldId is falsy.
   *   - Condition 2: Queries document.getElementById(fieldId) safely.
   *   - Condition 3: Calls scrollIntoView (smooth, center) and focus() only
   *     when the target element is found in the DOM.
   * Side Effects  : Calls DOM methods document.getElementById, scrollIntoView,
   *                 and focus on the matching form element.
   * ============================================================================
   */
  const handleFocusField = (fieldId) => {
    if (!fieldId) return;
    const el = document.getElementById(fieldId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
  };

  // Compute active mistakes (real-time format errors + all errors if submit attempted)
  const activeMistakes = React.useMemo(() => {
    const list = [];
    
    // Check real-time format mistakes (wrongly typed)
    if (schoolDetails.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schoolDetails.email.trim())) {
      list.push({ key: 'schoolEmail', label: FIELD_CONFIG.schoolEmail.label, id: FIELD_CONFIG.schoolEmail.id, message: 'Invalid email address format (e.g. name@school.edu)' });
    }
    const cleanSchoolMob = schoolDetails.mobile.trim().replace(/[\s+-]/g, '');
    if (schoolDetails.mobile.trim() && (cleanSchoolMob.length !== 10 || isNaN(cleanSchoolMob))) {
      list.push({ key: 'schoolMobile', label: FIELD_CONFIG.schoolMobile.label, id: FIELD_CONFIG.schoolMobile.id, message: 'Mobile number must be exactly 10 digits' });
    }
    if (password && password.length < 6) {
      list.push({ key: 'password', label: FIELD_CONFIG.password.label, id: FIELD_CONFIG.password.id, message: 'Password must be at least 6 characters long' });
    }
    if (confirmPassword && password && confirmPassword !== password) {
      list.push({ key: 'confirmPassword', label: FIELD_CONFIG.confirmPassword.label, id: FIELD_CONFIG.confirmPassword.id, message: 'Passwords do not match' });
    }
    if (coordinatorDetails.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(coordinatorDetails.email.trim())) {
      list.push({ key: 'coordEmail', label: FIELD_CONFIG.coordEmail.label, id: FIELD_CONFIG.coordEmail.id, message: 'Invalid coordinator email address format' });
    }
    const cleanCoordMob = coordinatorDetails.mobile.trim().replace(/[\s+-]/g, '');
    if (coordinatorDetails.mobile.trim() && (cleanCoordMob.length !== 10 || isNaN(cleanCoordMob))) {
      list.push({ key: 'coordMobile', label: FIELD_CONFIG.coordMobile.label, id: FIELD_CONFIG.coordMobile.id, message: 'Coordinator mobile number must be exactly 10 digits' });
    }

    // Include any additional fieldErrors from submit validation that aren't already in list
    Object.entries(fieldErrors).forEach(([key, msg]) => {
      if (!list.some(m => m.key === key)) {
        list.push({
          key,
          label: FIELD_CONFIG[key]?.label || key,
          id: FIELD_CONFIG[key]?.id,
          message: msg
        });
      }
    });

    return list;
  }, [schoolDetails, coordinatorDetails, password, confirmPassword, declarationConfirmed, fieldErrors]);

  const hasMistakes = activeMistakes.length > 0;

  // Compute active mistakes for student form
  const activeStudentMistakes = React.useMemo(() => {
    const list = [];
    if (studentDetails.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentDetails.email.trim())) {
      list.push({ key: 'studentEmail', label: 'Student Email', id: 'student-email-input', message: 'Invalid email address format (e.g. name@student.com)' });
    }
    if (studentPassword && studentPassword.length < 6) {
      list.push({ key: 'studentPassword', label: 'Password', id: 'student-password-input', message: 'Password must be at least 6 characters long' });
    }
    if (studentConfirmPassword && studentConfirmPassword !== studentPassword) {
      list.push({ key: 'studentConfirmPassword', label: 'Confirm Password', id: 'student-confirm-password-input', message: 'Passwords do not match' });
    }
    if (studentMode === 'school' && studentDetails.schoolCode.trim() && !verifiedSchool && !isVerifyingSchool) {
      list.push({ key: 'studentSchoolCode', label: 'School Code', id: 'student-school-code-input', message: 'School code not yet verified. Click "Verify School".' });
    }
    if (submitAttempted) {
      if (studentMode === 'school' && !studentDetails.schoolCode.trim()) {
        list.push({ key: 'studentSchoolCodeEmpty', label: 'School Code', id: 'student-school-code-input', message: 'School Code cannot be left empty' });
      }
      if (!studentDetails.studentName.trim()) {
        list.push({ key: 'studentName', label: 'Student Name', id: 'student-name-input', message: 'Student full name is required' });
      }
      if (!studentDetails.email.trim()) {
        list.push({ key: 'studentEmailEmpty', label: 'Student Email', id: 'student-email-input', message: 'Student email is required for portal access' });
      }
      if (!studentDetails.fatherName.trim()) {
        list.push({ key: 'studentFatherName', label: 'Parent / Guardian Name', id: 'student-parent-name-input', message: 'Parent / Guardian name is required' });
      }
      if (!studentDetails.parentPhone.trim()) {
        list.push({ key: 'studentParentPhone', label: 'Parent Mobile', id: 'student-parent-phone-input', message: 'Parent contact mobile number is required' });
      }
      if (!studentDetails.city.trim()) {
        list.push({ key: 'studentCity', label: 'City', id: 'student-city-input', message: 'City is required' });
      }
      if (!studentPassword) {
        list.push({ key: 'studentPasswordEmpty', label: 'Password', id: 'student-password-input', message: 'Account password is required' });
      }
      if (!studentConfirmPassword) {
        list.push({ key: 'studentConfirmPasswordEmpty', label: 'Confirm Password', id: 'student-confirm-password-input', message: 'Confirm password is required' });
      }
      if (!studentDeclarationConfirmed) {
        list.push({ key: 'studentDeclaration', label: 'Declaration', id: 'student-declaration-chk', message: 'Please accept the declaration to proceed' });
      }
    }
    return list;
  }, [studentDetails, studentMode, verifiedSchool, isVerifyingSchool, studentPassword, studentConfirmPassword, studentDeclarationConfirmed, submitAttempted]);

  const hasStudentMistakes = activeStudentMistakes.length > 0;

  /**
   * ============================================================================
   * Function      : validateSchoolForm
   * Module / Part : School Form Validation Helper (inside Register)
   * Used In Pages : /register (Register.jsx)
   * Description   : Validates all school, coordinator, credential, and
   *                 declaration fields before submitting school registration.
   * Parameters    : Reads schoolDetails, coordinatorDetails, password,
   *                 confirmPassword, and declarationConfirmed from state.
   * Returns       : boolean - True if all school validation checks pass.
   * Conditions    :
   *   - Condition 1: Validates required school fields (schoolName, board, state,
   *     district, city, address, principalName) plus email regex and 10-digit mobile.
   *   - Condition 2: Validates password (>= 6 chars), confirmPassword match, and
   *     coordinator name, designation, 10-digit mobile, and email regex.
   *   - Condition 3: Sets declarationError when declarationConfirmed is false
   *     and commits all collected errors via setFieldErrors(errs).
   * Side Effects  : Updates declarationError and fieldErrors React state.
   * ============================================================================
   */
  const validateSchoolForm = () => {
    const errs = {};

    // School Details
    if (!schoolDetails.schoolName.trim()) errs.schoolName = "School name cannot be left empty";
    if (!schoolDetails.board) errs.board = "Please select a Board (CBSE, ICSE, etc.)";
    if (!schoolDetails.state) errs.state = "Please select a State";
    if (!schoolDetails.district) errs.district = "Please select a District";
    if (!schoolDetails.city.trim()) errs.city = "City cannot be left empty";
    if (!schoolDetails.address.trim()) errs.address = "Complete school address cannot be left empty";
    if (!schoolDetails.email.trim()) {
      errs.schoolEmail = "School email cannot be left empty";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schoolDetails.email.trim())) {
      errs.schoolEmail = "Invalid email address format (e.g. name@school.edu)";
    }
    const cleanSchoolMob = schoolDetails.mobile.trim().replace(/[\s+-]/g, '');
    if (!schoolDetails.mobile.trim()) {
      errs.schoolMobile = "School mobile number cannot be left empty";
    } else if (cleanSchoolMob.length !== 10 || isNaN(cleanSchoolMob)) {
      errs.schoolMobile = "Mobile number must be exactly 10 digits";
    }
    if (!schoolDetails.principalName.trim()) errs.principalName = "Principal name cannot be left empty";

    // Passwords
    if (!password) {
      errs.password = "Password cannot be left empty";
    } else if (password.length < 6) {
      errs.password = "Password must be at least 6 characters long";
    }
    if (!confirmPassword) {
      errs.confirmPassword = "Confirm password cannot be left empty";
    } else if (confirmPassword !== password) {
      errs.confirmPassword = "Passwords do not match";
    }

    // Coordinator Details
    if (!coordinatorDetails.name.trim()) errs.coordName = "Coordinator name cannot be left empty";
    if (!coordinatorDetails.designation.trim()) errs.coordDesignation = "Coordinator designation cannot be left empty";
    const cleanCoordMob = coordinatorDetails.mobile.trim().replace(/[\s+-]/g, '');
    if (!coordinatorDetails.mobile.trim()) {
      errs.coordMobile = "Coordinator mobile number cannot be left empty";
    } else if (cleanCoordMob.length !== 10 || isNaN(cleanCoordMob)) {
      errs.coordMobile = "Coordinator mobile number must be exactly 10 digits";
    }
    if (!coordinatorDetails.email.trim()) {
      errs.coordEmail = "Coordinator email cannot be left empty";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(coordinatorDetails.email.trim())) {
      errs.coordEmail = "Invalid coordinator email address format";
    }

    // Declaration
    if (!declarationConfirmed) {
      errs.declaration = "Please accept the declaration to proceed";
      setDeclarationError(true);
    } else {
      setDeclarationError(false);
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  /**
   * ============================================================================
   * Function      : handleSchoolRegisterSubmit
   * Module / Part : School Registration Submit Handler (inside Register)
   * Used In Pages : /register (Register.jsx)
   * Description   : Validates and submits the school & coordinator registration
   *                 form, triggers confirmation modal state, and generates a
   *                 local registration ID for client-side callback tracking.
   * Parameters    : e (React.FormEvent) - Form submit event from school form.
   * Returns       : Promise<void> - Updates modal, processing, and error state.
   * Conditions    :
   *   - Condition 1: Sets submitAttempted true; if validateSchoolForm() fails,
   *     scrolls to #registration-mistakes-summary after 50ms and exits.
   *   - Condition 2: Calls registerSchoolApi and generates local SCH-... ID
   *     from district, board, and random suffix for onRegisterSuccess callback.
   *   - Condition 3: Catches submission errors to close modal, reset
   *     isProcessing to true, and display err.message in errorMessage.
   * Side Effects  : Calls registerSchoolApi, setTimeout, DOM scrollIntoView,
   *                 optional callbacks, and React state setters.
   * ============================================================================
   */
  const handleSchoolRegisterSubmit = async (e) => {
    e.preventDefault();
    setSubmitAttempted(true);

    if (!validateSchoolForm()) {
      setTimeout(() => {
        const mistakeBox = document.getElementById('registration-mistakes-summary');
        if (mistakeBox) {
          mistakeBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 50);
      return;
    }

    setDeclarationError(false);
    setErrorMessage('');
    setIsProcessing(true);
    setShowModal(true);

    try {
      await registerSchoolApi({ schoolDetails, coordinatorDetails, password });
      setIsProcessing(false);

      if (onRegisterSuccess) {
        // A local-only id for the client-side registrations list — the
        // backend no longer echoes an id back at this pending-activation stage.
        const distToken = (schoolDetails.district || 'GEN').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'GEN';
        const boardToken = (schoolDetails.board || 'GEN').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'GEN';
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        const randSuffix = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
        const localRegId = `SCH-${distToken}-${boardToken}-${randSuffix}`;
        onRegisterSuccess({
          id: localRegId,
          schoolName: schoolDetails.schoolName,
          email: schoolDetails.email,
          phone: schoolDetails.mobile,
          address: schoolDetails.address,
          date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        });
      }
      if (clearSelectedTrack) clearSelectedTrack();
    } catch (err) {
      setShowModal(false);
      setIsProcessing(true);
      setErrorMessage(err.message || 'Registration failed. Please try again.');
    }
  };

  /**
   * ============================================================================
   * Function      : handleFinishModal
   * Module / Part : Confirmation Modal Action Handler (inside Register)
   * Used In Pages : /register (Register.jsx)
   * Description   : Closes the school registration success modal and navigates
   *                 the user to the activation-pending page with school details.
   * Parameters    : Reads schoolDetails.email and schoolDetails.schoolName from
   *                 component state; accepts no arguments.
   * Returns       : void - Triggers modal close and route navigation.
   * Conditions    :
   *   - Condition 1: Unconditionally hides the confirmation modal via setShowModal(false).
   *   - Condition 2: Passes email and schoolName via React Router location state.
   *   - Condition 3: Relies on schoolDetails populated prior to submission.
   * Side Effects  : Updates showModal state and navigates to /activation-pending.
   * ============================================================================
   */
  const handleFinishModal = () => {
    setShowModal(false);
    navigate('/activation-pending', {
      state: {
        email: schoolDetails.email,
        schoolName: schoolDetails.schoolName
      }
    });
  };

  return (
    <div style={styles.pageContainer}>
      
      {/* Top Banner Header */}
      <div style={styles.topBarSection}>
        <div style={styles.levelSwitcherContainer}>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('school');
              setFieldErrors({});
              setErrorMessage('');
            }}
            style={{
              ...styles.levelTab,
              ...(activeCategory === 'school' ? styles.levelTabActiveSchool : {})
            }}
          >
            <Building2 size={18} />
            <span>School & Coordinator Registration</span>
            {activeCategory === 'school' && <span style={styles.activeDotSchool} />}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCategory('student');
              setFieldErrors({});
              setErrorMessage('');
            }}
            style={{
              ...styles.levelTab,
              ...(activeCategory === 'student' ? styles.levelTabActiveStudent : {})
            }}
          >
            <GraduationCap size={18} />
            <span>Student Registration</span>
            {activeCategory === 'student' && <span style={styles.activeDotStudent} />}
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* SCHOOL REGISTRATION FLOW                                 */}
      {/* ======================================================== */}
      {activeCategory === 'school' && (
        <>
          {/* Step Indicator Bar (1, 2, 3) */}
          <div style={styles.stepBarWrapper}>
            <div style={styles.stepBarContainer} className="register-step-container">
              {/* Step 1: School Details */}
              <div style={isStep1Complete ? styles.stepItemComplete : styles.stepItemActive}>
                <div 
                  style={isStep1Complete ? styles.stepNumberCompleted : styles.stepNumberActive}
                  className={isStep1Complete ? "step-check-anim" : ""}
                >
                  {isStep1Complete ? <Check size={18} strokeWidth={3} /> : '1'}
                </div>
                <div style={styles.stepTextGroup}>
                  <div style={isStep1Complete ? styles.stepTitleComplete : styles.stepTitleActive}>
                    School Details
                    {isStep1Complete && <span style={styles.stepCompletedPill}>Completed</span>}
                  </div>
                  <div style={styles.stepSub} className="register-step-sub">Tell us about your school</div>
                </div>
              </div>

              <div 
                style={{
                  ...styles.stepDivider,
                  ...(isStep1Complete ? styles.stepDividerActive : {})
                }} 
                className="register-step-divider" 
              />

              {/* Step 2: Coordinator Details */}
              <div style={isStep2Complete ? styles.stepItemComplete : (isStep1Complete ? styles.stepItemActive : styles.stepItem)}>
                <div 
                  style={isStep2Complete ? styles.stepNumberCompleted : (isStep1Complete ? styles.stepNumberActive : styles.stepNumber)}
                  className={isStep2Complete ? "step-check-anim" : ""}
                >
                  {isStep2Complete ? <Check size={18} strokeWidth={3} /> : '2'}
                </div>
                <div style={styles.stepTextGroup}>
                  <div style={isStep2Complete ? styles.stepTitleComplete : (isStep1Complete ? styles.stepTitleActive : styles.stepTitle)}>
                    Coordinator Details
                    {isStep2Complete && <span style={styles.stepCompletedPill}>Completed</span>}
                  </div>
                  <div style={styles.stepSub} className="register-step-sub">Add contact person</div>
                </div>
              </div>

              <div 
                style={{
                  ...styles.stepDivider,
                  ...(isStep2Complete ? styles.stepDividerActive : {})
                }} 
                className="register-step-divider" 
              />

              {/* Step 3: Review & Submit */}
              <div style={isStep3Complete ? styles.stepItemComplete : (isStep2Complete ? styles.stepItemActive : styles.stepItem)}>
                <div 
                  style={isStep3Complete ? styles.stepNumberCompleted : (isStep2Complete ? styles.stepNumberActive : styles.stepNumber)}
                  className={isStep3Complete ? "step-check-anim" : ""}
                >
                  {isStep3Complete ? <Check size={18} strokeWidth={3} /> : '3'}
                </div>
                <div style={styles.stepTextGroup}>
                  <div style={isStep3Complete ? styles.stepTitleComplete : (isStep2Complete ? styles.stepTitleActive : styles.stepTitle)}>
                    Review & Submit
                    {isStep3Complete && <span style={styles.stepCompletedPill}>Ready</span>}
                  </div>
                  <div style={styles.stepSub} className="register-step-sub">Confirm and submit</div>
                </div>
              </div>
            </div>
          </div>

          {/* Main Form Body */}
          <main style={styles.formMainContainer} className="register-main-container">
            <form onSubmit={handleSchoolRegisterSubmit} style={styles.formStack} noValidate>

              {/* CARD 1: SCHOOL DETAILS */}
              <div style={styles.cardBox} className="register-card-box">
                <div style={styles.cardSectionHeader} className="register-card-header">
                  <div style={styles.sectionIconSquare}>
                    <Building2 size={22} color="#0284c7" />
                  </div>
                  <div style={{ flex: 1 }}>
                    <h2 style={styles.cardTitle}>School Details</h2>
                    <p style={styles.cardSub}>Provide your school information</p>
                  </div>
                </div>

                <div style={styles.formGrid3} className="register-form-grid">
                  <div style={{ ...styles.fieldGroup, gridColumn: 'span 2' }} className="register-col-span-2">
                    <label style={styles.label}>School Name <span style={styles.req}>*</span></label>
                    <input
                      id="input-school-name"
                      type="text"
                      style={{
                        ...styles.input,
                        ...(fieldErrors.schoolName ? styles.inputError : {})
                      }}
                      placeholder="Enter school name"
                      value={schoolDetails.schoolName}
                      onChange={(e) => {
                        setSchoolDetails({ ...schoolDetails, schoolName: e.target.value });
                        clearFieldError('schoolName');
                      }}
                    />
                    {fieldErrors.schoolName && <span style={styles.fieldError}>{fieldErrors.schoolName}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>Board <span style={styles.req}>*</span></label>
                    <SearchableSelect
                      id="school-board-select"
                      placeholder="Select Board"
                      searchPlaceholder="Search board..."
                      options={BOARD_OPTIONS}
                      value={schoolDetails.board}
                      hasError={Boolean(fieldErrors.board)}
                      onChange={(val) => {
                        setSchoolDetails(prev => ({ ...prev, board: val }));
                        clearFieldError('board');
                      }}
                    />
                    {fieldErrors.board && <span style={styles.fieldError}>{fieldErrors.board}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>State <span style={styles.req}>*</span></label>
                    <SearchableSelect
                      id="school-state-select"
                      placeholder="Select State"
                      searchPlaceholder="Search state..."
                      options={STATE_OPTIONS}
                      value={schoolDetails.state}
                      hasError={Boolean(fieldErrors.state)}
                      onChange={(val) => {
                        setSchoolDetails(prev => ({
                          ...prev,
                          state: val,
                          district: ''
                        }));
                        clearFieldError('state');
                        clearFieldError('district');
                      }}
                    />
                    {fieldErrors.state && <span style={styles.fieldError}>{fieldErrors.state}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>District <span style={styles.req}>*</span></label>
                    <SearchableSelect
                      id="school-district-select"
                      placeholder="Select District"
                      disabledPlaceholder="Select State First"
                      searchPlaceholder="Search district..."
                      options={schoolDetails.state ? (STATE_DISTRICT_MAP[schoolDetails.state] || []) : []}
                      value={schoolDetails.district}
                      disabled={!schoolDetails.state}
                      hasError={Boolean(fieldErrors.district)}
                      onChange={(val) => {
                        setSchoolDetails(prev => ({ ...prev, district: val }));
                        clearFieldError('district');
                      }}
                    />
                    {fieldErrors.district && <span style={styles.fieldError}>{fieldErrors.district}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>City <span style={styles.req}>*</span></label>
                    <input
                      id="input-city"
                      type="text"
                      style={{
                        ...styles.input,
                        ...(fieldErrors.city ? styles.inputError : {})
                      }}
                      placeholder="Enter city"
                      value={schoolDetails.city}
                      onChange={(e) => {
                        setSchoolDetails({ ...schoolDetails, city: e.target.value });
                        clearFieldError('city');
                      }}
                    />
                    {fieldErrors.city && <span style={styles.fieldError}>{fieldErrors.city}</span>}
                  </div>

                  <div style={{ ...styles.fieldGroup, gridColumn: '1 / -1' }} className="register-col-span-all">
                    <label style={styles.label}>School Address <span style={styles.req}>*</span></label>
                    <input
                      id="input-address"
                      type="text"
                      style={{
                        ...styles.input,
                        ...(fieldErrors.address ? styles.inputError : {})
                      }}
                      placeholder="Enter complete address (Street, Landmark, Pincode)"
                      value={schoolDetails.address}
                      onChange={(e) => {
                        setSchoolDetails({ ...schoolDetails, address: e.target.value });
                        clearFieldError('address');
                      }}
                    />
                    {fieldErrors.address && <span style={styles.fieldError}>{fieldErrors.address}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>School Email <span style={styles.req}>*</span></label>
                    <input
                      id="input-school-email"
                      type="email"
                      style={{
                        ...styles.input,
                        ...(fieldErrors.schoolEmail ? styles.inputError : {})
                      }}
                      placeholder="Enter school email"
                      value={schoolDetails.email}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSchoolDetails({ ...schoolDetails, email: val });
                        if (val.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
                          setFieldErrors(prev => ({ ...prev, schoolEmail: 'Invalid email address format (e.g. name@school.edu)' }));
                        } else {
                          clearFieldError('schoolEmail');
                        }
                      }}
                    />
                    {fieldErrors.schoolEmail && <span style={styles.fieldError}>{fieldErrors.schoolEmail}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>School Mobile <span style={styles.req}>*</span></label>
                    <input
                      id="input-school-mobile"
                      type="tel"
                      style={{
                        ...styles.input,
                        ...(fieldErrors.schoolMobile ? styles.inputError : {})
                      }}
                      placeholder="Enter 10-digit school mobile number"
                      value={schoolDetails.mobile}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSchoolDetails({ ...schoolDetails, mobile: val });
                        const clean = val.trim().replace(/[\s+-]/g, '');
                        if (val.trim() && (clean.length !== 10 || isNaN(clean))) {
                          setFieldErrors(prev => ({ ...prev, schoolMobile: 'Mobile number must be exactly 10 digits' }));
                        } else {
                          clearFieldError('schoolMobile');
                        }
                      }}
                    />
                    {fieldErrors.schoolMobile && <span style={styles.fieldError}>{fieldErrors.schoolMobile}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>Principal Name <span style={styles.req}>*</span></label>
                    <input
                      id="input-principal-name"
                      type="text"
                      style={{
                        ...styles.input,
                        ...(fieldErrors.principalName ? styles.inputError : {})
                      }}
                      placeholder="Enter principal name"
                      value={schoolDetails.principalName}
                      onChange={(e) => {
                        setSchoolDetails({ ...schoolDetails, principalName: e.target.value });
                        clearFieldError('principalName');
                      }}
                    />
                    {fieldErrors.principalName && <span style={styles.fieldError}>{fieldErrors.principalName}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>Account Password <span style={styles.req}>*</span></label>
                    <div style={styles.passwordInputWrapper}>
                      <input
                        id="input-password"
                        type={showPassword ? 'text' : 'password'}
                        style={{
                          ...styles.passwordInput,
                          ...(fieldErrors.password ? styles.inputError : {})
                        }}
                        placeholder="Create a password (min. 6 characters)"
                        value={password}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPassword(val);
                          if (val && val.length < 6) {
                            setFieldErrors(prev => ({ ...prev, password: 'Password must be at least 6 characters long' }));
                          } else {
                            clearFieldError('password');
                          }
                          if (confirmPassword && val !== confirmPassword) {
                            setFieldErrors(prev => ({ ...prev, confirmPassword: 'Passwords do not match' }));
                          } else if (confirmPassword && val === confirmPassword) {
                            clearFieldError('confirmPassword');
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        style={styles.passwordToggleBtn}
                        tabIndex={-1}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {fieldErrors.password && <span style={styles.fieldError}>{fieldErrors.password}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>Confirm Password <span style={styles.req}>*</span></label>
                    <div style={styles.passwordInputWrapper}>
                      <input
                        id="input-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        style={{
                          ...styles.passwordInput,
                          ...(fieldErrors.confirmPassword ? styles.inputError : {})
                        }}
                        placeholder="Re-enter your password"
                        value={confirmPassword}
                        onChange={(e) => {
                          const val = e.target.value;
                          setConfirmPassword(val);
                          if (val && val !== password) {
                            setFieldErrors(prev => ({ ...prev, confirmPassword: 'Passwords do not match' }));
                          } else {
                            clearFieldError('confirmPassword');
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        style={styles.passwordToggleBtn}
                        tabIndex={-1}
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {fieldErrors.confirmPassword && <span style={styles.fieldError}>{fieldErrors.confirmPassword}</span>}
                  </div>
                </div>

              </div>

              {/* CARD 2: COORDINATOR DETAILS */}
              <div style={styles.cardBox} className="register-card-box">
                <div style={styles.cardSectionHeader} className="register-card-header">
                  <div style={styles.sectionIconSquare}>
                    <User size={22} color="#0284c7" />
                  </div>
                  <div>
                    <h2 style={styles.cardTitle}>Coordinator Details (School Portal Admin)</h2>
                    <p style={styles.cardSub}>Registered coordinator is assigned Admin access for this school portal alone and can add Technik Coordinators or Teachers later</p>
                  </div>
                </div>

                <div style={styles.formGrid2} className="register-form-grid">
                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>Coordinator Name <span style={styles.req}>*</span></label>
                    <input
                      id="input-coord-name"
                      type="text"
                      style={{
                        ...styles.input,
                        ...(fieldErrors.coordName ? styles.inputError : {})
                      }}
                      placeholder="Enter coordinator name"
                      value={coordinatorDetails.name}
                      onChange={(e) => {
                        setCoordinatorDetails({ ...coordinatorDetails, name: e.target.value });
                        clearFieldError('coordName');
                      }}
                    />
                    {fieldErrors.coordName && <span style={styles.fieldError}>{fieldErrors.coordName}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>Portal Role (Fixed for School Registration)</label>
                    <input
                      id="input-coord-designation"
                      type="text"
                      readOnly
                      value={coordinatorDetails.designation || 'School Admin'}
                      style={{
                        ...styles.input,
                        backgroundColor: '#eff6ff',
                        borderColor: '#93c5fd',
                        color: '#1e3a8a',
                        fontWeight: 700,
                        cursor: 'not-allowed'
                      }}
                    />
                    <span style={{ fontSize: '0.75rem', color: '#0369a1', fontWeight: 600 }}>
                      Admin for this school&apos;s portal only (can add Technik Coordinators &amp; Teachers)
                    </span>
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>Mobile Number <span style={styles.req}>*</span></label>
                    <input
                      id="input-coord-mobile"
                      type="tel"
                      style={{
                        ...styles.input,
                        ...(fieldErrors.coordMobile ? styles.inputError : {})
                      }}
                      placeholder="Enter 10-digit mobile number"
                      value={coordinatorDetails.mobile}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCoordinatorDetails({ ...coordinatorDetails, mobile: val });
                        const clean = val.trim().replace(/[\s+-]/g, '');
                        if (val.trim() && (clean.length !== 10 || isNaN(clean))) {
                          setFieldErrors(prev => ({ ...prev, coordMobile: 'Coordinator mobile number must be exactly 10 digits' }));
                        } else {
                          clearFieldError('coordMobile');
                        }
                      }}
                    />
                    {fieldErrors.coordMobile && <span style={styles.fieldError}>{fieldErrors.coordMobile}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>Email ID <span style={styles.req}>*</span></label>
                    <input
                      id="input-coord-email"
                      type="email"
                      style={{
                        ...styles.input,
                        ...(fieldErrors.coordEmail ? styles.inputError : {})
                      }}
                      placeholder="Enter email address"
                      value={coordinatorDetails.email}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCoordinatorDetails({ ...coordinatorDetails, email: val });
                        if (val.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
                          setFieldErrors(prev => ({ ...prev, coordEmail: 'Invalid coordinator email address format' }));
                        } else {
                          clearFieldError('coordEmail');
                        }
                      }}
                    />
                    {fieldErrors.coordEmail && <span style={styles.fieldError}>{fieldErrors.coordEmail}</span>}
                  </div>
                </div>
              </div>

              {/* CARD 3: DECLARATION */}
              <div 
                ref={declarationRef}
                style={{
                  ...styles.cardBox,
                  ...(declarationError || fieldErrors.declaration ? styles.cardBoxError : {})
                }}
                className="register-card-box"
              >
                <div style={styles.cardSectionHeader} className="register-card-header">
                  <div style={{
                    ...styles.sectionIconSquare,
                    background: (declarationError || fieldErrors.declaration) ? '#fee2e2' : '#e0f2fe'
                  }}>
                    <FileText size={22} color={(declarationError || fieldErrors.declaration) ? '#dc2626' : '#0284c7'} />
                  </div>
                  <div>
                    <h2 style={{
                      ...styles.cardTitle,
                      color: (declarationError || fieldErrors.declaration) ? '#dc2626' : '#0b1d3a'
                    }}>Declaration</h2>
                  </div>
                </div>

                {(declarationError || fieldErrors.declaration) && (
                  <div style={styles.declarationErrorAlert} className="shake-error-alert">
                    <AlertCircle size={18} color="#dc2626" style={{ flexShrink: 0 }} />
                    <span>
                      <strong>Confirmation Required:</strong> Please check the declaration box below to confirm that all information provided is true and correct before submitting.
                    </span>
                  </div>
                )}

                <div style={styles.declarationCheckRow}>
                  <input
                    type="checkbox"
                    id="declaration-chk"
                    checked={declarationConfirmed}
                    onChange={(e) => {
                      setDeclarationConfirmed(e.target.checked);
                      if (e.target.checked) {
                        setDeclarationError(false);
                        clearFieldError('declaration');
                      }
                    }}
                    style={{
                      ...styles.checkbox,
                      ...((declarationError || fieldErrors.declaration) ? styles.checkboxError : {})
                    }}
                  />
                  <label htmlFor="declaration-chk" style={{
                    ...styles.declarationText,
                    color: (declarationError || fieldErrors.declaration) ? '#dc2626' : '#334155',
                    fontWeight: (declarationError || fieldErrors.declaration) ? 600 : 400
                  }}>
                    We hereby confirm that the information provided is true and correct. We have obtained the consent from the school administration to register for the Technik Olympiad.
                  </label>
                </div>
              </div>

              {/* MISTAKES SUMMARY BOX (SHOWN RIGHT BELOW DECLARATION FORM) */}
              {hasMistakes && (
                <div 
                  id="registration-mistakes-summary"
                  style={{
                    background: '#fff5f5',
                    border: '1.5px solid #fca5a5',
                    borderLeft: '5px solid #ef4444',
                    borderRadius: '12px',
                    padding: '1.15rem 1.4rem',
                    marginTop: '1.25rem',
                    marginBottom: '0.75rem',
                    boxShadow: '0 4px 16px rgba(239, 68, 68, 0.08)',
                    animation: 'fadeInSelect 0.2s ease-out'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '50%',
                        background: '#fee2e2',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <AlertCircle size={18} color="#dc2626" strokeWidth={2.5} />
                      </div>
                      <h4 style={{
                        margin: 0,
                        fontSize: '0.98rem',
                        fontWeight: 800,
                        color: '#991b1b',
                        fontFamily: 'var(--font-heading)'
                      }}>
                        Please correct the following mistake{activeMistakes.length > 1 ? 's' : ''} to proceed:
                      </h4>
                    </div>
                    <span style={{
                      background: '#fee2e2',
                      color: '#b91c1c',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      padding: '0.2rem 0.65rem',
                      borderRadius: '20px',
                      border: '1px solid #fca5a5'
                    }}>
                      {activeMistakes.length} {activeMistakes.length === 1 ? 'Mistake' : 'Mistakes'} Found
                    </span>
                  </div>

                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: activeMistakes.length > 3 ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr',
                    gap: '0.5rem',
                    paddingLeft: '0.2rem'
                  }}>
                    {activeMistakes.map((mistake) => (
                      <div 
                        key={mistake.key} 
                        onClick={() => handleFocusField(mistake.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.55rem',
                          fontSize: '0.86rem',
                          color: '#7f1d1d',
                          cursor: mistake.id ? 'pointer' : 'default',
                          padding: '0.35rem 0.55rem',
                          borderRadius: '6px',
                          transition: 'background 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                          if (mistake.id) e.currentTarget.style.background = '#fee2e2';
                        }}
                        onMouseLeave={(e) => {
                          if (mistake.id) e.currentTarget.style.background = 'transparent';
                        }}
                        title={mistake.id ? 'Click to jump to this field' : undefined}
                      >
                        <span style={{ color: '#ef4444', fontWeight: 900, marginTop: '-1px' }}>•</span>
                        <span>
                          <strong style={{ color: '#991b1b' }}>{mistake.label}:</strong> {mistake.message}
                          {mistake.id && <span style={{ marginLeft: '0.4rem', fontSize: '0.75rem', color: '#dc2626', textDecoration: 'underline', fontWeight: 600 }}>Fix ↗</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* FOOTER ACTIONS BAR */}
              <div style={styles.actionsBar} className="register-actions-bar">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  style={styles.backBtn}
                  className="register-back-btn"
                >
                  <ArrowLeft size={16} /> Back
                </button>

                <button
                  type="submit"
                  id="register-submit-btn"
                  style={{
                    ...styles.reviewSubmitBtn,
                    ...(hasMistakes ? styles.reviewSubmitBtnDisabled : {})
                  }}
                  className={hasMistakes ? "register-submit-btn-disabled" : "register-submit-btn"}
                  title={hasMistakes ? "Please correct highlighted mistakes before submitting" : undefined}
                >
                  {hasMistakes ? (
                    <>
                      Review & Submit <AlertCircle size={18} color="#b91c1c" />
                    </>
                  ) : (
                    <>
                      Review & Submit <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </div>

            </form>
          </main>
        </>
      )}

      {/* ======================================================== */}
      {/* STUDENT REGISTRATION FLOW                                */}
      {/* ======================================================== */}
      {activeCategory === 'student' && (
        <>
          {/* Step Indicator Bar (1, 2, 3) */}
          <div style={styles.stepBarWrapper}>
            <div style={styles.stepBarContainer} className="register-step-container">
              {/* Step 1: Academic & Mode */}
              <div style={isStudentStep1Complete ? styles.stepItemComplete : styles.stepItemActive}>
                <div 
                  style={isStudentStep1Complete ? styles.stepNumberCompleted : styles.stepNumberActiveStudent}
                  className={isStudentStep1Complete ? "step-check-anim" : ""}
                >
                  {isStudentStep1Complete ? <Check size={18} strokeWidth={3} /> : '1'}
                </div>
                <div style={styles.stepTextGroup}>
                  <div style={isStudentStep1Complete ? styles.stepTitleComplete : styles.stepTitleActiveStudent}>
                    Academic & Mode
                    {isStudentStep1Complete && <span style={styles.stepCompletedPill}>Completed</span>}
                  </div>
                  <div style={styles.stepSub} className="register-step-sub">School ID or Independent</div>
                </div>
              </div>

              <div 
                style={{
                  ...styles.stepDivider,
                  ...(isStudentStep1Complete ? styles.stepDividerActiveStudent : {})
                }} 
                className="register-step-divider"
              />

              {/* Step 2: Student & Parent Info */}
              <div style={isStudentStep2Complete ? styles.stepItemComplete : (isStudentStep1Complete ? styles.stepItemActive : styles.stepItem)}>
                <div 
                  style={isStudentStep2Complete ? styles.stepNumberCompleted : (isStudentStep1Complete ? styles.stepNumberActiveStudent : styles.stepNumber)}
                  className={isStudentStep2Complete ? "step-check-anim" : ""}
                >
                  {isStudentStep2Complete ? <Check size={18} strokeWidth={3} /> : '2'}
                </div>
                <div style={styles.stepTextGroup}>
                  <div style={isStudentStep2Complete ? styles.stepTitleComplete : (isStudentStep1Complete ? styles.stepTitleActiveStudent : styles.stepTitle)}>
                    Student Details
                    {isStudentStep2Complete && <span style={styles.stepCompletedPill}>Completed</span>}
                  </div>
                  <div style={styles.stepSub} className="register-step-sub">Contact & Parent information</div>
                </div>
              </div>

              <div 
                style={{
                  ...styles.stepDivider,
                  ...(isStudentStep2Complete ? styles.stepDividerActiveStudent : {})
                }} 
                className="register-step-divider"
              />

              {/* Step 3: Security & Review */}
              <div style={isStudentStep3Complete ? styles.stepItemComplete : (isStudentStep2Complete ? styles.stepItemActive : styles.stepItem)}>
                <div 
                  style={isStudentStep3Complete ? styles.stepNumberCompleted : (isStudentStep2Complete ? styles.stepNumberActiveStudent : styles.stepNumber)}
                  className={isStudentStep3Complete ? "step-check-anim" : ""}
                >
                  {isStudentStep3Complete ? <Check size={18} strokeWidth={3} /> : '3'}
                </div>
                <div style={styles.stepTextGroup}>
                  <div style={isStudentStep3Complete ? styles.stepTitleComplete : (isStudentStep2Complete ? styles.stepTitleActiveStudent : styles.stepTitle)}>
                    Security & Review
                    {isStudentStep3Complete && <span style={styles.stepCompletedPill}>Completed</span>}
                  </div>
                  <div style={styles.stepSub} className="register-step-sub">Password & Confirm</div>
                </div>
              </div>
            </div>
          </div>

          {/* MAIN STUDENT FORM */}
          <main style={styles.formMainContainer} className="register-main-container">
            <form onSubmit={handleStudentRegisterSubmit} style={styles.formStack} noValidate>

              {/* ======================================================== */}
              {/* STEP 1: REGISTRATION MODE & ACADEMIC DETAILS            */}
              {/* ======================================================== */}
              <section style={styles.cardBox} className="register-card-box">
                <div style={styles.cardSectionHeader} className="register-card-header">
                  <div style={styles.cardHeaderIconBoxStudent}>
                    <GraduationCap size={22} color="#ea580c" />
                  </div>
                  <div>
                    <h2 style={styles.cardTitle}>Academic & Participation Mode</h2>
                    <p style={styles.cardSub}>
                      Connect your account with your official school registration or register as an independent student
                    </p>
                  </div>
                </div>

                {/* MODE SELECTION CARDS */}
                <div style={styles.modeCardsSection}>
                  <label style={styles.label}>
                    Registration Participation Mode <span style={styles.req}>*</span>
                  </label>
                  
                  <div style={styles.modeCardsGrid}>
                    {/* Card 1: School Connected */}
                    <div
                      onClick={() => {
                        setStudentMode('school');
                        clearFieldError('studentSchoolCode');
                      }}
                      style={{
                        ...styles.modeCard,
                        ...(studentMode === 'school' ? styles.modeCardActiveSchool : {})
                      }}
                    >
                      <div style={styles.modeCardTop}>
                        <div style={{
                          ...styles.modeRadio,
                          ...(studentMode === 'school' ? styles.modeRadioActiveSchool : {})
                        }}>
                          {studentMode === 'school' && <div style={styles.modeRadioDotSchool} />}
                        </div>
                        <span style={styles.modeBadgeSchool}>School Linked</span>
                      </div>
                      <div style={styles.modeIconWrapperSchool}>
                        <Building2 size={24} color="#0284c7" />
                      </div>
                      <h4 style={styles.modeCardHeading}>Connect with School ID</h4>
                      <p style={styles.modeCardText}>
                        My school is an official Technik Olympiad partner. I have a School Code or ID.
                      </p>
                      <div style={styles.modePerksBox}>
                        <div style={styles.modePerkItem}><CheckCircle2 size={13} color="#0284c7" /> Official school roll mapping</div>
                        <div style={styles.modePerkItem}><CheckCircle2 size={13} color="#0284c7" /> Eligible for school awards</div>
                        <div style={styles.modePerkItem}><CheckCircle2 size={13} color="#0284c7" /> Teacher portal evaluations</div>
                      </div>
                    </div>

                    {/* Card 2: Independent Mode */}
                    <div
                      onClick={() => {
                        setStudentMode('independent');
                        clearFieldError('studentSchoolCode');
                        setVerifiedSchool(null);
                        setSchoolVerifyError('');
                      }}
                      style={{
                        ...styles.modeCard,
                        ...(studentMode === 'independent' ? styles.modeCardActiveIndependent : {})
                      }}
                    >
                      <div style={styles.modeCardTop}>
                        <div style={{
                          ...styles.modeRadio,
                          ...(studentMode === 'independent' ? styles.modeRadioActiveIndependent : {})
                        }}>
                          {studentMode === 'independent' && <div style={styles.modeRadioDotIndependent} />}
                        </div>
                        <span style={styles.modeBadgeIndependent}>Independent Student</span>
                      </div>
                      <div style={styles.modeIconWrapperIndependent}>
                        <Sparkles size={24} color="#ea580c" />
                      </div>
                      <h4 style={styles.modeCardHeading}>Direct / Independent Mode</h4>
                      <p style={styles.modeCardText}>
                        Participate directly without a school code. Open to students from any school or region.
                      </p>
                      <div style={styles.modePerksBox}>
                        <div style={styles.modePerkItem}><CheckCircle2 size={13} color="#ea580c" /> No school approval needed</div>
                        <div style={styles.modePerkItem}><CheckCircle2 size={13} color="#ea580c" /> Direct open Olympiad access</div>
                        <div style={styles.modePerkItem}><CheckCircle2 size={13} color="#ea580c" /> Direct verified digital certificates</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* MODE-SPECIFIC FIELDS */}
                <div style={{ marginTop: '1.5rem' }}>
                  {studentMode === 'school' ? (
                    <div>
                      <div style={styles.schoolCodeVerifyBox}>
                        <label style={styles.label}>
                          Enter School Code or School ID <span style={styles.req}>*</span>
                        </label>
                        <div style={styles.verifyInputRow}>
                          <input
                            type="text"
                            id="student-school-code-input"
                            placeholder="e.g. SCH-CHENNAI-CBSE-A1B2C3 or School ID"
                            value={studentDetails.schoolCode}
                            onChange={(e) => {
                              setStudentDetails(prev => ({ ...prev, schoolCode: e.target.value.toUpperCase() }));
                              clearFieldError('studentSchoolCode');
                              setVerifiedSchool(null);
                              setSchoolVerifyError('');
                            }}
                            style={{
                              ...styles.input,
                              flex: 1,
                              textTransform: 'uppercase',
                              letterSpacing: '0.04em',
                              fontWeight: 700,
                              ...(fieldErrors.studentSchoolCode ? styles.inputError : {})
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleVerifySchool}
                            disabled={isVerifyingSchool || !studentDetails.schoolCode.trim()}
                            style={{
                              ...styles.verifyBtn,
                              opacity: (!studentDetails.schoolCode.trim() || isVerifyingSchool) ? 0.6 : 1
                            }}
                          >
                            {isVerifyingSchool ? (
                              <>
                                <Loader2 size={16} className="spin-slow" />
                                <span>Verifying...</span>
                              </>
                            ) : (
                              <>
                                <ShieldCheck size={16} />
                                <span>Verify School</span>
                              </>
                            )}
                          </button>
                        </div>
                        {fieldErrors.studentSchoolCode && (
                          <span style={styles.fieldError}>{fieldErrors.studentSchoolCode}</span>
                        )}
                        {schoolVerifyError && (
                          <div style={styles.verifyErrorCard}>
                            <AlertCircle size={16} color="#dc2626" />
                            <div style={{ flex: 1, fontSize: '0.85rem', color: '#991b1b' }}>
                              {schoolVerifyError}{' '}
                              <button
                                type="button"
                                onClick={() => {
                                  setStudentMode('independent');
                                  clearFieldError('studentSchoolCode');
                                  setSchoolVerifyError('');
                                }}
                                style={styles.switchModeInlineBtn}
                              >
                                Switch to Independent Mode →
                              </button>
                            </div>
                          </div>
                        )}

                        {verifiedSchool && (
                          <div style={styles.verifiedSchoolCard}>
                            <div style={styles.verifiedSchoolIconCircle}>
                              <CheckCircle2 size={24} color="#16a34a" />
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={styles.verifiedSchoolBadgeRow}>
                                <span style={styles.verifiedSchoolBadge}>✓ VERIFIED PARTNER SCHOOL</span>
                                <span style={styles.verifiedSchoolCodeText}>Code: {verifiedSchool.schoolCode}</span>
                              </div>
                              <h4 style={styles.verifiedSchoolName}>{verifiedSchool.schoolName}</h4>
                              <div style={styles.verifiedSchoolMetaText}>
                                <span>📍 {verifiedSchool.city || 'Tamil Nadu'}, {verifiedSchool.state}</span>
                                {verifiedSchool.board && <span>• Board: {verifiedSchool.board}</span>}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div style={styles.independentBannerBox}>
                      <div style={styles.independentBannerIcon}>
                        <Info size={20} color="#ea580c" />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={styles.independentBannerTitle}>Independent Student Registration</div>
                        <p style={styles.independentBannerDesc}>
                          You are enrolling as a direct participant. You will receive an official Technik Olympiad Student ID upon completing registration.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* GRID FOR CLASS, SECTION & ROLL NO */}
                  <div style={{ ...(studentMode === 'school' ? styles.formGrid3 : styles.formGrid2), marginTop: '1.25rem' }} className={studentMode === 'school' ? 'register-form-grid' : undefined}>
                    <div style={styles.fieldGroup}>
                      <label style={styles.label}>
                        Grade / Class <span style={styles.req}>*</span>
                      </label>
                      <SearchableSelect
                        id="student-grade-select"
                        placeholder="Select Class / Grade"
                        searchPlaceholder="Search grade..."
                        options={GRADE_OPTIONS}
                        value={studentDetails.grade}
                        hasError={Boolean(fieldErrors.studentGrade)}
                        onChange={(val) => {
                          setStudentDetails(prev => ({ ...prev, grade: val }));
                          clearFieldError('studentGrade');
                        }}
                      />
                      {fieldErrors.studentGrade && <span style={styles.fieldError}>{fieldErrors.studentGrade}</span>}
                    </div>

                    <div style={styles.fieldGroup}>
                      <label style={styles.label}>
                        Section (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. A, B, C"
                        value={studentDetails.section}
                        maxLength={10}
                        onChange={(e) => setStudentDetails(prev => ({ ...prev, section: e.target.value.toUpperCase() }))}
                        style={{ ...styles.input, textTransform: 'uppercase' }}
                      />
                    </div>

                    <div style={styles.fieldGroup}>
                      <label style={styles.label}>
                        {studentMode === 'school' ? 'School Roll No / Student ID' : 'Student Roll / Index No (Optional)'}
                      </label>
                      <input
                        type="text"
                        placeholder={studentMode === 'school' ? "e.g. 24 or STU-102" : "Optional reference ID"}
                        value={studentDetails.rollNo}
                        onChange={(e) => setStudentDetails(prev => ({ ...prev, rollNo: e.target.value }))}
                        style={styles.input}
                      />
                    </div>

                    {studentMode === 'independent' && (
                      <div style={styles.fieldGroup}>
                        <label style={styles.label}>
                          Current School / College Name (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Delhi Public School"
                          value={studentDetails.schoolName}
                          onChange={(e) => setStudentDetails(prev => ({ ...prev, schoolName: e.target.value }))}
                          style={styles.input}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* ======================================================== */}
              {/* STEP 2: STUDENT DETAILS & PARENT CONTACT               */}
              {/* ======================================================== */}
              <section style={styles.cardBox} className="register-card-box">
                <div style={styles.cardSectionHeader} className="register-card-header">
                  <div style={styles.cardHeaderIconBoxStudent}>
                    <User size={22} color="#ea580c" />
                  </div>
                  <div>
                    <h2 style={styles.cardTitle}>Student &amp; Parent / Guardian Details</h2>
                    <p style={styles.cardSub}>
                      Personal information and communication details for examination credentials and updates
                    </p>
                  </div>
                </div>

                <div style={styles.formGrid2}>
                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>
                      Student Full Name <span style={styles.req}>*</span>
                    </label>
                    <input
                      type="text"
                      id="student-name-input"
                      placeholder="Enter student's official full name"
                      value={studentDetails.studentName}
                      onChange={(e) => {
                        setStudentDetails(prev => ({ ...prev, studentName: e.target.value }));
                        clearFieldError('studentName');
                      }}
                      style={{
                        ...styles.input,
                        ...(fieldErrors.studentName ? styles.inputError : {})
                      }}
                    />
                    {fieldErrors.studentName && <span style={styles.fieldError}>{fieldErrors.studentName}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>
                      Gender <span style={styles.req}>*</span>
                    </label>
                    <div style={styles.genderRow}>
                      {['Male', 'Female', 'Other'].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setStudentDetails(prev => ({ ...prev, gender: g }))}
                          style={{
                            ...styles.genderBtn,
                            ...(studentDetails.gender === g ? styles.genderBtnActive : {})
                          }}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>
                      Student Email Address <span style={styles.req}>*</span>
                    </label>
                    <input
                      type="email"
                      id="student-email-input"
                      placeholder="student@example.com (used for login & 2FA)"
                      value={studentDetails.email}
                      onChange={(e) => {
                        setStudentDetails(prev => ({ ...prev, email: e.target.value }));
                        clearFieldError('studentEmail');
                      }}
                      style={{
                        ...styles.input,
                        ...(fieldErrors.studentEmail ? styles.inputError : {})
                      }}
                    />
                    {fieldErrors.studentEmail && <span style={styles.fieldError}>{fieldErrors.studentEmail}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>
                      Student WhatsApp / Mobile (Optional)
                    </label>
                    <input
                      type="tel"
                      id="student-phone-input"
                      placeholder="10-digit mobile number"
                      value={studentDetails.phone}
                      maxLength={10}
                      onChange={(e) => {
                        setStudentDetails(prev => ({ ...prev, phone: e.target.value }));
                        clearFieldError('studentPhone');
                      }}
                      style={{
                        ...styles.input,
                        ...(fieldErrors.studentPhone ? styles.inputError : {})
                      }}
                    />
                    {fieldErrors.studentPhone && <span style={styles.fieldError}>{fieldErrors.studentPhone}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>
                      Parent / Guardian Full Name <span style={styles.req}>*</span>
                    </label>
                    <input
                      type="text"
                      id="student-parent-name-input"
                      placeholder="Father / Mother / Guardian name"
                      value={studentDetails.fatherName}
                      onChange={(e) => {
                        setStudentDetails(prev => ({ ...prev, fatherName: e.target.value }));
                        clearFieldError('studentFatherName');
                      }}
                      style={{
                        ...styles.input,
                        ...(fieldErrors.studentFatherName ? styles.inputError : {})
                      }}
                    />
                    {fieldErrors.studentFatherName && <span style={styles.fieldError}>{fieldErrors.studentFatherName}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>
                      Parent Contact Mobile <span style={styles.req}>*</span>
                    </label>
                    <input
                      type="tel"
                      id="student-parent-phone-input"
                      placeholder="10-digit primary parent contact"
                      value={studentDetails.parentPhone}
                      maxLength={10}
                      onChange={(e) => {
                        setStudentDetails(prev => ({ ...prev, parentPhone: e.target.value }));
                        clearFieldError('studentParentPhone');
                      }}
                      style={{
                        ...styles.input,
                        ...(fieldErrors.studentParentPhone ? styles.inputError : {})
                      }}
                    />
                    {fieldErrors.studentParentPhone && <span style={styles.fieldError}>{fieldErrors.studentParentPhone}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>
                      State <span style={styles.req}>*</span>
                    </label>
                    <SearchableSelect
                      placeholder="Select State"
                      searchPlaceholder="Search state..."
                      options={Object.keys(STATE_DISTRICT_MAP)}
                      value={studentDetails.state}
                      onChange={(val) => {
                        setStudentDetails(prev => ({ ...prev, state: val, district: '' }));
                      }}
                    />
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>
                      City / Town <span style={styles.req}>*</span>
                    </label>
                    <input
                      type="text"
                      id="student-city-input"
                      placeholder="Enter city or town"
                      value={studentDetails.city}
                      onChange={(e) => {
                        setStudentDetails(prev => ({ ...prev, city: e.target.value }));
                        clearFieldError('studentCity');
                      }}
                      style={{
                        ...styles.input,
                        ...(fieldErrors.studentCity ? styles.inputError : {})
                      }}
                    />
                    {fieldErrors.studentCity && <span style={styles.fieldError}>{fieldErrors.studentCity}</span>}
                  </div>
                </div>
              </section>

              {/* ======================================================== */}
              {/* STEP 3: SECURITY, REVIEW & DECLARATION                   */}
              {/* ======================================================== */}
              <section
                style={{
                  ...styles.cardBox,
                  ...(studentDeclarationError || fieldErrors.studentDeclaration ? styles.cardBoxError : {})
                }}
                className="register-card-box"
              >
                <div style={styles.cardSectionHeader} className="register-card-header">
                  <div style={styles.cardHeaderIconBoxStudent}>
                    <Lock size={22} color="#ea580c" />
                  </div>
                  <div>
                    <h2 style={styles.cardTitle}>Account Security &amp; Submission</h2>
                    <p style={styles.cardSub}>
                      Set up your student portal password and review your registration summary
                    </p>
                  </div>
                </div>

                <div style={styles.formGrid2}>
                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>
                      Create Account Password <span style={styles.req}>*</span>
                    </label>
                    <div style={styles.passwordInputWrapper}>
                      <input
                        type={showStudentPassword ? "text" : "password"}
                        id="student-password-input"
                        placeholder="At least 6 characters"
                        value={studentPassword}
                        onChange={(e) => {
                          setStudentPassword(e.target.value);
                          clearFieldError('studentPassword');
                        }}
                        style={{
                          ...styles.passwordInput,
                          ...(fieldErrors.studentPassword ? styles.inputError : {})
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowStudentPassword(!showStudentPassword)}
                        style={styles.passwordToggleBtn}
                        tabIndex={-1}
                        aria-label={showStudentPassword ? 'Hide password' : 'Show password'}
                      >
                        {showStudentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {fieldErrors.studentPassword && <span style={styles.fieldError}>{fieldErrors.studentPassword}</span>}
                  </div>

                  <div style={styles.fieldGroup}>
                    <label style={styles.label}>
                      Confirm Password <span style={styles.req}>*</span>
                    </label>
                    <div style={styles.passwordInputWrapper}>
                      <input
                        type={showStudentConfirmPassword ? "text" : "password"}
                        id="student-confirm-password-input"
                        placeholder="Re-enter password"
                        value={studentConfirmPassword}
                        onChange={(e) => {
                          setStudentConfirmPassword(e.target.value);
                          clearFieldError('studentConfirmPassword');
                        }}
                        style={{
                          ...styles.passwordInput,
                          ...(fieldErrors.studentConfirmPassword ? styles.inputError : {})
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowStudentConfirmPassword(!showStudentConfirmPassword)}
                        style={styles.passwordToggleBtn}
                        tabIndex={-1}
                        aria-label={showStudentConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showStudentConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {fieldErrors.studentConfirmPassword && <span style={styles.fieldError}>{fieldErrors.studentConfirmPassword}</span>}
                  </div>
                </div>

                {/* SUMMARY REVIEW CARD */}
                <div style={styles.studentSummaryCard}>
                  <div style={styles.studentSummaryTitle}>
                    <ShieldCheck size={18} color="#ea580c" />
                    <span>Registration Overview</span>
                  </div>
                  <div style={styles.studentSummaryGrid}>
                    <div style={styles.studentSummaryItem}>
                      <span style={styles.studentSummaryLabel}>Mode</span>
                      <span style={styles.studentSummaryValue}>
                        {studentMode === 'school' 
                          ? (verifiedSchool ? `🏫 ${verifiedSchool.schoolName}` : '🏫 School Connected')
                          : '🚀 Independent Student'}
                      </span>
                    </div>
                    <div style={styles.studentSummaryItem}>
                      <span style={styles.studentSummaryLabel}>Class</span>
                      <span style={styles.studentSummaryValue}>{studentDetails.grade}</span>
                    </div>
                    <div style={styles.studentSummaryItem}>
                      <span style={styles.studentSummaryLabel}>Student</span>
                      <span style={styles.studentSummaryValue}>{studentDetails.studentName || '—'}</span>
                    </div>
                    <div style={styles.studentSummaryItem}>
                      <span style={styles.studentSummaryLabel}>Login Email</span>
                      <span style={styles.studentSummaryValue}>{studentDetails.email || '—'}</span>
                    </div>
                  </div>
                </div>

                {/* DECLARATION CHECKBOX */}
                <div style={{ marginTop: '1.25rem' }}>
                  {(studentDeclarationError || fieldErrors.studentDeclaration) && (
                    <div style={styles.declarationErrorAlert} className="shake-error-alert">
                      <AlertCircle size={18} color="#dc2626" style={{ flexShrink: 0 }} />
                      <span>
                        <strong>Confirmation Required:</strong> Please accept the student declaration below before submitting.
                      </span>
                    </div>
                  )}

                  <div style={styles.declarationCheckRow}>
                    <input
                      type="checkbox"
                      id="student-declaration-chk"
                      checked={studentDeclarationConfirmed}
                      onChange={(e) => {
                        setStudentDeclarationConfirmed(e.target.checked);
                        if (e.target.checked) {
                          setStudentDeclarationError(false);
                          clearFieldError('studentDeclaration');
                        }
                      }}
                      style={{
                        ...styles.checkbox,
                        accentColor: '#ea580c',
                        ...((studentDeclarationError || fieldErrors.studentDeclaration) ? styles.checkboxError : {})
                      }}
                    />
                    <label
                      htmlFor="student-declaration-chk"
                      style={{
                        ...styles.declarationText,
                        color: (studentDeclarationError || fieldErrors.studentDeclaration) ? '#dc2626' : '#334155',
                        fontWeight: (studentDeclarationError || fieldErrors.studentDeclaration) ? 600 : 400
                      }}
                    >
                      I hereby declare that all details provided are correct and I agree to the Technik Olympiad student guidelines, testing rules, and terms of service.
                    </label>
                  </div>
                </div>
              </section>

              {/* ACTIVE MISTAKES NOTIFICATION BOX */}
              {submitAttempted && activeStudentMistakes.length > 0 && (
                <div
                  id="student-mistakes-summary"
                  style={{
                    background: '#fff5f5',
                    border: '1.5px solid #fca5a5',
                    borderLeft: '5px solid #ef4444',
                    borderRadius: '12px',
                    padding: '1.15rem 1.4rem',
                    boxShadow: '0 4px 16px rgba(239, 68, 68, 0.08)',
                    animation: 'fadeInSelect 0.2s ease-out'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '50%',
                        background: '#fee2e2',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <AlertCircle size={18} color="#dc2626" strokeWidth={2.5} />
                      </div>
                      <h4 style={{
                        margin: 0,
                        fontSize: '0.98rem',
                        fontWeight: 800,
                        color: '#991b1b',
                        fontFamily: 'var(--font-heading)'
                      }}>
                        Please resolve the following {activeStudentMistakes.length === 1 ? 'item' : 'items'} to proceed:
                      </h4>
                    </div>
                    <span style={{
                      background: '#fee2e2',
                      color: '#b91c1c',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      padding: '0.2rem 0.65rem',
                      borderRadius: '20px',
                      border: '1px solid #fca5a5'
                    }}>
                      {activeStudentMistakes.length} {activeStudentMistakes.length === 1 ? 'Mistake' : 'Mistakes'} Found
                    </span>
                  </div>

                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: activeStudentMistakes.length > 3 ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr',
                    gap: '0.5rem',
                    paddingLeft: '0.2rem'
                  }}>
                    {activeStudentMistakes.map(m => (
                      <div
                        key={m.key}
                        onClick={() => handleFocusField(m.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.55rem',
                          fontSize: '0.86rem',
                          color: '#7f1d1d',
                          cursor: m.id ? 'pointer' : 'default',
                          padding: '0.35rem 0.55rem',
                          borderRadius: '6px',
                          transition: 'background 0.15s ease'
                        }}
                        onMouseEnter={(e) => {
                          if (m.id) e.currentTarget.style.background = '#fee2e2';
                        }}
                        onMouseLeave={(e) => {
                          if (m.id) e.currentTarget.style.background = 'transparent';
                        }}
                      >
                        <span style={{ color: '#ef4444', fontWeight: 900, marginTop: '-1px' }}>•</span>
                        <span>
                          <strong style={{ color: '#991b1b' }}>{m.label}:</strong> {m.message}
                          {m.id && <span style={{ marginLeft: '0.4rem', fontSize: '0.75rem', color: '#dc2626', textDecoration: 'underline', fontWeight: 600 }}>Fix ↗</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* FOOTER ACTIONS BAR */}
              <div style={styles.actionsBar} className="register-actions-bar">
                <button
                  type="button"
                  onClick={() => setActiveCategory('school')}
                  style={styles.backBtn}
                  className="register-back-btn"
                >
                  <ArrowLeft size={16} /> Switch to School Registration
                </button>

                <button
                  type="submit"
                  style={styles.reviewSubmitBtnStudent}
                  className="register-submit-btn"
                >
                  <span>Complete Student Registration</span>
                  <ArrowRight size={18} />
                </button>
              </div>

            </form>
          </main>
        </>
      )}

      {/* STUDENT SUCCESS MODAL */}
      {showStudentModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            {isStudentProcessing ? (
              <div style={styles.modalContentCenter}>
                <Loader2 size={48} color="#ea580c" className="spin-slow" style={{ marginBottom: '1rem' }} />
                <h3 style={styles.modalTitle}>Creating Student Account...</h3>
                <p style={styles.modalDesc}>Registering your credentials on Technik Olympiad server. Please wait.</p>
              </div>
            ) : (
              <div style={styles.modalContentCenter}>
                <div style={{ ...styles.successIconCircle, background: '#ea580c' }}>
                  <CheckCircle size={40} color="#ffffff" />
                </div>
                <h3 style={styles.modalTitle}>Student Account Created Successfully!</h3>
                <p style={styles.modalDesc}>
                  Welcome <strong>{registeredStudentData?.studentName || studentDetails.studentName}</strong>! Your account is active and ready.
                </p>

                <div style={styles.studentSuccessBadgeBox}>
                  <div style={styles.studentSuccessBadgeRow}>
                    <span style={styles.studentSuccessBadgeLabel}>Mode:</span>
                    <span style={styles.studentSuccessBadgeVal}>
                      {studentMode === 'school'
                        ? `🏫 Connected: ${registeredStudentData?.schoolName || verifiedSchool?.schoolName || 'School'}`
                        : '🚀 Independent Student'}
                    </span>
                  </div>
                  <div style={styles.studentSuccessBadgeRow}>
                    <span style={styles.studentSuccessBadgeLabel}>Class:</span>
                    <span style={styles.studentSuccessBadgeVal}>{studentDetails.grade}</span>
                  </div>
                  <div style={styles.studentSuccessBadgeRow}>
                    <span style={styles.studentSuccessBadgeLabel}>Login Email:</span>
                    <span style={styles.studentSuccessBadgeVal}>{studentDetails.email}</span>
                  </div>
                  {registeredStudentData?.rollNo && (
                    <div style={styles.studentSuccessBadgeRow}>
                      <span style={styles.studentSuccessBadgeLabel}>Assigned ID / Roll:</span>
                      <span style={{ ...styles.studentSuccessBadgeVal, color: '#ea580c', fontWeight: 800 }}>
                        {registeredStudentData.rollNo}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowStudentModal(false);
                    navigate('/login', { state: { role: 'student', registered: true } });
                  }}
                  style={{
                    ...styles.modalActionBtn,
                    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)'
                  }}
                >
                  Proceed to Student Login <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONFIRMATION / SUCCESS MODAL */}
      {showModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            {isProcessing ? (
              <div style={styles.modalContentCenter}>
                <Loader2 size={48} color="#0284c7" className="spin-slow" style={{ marginBottom: '1rem' }} />
                <h3 style={styles.modalTitle}>Submitting Registration...</h3>
                <p style={styles.modalDesc}>Connecting to Technik Olympiad server. Please wait.</p>
              </div>
            ) : (
              <div style={styles.modalContentCenter}>
                <div style={styles.successIconCircle}>
                  <CheckCircle size={40} color="#ffffff" />
                </div>
                <h3 style={styles.modalTitle}>Registration Submitted Successfully!</h3>
                <p style={styles.modalDesc}>
                  An activation link has been sent to <strong>{schoolDetails.email}</strong>. Please check your inbox to activate your account.
                </p>
                <button onClick={handleFinishModal} style={styles.modalActionBtn}>
                  Continue <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ERROR POPUP MODAL */}
      {errorMessage && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.modalContentCenter}>
              <div style={styles.errorIconCircle}>
                <AlertCircle size={40} color="#ffffff" />
              </div>
              <h3 style={styles.modalTitle}>Registration Failed</h3>
              <p style={styles.modalDesc}>{errorMessage}</p>
              <button onClick={() => setErrorMessage('')} style={styles.modalActionBtn}>
                Close &amp; Try Again
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

const styles = {
  pageContainer: {
    background: '#f8fafc',
    minHeight: '100vh',
    paddingBottom: '5rem',
    boxSizing: 'border-box',
  },

  /* Top Bar Section */
  topBarSection: {
    background: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    padding: '1.25rem 0',
    display: 'flex',
    justifyContent: 'center',
    boxSizing: 'border-box',
  },
  levelSwitcherContainer: {
    display: 'inline-flex',
    background: '#f1f5f9',
    padding: '0.35rem',
    borderRadius: '16px',
    border: '1px solid #cbd5e1',
    gap: '0.5rem',
  },
  levelTab: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    padding: '0.65rem 1.4rem',
    borderRadius: '12px',
    border: 'none',
    background: 'transparent',
    color: '#64748b',
    fontFamily: 'var(--font-heading)',
    fontWeight: 600,
    fontSize: '0.9rem',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  levelTabActiveSchool: {
    background: '#041026',
    color: '#ffffff',
    boxShadow: '0 4px 14px rgba(4, 16, 38, 0.25)',
  },
  levelTabActiveStudent: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    boxShadow: '0 4px 14px rgba(249, 115, 22, 0.3)',
  },
  activeDotSchool: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    background: '#38bdf8',
  },
  comingSoonPill: {
    fontSize: '0.65rem',
    fontWeight: 800,
    textTransform: 'uppercase',
    background: '#fef3c7',
    color: '#b45309',
    padding: '0.15rem 0.45rem',
    borderRadius: '20px',
    letterSpacing: '0.04em',
    marginLeft: '0.2rem',
  },

  /* Step Indicator Bar */
  stepBarWrapper: {
    background: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    padding: '1.25rem 1.5rem',
    boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
    boxSizing: 'border-box',
  },
  stepBarContainer: {
    maxWidth: '960px',
    margin: '0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
  },
  stepItemActive: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flex: 1,
    transition: 'all 0.3s ease',
  },
  stepItemComplete: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flex: 1,
    transition: 'all 0.3s ease',
  },
  stepItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flex: 1,
    opacity: 0.6,
    transition: 'all 0.3s ease',
  },
  stepNumberActive: {
    width: '38px',
    height: '38px',
    borderRadius: '50%',
    background: '#041026',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '1rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 10px rgba(4, 16, 38, 0.25)',
    flexShrink: 0,
    transition: 'all 0.3s ease',
  },
  stepNumberCompleted: {
    width: '38px',
    height: '38px',
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '1rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 14px rgba(22, 163, 74, 0.35)',
    flexShrink: 0,
    transition: 'all 0.3s ease',
  },
  stepNumber: {
    width: '38px',
    height: '38px',
    borderRadius: '50%',
    background: '#94a3b8',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '1rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    transition: 'all 0.3s ease',
  },
  stepTextGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  stepTitleActive: {
    fontSize: '0.92rem',
    fontWeight: 700,
    color: '#0f172a',
    fontFamily: 'var(--font-heading)',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  stepTitleComplete: {
    fontSize: '0.92rem',
    fontWeight: 700,
    color: '#15803d',
    fontFamily: 'var(--font-heading)',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  stepTitle: {
    fontSize: '0.92rem',
    fontWeight: 600,
    color: '#475569',
    fontFamily: 'var(--font-heading)',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  stepCompletedPill: {
    fontSize: '0.62rem',
    fontWeight: 800,
    textTransform: 'uppercase',
    background: '#dcfce7',
    color: '#15803d',
    padding: '0.12rem 0.45rem',
    borderRadius: '12px',
    letterSpacing: '0.04em',
    display: 'inline-flex',
    alignItems: 'center',
  },
  stepSub: {
    fontSize: '0.75rem',
    color: '#64748b',
  },
  stepDivider: {
    width: '1px',
    height: '30px',
    background: '#cbd5e1',
    transition: 'all 0.3s ease',
  },
  stepDividerActive: {
    background: 'linear-gradient(180deg, #16a34a 0%, #22c55e 100%)',
    boxShadow: '0 0 8px rgba(22, 163, 74, 0.4)',
    width: '2px',
  },

  /* Form Container */
  formMainContainer: {
    maxWidth: '1000px',
    margin: '2rem auto 0 auto',
    padding: '0 1.5rem',
    boxSizing: 'border-box',
  },
  formStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.75rem',
  },
  cardBox: {
    background: '#ffffff',
    borderRadius: '12px',
    border: '1px solid #e2e8f0',
    padding: '2rem',
    boxShadow: '0 4px 15px rgba(0,0,0,0.02)',
    transition: 'all 0.3s ease',
    boxSizing: 'border-box',
  },
  cardBoxError: {
    border: '2px solid #ef4444',
    boxShadow: '0 0 20px rgba(239, 68, 68, 0.18)',
    background: '#fff8f8',
  },
  cardSectionHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    marginBottom: '1.5rem',
    paddingBottom: '0.85rem',
    borderBottom: '1px solid #f1f5f9',
  },
  sectionIconSquare: {
    width: '44px',
    height: '44px',
    minWidth: '44px',
    minHeight: '44px',
    borderRadius: '10px',
    background: '#e0f2fe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardTitle: {
    fontSize: '1.25rem',
    fontWeight: 800,
    color: '#0b1d3a',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.15rem',
  },
  cardSub: {
    fontSize: '0.82rem',
    color: '#64748b',
  },

  /* Form Grids */
  formGrid3: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '1.25rem',
  },
  formGrid2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '1.25rem',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.45rem',
    width: '100%',
    boxSizing: 'border-box',
  },
  label: {
    fontSize: '0.84rem',
    fontWeight: 700,
    color: '#1e293b',
    fontFamily: 'var(--font-heading)',
  },
  req: {
    color: '#ef4444',
  },
  input: {
    width: '100%',
    height: '42px',
    padding: '0.65rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.88rem',
    color: '#0f172a',
    outline: 'none',
    background: '#ffffff',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
    transition: 'all 0.2s ease',
  },
  inputError: {
    borderColor: '#ef4444 !important',
    background: '#fff8f8 !important',
    boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.15)',
  },
  fieldError: {
    color: '#dc2626',
    fontSize: '0.78rem',
    fontWeight: 600,
    marginTop: '0.15rem',
    display: 'block',
  },
  passwordInputWrapper: {
    position: 'relative',
    width: '100%',
  },
  passwordInput: {
    width: '100%',
    height: '42px',
    padding: '0.65rem 2.5rem 0.65rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.88rem',
    color: '#0f172a',
    outline: 'none',
    background: '#ffffff',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
    transition: 'all 0.2s ease',
  },
  passwordToggleBtn: {
    position: 'absolute',
    top: '50%',
    right: '0.6rem',
    transform: 'translateY(-50%)',
    background: 'transparent',
    border: 'none',
    padding: '0.2rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#64748b',
    cursor: 'pointer',
  },
  select: {
    width: '100%',
    height: '42px',
    padding: '0.65rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.88rem',
    color: '#0f172a',
    outline: 'none',
    background: '#ffffff',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
    transition: 'all 0.2s ease',
  },

  /* Declaration Section */
  declarationErrorAlert: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
    background: '#fef2f2',
    border: '1px solid #fca5a5',
    color: '#991b1b',
    padding: '0.85rem 1rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    lineHeight: '1.45',
    marginBottom: '1rem',
    fontFamily: 'var(--font-heading)',
  },
  declarationCheckRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
    padding: '0.85rem 1rem',
    background: '#f8fafc',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
  },
  checkbox: {
    width: '20px',
    height: '20px',
    minWidth: '20px',
    minHeight: '20px',
    accentColor: '#041026',
    cursor: 'pointer',
    flexShrink: 0,
  },
  checkboxError: {
    outline: '3px solid #ef4444',
    outlineOffset: '2px',
    borderRadius: '3px',
  },
  declarationText: {
    fontSize: '0.88rem',
    color: '#334155',
    lineHeight: '1.5',
    cursor: 'pointer',
  },

  /* Actions Bar */
  actionsBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '1rem',
  },
  backBtn: {
    background: '#ffffff',
    border: '1px solid #cbd5e1',
    padding: '0.75rem 1.75rem',
    borderRadius: '8px',
    color: '#0f172a',
    fontWeight: 700,
    fontSize: '0.9rem',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  reviewSubmitBtn: {
    background: '#041026',
    border: 'none',
    padding: '0.85rem 2.25rem',
    borderRadius: '8px',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '0.95rem',
    fontFamily: 'var(--font-heading)',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.65rem',
    boxShadow: '0 6px 20px rgba(4, 16, 38, 0.25)',
  },
  reviewSubmitBtnDisabled: {
    background: '#fee2e2',
    border: '1.5px solid #f87171',
    color: '#b91c1c',
    boxShadow: '0 4px 14px rgba(239, 68, 68, 0.18)',
    cursor: 'not-allowed',
    opacity: 0.95,
  },
  cardBoxError: {
    borderColor: '#fca5a5',
    boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.1)',
  },

  /* Modal */
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.75)',
    backdropFilter: 'blur(6px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    padding: '1.5rem',
  },
  modalCard: {
    background: '#ffffff',
    borderRadius: '20px',
    padding: '3rem 2.5rem',
    maxWidth: '480px',
    width: '100%',
    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)',
  },
  modalContentCenter: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
  },
  successIconCircle: {
    width: '64px',
    height: '64px',
    borderRadius: '50%',
    background: '#10b981',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '1.25rem',
    boxShadow: '0 0 20px rgba(16, 185, 129, 0.4)',
  },
  errorIconCircle: {
    width: '64px',
    height: '64px',
    borderRadius: '50%',
    background: '#ef4444',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '1.25rem',
    boxShadow: '0 0 20px rgba(239, 68, 68, 0.4)',
  },
  modalTitle: {
    fontSize: '1.35rem',
    fontWeight: 800,
    color: '#0f172a',
    marginBottom: '0.5rem',
    fontFamily: 'var(--font-heading)',
  },
  modalDesc: {
    fontSize: '0.9rem',
    color: '#475569',
    lineHeight: '1.5',
    marginBottom: '2rem',
  },
  modalActionBtn: {
    width: '100%',
    padding: '0.85rem',
    borderRadius: '10px',
    background: '#041026',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '0.9rem',
    fontFamily: 'var(--font-heading)',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  },

  /* Student Step Bar */
  stepNumberActiveStudent: {
    width: '38px',
    height: '38px',
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '1rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 10px rgba(234, 88, 12, 0.3)',
    flexShrink: 0,
    transition: 'all 0.3s ease',
  },
  stepTitleActiveStudent: {
    fontWeight: 700,
    color: '#c2410c',
    fontSize: '0.92rem',
    fontFamily: 'var(--font-heading)',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  stepDividerActiveStudent: {
    background: 'linear-gradient(180deg, #f97316 0%, #ea580c 100%)',
    boxShadow: '0 0 8px rgba(234, 88, 12, 0.35)',
    width: '2px',
  },
  activeDotStudent: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    background: '#ffffff',
  },
  cardHeaderIconBoxStudent: {
    width: '46px',
    height: '46px',
    borderRadius: '12px',
    background: '#fff7ed',
    border: '1px solid #ffedd5',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  /* Mode Selection Cards */
  modeCardsSection: {
    marginTop: '0.75rem',
  },
  modeCardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '1.25rem',
    marginTop: '0.65rem',
  },
  modeCard: {
    border: '2px solid #e2e8f0',
    borderRadius: '16px',
    padding: '1.4rem 1.25rem',
    cursor: 'pointer',
    background: '#ffffff',
    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
  },
  modeCardActiveSchool: {
    borderColor: '#0284c7',
    background: '#f0f9ff',
    boxShadow: '0 8px 24px rgba(2, 132, 199, 0.12)',
  },
  modeCardActiveIndependent: {
    borderColor: '#ea580c',
    background: '#fff7ed',
    boxShadow: '0 8px 24px rgba(234, 88, 12, 0.12)',
  },
  modeCardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  modeRadio: {
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    border: '2px solid #cbd5e1',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#ffffff',
  },
  modeRadioActiveSchool: {
    borderColor: '#0284c7',
  },
  modeRadioActiveIndependent: {
    borderColor: '#ea580c',
  },
  modeRadioDotSchool: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    background: '#0284c7',
  },
  modeRadioDotIndependent: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    background: '#ea580c',
  },
  modeBadgeSchool: {
    fontSize: '0.72rem',
    fontWeight: 800,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    padding: '0.2rem 0.6rem',
    borderRadius: '20px',
    background: '#e0f2fe',
    color: '#0369a1',
  },
  modeBadgeIndependent: {
    fontSize: '0.72rem',
    fontWeight: 800,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    padding: '0.2rem 0.6rem',
    borderRadius: '20px',
    background: '#ffedd5',
    color: '#c2410c',
  },
  modeIconWrapperSchool: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
    background: '#e0f2fe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '0.75rem',
  },
  modeIconWrapperIndependent: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
    background: '#ffedd5',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '0.75rem',
  },
  modeCardHeading: {
    fontSize: '1.05rem',
    fontWeight: 800,
    color: '#0f172a',
    margin: '0 0 0.35rem 0',
  },
  modeCardText: {
    fontSize: '0.84rem',
    color: '#64748b',
    lineHeight: '1.45',
    margin: '0 0 1rem 0',
    flex: 1,
  },
  modePerksBox: {
    borderTop: '1px solid rgba(226, 232, 240, 0.8)',
    paddingTop: '0.75rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem',
  },
  modePerkItem: {
    fontSize: '0.78rem',
    fontWeight: 600,
    color: '#334155',
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
  },

  /* School Verification Elements */
  schoolCodeVerifyBox: {
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    padding: '1.25rem',
  },
  verifyInputRow: {
    display: 'flex',
    gap: '0.75rem',
    alignItems: 'center',
  },
  verifyBtn: {
    background: '#0284c7',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    height: '42px',
    padding: '0 1.25rem',
    fontWeight: 700,
    fontSize: '0.88rem',
    fontFamily: 'var(--font-heading)',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    flexShrink: 0,
    transition: 'all 0.2s ease',
  },
  verifyErrorCard: {
    marginTop: '0.75rem',
    background: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '10px',
    padding: '0.75rem 1rem',
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.65rem',
  },
  switchModeInlineBtn: {
    background: 'none',
    border: 'none',
    color: '#b91c1c',
    fontWeight: 800,
    textDecoration: 'underline',
    cursor: 'pointer',
    padding: 0,
    marginLeft: '0.35rem',
  },
  verifiedSchoolCard: {
    marginTop: '1rem',
    background: '#f0fdf4',
    border: '1.5px solid #86efac',
    borderRadius: '12px',
    padding: '1rem 1.15rem',
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.85rem',
  },
  verifiedSchoolIconCircle: {
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    background: '#dcfce7',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  verifiedSchoolBadgeRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.75rem',
    flexWrap: 'wrap',
    marginBottom: '0.25rem',
  },
  verifiedSchoolBadge: {
    fontSize: '0.72rem',
    fontWeight: 800,
    color: '#15803d',
    letterSpacing: '0.04em',
  },
  verifiedSchoolCodeText: {
    fontSize: '0.78rem',
    fontWeight: 700,
    color: '#166534',
    background: '#dcfce7',
    padding: '0.15rem 0.5rem',
    borderRadius: '6px',
  },
  verifiedSchoolName: {
    fontSize: '1rem',
    fontWeight: 800,
    color: '#14532d',
    margin: '0 0 0.25rem 0',
  },
  verifiedSchoolMetaText: {
    fontSize: '0.82rem',
    color: '#166534',
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
    flexWrap: 'wrap',
  },

  /* Independent Mode Banner */
  independentBannerBox: {
    background: '#fff7ed',
    border: '1px solid #fed7aa',
    borderRadius: '12px',
    padding: '1rem 1.25rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
  },
  independentBannerIcon: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    background: '#ffedd5',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  independentBannerTitle: {
    fontSize: '0.92rem',
    fontWeight: 800,
    color: '#9a3412',
    marginBottom: '0.15rem',
  },
  independentBannerDesc: {
    fontSize: '0.82rem',
    color: '#c2410c',
    margin: 0,
    lineHeight: '1.4',
  },

  /* Gender Selector Buttons */
  genderRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '0.5rem',
  },
  genderBtn: {
    background: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    height: '42px',
    padding: '0 0.65rem',
    fontSize: '0.88rem',
    fontWeight: 600,
    color: '#475569',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  genderBtnActive: {
    background: '#fff7ed',
    borderColor: '#ea580c',
    color: '#c2410c',
    fontWeight: 800,
    boxShadow: '0 2px 8px rgba(234, 88, 12, 0.15)',
  },

  /* Student Summary Preview Card */
  studentSummaryCard: {
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '1.15rem 1.25rem',
    marginTop: '1.25rem',
  },
  studentSummaryTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.9rem',
    fontWeight: 800,
    color: '#0b1d3a',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.85rem',
    paddingBottom: '0.6rem',
    borderBottom: '1px solid #e2e8f0',
  },
  studentSummaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '0.85rem',
  },
  studentSummaryItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.2rem',
  },
  studentSummaryLabel: {
    fontSize: '0.75rem',
    color: '#64748b',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.03em',
  },
  studentSummaryValue: {
    fontSize: '0.9rem',
    color: '#1e293b',
    fontWeight: 700,
  },

  /* Student Success Modal */
  studentSuccessBadgeBox: {
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '1rem',
    margin: '1.25rem 0',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.6rem',
    textAlign: 'left',
  },
  studentSuccessBadgeRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '0.88rem',
  },
  studentSuccessBadgeLabel: {
    color: '#64748b',
    fontWeight: 600,
  },
  studentSuccessBadgeVal: {
    color: '#0f172a',
    fontWeight: 700,
  },
  reviewSubmitBtnStudent: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '0.85rem 2.25rem',
    fontSize: '0.95rem',
    fontWeight: 800,
    fontFamily: 'var(--font-heading)',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.65rem',
    boxShadow: '0 6px 20px rgba(234, 88, 12, 0.3)',
    transition: 'all 0.2s ease',
  }
};

// Add CSS keyframe animation for shake-error-alert and responsive form grid
if (typeof document !== 'undefined') {
  let styleSheet = document.getElementById('register-error-styles');
  if (!styleSheet) {
    styleSheet = document.createElement("style");
    styleSheet.id = 'register-error-styles';
    document.head.appendChild(styleSheet);
  }
  styleSheet.innerText = `
    @keyframes errorShake {
      0%, 100% { transform: translateX(0); }
      20%, 60% { transform: translateX(-6px); }
      40%, 80% { transform: translateX(6px); }
    }
    .shake-error-alert {
      animation: errorShake 0.45s ease-in-out;
    }
    @keyframes stepCheckPop {
      0% { transform: scale(0.5) rotate(-20deg); opacity: 0; }
      50% { transform: scale(1.25) rotate(6deg); opacity: 1; }
      75% { transform: scale(0.95) rotate(-2deg); }
      100% { transform: scale(1) rotate(0deg); opacity: 1; }
    }
    .step-check-anim {
      animation: stepCheckPop 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
    }
    @media (min-width: 1024px) {
      .register-form-grid {
        grid-template-columns: repeat(3, 1fr) !important;
        gap: 1.25rem !important;
      }
    }
    @media (min-width: 641px) and (max-width: 1023px) {
      .register-form-grid {
        grid-template-columns: repeat(2, 1fr) !important;
        gap: 1.1rem !important;
      }
      .register-col-span-2 {
        grid-column: 1 / -1 !important;
      }
    }
    @media (max-width: 640px) {
      .register-main-container {
        padding: 0 0.85rem !important;
        margin-top: 1.25rem !important;
      }
      .register-card-box {
        padding: 1.25rem 1rem !important;
        border-radius: 10px !important;
      }
      .register-card-header {
        flex-wrap: wrap !important;
        gap: 0.75rem !important;
        margin-bottom: 1.15rem !important;
      }
      .register-form-grid,
      div[style*="gridTemplateColumns"] {
        grid-template-columns: 1fr !important;
        gap: 1rem !important;
      }
      .register-col-span-2,
      .register-col-span-all,
      div[style*="gridColumn: span 2"],
      div[style*="grid-column: span 2"] {
        grid-column: 1 / -1 !important;
      }
      .register-step-sub {
        display: none !important;
      }
      .register-step-divider {
        height: 20px !important;
      }
      .register-step-container {
        gap: 0.5rem !important;
        justify-content: space-around !important;
      }
      .register-actions-bar {
        flex-direction: column-reverse !important;
        gap: 0.75rem !important;
      }
      .register-back-btn,
      .register-submit-btn {
        width: 100% !important;
        justify-content: center !important;
      }
    }
  `;
}
