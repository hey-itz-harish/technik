import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  PlusCircle,
  Clock,
  Calendar,
  Users,
  Search,
  Filter,
  Monitor,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Edit3,
  Trash2,
  Upload,
  Download,
  Copy,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Play,
  RotateCcw,
  Sparkles,
  HelpCircle,
  FileText,
  X,
  Check,
  Award,
  ChevronRight,
  Eye,
  FileSpreadsheet,
  Compass
} from 'lucide-react';
import {
  getAdminOlympiadTestsApi,
  createOlympiadTestApi,
  getOlympiadTestByIdApi,
  updateOlympiadTestApi,
  deleteOlympiadTestApi,
  uploadOlympiadQuestionsApi,
  getOlympiadTestStudentsApi,
  allocateOlympiadStudentsApi,
  editStudentTimeApi,
  resumeStudentTestApi,
  resetStudentTestApi,
  uploadCertTemplateApi,
  issueCertificateApi,
  getOlympiadQuestionRemindersApi,
  batchEvaluateOlympiadSubmissionsApi,
  generateCertificatesForTestApi
} from '../services/api';

/**
 * ============================================================================
 * Function      : OlympiadTestManager
 * Module / Part : Component (Admin Olympiad Test & Proctoring Manager)
 * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
 * Description   : Manages the full Olympiad examination lifecycle for admins,
 *                 including test creation/editing, MCQ bank management, student
 *                 allocation, live screen proctoring, time adjustments, resume/reset
 *                 controls, batch evaluation, certificates, and skill sheets.
 * Parameters    : {Array} [registeredStudents=[]] - Pre-registered student records;
 *                 {Function} [onShowToast] - Parent toast notification callback.
 * Returns       : {JSX.Element} Complete test list, detail roster, and modal UIs.
 * Conditions    :
 *   - Condition 1: Switches between `tests-list` and `test-detail` views via `currentView`.
 *   - Condition 2: Polls `loadTestStudents` every 3500ms while viewing `test-detail`.
 *   - Condition 3: Filters `testsList` and `allocatedStudents` by search and status.
 * Side Effects  : Fetches tests, reminders, questions, and student sessions via API;
 *                 writes skill sheet snapshots to `localStorage`; manages intervals.
 * ============================================================================
 */
export default function OlympiadTestManager({ registeredStudents = [], onShowToast }) {
  // Main view inside the Olympiad Test tab: 'tests-list' | 'test-detail' | 'student-proctor'
  const [currentView, setCurrentView] = useState('tests-list');
  const [selectedTest, setSelectedTest] = useState(null);

  // Tests List State
  const [testsList, setTestsList] = useState([]);
  const [testsLoading, setTestsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState('All');

  // Modals State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isEditingTest, setIsEditingTest] = useState(false);
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [showEditTimeModal, setShowEditTimeModal] = useState(false);
  const [showProctorLogsModal, setShowProctorLogsModal] = useState(false);
  const [showScreenModal, setShowScreenModal] = useState(false);
  const [screenModalStudent, setScreenModalStudent] = useState(null);
  const [rosterViewMode, setRosterViewMode] = useState('table'); // 'table' | 'live-grid'
  const [actionStudent, setActionStudent] = useState(null);

  // Certificate & Result Management State
  const [showCertModal, setShowCertModal] = useState(false);
  const [certTemplatePreview, setCertTemplatePreview] = useState('');
  const [isSavingCertTemplate, setIsSavingCertTemplate] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const [resultModalStudent, setResultModalStudent] = useState(null);
  const [isIssuingCert, setIsIssuingCert] = useState(false);
  const [isBatchEvaluating, setIsBatchEvaluating] = useState(false);
  const [isGeneratingCerts, setIsGeneratingCerts] = useState(false);
  const [reminders, setReminders] = useState([]);

  // Form State: Create/Edit Test
  const [testForm, setTestForm] = useState({
    id: '',
    title: '',
    track: 'Robotics Olympiad',
    classCategory: 'Grade 3 to 5 (Jr Level)',
    registrationStartDate: new Date().toISOString().split('T')[0],
    registrationEndDate: new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0],
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    startTime: '09:00',
    endTime: '18:00',
    durationMinutes: 60,
    totalMarks: 100,
    passingMarks: 40,
    instructions: '1. Entire screen sharing is mandatory.\n2. Do not switch tabs or exit fullscreen.\n3. Each question carries 4 marks.',
    isActive: true
  });

  // Questions State for Current Test
  const [questionsList, setQuestionsList] = useState([]);
  const [questionInputMode, setQuestionInputMode] = useState('single'); // 'single' | 'bulk'
  const [singleQ, setSingleQ] = useState({
    questionText: '',
    imageUrl: '',
    options: ['', '', '', ''],
    correctOption: 0,
    marks: 4,
    explanation: ''
  });
  const [bulkText, setBulkText] = useState('');
  const [bulkError, setBulkError] = useState('');

  // Allocated Students State
  const [allocatedStudents, setAllocatedStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Allocation Form State
  const [allocationMode, setAllocationMode] = useState('import'); // 'import' | 'manual'
  const [selectedRegStudents, setSelectedRegStudents] = useState([]);
  const [manualStudent, setManualStudent] = useState({
    studentName: '',
    studentEmail: '',
    studentPhone: '',
    schoolName: '',
    grade: 'Grade 4',
    scheduledDate: new Date().toISOString().split('T')[0],
    allocatedDuration: 60
  });

  // Edit Time Form State
  const [timeEditForm, setTimeEditForm] = useState({
    additionalMinutes: 15,
    exactMinutes: '',
    adminNotes: 'Allocated extra time due to candidate network disruption'
  });

  // Load Tests & Reminders on Mount
  useEffect(() => {
    loadTests();
    loadReminders();
  }, []);

  /**
   * ============================================================================
   * Function      : loadReminders
   * Module / Part : Inner Async Helper (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Fetches upcoming Olympiad tests that still lack uploaded
   *                 questions so administrators see an action-required reminder.
   * Parameters    : None (reads no props; updates local `reminders` state).
   * Returns       : {Promise<void>} Resolves after updating `reminders` if valid.
   * Conditions    :
   *   - Condition 1: Verifies `res` is truthy and `Array.isArray(res.reminders)`.
   *   - Condition 2: Silently catches network or API failures without blocking UI.
   *   - Condition 3: Invoked automatically once on component mount via `useEffect`.
   * Side Effects  : Calls `getOlympiadQuestionRemindersApi` and updates `reminders`.
   * ============================================================================
   */
  const loadReminders = async () => {
    try {
      const res = await getOlympiadQuestionRemindersApi();
      if (res && Array.isArray(res.reminders)) {
        setReminders(res.reminders);
      }
    } catch (e) {
      // ignore
    }
  };

  /**
   * ============================================================================
   * Function      : handleBatchEvaluate
   * Module / Part : Inner Event Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Triggers batch evaluation (100 submissions per batch) for the
   *                 currently selected Olympiad test and refreshes student scores.
   * Parameters    : None (reads `selectedTest?.id` from component state).
   * Returns       : {Promise<void>} Updates `allocatedStudents` and shows toast.
   * Conditions    :
   *   - Condition 1: Returns early if `selectedTest?.id` is missing or falsy.
   *   - Condition 2: Refreshes `allocatedStudents` only if `updatedStudents?.students` exists.
   *   - Condition 3: Catches errors to display error toast and resets `isBatchEvaluating`.
   * Side Effects  : Calls `batchEvaluateOlympiadSubmissionsApi` and `getOlympiadTestStudentsApi`;
   *                 toggles `isBatchEvaluating` loading flag.
   * ============================================================================
   */
  const handleBatchEvaluate = async () => {
    if (!selectedTest?.id) return;
    setIsBatchEvaluating(true);
    try {
      const res = await batchEvaluateOlympiadSubmissionsApi(selectedTest.id, { batchSize: 100 });
      showToast('success', 'Batch Evaluation Complete', `Evaluated ${res.evaluatedCount || 0} submissions (Batch size: 100). Remaining pending: ${res.pendingCount || 0}. Average score: ${res.averageScore || 0}%.`);
      const updatedStudents = await getOlympiadTestStudentsApi(selectedTest.id);
      if (updatedStudents?.students) {
        setAllocatedStudents(updatedStudents.students);
      }
    } catch (err) {
      showToast('error', 'Batch Evaluation Error', err.message || 'Failed to evaluate submissions');
    } finally {
      setIsBatchEvaluating(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleGenerateCertificates
   * Module / Part : Inner Event Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Generates official certificates for all evaluated candidates
   *                 of the selected test using its configured certificate template.
   * Parameters    : None (reads `selectedTest?.id` from component state).
   * Returns       : {Promise<void>} Updates `allocatedStudents` and shows toast.
   * Conditions    :
   *   - Condition 1: Aborts immediately if `selectedTest?.id` is undefined.
   *   - Condition 2: Updates student roster when `updatedStudents?.students` returns.
   *   - Condition 3: Catches API failures, alerts admin, and clears `isGeneratingCerts`.
   * Side Effects  : Calls `generateCertificatesForTestApi` and `getOlympiadTestStudentsApi`;
   *                 toggles `isGeneratingCerts` state.
   * ============================================================================
   */
  const handleGenerateCertificates = async () => {
    if (!selectedTest?.id) return;
    setIsGeneratingCerts(true);
    try {
      const res = await generateCertificatesForTestApi(selectedTest.id);
      showToast('success', 'Certificates Generated', `Generated official certificates for ${res.generatedCount || 0} evaluated candidates from template. Available in student and school portals.`);
      const updatedStudents = await getOlympiadTestStudentsApi(selectedTest.id);
      if (updatedStudents?.students) {
        setAllocatedStudents(updatedStudents.students);
      }
    } catch (err) {
      showToast('error', 'Certificate Generation Error', err.message || 'Failed to generate certificates');
    } finally {
      setIsGeneratingCerts(false);
    }
  };

  /**
   * ============================================================================
   * Function      : showToast
   * Module / Part : Inner Notification Helper (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Dispatches feedback notifications to the parent toast handler,
   *                 falling back to a native browser alert when no callback exists.
   * Parameters    : {string} type - Severity ('success'|'error'|'info');
   *                 {string} title - Notification heading; {string} msg - Body text.
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Uses `onShowToast(type, title, msg)` when prop is provided.
   *   - Condition 2: Falls back to `window.alert` when `onShowToast` is omitted.
   *   - Condition 3: Preserves title and message formatting across both paths.
   * Side Effects  : Triggers parent toast UI update or blocks with `alert(...)`.
   * ============================================================================
   */
  const showToast = (type, title, msg) => {
    if (onShowToast) {
      onShowToast(type, title, msg);
    } else {
      alert(`${title}: ${msg}`);
    }
  };

  // Fetch Tests from API with fallback
  /**
   * ============================================================================
   * Function      : loadTests
   * Module / Part : Inner Async Data Loader (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Loads all Olympiad tests from the backend API and populates
   *                 `testsList`, seeding a default 2026 Robotics test when empty.
   * Parameters    : None (uses and updates `testsList` and `testsLoading` state).
   * Returns       : {Promise<void>} Resolves once `testsList` and loading state settle.
   * Conditions    :
   *   - Condition 1: Uses `res.tests` when API returns a non-empty array.
   *   - Condition 2: Seeds default `TEST-ROBO-2026` test if API returns empty list.
   *   - Condition 3: On error, seeds fallback test only if `testsList.length === 0`.
   * Side Effects  : Calls `getAdminOlympiadTestsApi` and updates `testsLoading`/`testsList`.
   * ============================================================================
   */
  const loadTests = async () => {
    setTestsLoading(true);
    try {
      const res = await getAdminOlympiadTestsApi();
      if (res?.tests && res.tests.length > 0) {
        setTestsList(res.tests);
      } else {
        // Default initial test if none exist
        const initialTest = {
          id: 'TEST-ROBO-2026',
          title: 'National Robotics Olympiad 2026 - Phase 1',
          track: 'Robotics Olympiad',
          classCategory: 'Grade 3 to 5 (Jr Level)',
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
          startTime: '09:00',
          endTime: '18:00',
          durationMinutes: 60,
          totalMarks: 100,
          passingMarks: 40,
          instructions: 'Screen sharing mandatory. Anti-cheating proctoring active.',
          isActive: true,
          totalQuestions: 5,
          totalAllocated: 2
        };
        setTestsList([initialTest]);
      }
    } catch (err) {
      // Fallback local state
      if (testsList.length === 0) {
        setTestsList([
          {
            id: 'TEST-ROBO-2026',
            title: 'National Robotics Olympiad 2026 - Phase 1',
            track: 'Robotics Olympiad',
            classCategory: 'Grade 3 to 5 (Jr Level)',
            startDate: new Date().toISOString().split('T')[0],
            endDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
            startTime: '09:00',
            endTime: '18:00',
            durationMinutes: 60,
            totalMarks: 100,
            passingMarks: 40,
            instructions: 'Screen sharing mandatory. Anti-cheating proctoring active.',
            isActive: true,
            totalQuestions: 5,
            totalAllocated: 2
          }
        ]);
      }
    } finally {
      setTestsLoading(false);
    }
  };

  // Open Test Detail & fetch students
  /**
   * ============================================================================
   * Function      : handleSelectTest
   * Module / Part : Inner Navigation Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Selects an Olympiad test, switches to the `test-detail` view,
   *                 and loads its question bank and allocated candidate roster.
   * Parameters    : {Object} test - Selected Olympiad test configuration object.
   * Returns       : {Promise<void>} Completes after questions and students load.
   * Conditions    :
   *   - Condition 1: Sets `selectedTest` and transitions `currentView` to `test-detail`.
   *   - Condition 2: Awaits `loadTestQuestions(test.id)` before loading students.
   *   - Condition 3: Awaits `loadTestStudents(test.id)` to populate proctoring table.
   * Side Effects  : Triggers `getOlympiadTestByIdApi` and `getOlympiadTestStudentsApi`.
   * ============================================================================
   */
  const handleSelectTest = async (test) => {
    setSelectedTest(test);
    setCurrentView('test-detail');
    await loadTestQuestions(test.id);
    await loadTestStudents(test.id);
  };

  // Fetch Questions for a Test
  /**
   * ============================================================================
   * Function      : loadTestQuestions
   * Module / Part : Inner Async Data Loader (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Retrieves MCQ questions for a given test ID and falls back to
   *                 built-in sample robotics questions if none exist or on error.
   * Parameters    : {string} testId - Unique identifier of the selected test.
   * Returns       : {Promise<void>} Updates `questionsList` state.
   * Conditions    :
   *   - Condition 1: Uses `res.test.questions` when present in API response.
   *   - Condition 2: Falls back to `getDefaultSampleQuestions()` if questions missing.
   *   - Condition 3: Catches API errors and sets `getDefaultSampleQuestions()`.
   * Side Effects  : Calls `getOlympiadTestByIdApi` and mutates `questionsList`.
   * ============================================================================
   */
  const loadTestQuestions = async (testId) => {
    try {
      const res = await getOlympiadTestByIdApi(testId);
      if (res?.test?.questions) {
        setQuestionsList(res.test.questions);
      } else {
        setQuestionsList(getDefaultSampleQuestions());
      }
    } catch (err) {
      setQuestionsList(getDefaultSampleQuestions());
    }
  };

  // Fetch Allocated Students for a Test
  /**
   * ============================================================================
   * Function      : loadTestStudents
   * Module / Part : Inner Async Data Loader (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Loads allocated candidates and their live proctoring/screen
   *                 state for a test, syncing any open screen monitor modal.
   * Parameters    : {string} testId - Test identifier; {boolean} [silent=false] -
   *                 Suppresses loading spinner during background polling.
   * Returns       : {Promise<void>} Updates `allocatedStudents` and `screenModalStudent`.
   * Conditions    :
   *   - Condition 1: Only sets `studentsLoading(true)` when `!silent` is true.
   *   - Condition 2: Syncs `screenModalStudent` with latest snapshot if modal is open.
   *   - Condition 3: Populates sample candidates (`ALLOC-101`, `ALLOC-102`) if empty.
   * Side Effects  : Calls `getOlympiadTestStudentsApi` and updates student/modal states.
   * ============================================================================
   */
  const loadTestStudents = async (testId, silent = false) => {
    if (!silent) setStudentsLoading(true);
    try {
      const res = await getOlympiadTestStudentsApi(testId);
      if (res?.students && res.students.length > 0) {
        setAllocatedStudents(res.students);
        setScreenModalStudent(prev => prev ? (res.students.find(s => s.id === prev.id) || prev) : null);
      } else {
        // Initialize default sample candidate allocations
        const sampleCandidates = [
          {
            id: 'ALLOC-101',
            testId,
            studentName: 'Aarav Sharma',
            studentEmail: 'aarav.sharma@dps.edu.in',
            schoolName: 'Delhi Public School, R.K. Puram',
            grade: 'Grade 5',
            accessCode: 'TECH-7492',
            scheduledDate: new Date().toISOString().split('T')[0],
            allocatedDuration: 60,
            timeRemaining: 2840,
            status: 'IN_PROGRESS',
            resumeAllowed: false,
            currentQuestion: 3,
            answers: { '1': 1, '2': 0 },
            proctorLogs: [
              { timestamp: new Date(Date.now() - 600000).toISOString(), eventType: 'TAB_SWITCH', details: 'Candidate switched tabs for 4 seconds' }
            ],
            screenShareActive: true
          },
          {
            id: 'ALLOC-102',
            testId,
            studentName: 'Ananya Iyer',
            studentEmail: 'ananya.iyer@dav.ac.in',
            schoolName: 'DAV Senior Secondary School, Chennai',
            grade: 'Grade 4',
            accessCode: 'TECH-3819',
            scheduledDate: new Date().toISOString().split('T')[0],
            allocatedDuration: 60,
            timeRemaining: 2100,
            status: 'PAUSED',
            resumeAllowed: false,
            currentQuestion: 4,
            answers: { '1': 0, '2': 2, '3': 1 },
            proctorLogs: [
              { timestamp: new Date(Date.now() - 1200000).toISOString(), eventType: 'SCREEN_SHARE_STOPPED', details: 'Screen share dropped due to browser freeze' }
            ],
            screenShareActive: false,
            adminNotes: 'Student reported laptop rebooted during test'
          }
        ];
        setAllocatedStudents(sampleCandidates);
      }
    } catch (err) {
      // Fallback
    } finally {
      if (!silent) setStudentsLoading(false);
    }
  };

  // Live auto-refresh of student proctoring & screen snapshots every 3.5 seconds
  useEffect(() => {
    if (currentView !== 'test-detail' || !selectedTest?.id) return;
    const interval = setInterval(() => {
      loadTestStudents(selectedTest.id, true);
    }, 3500);
    return () => clearInterval(interval);
  }, [currentView, selectedTest?.id]);

  // Sample default questions
  /**
   * ============================================================================
   * Function      : getDefaultSampleQuestions
   * Module / Part : Inner Factory Helper (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Returns a 5-item array of default Robotics Olympiad MCQs used
   *                 to seed new tests or recover when a test has no questions yet.
   * Parameters    : None.
   * Returns       : {Array<Object>} Five preformatted MCQ objects with 4 marks each.
   * Conditions    :
   *   - Condition 1: Always produces 5 numbered questions (`questionNumber` 1 to 5).
   *   - Condition 2: Each item includes 4 options, `correctOption`, `marks`, and explanation.
   *   - Condition 3: Pure deterministic factory with no branching or external state.
   * Side Effects  : None.
   * ============================================================================
   */
  const getDefaultSampleQuestions = () => [
    {
      questionNumber: 1,
      questionText: 'Which sensor is primarily used by an autonomous robot to measure distance to an obstacle using sound waves?',
      options: ['Infrared Sensor', 'Ultrasonic Sensor', 'Gyroscope Sensor', 'Touch Sensor'],
      correctOption: 1,
      marks: 4,
      explanation: 'Ultrasonic sensors emit high-frequency sound waves and calculate distance based on echo reflection time.'
    },
    {
      questionNumber: 2,
      questionText: 'In robotics, what is the primary function of an actuator?',
      options: ['To process sensor code', 'To convert electrical energy into physical mechanical movement', 'To supply battery voltage', 'To store memory'],
      correctOption: 1,
      marks: 4,
      explanation: 'Actuators like motors and servos convert electrical signals into motion.'
    },
    {
      questionNumber: 3,
      questionText: 'What type of motor allows precise control of angular position without requiring external feedback?',
      options: ['DC Motor', 'Stepper Motor', 'Induction Motor', 'Brushless DC Motor'],
      correctOption: 1,
      marks: 4,
      explanation: 'Stepper motors rotate in specific discrete steps, allowing precise open-loop position control.'
    },
    {
      questionNumber: 4,
      questionText: 'Which programming concept is used to repeat a robot motion until an ultrasonic sensor detects an obstacle closer than 10 cm?',
      options: ['If-Else Condition', 'While / Until Loop', 'Array indexing', 'Variable declaration'],
      correctOption: 1,
      marks: 4,
      explanation: 'A while/until loop continuously executes instructions until the distance condition becomes false.'
    },
    {
      questionNumber: 5,
      questionText: 'What is the full form of PWM, commonly used to control robot motor speeds?',
      options: ['Phase Wave Modulation', 'Pulse Width Modulation', 'Power Wattage Metric', 'Programmable Wire Module'],
      correctOption: 1,
      marks: 4,
      explanation: 'Pulse Width Modulation (PWM) regulates average power by rapidly switching voltage on and off.'
    }
  ];

  // Save / Update Test
  /**
   * ============================================================================
   * Function      : handleSaveTest
   * Module / Part : Inner Form Submit Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Validates `testForm` and either updates an existing Olympiad
   *                 test or creates a new one with default/current questions.
   * Parameters    : {Event} e - Form submit event from Create/Edit Test modal.
   * Returns       : {Promise<void>} Closes modal and reloads `testsList` on success.
   * Conditions    :
   *   - Condition 1: Blocks submission with error toast if `testForm.title.trim()` is empty.
   *   - Condition 2: Calls `updateOlympiadTestApi` when `isEditingTest && testForm.id`.
   *   - Condition 3: Falls back to `getDefaultSampleQuestions()` when creating with 0 questions.
   * Side Effects  : Prevents default form submit; calls create/update test APIs and `loadTests`.
   * ============================================================================
   */
  const handleSaveTest = async (e) => {
    e.preventDefault();
    if (!testForm.title.trim()) {
      showToast('error', 'Validation Error', 'Please enter test title.');
      return;
    }

    try {
      if (isEditingTest && testForm.id) {
        await updateOlympiadTestApi(testForm.id, testForm);
        showToast('success', 'Test Updated', `"${testForm.title}" updated successfully.`);
      } else {
        await createOlympiadTestApi({
          ...testForm,
          questions: questionsList.length > 0 ? questionsList : getDefaultSampleQuestions()
        });
        showToast('success', 'Test Created', `Olympiad Test "${testForm.title}" created with scheduling range.`);
      }

      setShowCreateModal(false);
      await loadTests();
    } catch (err) {
      showToast('error', 'Error', err.message || 'Failed to save Olympiad test');
    }
  };

  // Delete Test
  /**
   * ============================================================================
   * Function      : handleDeleteTest
   * Module / Part : Inner Action Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Prompts for confirmation and deletes an Olympiad test along
   *                 with its questions and candidate records, resetting view if open.
   * Parameters    : {string} testId - ID of test to delete; {string} title - Display title.
   * Returns       : {Promise<void>} Refreshes tests list after deletion.
   * Conditions    :
   *   - Condition 1: Aborts immediately if `window.confirm(...)` returns false.
   *   - Condition 2: Resets `currentView` to `tests-list` if deleting `selectedTest`.
   *   - Condition 3: Catches deletion failures and displays an error toast.
   * Side Effects  : Shows browser confirm dialog; calls `deleteOlympiadTestApi` and `loadTests`.
   * ============================================================================
   */
  const handleDeleteTest = async (testId, title) => {
    if (!window.confirm(`Are you sure you want to delete test "${title}"? This will delete all questions and candidate records.`)) {
      return;
    }

    try {
      await deleteOlympiadTestApi(testId);
      showToast('info', 'Test Deleted', `Test "${title}" was removed.`);
      if (selectedTest?.id === testId) {
        setCurrentView('tests-list');
        setSelectedTest(null);
      }
      await loadTests();
    } catch (err) {
      showToast('error', 'Error', err.message || 'Failed to delete test');
    }
  };

  // Add Single Question
  /**
   * ============================================================================
   * Function      : handleAddSingleQuestion
   * Module / Part : Inner Form Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Validates the single-question editor inputs and appends the
   *                 new MCQ item to `questionsList`, then resets the editor form.
   * Parameters    : None (reads `singleQ` and `questionsList` from state).
   * Returns       : {void} Updates `questionsList` and resets `singleQ`.
   * Conditions    :
   *   - Condition 1: Rejects empty `singleQ.questionText.trim()` with error toast.
   *   - Condition 2: Rejects if any of the 4 `singleQ.options` is blank.
   *   - Condition 3: Assigns sequential `questionNumber: questionsList.length + 1`.
   * Side Effects  : Updates `questionsList`, clears `singleQ`, and triggers success toast.
   * ============================================================================
   */
  const handleAddSingleQuestion = () => {
    if (!singleQ.questionText.trim()) {
      showToast('error', 'Required Field', 'Please provide question text.');
      return;
    }
    if (singleQ.options.some(opt => !opt.trim())) {
      showToast('error', 'Options Required', 'Please fill all 4 answer options.');
      return;
    }

    const newQ = {
      ...singleQ,
      questionNumber: questionsList.length + 1
    };

    const updated = [...questionsList, newQ];
    setQuestionsList(updated);

    // Reset single question form
    setSingleQ({
      questionText: '',
      imageUrl: '',
      options: ['', '', '', ''],
      correctOption: 0,
      marks: 4,
      explanation: ''
    });

    showToast('success', 'Question Added', `Question #${newQ.questionNumber} added.`);
  };

  // Save Bulk Questions from JSON or CSV
  /**
   * ============================================================================
   * Function      : handleParseAndSaveBulk
   * Module / Part : Inner Parser Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Parses pasted JSON or CSV question banks, normalizes fields
   *                 into the internal MCQ schema, and replaces `questionsList`.
   * Parameters    : None (reads `bulkText` and updates `questionsList`/`bulkError`).
   * Returns       : {void} Loads parsed questions or sets `bulkError` message.
   * Conditions    :
   *   - Condition 1: Sets `bulkError` and returns if `bulkText.trim()` is empty.
   *   - Condition 2: Parses JSON when text starts with `[` or `{`, otherwise CSV lines >= 5 cols.
   *   - Condition 3: Throws and captures format errors into `bulkError` if `parsed.length === 0`.
   * Side Effects  : Updates `questionsList`, clears `bulkText`, switches mode to `single`.
   * ============================================================================
   */
  const handleParseAndSaveBulk = () => {
    setBulkError('');
    if (!bulkText.trim()) {
      setBulkError('Please paste question JSON array or CSV text.');
      return;
    }

    try {
      let parsed = [];
      if (bulkText.trim().startsWith('[') || bulkText.trim().startsWith('{')) {
        // Parse JSON
        const rawJson = JSON.parse(bulkText);
        parsed = Array.isArray(rawJson) ? rawJson : [rawJson];
      } else {
        // Parse simple CSV / TSV format
        // Expected: QuestionText, OptionA, OptionB, OptionC, OptionD, CorrectIndex(0-3), Marks
        const lines = bulkText.trim().split('\n');
        parsed = lines.map((line, idx) => {
          const parts = line.split(',').map(p => p.trim().replace(/^"|"$/g, ''));
          if (parts.length < 5) return null;
          return {
            questionNumber: idx + 1,
            questionText: parts[0],
            options: [parts[1], parts[2], parts[3], parts[4]],
            correctOption: parseInt(parts[5] || '0', 10),
            marks: parseInt(parts[6] || '4', 10),
            explanation: parts[7] || ''
          };
        }).filter(Boolean);
      }

      if (parsed.length === 0) {
        throw new Error('No valid questions parsed from input.');
      }

      const formatted = parsed.map((q, idx) => ({
        questionNumber: idx + 1,
        questionText: q.questionText || q.question || '',
        imageUrl: q.imageUrl || '',
        options: q.options || [q.optionA, q.optionB, q.optionC, q.optionD].filter(Boolean),
        correctOption: typeof q.correctOption === 'number' ? q.correctOption : 0,
        marks: q.marks || 4,
        explanation: q.explanation || ''
      }));

      setQuestionsList(formatted);
      showToast('success', 'Bulk Upload Success', `Imported ${formatted.length} questions into Question Bank!`);
      setBulkText('');
      setQuestionInputMode('single');
    } catch (err) {
      setBulkError(`Format Error: ${err.message}. Please verify JSON or CSV structure.`);
    }
  };

  // Save Questions to Backend
  /**
   * ============================================================================
   * Function      : handleSaveQuestionsToBackend
   * Module / Part : Inner Async Save Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Persists the current `questionsList` for `selectedTest` to the
   *                 backend, closes the question modal, and refreshes the tests list.
   * Parameters    : None (reads `selectedTest?.id` and `questionsList`).
   * Returns       : {Promise<void>} Resolves after saving and reloading tests.
   * Conditions    :
   *   - Condition 1: Returns early without API call if `selectedTest?.id` is falsy.
   *   - Condition 2: Closes `showQuestionModal` and reloads tests on success.
   *   - Condition 3: Displays an error toast if `uploadOlympiadQuestionsApi` rejects.
   * Side Effects  : Calls `uploadOlympiadQuestionsApi` and `loadTests`.
   * ============================================================================
   */
  const handleSaveQuestionsToBackend = async () => {
    if (!selectedTest?.id) return;
    try {
      await uploadOlympiadQuestionsApi(selectedTest.id, questionsList);
      showToast('success', 'Questions Saved', `Saved ${questionsList.length} questions for "${selectedTest.title}".`);
      setShowQuestionModal(false);
      await loadTests();
    } catch (err) {
      showToast('error', 'Error', err.message || 'Failed to save questions');
    }
  };

  // Download Sample JSON / CSV Template
  /**
   * ============================================================================
   * Function      : downloadSampleTemplate
   * Module / Part : Inner Utility Helper (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Generates an in-memory JSON or CSV sample question bank and
   *                 triggers a client-side file download for bulk upload reference.
   * Parameters    : {string} format - Desired template format (`'json'` or `'csv'`).
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Builds formatted JSON sample array when `format === 'json'`.
   *   - Condition 2: Builds CSV header + 2 sample rows for any non-JSON format.
   *   - Condition 3: Revokes created object URL immediately after triggering click.
   * Side Effects  : Creates Blob URL, appends/clicks/removes anchor in `document.body`.
   * ============================================================================
   */
  const downloadSampleTemplate = (format) => {
    let content = '';
    let filename = '';
    let mimeType = '';

    if (format === 'json') {
      const sample = [
        {
          questionText: "What device converts digital signals into physical movement in a robot?",
          options: ["Actuator / Motor", "Sensor", "Capacitor", "Microphone"],
          correctOption: 0,
          marks: 4,
          explanation: "Actuators convert electrical energy into kinetic movement."
        },
        {
          questionText: "Which wireless protocol is best suited for low-latency line-of-sight robot remote control?",
          options: ["2.4 GHz RF / Zigbee", "NFC", "FM Radio", "Infrared without LOS"],
          correctOption: 0,
          marks: 4,
          explanation: "2.4 GHz RF provides low latency reliable wireless telemetry."
        }
      ];
      content = JSON.stringify(sample, null, 2);
      filename = 'technik_olympiad_questions_sample.json';
      mimeType = 'application/json';
    } else {
      content = `QuestionText,OptionA,OptionB,OptionC,OptionD,CorrectOptionIndex,Marks,Explanation
"What sensor detects light intensity?","LDR Photoresistor","Thermistor","Piezo Buzzer","Relay",0,4,"LDR changes resistance based on incident light."
"Which logic gate outputs 1 only when both inputs are 1?","AND Gate","OR Gate","NOT Gate","XOR Gate",0,4,"AND gate requires both inputs HIGH."`;
      filename = 'technik_olympiad_questions_sample.csv';
      mimeType = 'text/csv';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Allocate Student(s) to Test
  /**
   * ============================================================================
   * Function      : handleAllocateStudents
   * Module / Part : Inner Async Allocation Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Allocates either selected registered students or a manually
   *                 entered student to the active test with unique access codes.
   * Parameters    : None (reads `allocationMode`, `selectedRegStudents`, `manualStudent`).
   * Returns       : {Promise<void>} Closes allocation modal and reloads roster/tests.
   * Conditions    :
   *   - Condition 1: Returns early if `selectedTest?.id` is missing.
   *   - Condition 2: In `import` mode, requires at least 1 selected student; in `manual`,
   *                  requires both `studentName` and `studentEmail`.
   *   - Condition 3: Synthesizes fallback email/school/grade defaults for imported records.
   * Side Effects  : Calls `allocateOlympiadStudentsApi`, `loadTestStudents`, and `loadTests`.
   * ============================================================================
   */
  const handleAllocateStudents = async () => {
    if (!selectedTest?.id) return;

    try {
      let studentsToAllocate = [];

      if (allocationMode === 'import') {
        if (selectedRegStudents.length === 0) {
          showToast('error', 'Selection Required', 'Please select at least one student from registrations.');
          return;
        }

        studentsToAllocate = selectedRegStudents.map(student => ({
          studentName: student.studentName,
          studentEmail: student.email || `${student.studentName.toLowerCase().replace(/\s+/g, '.')}@student.technik.com`,
          studentPhone: student.phone || '',
          schoolName: student.schoolName || student.school || 'Technik Affiliated School',
          grade: student.grade || student.class || 'Grade 5',
          scheduledDate: selectedTest.startDate,
          allocatedDuration: selectedTest.durationMinutes
        }));
      } else {
        if (!manualStudent.studentName || !manualStudent.studentEmail) {
          showToast('error', 'Required Fields', 'Please enter student name and email.');
          return;
        }
        studentsToAllocate = [manualStudent];
      }

      await allocateOlympiadStudentsApi(selectedTest.id, studentsToAllocate);
      showToast('success', 'Allocation Successful', `Allocated ${studentsToAllocate.length} candidates with unique Access Codes.`);
      setShowAllocateModal(false);
      setSelectedRegStudents([]);
      await loadTestStudents(selectedTest.id);
      await loadTests();
    } catch (err) {
      showToast('error', 'Error', err.message || 'Failed to allocate students');
    }
  };

  // Admin Action 1: Edit / Extend Time for Technical Error
  /**
   * ============================================================================
   * Function      : handleSaveStudentTime
   * Module / Part : Inner Proctoring Control Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Saves additional or exact remaining exam minutes for a
   *                 candidate impacted by technical disruptions, with audit notes.
   * Parameters    : None (reads `actionStudent?.id` and `timeEditForm` from state).
   * Returns       : {Promise<void>} Closes time modal and reloads student roster.
   * Conditions    :
   *   - Condition 1: Returns early if `actionStudent?.id` is unavailable.
   *   - Condition 2: Parses `additionalMinutes` and optional `exactMinutes` as base-10 ints.
   *   - Condition 3: Catches API errors and surfaces failure message via toast.
   * Side Effects  : Calls `editStudentTimeApi` and `loadTestStudents`.
   * ============================================================================
   */
  const handleSaveStudentTime = async () => {
    if (!actionStudent?.id) return;

    try {
      const payload = {
        additionalMinutes: parseInt(timeEditForm.additionalMinutes || '0', 10),
        exactRemainingMinutes: timeEditForm.exactMinutes ? parseInt(timeEditForm.exactMinutes, 10) : 0,
        adminNotes: timeEditForm.adminNotes
      };

      await editStudentTimeApi(actionStudent.id, payload);
      showToast('success', 'Time Adjusted', `Updated allocated time for candidate ${actionStudent.studentName}.`);
      setShowEditTimeModal(false);
      await loadTestStudents(selectedTest.id);
    } catch (err) {
      showToast('error', 'Error', err.message || 'Failed to adjust candidate time');
    }
  };

  // Admin Action 2: Toggle / Approve Resume for Technical Glitch
  /**
   * ============================================================================
   * Function      : handleToggleResume
   * Module / Part : Inner Proctoring Control Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Toggles a candidate's `resumeAllowed` permission to pardon
   *                 blocks or allow re-entry after crashes, updating UI immediately.
   * Parameters    : {Object} student - Candidate session record to toggle resume for.
   * Returns       : {Promise<void>} Updates `allocatedStudents` and shows status toast.
   * Conditions    :
   *   - Condition 1: Inverts `student.resumeAllowed` to determine target `newResumeState`.
   *   - Condition 2: Sets status to `'RESUME_ALLOWED'` when enabled or `'PAUSED'` when off.
   *   - Condition 3: Catches API errors and reports failure without corrupting state.
   * Side Effects  : Calls `resumeStudentTestApi` and optimistically updates `allocatedStudents`.
   * ============================================================================
   */
  const handleToggleResume = async (student) => {
    const newResumeState = !student.resumeAllowed;
    try {
      await resumeStudentTestApi(student.id, {
        resumeAllowed: newResumeState,
        adminNotes: newResumeState
          ? 'Admin enabled resume after technical glitch resolution'
          : 'Resume permission disabled'
      });

      // Update local state immediately for responsive feedback
      setAllocatedStudents(prev =>
        prev.map(s => (s.id === student.id ? { ...s, resumeAllowed: newResumeState, status: newResumeState ? 'RESUME_ALLOWED' : 'PAUSED' } : s))
      );

      showToast(
        newResumeState ? 'success' : 'info',
        newResumeState ? 'Resume Test Approved' : 'Resume Disabled',
        newResumeState
          ? `Candidate ${student.studentName} can now log in with code ${student.accessCode} and resume from question #${(student.currentQuestion || 0) + 1} with remaining time.`
          : `Resume disabled for ${student.studentName}.`
      );
    } catch (err) {
      showToast('error', 'Error', err.message || 'Failed to update resume permission');
    }
  };

  // Admin Action 3: Complete Reset of Test Session
  /**
   * ============================================================================
   * Function      : handleResetTestSession
   * Module / Part : Inner Proctoring Control Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Confirms with the administrator and completely resets a
   *                 candidate's test session to `NOT_STARTED`, clearing answers.
   * Parameters    : {Object} student - Candidate session record to reset.
   * Returns       : {Promise<void>} Reloads student roster after reset succeeds.
   * Conditions    :
   *   - Condition 1: Aborts if `window.confirm(...)` is cancelled by the admin.
   *   - Condition 2: Passes fixed audit note `'Admin performed full session reset'`.
   *   - Condition 3: Displays error toast if `resetStudentTestApi` rejects.
   * Side Effects  : Displays browser confirmation; calls `resetStudentTestApi` and `loadTestStudents`.
   * ============================================================================
   */
  const handleResetTestSession = async (student) => {
    if (!window.confirm(`Are you sure you want to reset the test for ${student.studentName} (${student.accessCode})? This will clear all submitted answers and reset the timer so the student can start fresh.`)) {
      return;
    }

    try {
      await resetStudentTestApi(student.id, {
        adminNotes: 'Admin performed full session reset'
      });

      showToast('success', 'Test Reset', `Test session for ${student.studentName} has been completely reset to NOT_STARTED.`);
      await loadTestStudents(selectedTest.id);
    } catch (err) {
      showToast('error', 'Error', err.message || 'Failed to reset test session');
    }
  };

  // Copy candidate link / code to clipboard
  /**
   * ============================================================================
   * Function      : handleCopyAccessCode
   * Module / Part : Inner Clipboard Helper (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Copies a candidate's unique access code along with the direct
   *                 exam portal URL to the system clipboard and notifies the admin.
   * Parameters    : {string} code - Candidate's unique Olympiad access code.
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Constructs exam URL from `window.location.origin` and hash route.
   *   - Condition 2: Formats clipboard string with both code and `(Exam Link: ...)`.
   *   - Condition 3: Triggers an `info` toast confirming the copied access code.
   * Side Effects  : Writes text via `navigator.clipboard.writeText` and calls `showToast`.
   * ============================================================================
   */
  const handleCopyAccessCode = (code) => {
    const candidateLink = `${window.location.origin}/#/olympiad-exam?code=${code}`;
    navigator.clipboard.writeText(`${code} (Exam Link: ${candidateLink})`);
    showToast('info', 'Copied to Clipboard', `Access Code "${code}" and Candidate Exam Link copied.`);
  };

  // Certificate Template Upload Handler
  /**
   * ============================================================================
   * Function      : handleCertTemplateFileChange
   * Module / Part : Inner File Input Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Validates the chosen certificate template file is an image
   *                 and reads it as a base64 Data URL into `certTemplatePreview`.
   * Parameters    : {Event} e - File `<input>` change event with selected file.
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Returns early if `e.target.files?.[0]` is undefined.
   *   - Condition 2: Rejects non-image MIME types (`!file.type.startsWith('image/')`).
   *   - Condition 3: Updates `certTemplatePreview` asynchronously on `FileReader.onload`.
   * Side Effects  : Reads local file via `FileReader.readAsDataURL` and updates preview state.
   * ============================================================================
   */
  const handleCertTemplateFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('error', 'Invalid File', 'Please upload a PNG or JPEG certificate image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCertTemplatePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Save Certificate Template to Backend
  /**
   * ============================================================================
   * Function      : handleSaveCertTemplate
   * Module / Part : Inner Async Save Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Uploads the selected or preset certificate template image to
   *                 the backend for `selectedTest` and syncs local test states.
   * Parameters    : None (reads `selectedTest?.id` and `certTemplatePreview`).
   * Returns       : {Promise<void>} Closes modal and displays confirmation toast.
   * Conditions    :
   *   - Condition 1: Aborts immediately if `selectedTest?.id` is missing.
   *   - Condition 2: Updates both `selectedTest` and `testsList` with the new template.
   *   - Condition 3: Resets `isSavingCertTemplate` in `finally` regardless of outcome.
   * Side Effects  : Calls `uploadCertTemplateApi`; updates `selectedTest`, `testsList`, and modal state.
   * ============================================================================
   */
  const handleSaveCertTemplate = async () => {
    if (!selectedTest?.id) return;
    setIsSavingCertTemplate(true);
    try {
      await uploadCertTemplateApi(selectedTest.id, certTemplatePreview);
      setSelectedTest(prev => ({ ...prev, certificateTemplate: certTemplatePreview }));
      setTestsList(prev => prev.map(t => t.id === selectedTest.id ? { ...t, certificateTemplate: certTemplatePreview } : t));
      setShowCertModal(false);
      showToast('success', 'Certificate Template Saved', 'Official certificate template image uploaded and linked to this test.');
    } catch (err) {
      showToast('error', 'Upload Error', err.message || 'Failed to save certificate template.');
    } finally {
      setIsSavingCertTemplate(false);
    }
  };

  // Issue / Revoke Student Certificate
  /**
   * ============================================================================
   * Function      : handleToggleCertificateIssue
   * Module / Part : Inner Async Certificate Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Toggles `certificateIssued` for a candidate on the backend and
   *                 updates both the roster row and open Result modal if matched.
   * Parameters    : {Object} student - Candidate record whose certificate status toggles.
   * Returns       : {Promise<void>} Updates local states and shows toast feedback.
   * Conditions    :
   *   - Condition 1: Computes `newStatus = !student.certificateIssued`.
   *   - Condition 2: Syncs `resultModalStudent` if its `id` matches `student.id`.
   *   - Condition 3: Catches errors to show error toast and resets `isIssuingCert`.
   * Side Effects  : Calls `issueCertificateApi`; mutates `allocatedStudents` and `resultModalStudent`.
   * ============================================================================
   */
  const handleToggleCertificateIssue = async (student) => {
    const newStatus = !student.certificateIssued;
    setIsIssuingCert(true);
    try {
      await issueCertificateApi(student.id, newStatus);
      setAllocatedStudents(prev =>
        prev.map(s => s.id === student.id ? { ...s, certificateIssued: newStatus } : s)
      );
      if (resultModalStudent?.id === student.id) {
        setResultModalStudent(prev => ({ ...prev, certificateIssued: newStatus }));
      }
      showToast('success', newStatus ? 'Certificate Issued' : 'Certificate Revoked', `${newStatus ? 'Issued' : 'Revoked'} certificate for ${student.studentName}.`);
    } catch (err) {
      showToast('error', 'Error', err.message || 'Failed to update certificate status');
    } finally {
      setIsIssuingCert(false);
    }
  };

  // Update Student Skill Sheet with Olympiad Test Performance
  /**
   * ============================================================================
   * Function      : handleUpdateSkillSheet
   * Module / Part : Inner Skill Portfolio Handler (`OlympiadTestManager`)
   * Used In Pages : `/admin`, `/technik-portal` (`TechnikPortal.jsx`)
   * Description   : Computes cognitive competency scores from a candidate's test
   *                 performance and persists them to `localStorage` for Skill Compass.
   * Parameters    : {Object} student - Candidate record containing score and metadata.
   * Returns       : {void} Updates `allocatedStudents` and triggers status toast.
   * Conditions    :
   *   - Condition 1: Defaults `score` to `80` and `totalMarks` to `100` if omitted.
   *   - Condition 2: Safely parses existing `technik_portfolio_<id>` and `technik_registrations`.
   *   - Condition 3: Matches registration entries by `studentName` or `id` when updating.
   * Side Effects  : Writes `technik_portfolio_<id>` and `technik_registrations` in `localStorage`.
   * ============================================================================
   */
  const handleUpdateSkillSheet = (student) => {
    try {
      const score = student.score !== undefined ? student.score : 80;
      const totalMarks = selectedTest?.totalMarks || 100;
      const pct = Math.round((score / totalMarks) * 100);

      // Save into student portfolio storage for Skill Compass
      const portfolioKey = `technik_portfolio_${student.id}`;
      let existingPortfolio = {};
      try {
        const saved = localStorage.getItem(portfolioKey);
        if (saved) existingPortfolio = JSON.parse(saved);
      } catch (e) {}

      const updatedPortfolio = {
        ...existingPortfolio,
        studentId: student.id,
        studentName: student.studentName,
        schoolName: student.schoolName,
        class: student.grade,
        olympiadTrack: selectedTest?.track || 'Robotics Olympiad',
        testScore: score,
        totalMarks: totalMarks,
        scorePercentage: pct,
        passed: pct >= (selectedTest?.passingMarks || 40),
        certificateIssued: true,
        achievementScore: (pct / 20).toFixed(1),
        innovationScore: Math.min(5, ((pct * 0.96) / 20)).toFixed(1),
        creativityScore: Math.min(5, ((pct * 0.94) / 20)).toFixed(1),
        communicationScore: Math.min(5, ((pct * 0.90) / 20)).toFixed(1),
        leadershipScore: Math.min(5, ((pct * 0.92) / 20)).toFixed(1),
        socialImpactScore: Math.min(5, ((pct * 0.88) / 20)).toFixed(1),
        skillsBreakdown: [
          { skill: 'Core Assessment & Theory', score: pct },
          { skill: 'Logic & Structure', score: Math.min(100, Math.round(pct * 1.02)) },
          { skill: 'Computational Speed', score: Math.min(100, Math.round(pct * 0.96)) },
          { skill: 'Problem Solving & Precision', score: Math.min(100, Math.round(pct * 0.98)) }
        ],
        lastUpdated: new Date().toISOString()
      };

      localStorage.setItem(portfolioKey, JSON.stringify(updatedPortfolio));

      // Also persist to general registrations if present
      const savedRegs = localStorage.getItem('technik_registrations');
      if (savedRegs) {
        try {
          const regs = JSON.parse(savedRegs);
          const updatedRegs = regs.map(r => {
            if (r.studentName === student.studentName || r.id === student.id) {
              return {
                ...r,
                score: `${score}/${totalMarks}`,
                status: 'Qualified - Official Certificate',
                certificateIssued: true
              };
            }
            return r;
          });
          localStorage.setItem('technik_registrations', JSON.stringify(updatedRegs));
        } catch (e) {}
      }

      setAllocatedStudents(prev =>
        prev.map(s => s.id === student.id ? { ...s, certificateIssued: true, skillSheetUpdated: true } : s)
      );

      showToast('success', 'Skill Sheet Updated', `Skill Sheet & Competency Graph updated for ${student.studentName} with score ${score}/${totalMarks} (${pct}%).`);
    } catch (err) {
      showToast('error', 'Update Failed', err.message || 'Failed to update skill sheet.');
    }
  };

  // Filtered Tests
  const filteredTests = testsList.filter(t => {
    const matchSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        t.track.toLowerCase().includes(searchQuery.toLowerCase());
    const matchTrack = trackFilter === 'All' || t.track === trackFilter;
    return matchSearch && matchTrack;
  });

  // Filtered Students
  const filteredStudents = allocatedStudents.filter(s => {
    const matchSearch = s.studentName.toLowerCase().includes(studentSearch.toLowerCase()) ||
                        s.accessCode.toLowerCase().includes(studentSearch.toLowerCase()) ||
                        (s.schoolName && s.schoolName.toLowerCase().includes(studentSearch.toLowerCase()));
    const matchStatus = statusFilter === 'All' || s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div style={styles.container}>
      {/* ========================================================================= */}
      {/* VIEW 1: OLYMPIAD TESTS LIST & OVERVIEW                                    */}
      {/* ========================================================================= */}
      {currentView === 'tests-list' && (
        <div style={styles.viewWrapper}>
          {/* Top Control Bar */}
          <div style={styles.topBar}>
            <div>
              <h2 style={styles.pageTitle}>
                <BookOpen size={24} color="#06b6d4" />
                <span>Olympiad Tests & Proctored Exam Portal</span>
              </h2>
              <p style={styles.pageSubtitle}>
                Create Olympiad examination date ranges, upload MCQ questions, allocate candidate schedules, and monitor proctored live sessions with screen sharing.
              </p>
            </div>

            <button
              onClick={() => {
                setIsEditingTest(false);
                setTestForm({
                  id: '',
                  title: '',
                  track: 'Robotics Olympiad',
                  classCategory: 'Grade 3 to 5 (Jr Level)',
                  startDate: new Date().toISOString().split('T')[0],
                  endDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
                  startTime: '09:00',
                  endTime: '18:00',
                  durationMinutes: 60,
                  totalMarks: 100,
                  passingMarks: 40,
                  instructions: 'Entire screen sharing is mandatory throughout the test.',
                  isActive: true
                });
                setShowCreateModal(true);
              }}
              style={styles.primaryActionBtn}
            >
              <PlusCircle size={18} />
              <span>Create Olympiad Test</span>
            </button>
          </div>

          {/* Action Reminder Banner for Upcoming Tests without Questions */}
          {reminders.length > 0 && (
            <div style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '12px',
              padding: '1rem 1.25rem',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              boxShadow: '0 4px 12px rgba(217, 119, 6, 0.08)'
            }}>
              <AlertTriangle size={24} color="#d97706" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, color: '#92400e', fontSize: '0.96rem' }}>
                  Action Required: Create Olympiad Questions Before Exam Start Date ({reminders.length} Test{reminders.length > 1 ? 's' : ''} Pending)
                </div>
                <p style={{ fontSize: '0.84rem', color: '#b45309', margin: '4px 0 8px 0' }}>
                  The following test(s) are approaching their exam date but have 0 questions uploaded. Please click on the test and upload MCQs immediately so participants can take the examination smoothly:
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {reminders.map(r => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleSelectTest(r.id)}
                      style={{
                        background: '#fef3c7',
                        border: '1px solid #fcd34d',
                        padding: '4px 12px',
                        borderRadius: '999px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        color: '#78350f',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <span>{r.title}</span>
                      <span style={{ color: '#b45309', fontWeight: 500 }}>
                        ({r.daysUntilExam !== undefined ? (r.daysUntilExam >= 0 ? `Starts in ${r.daysUntilExam}d` : 'Live/Past') : 'Upcoming'})
                      </span>
                      <ChevronRight size={12} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Quick Metrics Cards */}
          <div style={styles.metricsGrid}>
            <div style={styles.metricCard}>
              <div style={styles.metricIconBox}>
                <BookOpen size={20} color="#06b6d4" />
              </div>
              <div>
                <div style={styles.metricNum}>{testsList.length}</div>
                <div style={styles.metricLabel}>Total Olympiad Tests</div>
              </div>
            </div>

            <div style={styles.metricCard}>
              <div style={{ ...styles.metricIconBox, background: 'rgba(16, 185, 129, 0.15)' }}>
                <Clock size={20} color="#10b981" />
              </div>
              <div>
                <div style={{ ...styles.metricNum, color: '#10b981' }}>
                  {testsList.filter(t => t.isActive).length} Active
                </div>
                <div style={styles.metricLabel}>Conducting Windows</div>
              </div>
            </div>

            <div style={styles.metricCard}>
              <div style={{ ...styles.metricIconBox, background: 'rgba(139, 92, 246, 0.15)' }}>
                <Users size={20} color="#a855f7" />
              </div>
              <div>
                <div style={{ ...styles.metricNum, color: '#a855f7' }}>
                  {testsList.reduce((acc, t) => acc + (t.totalAllocated || 0), 0) || allocatedStudents.length}
                </div>
                <div style={styles.metricLabel}>Allocated Candidates</div>
              </div>
            </div>

            <div style={styles.metricCard}>
              <div style={{ ...styles.metricIconBox, background: 'rgba(245, 158, 11, 0.15)' }}>
                <Monitor size={20} color="#f59e0b" />
              </div>
              <div>
                <div style={{ ...styles.metricNum, color: '#f59e0b' }}>
                  Screen Share
                </div>
                <div style={styles.metricLabel}>Proctored Anti-Cheating</div>
              </div>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div style={styles.filterStrip}>
            <div style={styles.searchBox}>
              <Search size={16} color="#64748b" />
              <input
                type="text"
                placeholder="Search Olympiad tests by title or track..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={styles.searchInput}
              />
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>Track:</span>
              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value)}
                style={styles.selectInput}
              >
                <option value="All">All Tracks</option>
                <option value="Robotics Olympiad">Robotics Olympiad</option>
                <option value="AI & Coding Olympiad">AI & Coding Olympiad</option>
                <option value="Math & Logic Olympiad">Math & Logic Olympiad</option>
                <option value="STEM & Science Olympiad">STEM & Science Olympiad</option>
              </select>
            </div>
          </div>

          {/* Tests Cards Grid */}
          <div style={styles.testsGrid}>
            {filteredTests.length === 0 ? (
              <div style={styles.emptyStateCard}>
                <BookOpen size={40} color="#64748b" />
                <h3 style={{ margin: '14px 0 6px 0', fontSize: '17px', color: '#334155' }}>No Olympiad Tests Found</h3>
                <p style={{ margin: 0, fontSize: '14px', color: '#64748b' }}>
                  Click "+ Create Olympiad Test" above to configure your first test with questions and schedule.
                </p>
              </div>
            ) : (
              filteredTests.map((test) => (
                <div key={test.id} style={styles.testCard}>
                  <div style={styles.testCardHeader}>
                    <div style={styles.trackPill}>{test.track}</div>
                    <span style={{
                      ...styles.statusTag,
                      background: test.isActive ? 'rgba(16, 185, 129, 0.12)' : 'rgba(100, 116, 139, 0.12)',
                      color: test.isActive ? '#10b981' : '#64748b'
                    }}>
                      {test.isActive ? '● Live & Active' : 'Draft / Closed'}
                    </span>
                  </div>

                  <h3 style={styles.testCardTitle}>{test.title}</h3>
                  <div style={styles.testCardCategory}>{test.classCategory}</div>

                  <div style={styles.testMetaList}>
                    <div style={styles.metaRow}>
                      <Calendar size={15} color="#0284c7" />
                      <span>{test.startDate} to {test.endDate}</span>
                    </div>
                    <div style={styles.metaRow}>
                      <Clock size={15} color="#ea580c" />
                      <span>{test.startTime} - {test.endTime} ({test.durationMinutes} mins allocated)</span>
                    </div>
                    <div style={styles.metaRow}>
                      <HelpCircle size={15} color="#8b5cf6" />
                      <span>{test.totalQuestions || 5} Questions | Passing: {test.passingMarks}/{test.totalMarks} Marks</span>
                    </div>
                    <div style={styles.metaRow}>
                      <Users size={15} color="#10b981" />
                      <span>{test.totalAllocated || 2} Students Allocated</span>
                    </div>
                  </div>

                  <div style={styles.testCardActions}>
                    <button
                      onClick={() => handleSelectTest(test)}
                      style={styles.manageBtn}
                    >
                      <span>Manage Test & Proctoring</span>
                      <ChevronRight size={16} />
                    </button>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={() => {
                          setIsEditingTest(true);
                          setTestForm(test);
                          setShowCreateModal(true);
                        }}
                        title="Edit Settings"
                        style={styles.iconActionBtn}
                      >
                        <Edit3 size={15} color="#64748b" />
                      </button>
                      <button
                        onClick={() => handleDeleteTest(test.id, test.title)}
                        title="Delete Test"
                        style={{ ...styles.iconActionBtn, color: '#ef4444' }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: SELECTED TEST DETAIL (QUESTIONS + CANDIDATE PROCTORING)          */}
      {/* ========================================================================= */}
      {currentView === 'test-detail' && selectedTest && (
        <div style={styles.viewWrapper}>
          {/* Breadcrumb Header */}
          <div style={styles.detailHeader}>
            <div>
              <button
                onClick={() => {
                  setCurrentView('tests-list');
                  setSelectedTest(null);
                }}
                style={styles.backBtn}
              >
                ← Back to All Olympiad Tests
              </button>
              <h1 style={{ ...styles.pageTitle, marginTop: '8px' }}>
                {selectedTest.title}
              </h1>
              <div style={styles.badgeStrip}>
                <span style={styles.trackPill}>{selectedTest.track}</span>
                <span style={styles.subMetaBadge}>{selectedTest.classCategory}</span>
                <span style={styles.subMetaBadge}>
                  <Calendar size={13} style={{ marginRight: '4px' }} />
                  {selectedTest.startDate} to {selectedTest.endDate}
                </span>
                <span style={styles.subMetaBadge}>
                  <Clock size={13} style={{ marginRight: '4px' }} />
                  {selectedTest.startTime} - {selectedTest.endTime} ({selectedTest.durationMinutes} mins)
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                onClick={() => {
                  setIsEditingTest(true);
                  setTestForm(selectedTest);
                  setShowCreateModal(true);
                }}
                style={styles.secondaryActionBtn}
                title="Edit test schedule, dates, duration, instructions and passing marks"
              >
                <Edit3 size={15} color="#0284c7" />
                <span>Edit Test Session</span>
              </button>

              <button
                onClick={() => {
                  setCertTemplatePreview(selectedTest?.certificateTemplate || '');
                  setShowCertModal(true);
                }}
                style={{ ...styles.secondaryActionBtn, borderColor: '#f59e0b', color: '#b45309' }}
                title="Upload or manage certificate background template image"
              >
                <Award size={15} color="#d97706" />
                <span>Certificate Template</span>
              </button>

              <button
                onClick={handleBatchEvaluate}
                disabled={isBatchEvaluating}
                style={{ ...styles.secondaryActionBtn, borderColor: '#10b981', color: '#047857' }}
                title="Evaluate candidate submissions in batches of 100 students (scheduled within 3 days of exam)"
              >
                {isBatchEvaluating ? <Loader2 size={15} className="spin" /> : <CheckCircle2 size={15} color="#10b981" />}
                <span>Batch Evaluate (100)</span>
              </button>

              <button
                onClick={handleGenerateCertificates}
                disabled={isGeneratingCerts}
                style={{ ...styles.secondaryActionBtn, borderColor: '#8b5cf6', color: '#6d28d9' }}
                title="Generate certificates using the uploaded template (within 2 days of evaluation)"
              >
                {isGeneratingCerts ? <Loader2 size={15} className="spin" /> : <Award size={15} color="#8b5cf6" />}
                <span>Generate Certs</span>
              </button>

              <button
                onClick={() => setShowQuestionModal(true)}
                style={styles.secondaryActionBtn}
              >
                <HelpCircle size={16} color="#8b5cf6" />
                <span>Questions ({questionsList.length})</span>
              </button>

              <button
                onClick={() => setShowAllocateModal(true)}
                style={styles.primaryActionBtn}
              >
                <Users size={16} />
                <span>+ Allocate Students ({allocatedStudents.length})</span>
              </button>
            </div>
          </div>

          {/* Quick Action Banner for Live Proctoring */}
          <div style={styles.proctorBanner}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={styles.radarBox}>
                <Monitor size={22} color="#06b6d4" />
              </div>
              <div>
                <h4 style={{ margin: '0 0 4px 0', fontSize: '15px', color: '#0f172a', fontWeight: 700 }}>
                  Live Proctoring & Technical Error Controls Active
                </h4>
                <p style={{ margin: 0, fontSize: '13px', color: '#475569' }}>
                  If a student experiences a computer crash or network disconnect, use <strong>"Enable Resume"</strong> below to let them resume right where they left off. You can also edit/extend their remaining test time.
                </p>
              </div>
            </div>

            <a
              href={`${window.location.origin}/#/olympiad-exam`}
              target="_blank"
              rel="noopener noreferrer"
              style={styles.previewExamLink}
            >
              <span>Preview Student Exam Portal</span>
              <ExternalLink size={14} />
            </a>
          </div>

          {/* Candidate Proctoring Roster Table */}
          <div style={styles.tableCard}>
            <div style={styles.tableCardHeader}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                  Allocated Candidates & Proctoring Status
                </h3>
                <span style={{ fontSize: '13px', color: '#64748b' }}>
                  Real-time status of candidate sessions, screen sharing, and technical recovery actions.
                </span>
              </div>

              {/* Student Filter & View Mode Toggle */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {/* View Mode Toggle: Table vs Live Grid */}
                <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: '8px', padding: '3px', border: '1px solid #e2e8f0' }}>
                  <button
                    type="button"
                    onClick={() => setRosterViewMode('table')}
                    style={{
                      padding: '5px 12px',
                      fontSize: '12px',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      background: rosterViewMode === 'table' ? '#fff' : 'transparent',
                      color: rosterViewMode === 'table' ? '#0f172a' : '#64748b',
                      boxShadow: rosterViewMode === 'table' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <span>📋 Table</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRosterViewMode('live-grid')}
                    style={{
                      padding: '5px 12px',
                      fontSize: '12px',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      background: rosterViewMode === 'live-grid' ? '#0284c7' : 'transparent',
                      color: rosterViewMode === 'live-grid' ? '#fff' : '#64748b',
                      boxShadow: rosterViewMode === 'live-grid' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <Monitor size={13} />
                    <span>📺 Live Screen Grid</span>
                  </button>
                </div>

                <div style={styles.searchBoxSmall}>
                  <Search size={14} color="#64748b" />
                  <input
                    type="text"
                    placeholder="Search candidate name or code..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    style={styles.searchInputSmall}
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={styles.selectInputSmall}
                >
                  <option value="All">All Statuses</option>
                  <option value="NOT_STARTED">Not Started</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="BLOCKED">Blocked (Cheating)</option>
                  <option value="PAUSED">Paused / Error</option>
                  <option value="RESUME_ALLOWED">Resume Approved</option>
                  <option value="SUBMITTED">Submitted</option>
                </select>
              </div>
            </div>

            {/* VIEW 1: TABLE ROSTER */}
            {rosterViewMode === 'table' && (
              <div style={styles.tableResponsive}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th style={styles.th}>Candidate Details</th>
                      <th style={styles.th}>Access Code & Link</th>
                      <th style={styles.th}>Schedule & Duration</th>
                      <th style={styles.th}>Time Remaining</th>
                      <th style={styles.th}>Live Screen / Proctoring</th>
                      <th style={styles.th}>Session Status</th>
                      <th style={{ ...styles.th, textAlign: 'right' }}>Admin Technical Recovery</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={styles.emptyTd}>
                          No candidates allocated yet. Click "+ Allocate Students" to add registered students.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((s) => {
                        const isBlocked = s.blocked || s.status === 'BLOCKED';
                        const isPaused = s.status === 'PAUSED';
                        const isResumeAllowed = s.resumeAllowed || s.status === 'RESUME_ALLOWED';
                        const isInProgress = s.status === 'IN_PROGRESS';
                        const isSubmitted = s.status === 'SUBMITTED';

                        return (
                          <tr key={s.id} style={{ ...styles.tr, background: isBlocked ? 'rgba(254, 242, 242, 0.6)' : '#fff' }}>
                            {/* Candidate Name & School */}
                            <td style={styles.td}>
                              <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>{s.studentName}</div>
                              <div style={{ fontSize: '12px', color: '#64748b' }}>{s.studentEmail}</div>
                              <div style={{ fontSize: '12px', color: '#0284c7', marginTop: '2px' }}>{s.schoolName} ({s.grade})</div>
                            </td>

                            {/* Access Code */}
                            <td style={styles.td}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={styles.accessCodeBadge}>{s.accessCode}</span>
                                <button
                                  onClick={() => handleCopyAccessCode(s.accessCode)}
                                  title="Copy Access Code & Candidate Link"
                                  style={styles.copyBtn}
                                >
                                  <Copy size={13} />
                                </button>
                              </div>
                              <a
                                href={`${window.location.origin}/#/olympiad-exam?code=${s.accessCode}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ fontSize: '11px', color: '#0284c7', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}
                              >
                                <span>Direct Exam Link</span>
                                <ExternalLink size={10} />
                              </a>
                            </td>

                            {/* Schedule */}
                            <td style={styles.td}>
                              <div style={{ fontSize: '13px', color: '#334155', fontWeight: 600 }}>{s.scheduledDate || selectedTest.startDate}</div>
                              <div style={{ fontSize: '12px', color: '#64748b' }}>Allocated: {s.allocatedDuration || selectedTest.durationMinutes} Mins</div>
                            </td>

                            {/* Time Remaining */}
                            <td style={styles.td}>
                              <div style={{
                                fontWeight: 700,
                                fontFamily: 'monospace',
                                fontSize: '14px',
                                color: isBlocked ? '#dc2626' : s.timeRemaining < 300 ? '#ef4444' : s.timeRemaining < 900 ? '#f59e0b' : '#059669'
                              }}>
                                {Math.floor((s.timeRemaining || 3600) / 60)}m {(s.timeRemaining || 3600) % 60}s left
                              </div>
                              {s.adminNotes && (
                                <div style={{ fontSize: '11px', color: isBlocked ? '#dc2626' : '#8b5cf6', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.adminNotes}>
                                  Note: {s.adminNotes}
                                </div>
                              )}
                            </td>

                            {/* Proctor / Live Screen Snapshot Indicator */}
                            <td style={styles.td}>
                              {s.screenSnapshot ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                  <div
                                    onClick={() => {
                                      setScreenModalStudent(s);
                                      setShowScreenModal(true);
                                    }}
                                    style={{
                                      position: 'relative',
                                      width: '124px',
                                      height: '70px',
                                      borderRadius: '6px',
                                      overflow: 'hidden',
                                      border: isBlocked ? '2px solid #ef4444' : '2px solid #0284c7',
                                      cursor: 'pointer',
                                      boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                                      background: '#090d16'
                                    }}
                                    title="Click to expand full live screen"
                                  >
                                    <img
                                      src={s.screenSnapshot}
                                      alt="Student Screen Feed"
                                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                    />
                                    <div style={{
                                      position: 'absolute',
                                      top: '3px',
                                      left: '3px',
                                      background: isBlocked ? '#dc2626' : '#10b981',
                                      color: '#fff',
                                      fontSize: '9px',
                                      fontWeight: 800,
                                      padding: '1px 5px',
                                      borderRadius: '3px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '3px'
                                    }}>
                                      <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: '#fff' }} />
                                      <span>{isBlocked ? 'BLOCKED' : 'LIVE'}</span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setScreenModalStudent(s);
                                      setShowScreenModal(true);
                                    }}
                                    style={{
                                      fontSize: '11px',
                                      color: '#0284c7',
                                      background: 'none',
                                      border: 'none',
                                      cursor: 'pointer',
                                      fontWeight: 700,
                                      padding: 0,
                                      textAlign: 'left',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '4px'
                                    }}
                                  >
                                    <Monitor size={12} />
                                    <span>Expand Screen View</span>
                                  </button>
                                </div>
                              ) : (
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <div style={{
                                      width: '8px',
                                      height: '8px',
                                      borderRadius: '50%',
                                      background: s.screenShareActive ? '#10b981' : '#ef4444'
                                    }} />
                                    <span style={{ fontSize: '12px', fontWeight: 600, color: s.screenShareActive ? '#10b981' : '#ef4444' }}>
                                      {s.screenShareActive ? 'Screen Connected' : 'Disconnected'}
                                    </span>
                                  </div>
                                </div>
                              )}

                              {s.proctorLogs && s.proctorLogs.length > 0 && (
                                <button
                                  onClick={() => {
                                    setActionStudent(s);
                                    setShowProctorLogsModal(true);
                                  }}
                                  style={{ ...styles.logBadgeBtn, marginTop: '4px' }}
                                >
                                  <AlertTriangle size={11} color="#f59e0b" />
                                  <span>{s.proctorLogs.length} Proctor Alert{s.proctorLogs.length > 1 ? 's' : ''}</span>
                                </button>
                              )}
                            </td>

                            {/* Session Status Badge */}
                            <td style={styles.td}>
                              {isBlocked ? (
                                <span style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  padding: '4px 9px',
                                  background: '#fef2f2',
                                  border: '1px solid #fecaca',
                                  borderRadius: '9999px',
                                  color: '#b91c1c',
                                  fontSize: '11px',
                                  fontWeight: 700
                                }}>
                                  <Lock size={12} />
                                  <span>BLOCKED (Tab Switch)</span>
                                </span>
                              ) : isSubmitted ? (
                                <span style={styles.badgeSubmitted}>
                                  <CheckCircle2 size={12} />
                                  <span>Submitted ({s.score || 0} pts)</span>
                                </span>
                              ) : isInProgress ? (
                                <span style={styles.badgeInProgress}>
                                  <div style={styles.pulsingDotBlue} />
                                  <span>In Progress (Q#{ (s.currentQuestion || 0) + 1 })</span>
                                </span>
                              ) : isResumeAllowed ? (
                                <span style={styles.badgeResumeAllowed}>
                                  <RotateCcw size={12} />
                                  <span>{s.autoResume ? 'Auto-Resume Ready' : 'Resume Approved'}</span>
                                </span>
                              ) : isPaused ? (
                                <span style={styles.badgePaused}>
                                  <AlertTriangle size={12} />
                                  <span>Paused / Interrupted</span>
                                </span>
                              ) : (
                                <span style={styles.badgeNotStarted}>
                                  <span>Not Started</span>
                                </span>
                              )}
                            </td>

                            {/* Admin Technical Recovery Actions */}
                            <td style={{ ...styles.td, textAlign: 'right' }}>
                              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', flexWrap: 'wrap' }}>
                                {/* Action 1: Toggle Resume or Unblock */}
                                {!isSubmitted && (
                                  <button
                                    onClick={() => handleToggleResume(s)}
                                    style={{
                                      ...styles.actionPillBtn,
                                      background: isBlocked ? '#dc2626' : isResumeAllowed ? '#065f46' : '#7c3aed',
                                      color: '#fff'
                                    }}
                                    title={isBlocked ? 'Pardon candidate and allow them to resume test' : 'Allow student to resume after technical crash'}
                                  >
                                    <RotateCcw size={12} />
                                    <span>{isBlocked ? 'Pardon & Unblock' : isResumeAllowed ? 'Resume Allowed' : 'Enable Resume'}</span>
                                  </button>
                                )}

                                {/* Action 2: Edit / Extend Time */}
                                {!isSubmitted && (
                                  <button
                                    onClick={() => {
                                      setActionStudent(s);
                                      setTimeEditForm({
                                        additionalMinutes: 15,
                                        exactMinutes: '',
                                        adminNotes: 'Extra time given due to technical disruption'
                                      });
                                      setShowEditTimeModal(true);
                                    }}
                                    style={{ ...styles.actionPillBtn, background: '#0284c7', color: '#fff' }}
                                    title="Add extra time for candidate"
                                  >
                                    <Clock size={12} />
                                    <span>Edit Time</span>
                                  </button>
                                )}

                                {/* Action: View Result & Issue Certificate */}
                                <button
                                  onClick={() => {
                                    setResultModalStudent(s);
                                    setShowResultModal(true);
                                  }}
                                  style={{
                                    ...styles.actionPillBtn,
                                    background: s.certificateIssued ? '#065f46' : isSubmitted ? '#d97706' : '#0284c7',
                                    color: '#fff'
                                  }}
                                  title="View exam result, score, and issue official certificate"
                                >
                                  <Award size={12} />
                                  <span>{s.certificateIssued ? 'Cert Issued' : isSubmitted ? 'Result & Cert' : 'Score & Cert'}</span>
                                </button>

                                {/* Action: Update Student Skill Sheet */}
                                <button
                                  onClick={() => handleUpdateSkillSheet(s)}
                                  style={{
                                    ...styles.actionPillBtn,
                                    background: '#7c3aed',
                                    color: '#fff'
                                  }}
                                  title="Calculate cognitive skill matrix and update candidate Skill Sheet"
                                >
                                  <Compass size={12} />
                                  <span>Skill Sheet</span>
                                </button>

                                {/* Action 3: Reset Test Session */}
                                <button
                                  onClick={() => handleResetTestSession(s)}
                                  style={{ ...styles.actionPillBtn, background: '#f1f5f9', color: '#dc2626', border: '1px solid #fee2e2' }}
                                  title="Reset test session to start fresh"
                                >
                                  <RotateCcw size={12} />
                                  <span>Reset</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* VIEW 2: LIVE PROCTORING SCREEN GRID (REAL-TIME STUDENT TEST SCREENS) */}
            {rosterViewMode === 'live-grid' && (
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
                gap: '16px',
                marginTop: '16px'
              }}>
                {filteredStudents.length === 0 ? (
                  <div style={{ gridColumn: '1 / -1', padding: '40px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '12px' }}>
                    No candidates found for this filter.
                  </div>
                ) : (
                  filteredStudents.map((s) => {
                    const isBlocked = s.blocked || s.status === 'BLOCKED';
                    return (
                      <div
                        key={s.id}
                        style={{
                          background: '#fff',
                          borderRadius: '12px',
                          border: isBlocked ? '2px solid #ef4444' : s.screenShareActive ? '2px solid #0284c7' : '1px solid #e2e8f0',
                          overflow: 'hidden',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                          display: 'flex',
                          flexDirection: 'column'
                        }}
                      >
                        {/* Live Screen Header */}
                        <div style={{
                          padding: '10px 14px',
                          background: isBlocked ? '#fef2f2' : '#f8fafc',
                          borderBottom: '1px solid #e2e8f0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}>
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{s.studentName}</div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>{s.schoolName} ({s.grade})</div>
                          </div>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            fontFamily: 'monospace',
                            color: '#0284c7',
                            background: '#e0f2fe',
                            padding: '2px 6px',
                            borderRadius: '4px'
                          }}>
                            {s.accessCode}
                          </span>
                        </div>

                        {/* Screen Snapshot Preview */}
                        <div
                          onClick={() => {
                            setScreenModalStudent(s);
                            setShowScreenModal(true);
                          }}
                          style={{
                            height: '160px',
                            background: '#090d16',
                            position: 'relative',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          title="Click to expand candidate screen monitor"
                        >
                          {s.screenSnapshot ? (
                            <img
                              src={s.screenSnapshot}
                              alt={`Screen of ${s.studentName}`}
                              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                            />
                          ) : (
                            <div style={{ textAlign: 'center', color: '#64748b', padding: '16px' }}>
                              <Monitor size={32} style={{ margin: '0 auto 6px auto', display: 'block' }} />
                              <span style={{ fontSize: '12px' }}>
                                {s.screenShareActive ? 'Awaiting screen stream...' : 'Screen disconnected'}
                              </span>
                            </div>
                          )}

                          {/* Live Overlay Badge */}
                          <div style={{
                            position: 'absolute',
                            top: '8px',
                            left: '8px',
                            background: isBlocked ? '#dc2626' : s.screenShareActive ? 'rgba(16, 185, 129, 0.9)' : 'rgba(239, 68, 68, 0.9)',
                            color: '#fff',
                            fontSize: '10px',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}>
                            <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#fff' }} />
                            <span>{isBlocked ? 'BLOCKED' : s.screenShareActive ? 'LIVE SCREEN' : 'DISCONNECTED'}</span>
                          </div>

                          <div style={{
                            position: 'absolute',
                            bottom: '8px',
                            right: '8px',
                            background: 'rgba(15, 23, 42, 0.75)',
                            color: '#fff',
                            fontSize: '10px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backdropFilter: 'blur(4px)'
                          }}>
                            Click to View ⛶
                          </div>
                        </div>

                        {/* Card Footer: Live Stats & Actions */}
                        <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '12px', color: '#64748b' }}>
                              Progress: <strong>Q#{(s.currentQuestion || 0) + 1}</strong>
                            </span>
                            <span style={{
                              fontSize: '13px',
                              fontFamily: 'monospace',
                              fontWeight: 700,
                              color: isBlocked ? '#dc2626' : s.timeRemaining < 300 ? '#ef4444' : '#059669'
                            }}>
                              {Math.floor((s.timeRemaining || 0) / 60)}m {(s.timeRemaining || 0) % 60}s
                            </span>
                          </div>

                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setScreenModalStudent(s);
                                setShowScreenModal(true);
                              }}
                              style={{
                                flex: 1,
                                padding: '6px 10px',
                                background: '#0284c7',
                                color: '#fff',
                                border: 'none',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px'
                              }}
                            >
                              <Monitor size={12} />
                              <span>View Screen</span>
                            </button>

                            {isBlocked && (
                              <button
                                type="button"
                                onClick={() => handleToggleResume(s)}
                                style={{
                                  padding: '6px 10px',
                                  background: '#dc2626',
                                  color: '#fff',
                                  border: 'none',
                                  borderRadius: '6px',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  cursor: 'pointer'
                                }}
                                title="Unblock candidate"
                              >
                                Unblock
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: CREATE / EDIT OLYMPIAD TEST WITH DATE & TIME RANGE               */}
      {/* ========================================================================= */}
      {showCreateModal && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                {isEditingTest ? 'Edit Olympiad Test Settings' : 'Create New Olympiad Test'}
              </h2>
              <button onClick={() => setShowCreateModal(false)} style={styles.closeBtn}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveTest} style={styles.modalBody}>
              <div style={styles.formGroup}>
                <label style={styles.formLabel}>Olympiad Test Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. National Robotics Olympiad 2026 - Phase 1"
                  value={testForm.title}
                  onChange={(e) => setTestForm({ ...testForm, title: e.target.value })}
                  style={styles.modalInput}
                />
              </div>

              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Competition Track *</label>
                  <select
                    value={testForm.track}
                    onChange={(e) => setTestForm({ ...testForm, track: e.target.value })}
                    style={styles.modalInput}
                  >
                    <option value="Robotics Olympiad">Robotics Olympiad</option>
                    <option value="AI & Coding Olympiad">AI & Coding Olympiad</option>
                    <option value="Math & Logic Olympiad">Math & Logic Olympiad</option>
                    <option value="STEM & Science Olympiad">STEM & Science Olympiad</option>
                  </select>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Class Category *</label>
                  <select
                    value={testForm.classCategory}
                    onChange={(e) => setTestForm({ ...testForm, classCategory: e.target.value })}
                    style={styles.modalInput}
                  >
                    <option value="Grade 3 to 5 (Jr Level)">Grade 3 to 5 (Jr Level)</option>
                    <option value="Grade 6 to 8 (Middle Level)">Grade 6 to 8 (Middle Level)</option>
                    <option value="Grade 9 to 12 (Senior Level)">Grade 9 to 12 (Senior Level)</option>
                  </select>
                </div>
              </div>

              {/* REGISTRATION WINDOW */}
              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Registration Open Date</label>
                  <input
                    type="date"
                    value={testForm.registrationStartDate || ''}
                    onChange={(e) => setTestForm({ ...testForm, registrationStartDate: e.target.value })}
                    style={styles.modalInput}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Registration Close Date</label>
                  <input
                    type="date"
                    value={testForm.registrationEndDate || ''}
                    onChange={(e) => setTestForm({ ...testForm, registrationEndDate: e.target.value })}
                    style={styles.modalInput}
                  />
                </div>
              </div>

              {/* DATE RANGE */}
              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Start Date (Test Window Open) *</label>
                  <input
                    type="date"
                    required
                    value={testForm.startDate}
                    onChange={(e) => setTestForm({ ...testForm, startDate: e.target.value })}
                    style={styles.modalInput}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>End Date (Test Window Close) *</label>
                  <input
                    type="date"
                    required
                    value={testForm.endDate}
                    onChange={(e) => setTestForm({ ...testForm, endDate: e.target.value })}
                    style={styles.modalInput}
                  />
                </div>
              </div>

              {/* TIME RANGE */}
              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Daily Start Time (e.g. 09:00 AM) *</label>
                  <input
                    type="time"
                    required
                    value={testForm.startTime}
                    onChange={(e) => setTestForm({ ...testForm, startTime: e.target.value })}
                    style={styles.modalInput}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Daily End Time (e.g. 06:00 PM) *</label>
                  <input
                    type="time"
                    required
                    value={testForm.endTime}
                    onChange={(e) => setTestForm({ ...testForm, endTime: e.target.value })}
                    style={styles.modalInput}
                  />
                </div>
              </div>

              {/* DURATION & MARKS */}
              <div style={styles.formRow}>
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Allocated Test Duration (Minutes) *</label>
                  <input
                    type="number"
                    min="10"
                    max="180"
                    required
                    value={testForm.durationMinutes}
                    onChange={(e) => setTestForm({ ...testForm, durationMinutes: parseInt(e.target.value || '60', 10) })}
                    style={styles.modalInput}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Total Marks / Passing Marks</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="number"
                      placeholder="Total"
                      value={testForm.totalMarks}
                      onChange={(e) => setTestForm({ ...testForm, totalMarks: parseInt(e.target.value || '100', 10) })}
                      style={{ ...styles.modalInput, flex: 1 }}
                    />
                    <input
                      type="number"
                      placeholder="Passing"
                      value={testForm.passingMarks}
                      onChange={(e) => setTestForm({ ...testForm, passingMarks: parseInt(e.target.value || '40', 10) })}
                      style={{ ...styles.modalInput, flex: 1 }}
                    />
                  </div>
                </div>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.formLabel}>Proctoring Instructions for Students</label>
                <textarea
                  rows={3}
                  value={testForm.instructions}
                  onChange={(e) => setTestForm({ ...testForm, instructions: e.target.value })}
                  style={styles.modalTextarea}
                />
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={() => setShowCreateModal(false)} style={styles.modalCancelBtn}>
                  Cancel
                </button>
                <button type="submit" style={styles.modalSubmitBtn}>
                  {isEditingTest ? 'Save Changes' : 'Create Olympiad Test'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: QUESTIONS MANAGER & BULK UPLOAD                                  */}
      {/* ========================================================================= */}
      {showQuestionModal && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: '850px' }}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                  Manage Questions - {selectedTest?.title}
                </h2>
                <span style={{ fontSize: '13px', color: '#64748b' }}>
                  Total Questions: {questionsList.length} | 4 Marks per Question
                </span>
              </div>
              <button onClick={() => setShowQuestionModal(false)} style={styles.closeBtn}>
                <X size={18} />
              </button>
            </div>

            {/* Mode Switcher Tabs */}
            <div style={styles.subTabBar}>
              <button
                type="button"
                onClick={() => setQuestionInputMode('single')}
                style={{
                  ...styles.subTabBtn,
                  borderBottom: questionInputMode === 'single' ? '2px solid #0284c7' : 'none',
                  color: questionInputMode === 'single' ? '#0284c7' : '#64748b',
                  fontWeight: questionInputMode === 'single' ? 700 : 500
                }}
              >
                + Add Single Question
              </button>
              <button
                type="button"
                onClick={() => setQuestionInputMode('bulk')}
                style={{
                  ...styles.subTabBtn,
                  borderBottom: questionInputMode === 'bulk' ? '2px solid #0284c7' : 'none',
                  color: questionInputMode === 'bulk' ? '#0284c7' : '#64748b',
                  fontWeight: questionInputMode === 'bulk' ? 700 : 500
                }}
              >
                <Upload size={14} style={{ marginRight: '6px' }} />
                Bulk Upload Questions (JSON / CSV)
              </button>
            </div>

            <div style={styles.modalBody}>
              {/* SINGLE QUESTION MODE */}
              {questionInputMode === 'single' && (
                <div style={styles.singleQBox}>
                  <div style={styles.formGroup}>
                    <label style={styles.formLabel}>Question Text *</label>
                    <textarea
                      rows={2}
                      placeholder="Enter question statement..."
                      value={singleQ.questionText}
                      onChange={(e) => setSingleQ({ ...singleQ, questionText: e.target.value })}
                      style={styles.modalTextarea}
                    />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.formLabel}>Optional Diagram / Image URL</label>
                    <input
                      type="text"
                      placeholder="https://example.com/robot_diagram.png"
                      value={singleQ.imageUrl}
                      onChange={(e) => setSingleQ({ ...singleQ, imageUrl: e.target.value })}
                      style={styles.modalInput}
                    />
                  </div>

                  <div style={styles.optionsGrid}>
                    {['A', 'B', 'C', 'D'].map((letter, optIdx) => (
                      <div key={letter} style={styles.optionInputRow}>
                        <div style={{
                          ...styles.optionRadioWrapper,
                          background: singleQ.correctOption === optIdx ? '#10b981' : '#e2e8f0',
                          color: singleQ.correctOption === optIdx ? '#fff' : '#0f172a'
                        }} onClick={() => setSingleQ({ ...singleQ, correctOption: optIdx })}>
                          <input
                            type="radio"
                            name="correctOpt"
                            checked={singleQ.correctOption === optIdx}
                            onChange={() => setSingleQ({ ...singleQ, correctOption: optIdx })}
                            style={{ display: 'none' }}
                          />
                          <span>{letter}</span>
                        </div>
                        <input
                          type="text"
                          placeholder={`Option ${letter}`}
                          value={singleQ.options[optIdx] || ''}
                          onChange={(e) => {
                            const newOpts = [...singleQ.options];
                            newOpts[optIdx] = e.target.value;
                            setSingleQ({ ...singleQ, options: newOpts });
                          }}
                          style={{ ...styles.modalInput, flex: 1 }}
                        />
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px' }}>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      Click on the circle letter (A/B/C/D) to select the correct answer.
                    </span>
                    <button
                      type="button"
                      onClick={handleAddSingleQuestion}
                      style={styles.primaryActionBtn}
                    >
                      <PlusCircle size={16} />
                      <span>Add to Question List</span>
                    </button>
                  </div>
                </div>
              )}

              {/* BULK UPLOAD MODE */}
              {questionInputMode === 'bulk' && (
                <div style={styles.bulkBox}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <span style={{ fontSize: '13px', color: '#475569', fontWeight: 600 }}>
                      Paste JSON Array or CSV Question Data:
                    </span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => downloadSampleTemplate('json')}
                        style={styles.templateBtn}
                      >
                        <Download size={13} />
                        <span>Sample JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadSampleTemplate('csv')}
                        style={styles.templateBtn}
                      >
                        <FileSpreadsheet size={13} />
                        <span>Sample CSV</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={8}
                    placeholder={`[
  {
    "questionText": "What sensor measures distance using echoes?",
    "options": ["Infrared", "Ultrasonic", "Gyro", "PIR"],
    "correctOption": 1,
    "marks": 4
  }
]`}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    style={{ ...styles.modalTextarea, fontFamily: 'monospace', fontSize: '12px' }}
                  />

                  {bulkError && (
                    <div style={{ ...styles.errorBanner, marginTop: '10px' }}>
                      <AlertTriangle size={16} color="#ef4444" />
                      <span>{bulkError}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '12px' }}>
                    <button
                      type="button"
                      onClick={handleParseAndSaveBulk}
                      style={styles.primaryActionBtn}
                    >
                      <Upload size={16} />
                      <span>Parse & Load Questions</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Current Questions List Preview */}
              <div style={styles.previewQuestionsSection}>
                <h4 style={{ margin: '18px 0 10px 0', fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                  Current Questions ({questionsList.length})
                </h4>

                <div style={styles.questionsPreviewScroll}>
                  {questionsList.map((q, idx) => (
                    <div key={idx} style={styles.questionItemCard}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong style={{ fontSize: '13px', color: '#0f172a' }}>
                          Q{idx + 1}. {q.questionText}
                        </strong>
                        <button
                          type="button"
                          onClick={() => setQuestionsList(questionsList.filter((_, i) => i !== idx))}
                          style={styles.deleteMiniBtn}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      <div style={styles.miniOptionsList}>
                        {q.options && q.options.map((opt, oIdx) => (
                          <span
                            key={oIdx}
                            style={{
                              ...styles.miniOptionPill,
                              background: q.correctOption === oIdx ? 'rgba(16, 185, 129, 0.15)' : '#f1f5f9',
                              color: q.correctOption === oIdx ? '#059669' : '#475569',
                              fontWeight: q.correctOption === oIdx ? 700 : 500
                            }}
                          >
                            {String.fromCharCode(65 + oIdx)}. {opt} {q.correctOption === oIdx ? '✓' : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={() => setShowQuestionModal(false)} style={styles.modalCancelBtn}>
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleSaveQuestionsToBackend}
                  style={styles.modalSubmitBtn}
                >
                  Save & Publish Questions
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: ALLOCATE STUDENTS TO OLYMPIAD TEST                              */}
      {/* ========================================================================= */}
      {showAllocateModal && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                Allocate Students to {selectedTest?.title}
              </h2>
              <button onClick={() => setShowAllocateModal(false)} style={styles.closeBtn}>
                <X size={18} />
              </button>
            </div>

            <div style={styles.subTabBar}>
              <button
                type="button"
                onClick={() => setAllocationMode('import')}
                style={{
                  ...styles.subTabBtn,
                  borderBottom: allocationMode === 'import' ? '2px solid #0284c7' : 'none',
                  color: allocationMode === 'import' ? '#0284c7' : '#64748b',
                  fontWeight: allocationMode === 'import' ? 700 : 500
                }}
              >
                Import from Registered Students ({registeredStudents.length})
              </button>
              <button
                type="button"
                onClick={() => setAllocationMode('manual')}
                style={{
                  ...styles.subTabBtn,
                  borderBottom: allocationMode === 'manual' ? '2px solid #0284c7' : 'none',
                  color: allocationMode === 'manual' ? '#0284c7' : '#64748b',
                  fontWeight: allocationMode === 'manual' ? 700 : 500
                }}
              >
                Manual Individual Allocation
              </button>
            </div>

            <div style={styles.modalBody}>
              {allocationMode === 'import' && (
                <div>
                  <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 12px 0' }}>
                    Select students registered for this Olympiad category to auto-generate unique Access Codes and schedule their test:
                  </p>

                  <div style={styles.regStudentsScroll}>
                    {registeredStudents.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '20px', color: '#64748b', fontSize: '13px' }}>
                        No registered students found in portal records. You can allocate candidates using "Manual Individual Allocation".
                      </div>
                    ) : (
                      registeredStudents.map((stud, idx) => {
                        const isChecked = selectedRegStudents.some(s => (s.rollNo && s.rollNo === stud.rollNo) || (s.email && s.email === stud.email));

                        return (
                          <div
                            key={idx}
                            onClick={() => {
                              if (isChecked) {
                                setSelectedRegStudents(selectedRegStudents.filter(s => s !== stud));
                              } else {
                                setSelectedRegStudents([...selectedRegStudents, stud]);
                              }
                            }}
                            style={{
                              ...styles.selectableStudentRow,
                              background: isChecked ? 'rgba(2, 132, 199, 0.08)' : '#f8fafc',
                              borderColor: isChecked ? '#0284c7' : '#e2e8f0'
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}}
                              style={{ width: '16px', height: '16px', accentColor: '#0284c7' }}
                            />
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>{stud.studentName}</div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{stud.schoolName || stud.school} | {stud.grade || stud.class}</div>
                            </div>
                            <span style={styles.trackPill}>{stud.track || selectedTest?.track}</span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {allocationMode === 'manual' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={styles.formGroup}>
                    <label style={styles.formLabel}>Candidate Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Rohith Raghavan"
                      value={manualStudent.studentName}
                      onChange={(e) => setManualStudent({ ...manualStudent, studentName: e.target.value })}
                      style={styles.modalInput}
                    />
                  </div>

                  <div style={styles.formRow}>
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel}>Student Email Address *</label>
                      <input
                        type="email"
                        required
                        placeholder="e.g. rohith@gmail.com"
                        value={manualStudent.studentEmail}
                        onChange={(e) => setManualStudent({ ...manualStudent, studentEmail: e.target.value })}
                        style={styles.modalInput}
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel}>Student Mobile / Parent Phone</label>
                      <input
                        type="text"
                        placeholder="+91 98765 43210"
                        value={manualStudent.studentPhone}
                        onChange={(e) => setManualStudent({ ...manualStudent, studentPhone: e.target.value })}
                        style={styles.modalInput}
                      />
                    </div>
                  </div>

                  <div style={styles.formRow}>
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel}>School Name</label>
                      <input
                        type="text"
                        placeholder="e.g. National Public School"
                        value={manualStudent.schoolName}
                        onChange={(e) => setManualStudent({ ...manualStudent, schoolName: e.target.value })}
                        style={styles.modalInput}
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel}>Grade / Class</label>
                      <input
                        type="text"
                        placeholder="e.g. Grade 5"
                        value={manualStudent.grade}
                        onChange={(e) => setManualStudent({ ...manualStudent, grade: e.target.value })}
                        style={styles.modalInput}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div style={styles.modalFooter}>
                <button type="button" onClick={() => setShowAllocateModal(false)} style={styles.modalCancelBtn}>
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAllocateStudents}
                  style={styles.modalSubmitBtn}
                >
                  Generate Access Codes & Allocate
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: EDIT / EXTEND ALLOCATED TIME FOR STUDENT (TECHNICAL ERROR)       */}
      {/* ========================================================================= */}
      {showEditTimeModal && actionStudent && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: '480px' }}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                  Adjust Candidate Test Time
                </h2>
                <span style={{ fontSize: '13px', color: '#64748b' }}>
                  Candidate: {actionStudent.studentName} ({actionStudent.accessCode})
                </span>
              </div>
              <button onClick={() => setShowEditTimeModal(false)} style={styles.closeBtn}>
                <X size={18} />
              </button>
            </div>

            <div style={styles.modalBody}>
              <div style={styles.infoNoticeBox}>
                <Clock size={16} color="#0284c7" />
                <span>
                  Current Remaining: <strong>{Math.floor((actionStudent.timeRemaining || 0) / 60)} minutes</strong>. 
                  You can add extra minutes or set an exact new remaining time.
                </span>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.formLabel}>Add Extra Minutes (e.g. +15 for network lost)</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {[10, 15, 20, 30].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setTimeEditForm({ ...timeEditForm, additionalMinutes: mins, exactMinutes: '' })}
                      style={{
                        ...styles.quickTimeBtn,
                        background: timeEditForm.additionalMinutes === mins ? '#0284c7' : '#f1f5f9',
                        color: timeEditForm.additionalMinutes === mins ? '#fff' : '#0f172a'
                      }}
                    >
                      +{mins} Mins
                    </button>
                  ))}
                </div>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.formLabel}>OR Set Exact Remaining Minutes (Overrides existing)</label>
                <input
                  type="number"
                  placeholder="e.g. 45"
                  value={timeEditForm.exactMinutes}
                  onChange={(e) => setTimeEditForm({ ...timeEditForm, exactMinutes: e.target.value, additionalMinutes: 0 })}
                  style={styles.modalInput}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.formLabel}>Reason / Administrative Note *</label>
                <textarea
                  rows={2}
                  value={timeEditForm.adminNotes}
                  onChange={(e) => setTimeEditForm({ ...timeEditForm, adminNotes: e.target.value })}
                  style={styles.modalTextarea}
                />
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={() => setShowEditTimeModal(false)} style={styles.modalCancelBtn}>
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveStudentTime}
                  style={styles.modalSubmitBtn}
                >
                  Save Updated Time
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: PROCTOR LOGS AUDIT TRAIL                                         */}
      {/* ========================================================================= */}
      {showProctorLogsModal && actionStudent && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: '540px' }}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                  Proctoring Audit Trail
                </h2>
                <span style={{ fontSize: '13px', color: '#64748b' }}>
                  Candidate: {actionStudent.studentName} ({actionStudent.accessCode})
                </span>
              </div>
              <button onClick={() => setShowProctorLogsModal(false)} style={styles.closeBtn}>
                <X size={18} />
              </button>
            </div>

            <div style={styles.modalBody}>
              <div style={styles.logsList}>
                {actionStudent.proctorLogs && actionStudent.proctorLogs.length > 0 ? (
                  actionStudent.proctorLogs.map((log, idx) => (
                    <div key={idx} style={styles.logItem}>
                      <div style={styles.logIcon}>
                        <AlertTriangle size={15} color="#f59e0b" />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                          {log.eventType || 'PROCTOR_ALERT'}
                        </div>
                        <div style={{ fontSize: '12px', color: '#475569' }}>
                          {log.details}
                        </div>
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                          {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : 'Recorded'}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                    No security violations recorded for this candidate.
                  </div>
                )}
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={() => setShowProctorLogsModal(false)} style={styles.modalCancelBtn}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: LIVE STUDENT SCREEN MONITOR                                      */}
      {/* ========================================================================= */}
      {showScreenModal && screenModalStudent && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: '860px', width: '95%', background: '#0b0f19', color: '#f8fafc', border: '1px solid #1e293b' }}>
            <div style={{ ...styles.modalHeader, borderBottom: '1px solid #1e293b' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  background: screenModalStudent.blocked ? '#ef4444' : screenModalStudent.screenShareActive ? '#10b981' : '#f59e0b'
                }} />
                <div>
                  <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#f8fafc' }}>
                    Live Screen Monitor: {screenModalStudent.studentName}
                  </h2>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                    {screenModalStudent.schoolName} ({screenModalStudent.grade}) • Code: <strong style={{ color: '#38bdf8' }}>{screenModalStudent.accessCode}</strong>
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowScreenModal(false);
                  setScreenModalStudent(null);
                }}
                style={{ ...styles.closeBtn, color: '#94a3b8' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={styles.modalBody}>
              {/* Screen Stream Box */}
              <div style={{
                width: '100%',
                height: '420px',
                background: '#020617',
                borderRadius: '12px',
                border: screenModalStudent.blocked ? '2px solid #ef4444' : '1px solid #1e293b',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative'
              }}>
                {screenModalStudent.screenSnapshot ? (
                  <img
                    src={screenModalStudent.screenSnapshot}
                    alt={`Live Screen - ${screenModalStudent.studentName}`}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <div style={{ textAlign: 'center', color: '#64748b' }}>
                    <Monitor size={48} style={{ margin: '0 auto 12px auto', display: 'block' }} />
                    <p style={{ margin: 0, fontSize: '14px' }}>
                      {screenModalStudent.screenShareActive ? 'Waiting for next live frame...' : 'Candidate screen share stream is disconnected.'}
                    </p>
                  </div>
                )}

                {/* Stream Status Overlay Badge */}
                <div style={{
                  position: 'absolute',
                  top: '12px',
                  right: '12px',
                  background: screenModalStudent.blocked ? '#dc2626' : 'rgba(16, 185, 129, 0.9)',
                  color: '#fff',
                  fontSize: '11px',
                  fontWeight: 800,
                  padding: '4px 10px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
                }}>
                  <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#fff' }} />
                  <span>{screenModalStudent.blocked ? 'SESSION BLOCKED' : 'LIVE SCREEN STREAM ACTIVE'}</span>
                </div>
              </div>

              {/* Status & Quick Action Bar */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: '16px',
                padding: '14px 18px',
                background: 'rgba(30, 41, 59, 0.5)',
                borderRadius: '10px',
                border: '1px solid #334155'
              }}>
                <div style={{ display: 'flex', gap: '22px' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Status</div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: screenModalStudent.blocked ? '#ef4444' : '#10b981' }}>
                      {screenModalStudent.blocked ? 'BLOCKED (Tab Switch)' : screenModalStudent.status}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Remaining Time</div>
                    <div style={{ fontSize: '14px', fontWeight: 700, fontFamily: 'monospace', color: '#38bdf8' }}>
                      {Math.floor((screenModalStudent.timeRemaining || 0) / 60)}m {(screenModalStudent.timeRemaining || 0) % 60}s
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>Current Question</div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc' }}>
                      Question #{(screenModalStudent.currentQuestion || 0) + 1}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  {screenModalStudent.blocked && (
                    <button
                      type="button"
                      onClick={() => {
                        handleToggleResume(screenModalStudent);
                        setShowScreenModal(false);
                      }}
                      style={{
                        padding: '8px 14px',
                        background: '#dc2626',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Pardon & Unblock
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActionStudent(screenModalStudent);
                      setTimeEditForm({
                        additionalMinutes: 15,
                        exactMinutes: '',
                        adminNotes: 'Extra time given via Live Screen Monitor'
                      });
                      setShowEditTimeModal(true);
                    }}
                    style={{
                      padding: '8px 14px',
                      background: '#0284c7',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    + Add 15 Mins
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowScreenModal(false);
                      setScreenModalStudent(null);
                    }}
                    style={{
                      padding: '8px 14px',
                      background: '#334155',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: UPLOAD / MANAGE CERTIFICATE TEMPLATE                             */}
      {/* ========================================================================= */}
      {showCertModal && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: '680px' }}>
            <div style={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Award size={22} color="#f59e0b" />
                <div>
                  <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                    Olympiad Certificate Template
                  </h2>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Test: {selectedTest?.title}
                  </span>
                </div>
              </div>
              <button onClick={() => setShowCertModal(false)} style={styles.closeBtn}>
                <X size={18} />
              </button>
            </div>

            <div style={styles.modalBody}>
              <p style={{ fontSize: '13px', color: '#475569', margin: '0 0 16px 0', lineHeight: 1.5 }}>
                Upload an official certificate template image (PNG or JPG, recommended 1920×1080). This background will be used automatically when issuing certificates to candidates and when students download their merit awards.
              </p>

              {/* Upload Drop Area */}
              <div style={{
                border: '2px dashed #cbd5e1',
                borderRadius: '12px',
                padding: '24px',
                textAlign: 'center',
                background: '#f8fafc',
                marginBottom: '16px',
                cursor: 'pointer'
              }}
              onClick={() => document.getElementById('certTemplateFileInput')?.click()}
              >
                <Upload size={32} color="#0284c7" style={{ margin: '0 auto 8px auto', display: 'block' }} />
                <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a', marginBottom: '4px' }}>
                  Click to Browse &amp; Upload Certificate Background
                </div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>
                  Supports High-Resolution PNG, JPG or WEBP image format
                </div>
                <input
                  id="certTemplateFileInput"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleCertTemplateFileChange}
                  style={{ display: 'none' }}
                />
              </div>

              {/* Presets Row */}
              <div style={{ marginBottom: '16px' }}>
                <label style={styles.formLabel}>Or Select Built-in Preset Template</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      // Generate a gold certificate SVG data URL
                      const goldSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="850" viewBox="0 0 1200 850"><rect width="1200" height="850" fill="%230a101f"/><rect x="25" y="25" width="1150" height="800" fill="none" stroke="%23d4af37" stroke-width="6"/><rect x="40" y="40" width="1120" height="770" fill="none" stroke="%23d4af37" stroke-width="1.5" stroke-dasharray="8 4"/><circle cx="100" cy="100" r="40" fill="none" stroke="%23d4af37" stroke-width="2"/><circle cx="1100" cy="100" r="40" fill="none" stroke="%23d4af37" stroke-width="2"/><circle cx="100" cy="750" r="40" fill="none" stroke="%23d4af37" stroke-width="2"/><circle cx="1100" cy="750" r="40" fill="none" stroke="%23d4af37" stroke-width="2"/><text x="600" y="160" font-family="sans-serif" font-size="34" font-weight="bold" fill="%23d4af37" text-anchor="middle" letter-spacing="4">TECHNIK NATIONAL OLYMPIAD</text><text x="600" y="210" font-family="sans-serif" font-size="18" fill="%2394a3b8" text-anchor="middle" letter-spacing="3">ACADEMIC &amp; INNOVATIVE EXCELLENCE</text></svg>`;
                      setCertTemplatePreview(goldSvg);
                    }}
                    style={{
                      padding: '10px',
                      background: '#090d16',
                      color: '#d4af37',
                      border: '2px solid #d4af37',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    <Sparkles size={16} /> Technik Gold Prestige
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      // Generate a modern cyan SVG data URL
                      const cyanSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="850" viewBox="0 0 1200 850"><rect width="1200" height="850" fill="%23030712"/><rect x="25" y="25" width="1150" height="800" fill="none" stroke="%2306b6d4" stroke-width="5"/><rect x="40" y="40" width="1120" height="770" fill="none" stroke="%2338bdf8" stroke-width="1.5"/><text x="600" y="160" font-family="sans-serif" font-size="34" font-weight="bold" fill="%2338bdf8" text-anchor="middle" letter-spacing="4">TECHNIK OLYMPIAD FOUNDATION</text><text x="600" y="210" font-family="sans-serif" font-size="18" fill="%2338bdf8" text-anchor="middle" letter-spacing="3">FUTURE SKILLS &amp; ROBOTICS ACCREDITATION</text></svg>`;
                      setCertTemplatePreview(cyanSvg);
                    }}
                    style={{
                      padding: '10px',
                      background: '#030712',
                      color: '#38bdf8',
                      border: '2px solid #06b6d4',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    <ShieldCheck size={16} /> Cyber Blue Tech
                  </button>
                </div>
              </div>

              {/* Template Preview Box */}
              {certTemplatePreview && (
                <div style={{ marginBottom: '16px' }}>
                  <label style={styles.formLabel}>Preview Template</label>
                  <div style={{
                    width: '100%',
                    height: '200px',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    border: '1px solid #cbd5e1',
                    background: '#000',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <img
                      src={certTemplatePreview}
                      alt="Certificate Template"
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  </div>
                </div>
              )}

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={() => setShowCertModal(false)}
                  style={styles.modalCancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveCertTemplate}
                  disabled={!certTemplatePreview || isSavingCertTemplate}
                  style={{
                    ...styles.modalSubmitBtn,
                    background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                    opacity: (!certTemplatePreview || isSavingCertTemplate) ? 0.6 : 1
                  }}
                >
                  <Award size={16} />
                  <span>{isSavingCertTemplate ? 'Saving Template...' : 'Save Certificate Template'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 7: RESULT, CERTIFICATE GENERATOR & STUDENT SKILL SHEET              */}
      {/* ========================================================================= */}
      {showResultModal && resultModalStudent && (
        <div style={styles.modalBackdrop}>
          <div style={{ ...styles.modalCard, maxWidth: '820px', width: '95%' }}>
            <div style={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Award size={22} color="#0284c7" />
                <div>
                  <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                    Student Result &amp; Certificate Studio
                  </h2>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Candidate: {resultModalStudent.studentName} • Access Code: <strong style={{ color: '#0284c7' }}>{resultModalStudent.accessCode}</strong>
                  </span>
                </div>
              </div>
              <button onClick={() => setShowResultModal(false)} style={styles.closeBtn}>
                <X size={18} />
              </button>
            </div>

            <div style={styles.modalBody}>
              {/* Top Result Stats Bar */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 135px), 1fr))',
                gap: '10px',
                marginBottom: '18px'
              }}>
                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Total Score</div>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: '#0284c7' }}>
                    {resultModalStudent.score !== undefined ? resultModalStudent.score : 80} / {selectedTest?.totalMarks || 100}
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Percentage</div>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: '#10b981' }}>
                    {Math.round(((resultModalStudent.score !== undefined ? resultModalStudent.score : 80) / (selectedTest?.totalMarks || 100)) * 100)}%
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Result Status</div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#059669', marginTop: '4px' }}>
                    QUALIFIED - PASSED
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Certificate Status</div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: resultModalStudent.certificateIssued ? '#059669' : '#d97706', marginTop: '4px' }}>
                    {resultModalStudent.certificateIssued ? 'ISSUED & ACTIVE' : 'PENDING APPROVAL'}
                  </div>
                </div>
              </div>

              {/* Rendered Certificate Card */}
              <div
                id={`cert-render-box-${resultModalStudent.id}`}
                style={{
                  width: '100%',
                  minHeight: '360px',
                  background: selectedTest?.certificateTemplate && !selectedTest.certificateTemplate.startsWith('data:image/svg')
                    ? `url(${selectedTest.certificateTemplate}) center/cover no-repeat`
                    : 'linear-gradient(135deg, #090d16 0%, #0f172a 50%, #030712 100%)',
                  borderRadius: '14px',
                  border: '3px solid #d4af37',
                  padding: '36px 32px',
                  color: '#f8fafc',
                  position: 'relative',
                  boxShadow: '0 8px 30px rgba(0,0,0,0.25)',
                  marginBottom: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center'
                }}
              >
                {/* Certificate Decorative Border */}
                <div style={{
                  position: 'absolute',
                  inset: '8px',
                  border: '1px dashed rgba(212, 175, 55, 0.5)',
                  borderRadius: '8px',
                  pointerEvents: 'none'
                }} />

                <div style={{ fontSize: '11px', color: '#d4af37', letterSpacing: '4px', textTransform: 'uppercase', fontWeight: 800, marginBottom: '6px' }}>
                  TECHNIK OLYMPIAD FOUNDATION
                </div>
                <h1 style={{ fontSize: '26px', fontWeight: 900, color: '#f8fafc', margin: '0 0 4px 0', letterSpacing: '2px', textTransform: 'uppercase' }}>
                  Certificate of Achievement
                </h1>
                <div style={{ fontSize: '13px', color: '#94a3b8', fontStyle: 'italic', marginBottom: '20px' }}>
                  This is proudly presented to
                </div>

                <div style={{ fontSize: '30px', fontWeight: 900, color: '#38bdf8', textDecoration: 'underline', textUnderlineOffset: '6px', marginBottom: '8px', letterSpacing: '1px' }}>
                  {resultModalStudent.studentName}
                </div>

                <div style={{ fontSize: '14px', color: '#e2e8f0', marginBottom: '16px', maxWidth: '520px', lineHeight: 1.5 }}>
                  of <strong>{resultModalStudent.schoolName}</strong> ({resultModalStudent.grade}) for meritorious performance in the <strong>{selectedTest?.title || 'Technik Olympiad'}</strong>.
                </div>

                <div style={{ display: 'flex', gap: '24px', alignItems: 'center', marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid rgba(212, 175, 55, 0.3)', width: '90%', justifyContent: 'space-between' }}>
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>Verification Code:</div>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#f8fafc', fontFamily: 'monospace' }}>TECH-{resultModalStudent.accessCode}</div>
                  </div>

                  <div style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    border: '2px solid #d4af37',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(212, 175, 55, 0.15)',
                    color: '#d4af37',
                    fontWeight: 900,
                    fontSize: '11px',
                    textTransform: 'uppercase',
                    textAlign: 'center'
                  }}>
                    SEAL
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>Academic Director</div>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#f8fafc' }}>Technik Examination Board</div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {/* Issue / Revoke Certificate */}
                  <button
                    type="button"
                    onClick={() => handleToggleCertificateIssue(resultModalStudent)}
                    disabled={isIssuingCert}
                    style={{
                      padding: '10px 16px',
                      borderRadius: '8px',
                      border: 'none',
                      background: resultModalStudent.certificateIssued ? '#dc2626' : '#059669',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <Award size={16} />
                    <span>{resultModalStudent.certificateIssued ? 'Revoke Certificate' : 'Issue Official Certificate'}</span>
                  </button>

                  {/* Update Student Skill Sheet */}
                  <button
                    type="button"
                    onClick={() => handleUpdateSkillSheet(resultModalStudent)}
                    style={{
                      padding: '10px 16px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#7c3aed',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <Compass size={16} />
                    <span>Update Student Skill Sheet</span>
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      window.print();
                    }}
                    style={{
                      padding: '10px 16px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      background: '#fff',
                      color: '#0f172a',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <Download size={15} />
                    <span>Print / Save PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowResultModal(false)}
                    style={{
                      padding: '10px 16px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#334155',
                      color: '#fff',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer'
                    }}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// STYLES FOR OLYMPIAD TEST MANAGER
// ----------------------------------------------------------------------------
const styles = {
  container: {
    width: '100%',
    padding: '24px 0'
  },
  viewWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px'
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: '14px'
  },
  pageTitle: {
    fontSize: '20px',
    fontWeight: 800,
    color: '#0f172a',
    margin: '0 0 6px 0',
    display: 'flex',
    alignItems: 'center',
    gap: '10px'
  },
  pageSubtitle: {
    fontSize: '13px',
    color: '#64748b',
    margin: 0,
    maxWidth: '750px',
    lineHeight: 1.5
  },
  primaryActionBtn: {
    padding: '10px 18px',
    background: 'linear-gradient(135deg, #0284c7 0%, #06b6d4 100%)',
    border: 'none',
    borderRadius: '10px',
    color: '#fff',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)'
  },
  secondaryActionBtn: {
    padding: '10px 16px',
    background: '#f8fafc',
    border: '1px solid #cbd5e1',
    borderRadius: '10px',
    color: '#334155',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
    gap: '14px'
  },
  metricCard: {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '16px',
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
  },
  metricIconBox: {
    width: '44px',
    height: '44px',
    borderRadius: '10px',
    background: 'rgba(6, 182, 212, 0.12)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  metricNum: {
    fontSize: '20px',
    fontWeight: 800,
    color: '#0f172a'
  },
  metricLabel: {
    fontSize: '12px',
    color: '#64748b',
    fontWeight: 500
  },
  filterStrip: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '12px 18px',
    gap: '14px',
    flexWrap: 'wrap'
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '8px 12px',
    flex: '1 1 220px',
    minWidth: 0
  },
  searchInput: {
    border: 'none',
    background: 'transparent',
    outline: 'none',
    fontSize: '13px',
    width: '100%',
    color: '#0f172a'
  },
  selectInput: {
    padding: '8px 12px',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    background: '#f8fafc',
    fontSize: '13px',
    color: '#0f172a',
    outline: 'none'
  },
  testsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
    gap: '18px'
  },
  testCard: {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    padding: '22px',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 2px 5px rgba(0,0,0,0.03)',
    transition: 'all 0.2s ease'
  },
  testCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px'
  },
  trackPill: {
    background: 'rgba(2, 132, 199, 0.1)',
    color: '#0284c7',
    padding: '4px 10px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 700
  },
  statusTag: {
    padding: '3px 8px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 600
  },
  testCardTitle: {
    fontSize: '16px',
    fontWeight: 700,
    color: '#0f172a',
    margin: '0 0 4px 0',
    lineHeight: 1.4
  },
  testCardCategory: {
    fontSize: '12px',
    color: '#8b5cf6',
    fontWeight: 600,
    marginBottom: '14px'
  },
  testMetaList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    padding: '12px 0',
    borderTop: '1px solid #f1f5f9',
    borderBottom: '1px solid #f1f5f9',
    marginBottom: '16px'
  },
  metaRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    fontSize: '12px',
    color: '#475569'
  },
  testCardActions: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 'auto'
  },
  manageBtn: {
    padding: '8px 14px',
    background: '#0f172a',
    border: 'none',
    borderRadius: '8px',
    color: '#fff',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  },
  iconActionBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
    background: '#f8fafc',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  detailHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: '14px',
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    padding: '20px 24px'
  },
  backBtn: {
    background: 'transparent',
    border: 'none',
    color: '#0284c7',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
    padding: 0
  },
  badgeStrip: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginTop: '8px',
    flexWrap: 'wrap'
  },
  subMetaBadge: {
    display: 'flex',
    alignItems: 'center',
    fontSize: '12px',
    color: '#475569',
    background: '#f1f5f9',
    padding: '3px 8px',
    borderRadius: '6px',
    fontWeight: 500
  },
  proctorBanner: {
    background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
    border: '1px solid #bae6fd',
    borderRadius: '14px',
    padding: '16px 20px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '14px',
    flexWrap: 'wrap'
  },
  radarBox: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
    background: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 6px rgba(2, 132, 199, 0.15)'
  },
  previewExamLink: {
    padding: '8px 14px',
    background: '#0284c7',
    borderRadius: '8px',
    color: '#fff',
    fontSize: '12px',
    fontWeight: 700,
    textDecoration: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  },
  tableCard: {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    overflow: 'hidden',
    boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
  },
  tableCardHeader: {
    padding: '18px 24px',
    borderBottom: '1px solid #e2e8f0',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px'
  },
  searchBoxSmall: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '6px',
    padding: '6px 10px'
  },
  searchInputSmall: {
    border: 'none',
    background: 'transparent',
    outline: 'none',
    fontSize: '12px',
    color: '#0f172a'
  },
  selectInputSmall: {
    padding: '6px 10px',
    borderRadius: '6px',
    border: '1px solid #e2e8f0',
    background: '#f8fafc',
    fontSize: '12px',
    color: '#0f172a',
    outline: 'none'
  },
  tableResponsive: {
    width: '100%',
    overflowX: 'auto'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left'
  },
  thRow: {
    background: '#f8fafc',
    borderBottom: '1px solid #e2e8f0'
  },
  th: {
    padding: '12px 18px',
    fontSize: '12px',
    fontWeight: 700,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.4px'
  },
  tr: {
    borderBottom: '1px solid #f1f5f9'
  },
  td: {
    padding: '14px 18px',
    fontSize: '13px',
    verticalAlign: 'middle'
  },
  emptyTd: {
    padding: '40px',
    textAlign: 'center',
    color: '#64748b',
    fontSize: '14px'
  },
  accessCodeBadge: {
    fontFamily: 'monospace',
    fontWeight: 700,
    fontSize: '13px',
    color: '#0284c7',
    background: 'rgba(2, 132, 199, 0.08)',
    padding: '3px 8px',
    borderRadius: '5px',
    border: '1px solid rgba(2, 132, 199, 0.2)'
  },
  copyBtn: {
    background: '#f1f5f9',
    border: '1px solid #cbd5e1',
    borderRadius: '4px',
    padding: '4px 6px',
    cursor: 'pointer',
    color: '#475569'
  },
  logBadgeBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    background: 'rgba(245, 158, 11, 0.1)',
    border: '1px solid rgba(245, 158, 11, 0.2)',
    borderRadius: '4px',
    padding: '2px 6px',
    fontSize: '11px',
    color: '#d97706',
    fontWeight: 600,
    cursor: 'pointer'
  },
  badgeSubmitted: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    background: 'rgba(16, 185, 129, 0.12)',
    color: '#059669',
    padding: '4px 10px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 700
  },
  badgeInProgress: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    background: 'rgba(2, 132, 199, 0.12)',
    color: '#0284c7',
    padding: '4px 10px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 700
  },
  pulsingDotBlue: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    background: '#0284c7'
  },
  badgeResumeAllowed: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    background: 'rgba(124, 58, 237, 0.12)',
    color: '#7c3aed',
    padding: '4px 10px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 700
  },
  badgePaused: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    background: 'rgba(245, 158, 11, 0.12)',
    color: '#d97706',
    padding: '4px 10px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 700
  },
  badgeNotStarted: {
    display: 'inline-flex',
    alignItems: 'center',
    background: '#f1f5f9',
    color: '#64748b',
    padding: '4px 8px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 600
  },
  actionPillBtn: {
    padding: '5px 10px',
    borderRadius: '6px',
    border: 'none',
    fontSize: '11px',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px'
  },
  modalBackdrop: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(15, 23, 42, 0.65)',
    backdropFilter: 'blur(4px)',
    zIndex: 9999,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px'
  },
  modalCard: {
    background: '#ffffff',
    borderRadius: '16px',
    width: '100%',
    maxWidth: '680px',
    maxHeight: '90vh',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
    overflow: 'hidden'
  },
  modalHeader: {
    padding: '18px 24px',
    borderBottom: '1px solid #e2e8f0',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  closeBtn: {
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
    padding: '4px'
  },
  modalBody: {
    padding: '20px 24px',
    overflowY: 'auto'
  },
  formGroup: {
    marginBottom: '14px'
  },
  formRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
    gap: '14px'
  },
  formLabel: {
    display: 'block',
    fontSize: '12px',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '6px'
  },
  modalInput: {
    width: '100%',
    padding: '9px 12px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '13px',
    color: '#0f172a',
    outline: 'none',
    boxSizing: 'border-box'
  },
  modalTextarea: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '13px',
    color: '#0f172a',
    outline: 'none',
    boxSizing: 'border-box',
    lineHeight: 1.5
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
    marginTop: '20px',
    paddingTop: '16px',
    borderTop: '1px solid #e2e8f0'
  },
  modalCancelBtn: {
    padding: '9px 16px',
    background: '#f1f5f9',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 600,
    color: '#475569',
    cursor: 'pointer'
  },
  modalSubmitBtn: {
    padding: '9px 20px',
    background: 'linear-gradient(135deg, #0284c7 0%, #06b6d4 100%)',
    border: 'none',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 700,
    color: '#fff',
    cursor: 'pointer'
  },
  subTabBar: {
    display: 'flex',
    borderBottom: '1px solid #e2e8f0',
    background: '#f8fafc',
    padding: '0 16px'
  },
  subTabBtn: {
    padding: '12px 18px',
    background: 'transparent',
    border: 'none',
    fontSize: '13px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center'
  },
  optionsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
    gap: '10px',
    marginTop: '10px'
  },
  optionInputRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  optionRadioWrapper: {
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '13px',
    cursor: 'pointer',
    flexShrink: 0
  },
  templateBtn: {
    padding: '4px 8px',
    background: '#f1f5f9',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    fontSize: '11px',
    color: '#334155',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '4px'
  },
  errorBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 12px',
    background: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '6px',
    color: '#b91c1c',
    fontSize: '12px'
  },
  questionsPreviewScroll: {
    maxHeight: '260px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  questionItemCard: {
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '10px 14px'
  },
  deleteMiniBtn: {
    background: 'transparent',
    border: 'none',
    color: '#ef4444',
    cursor: 'pointer',
    padding: '2px'
  },
  miniOptionsList: {
    display: 'flex',
    gap: '6px',
    flexWrap: 'wrap',
    marginTop: '6px'
  },
  miniOptionPill: {
    fontSize: '11px',
    padding: '2px 8px',
    borderRadius: '4px'
  },
  regStudentsScroll: {
    maxHeight: '300px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  selectableStudentRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid',
    cursor: 'pointer'
  },
  infoNoticeBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 14px',
    background: '#f0f9ff',
    border: '1px solid #bae6fd',
    borderRadius: '8px',
    color: '#0369a1',
    fontSize: '12px',
    marginBottom: '16px'
  },
  quickTimeBtn: {
    flex: 1,
    padding: '8px 10px',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  logsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  logItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '10px',
    padding: '10px 12px',
    background: '#fffbeb',
    border: '1px solid #fef3c7',
    borderRadius: '8px'
  },
  logIcon: {
    marginTop: '2px'
  },
  emptyStateCard: {
    gridColumn: '1 / -1',
    textAlign: 'center',
    padding: '60px 20px',
    background: '#fff',
    border: '1px dashed #cbd5e1',
    borderRadius: '14px'
  }
};
