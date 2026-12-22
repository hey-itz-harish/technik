import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  BookOpen, CheckCircle2, AlertTriangle, Upload, Download, Play, Pause,
  RefreshCw, XCircle, Layers, Users, Award, ShieldCheck, Edit3, FileText,
  GraduationCap, BarChart3, Sparkles, Plus, Loader2, ChevronRight
} from 'lucide-react';
import {
  getAcademicIntelStructureApi,
  createAcademicYearApi,
  createSchoolClassApi,
  createSchoolTeacherApi,
  listIntelExaminationsApi,
  createIntelExaminationApi,
  getIntelExaminationDetailApi,
  verifyIntelExaminationApi,
  mapExaminationTopicsApi,
  verifyQuestionTopicMappingsApi,
  generateStudentGridSheetsApi,
  listExamGridSheetsApi,
  downloadGridArtifactApi,
  downloadBulkGridsZipApi,
  bulkUploadEvaluationsApi,
  listExamEvaluationsApi,
  manualCorrectEvaluationApi,
  startAnalysisBatchApi,
  getBatchStatusApi,
  controlBatchApi,
  getStudentAnalysisReportApi,
  getTeacherAnalysisReportApi,
  getPrincipalAnalysisReportApi,
  getClassAnalysisReportApi
} from '../services/api';

const panelStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '18px',
  padding: '22px',
  color: '#0f172a',
  boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.9)'
};

const fieldLabelStyle = {
  display: 'block',
  fontSize: '0.73rem',
  fontWeight: 700,
  letterSpacing: '0.03em',
  textTransform: 'uppercase',
  color: '#475569',
  marginBottom: '6px'
};

const inputStyle = {
  width: '100%',
  padding: '10px 13px',
  borderRadius: '10px',
  border: '1px solid #cbd5e1',
  background: '#f8fafc',
  color: '#0f172a',
  colorScheme: 'light',
  fontSize: '0.86rem',
  transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
};

const uploadBoxStyle = {
  padding: '14px 16px',
  borderRadius: '12px',
  border: '1px dashed rgba(14, 165, 233, 0.45)',
  background: '#f0f9ff',
  display: 'flex',
  flexDirection: 'column',
  gap: '8px'
};

const btnPrimary = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '7px',
  padding: '10px 18px',
  borderRadius: '10px',
  border: 'none',
  background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
  color: '#ffffff',
  fontWeight: 700,
  fontSize: '0.86rem',
  cursor: 'pointer',
  boxShadow: '0 8px 20px -6px rgba(37, 99, 235, 0.4)',
  transition: 'all 0.2s ease'
};

const btnSecondary = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  padding: '9px 15px',
  borderRadius: '10px',
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#1e293b',
  fontWeight: 600,
  fontSize: '0.83rem',
  cursor: 'pointer',
  boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
  transition: 'all 0.2s ease'
};

/**
 * ============================================================================
 * Function      : AcademicIntelligenceWorkspace
 * Module / Part : School Portal Component (AcademicIntelligenceWorkspace.jsx)
 * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
 * Description   : Multi-stage workspace for school academic structure setup,
 *                 AI-assisted examination creation & verification, syllabus topic
 *                 mapping, student grid sheet generation/downloads, bulk evaluation
 *                 uploads with manual audit correction, 9-layer batch monitoring,
 *                 and Class/Teacher/Principal/Student intelligence reports.
 * Parameters    : {Object} props - Component properties
 *                 {Object} [props.schoolProfile] - Active school profile metadata
 *                 {Array} [props.enrolledStudents=[]] - Enrolled school students list for manual evaluation mapping
 * Returns       : {JSX.Element} Rendered academic intelligence workspace across 7 stage tabs and correction modal
 * Conditions    :
 *   - Condition 1: Renders stage-specific panels controlled by `stageTab` (`examinations`, `grids`, `uploads`, `queue`, `class-teacher`, `principal`, `student-report`)
 *   - Condition 2: Conditionally renders School Structure setup bar (`showSetupBar`), verification editor (`editableExam && examDetail`), and audit correction modal (`correctModalEval`)
 *   - Condition 3: Polls batch status every 3000ms while `batchData?.batch?.status` is `QUEUED`, `PROCESSING`, or `RETRYING`
 * Side Effects  : Performs multiple academic intelligence API calls on mount/tab switches and manages polling interval timers
 * ============================================================================
 */
export default function AcademicIntelligenceWorkspace({ schoolProfile, enrolledStudents = [], onUnderWorkAlert }) {
  const [stageTab, setStageTab] = useState('examinations');
  const [structure, setStructure] = useState({ school: {}, academic_years: [], classes: [], teachers: [] });
  const [examinations, setExaminations] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [examDetail, setExamDetail] = useState(null);
  const [grids, setGrids] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [answerSheets, setAnswerSheets] = useState([]);
  const [activeBatchId, setActiveBatchId] = useState('');
  const [batchData, setBatchData] = useState(null);

  // Perspective report states (persisted from DB)
  const [classReport, setClassReport] = useState(null);
  const [teacherReport, setTeacherReport] = useState(null);
  const [principalReport, setPrincipalReport] = useState(null);
  const [selectedStudentUuid, setSelectedStudentUuid] = useState('');
  const [studentReport, setStudentReport] = useState(null);
  const selectedExamIdRef = useRef(selectedExamId);
  const activeBatchIdRef = useRef(activeBatchId);
  const selectedStudentUuidRef = useRef(selectedStudentUuid);

  useEffect(() => {
    selectedExamIdRef.current = selectedExamId;
    activeBatchIdRef.current = activeBatchId;
    selectedStudentUuidRef.current = selectedStudentUuid;
  }, [selectedExamId, activeBatchId, selectedStudentUuid]);

  // Forms & modals
  const [qpFile, setQpFile] = useState(null);
  const [syllabusFile, setSyllabusFile] = useState(null);
  const [createHints, setCreateHints] = useState({
    academic_year: '2026-27',
    class_name: '',
    section_name: '',
    examination_name: '',
    subject_name: '',
    examination_date: '',
    maximum_marks: ''
  });
  const [editableExam, setEditableExam] = useState(null);
  const [editableMappings, setEditableMappings] = useState([]);
  const [gridFilter, setGridFilter] = useState({ academic_year: '2026-27', class_name: '', section_name: '' });
  const [bulkGrids, setBulkGrids] = useState([]);
  const [bulkAnswers, setBulkAnswers] = useState([]);
  const [bulkMarking, setBulkMarking] = useState([]);

  // Structure mini-form
  const [showSetupBar, setShowSetupBar] = useState(false);
  const [newYearLabel, setNewYearLabel] = useState('2026-27');
  const [newClassName, setNewClassName] = useState('');
  const [newSectionsCsv, setNewSectionsCsv] = useState('A, B');
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherSubject, setNewTeacherSubject] = useState('');

  // Manual correction modal
  const [correctModalEval, setCorrectModalEval] = useState(null);
  const [correctReason, setCorrectReason] = useState('');
  const [correctStudentUuid, setCorrectStudentUuid] = useState('');
  const [correctRows, setCorrectRows] = useState([]);

  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  /**
   * ============================================================================
   * Function      : notify
   * Module / Part : AcademicIntelligenceWorkspace Notification Helper (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Displays an inline status banner for success or error messages
   *                 and auto-clears success notifications after 6 seconds.
   * Parameters    : {string} type - Banner severity ('success' or 'error')
   *                 {string} text - Message text to display in the banner
   * Returns       : {void} Updates `banner` state
   * Conditions    :
   *   - Condition 1: Sets `banner` immediately with `{ type, text }`
   *   - Condition 2: Schedules a 6000ms timeout to clear `banner` only when `type === 'success'`
   *   - Condition 3: Leaves error banners visible until replaced or cleared
   * Side Effects  : Updates `banner` React state and registers a `setTimeout` timer for success banners
   * ============================================================================
   */
  const notify = (type, text) => {
    setBanner({ type, text });
    if (type === 'success') {
      setTimeout(() => setBanner({ type: '', text: '' }), 6000);
    }
  };

  /**
   * ============================================================================
   * Function      : loadBaseData
   * Module / Part : AcademicIntelligenceWorkspace Data Loader (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Fetches the school's academic structure (years, classes, teachers)
   *                 and examination list in parallel, auto-selecting the first exam
   *                 if none is currently selected.
   * Parameters    : None (depends on `selectedExamId` via `useCallback`)
   * Returns       : {Promise<void>} Resolves after updating `structure`, `examinations`, and optionally `selectedExamId`
   * Conditions    :
   *   - Condition 1: Updates `structure` only when `sRes?.success` is truthy
   *   - Condition 2: Auto-sets `selectedExamId` to the first exam when `!selectedExamId` and `eRes.examinations?.length > 0`
   *   - Condition 3: Catches errors and surfaces them via `notify('error', ...)`
   * Side Effects  : Calls `getAcademicIntelStructureApi` and `listIntelExaminationsApi`; updates component state
   * ============================================================================
   */
  const notifyUnderWork = (label) => {
    notify('error', 'Assessment conduction is under work.');
    if (typeof onUnderWorkAlert === 'function') {
      onUnderWorkAlert(label);
    }
  };

  const loadBaseData = useCallback(async () => {
    try {
      const [sRes, eRes] = await Promise.all([
        getAcademicIntelStructureApi(),
        listIntelExaminationsApi()
      ]);
      if (sRes?.success) setStructure(sRes);
      if (eRes?.success) {
        setExaminations(eRes.examinations || []);
        if (!selectedExamIdRef.current && eRes.examinations?.length > 0) {
          setSelectedExamId(eRes.examinations[0].id);
        }
      }
    } catch (err) {
      notify('error', 'Assessment conduction is under work.');
    }
  }, []);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  /**
   * ============================================================================
   * Function      : loadSelectedExamData
   * Module / Part : AcademicIntelligenceWorkspace Data Loader (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Loads full details, questions, topic mappings, generated grid
   *                 sheets, evaluations, and answer sheets for a given examination.
   * Parameters    : {string} examId - Selected examination identifier
   * Returns       : {Promise<void>} Resolves after populating exam editor, mappings, grids, and evaluations state
   * Conditions    :
   *   - Condition 1: Returns early if `examId` is falsy
   *   - Condition 2: Sets `activeBatchId` to the first batch ID when `detail.batches?.length > 0` and `!activeBatchId`
   *   - Condition 3: Falls back gracefully to empty arrays for grids/evaluations if secondary fetch promises reject
   * Side Effects  : Calls `getIntelExaminationDetailApi`, `listExamGridSheetsApi`, and `listExamEvaluationsApi`; updates state or calls `notify` on error
   * ============================================================================
   */
  const loadSelectedExamData = useCallback(async (examId) => {
    if (!examId) return;
    try {
      const detail = await getIntelExaminationDetailApi(examId);
      setExamDetail(detail);
      setEditableExam({
        academic_year: detail.examination.academic_year || '2026-27',
        class_name: detail.examination.class_name || '',
        section_name: detail.examination.section_name || '',
        examination_name: detail.examination.examination_name || '',
        subject_name: detail.examination.subject_name || '',
        examination_date: detail.examination.examination_date || '',
        maximum_marks: detail.examination.maximum_marks || 0,
        allow_over_allocated_marks: !!detail.examination.allow_over_allocated_marks,
        questions: detail.questions || []
      });
      setEditableMappings(detail.mappings || []);
      setGridFilter({
        academic_year: detail.examination.academic_year || '2026-27',
        class_name: detail.examination.class_name || '',
        section_name: detail.examination.section_name || ''
      });
      if (detail.batches?.length > 0 && !activeBatchIdRef.current) {
        setActiveBatchId(detail.batches[0].id);
      }

      const [gRes, evRes] = await Promise.all([
        listExamGridSheetsApi(examId).catch(() => ({ grids: [] })),
        listExamEvaluationsApi(examId).catch(() => ({ evaluations: [], answer_sheets: [] }))
      ]);
      setGrids(gRes.grids || []);
      setEvaluations(evRes.evaluations || []);
      setAnswerSheets(evRes.answer_sheets || []);
    } catch (err) {
      notify('error', err.message);
    }
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      loadSelectedExamData(selectedExamId);
    }
  }, [selectedExamId, loadSelectedExamData]);

  /**
   * ============================================================================
   * Function      : refreshBatchStatus
   * Module / Part : AcademicIntelligenceWorkspace Batch Poller (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Fetches the current status and per-student job progress for
   *                 the active 9-layer analysis batch.
   * Parameters    : {string} bId - Analysis batch identifier
   * Returns       : {Promise<void>} Resolves after updating `batchData` when response succeeds
   * Conditions    :
   *   - Condition 1: Returns immediately if `bId` is falsy
   *   - Condition 2: Updates `batchData` only when `res?.success` is truthy
   *   - Condition 3: Silently ignores errors in case the batch does not exist yet
   * Side Effects  : Calls `getBatchStatusApi` and updates `batchData` React state
   * ============================================================================
   */
  const refreshBatchStatus = useCallback(async (bId) => {
    if (!bId) return;
    try {
      const res = await getBatchStatusApi(bId);
      if (res?.success) setBatchData(res);
    } catch {
      // batch may not exist yet
    }
  }, []);

  // Poll batch status smoothly while QUEUED or PROCESSING
  useEffect(() => {
    if (!activeBatchId) return;
    refreshBatchStatus(activeBatchId);
    const st = batchData?.batch?.status;
    if (st === 'QUEUED' || st === 'PROCESSING' || st === 'RETRYING') {
      const timer = setInterval(() => refreshBatchStatus(activeBatchId), 3000);
      return () => clearInterval(timer);
    }
  }, [activeBatchId, batchData?.batch?.status, refreshBatchStatus]);

  /**
   * ============================================================================
   * Function      : loadPersistedReports
   * Module / Part : AcademicIntelligenceWorkspace Report Loader (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Loads persisted Class, Teacher, and Principal intelligence
   *                 reports in parallel for the selected examination.
   * Parameters    : {string} examId - Selected examination identifier
   * Returns       : {Promise<void>} Resolves after updating available report state slices
   * Conditions    :
   *   - Condition 1: Returns immediately if `examId` is falsy
   *   - Condition 2: Auto-selects the first student UUID from `cRes.student_summaries` when `!selectedStudentUuid`
   *   - Condition 3: Catches individual report fetch errors as `null` so available reports still render
   * Side Effects  : Calls `getClassAnalysisReportApi`, `getTeacherAnalysisReportApi`, and `getPrincipalAnalysisReportApi`
   * ============================================================================
   */
  const loadPersistedReports = useCallback(async (examId) => {
    if (!examId) return;
    const [cRes, tRes, pRes] = await Promise.all([
      getClassAnalysisReportApi(examId).catch(() => null),
      getTeacherAnalysisReportApi(examId).catch(() => null),
      getPrincipalAnalysisReportApi(examId).catch(() => null)
    ]);
    if (cRes?.success) {
      setClassReport(cRes);
      if (!selectedStudentUuidRef.current && cRes.student_summaries?.length > 0) {
        setSelectedStudentUuid(cRes.student_summaries[0].student_uuid);
      }
    }
    if (tRes?.success) setTeacherReport(tRes);
    if (pRes?.success) setPrincipalReport(pRes);
  }, []);

  useEffect(() => {
    if (selectedExamId && (stageTab === 'class-teacher' || stageTab === 'principal' || stageTab === 'student-report')) {
      loadPersistedReports(selectedExamId);
    }
  }, [stageTab, selectedExamId, loadPersistedReports]);

  useEffect(() => {
    if (selectedExamId && selectedStudentUuid && stageTab === 'student-report') {
      getStudentAnalysisReportApi(selectedExamId, selectedStudentUuid)
        .then((res) => res?.success && setStudentReport(res))
        .catch(() => setStudentReport(null));
    }
  }, [selectedExamId, selectedStudentUuid, stageTab]);

  // Handlers
  /**
   * ============================================================================
   * Function      : handleCreateExam
   * Module / Part : AcademicIntelligenceWorkspace Exam Handler (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Submits the uploaded question paper, optional syllabus file,
   *                 and metadata hints to extract questions and create an examination.
   * Parameters    : {Event} e - Form submission event
   * Returns       : {Promise<void>} Resolves after exam creation, base reload, and selecting the new exam
   * Conditions    :
   *   - Condition 1: Prevents default form submit and displays an error banner if `qpFile` is not selected
   *   - Condition 2: Appends `syllabus` and non-empty trimmed fields from `createHints` to `FormData`
   *   - Condition 3: Resets file inputs, reloads workspace data, selects `res.examination_id`, and clears `busy` in `finally`
   * Side Effects  : Calls `createIntelExaminationApi`, reloads base/exam data, mutates `busy`, `qpFile`, `syllabusFile`, `selectedExamId`
   * ============================================================================
   */
  const handleCreateExam = async (e) => {
    e.preventDefault();
    notifyUnderWork('Create Examination');
  };

  /**
   * ============================================================================
   * Function      : handleVerifyExam
   * Module / Part : AcademicIntelligenceWorkspace Exam Handler (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Saves teacher-verified examination metadata and question marks,
   *                 optionally publishing the examination for downstream stages.
   * Parameters    : {boolean} publish - Whether to publish the examination alongside verification
   * Returns       : {Promise<void>} Resolves after verification API call and data reload
   * Conditions    :
   *   - Condition 1: Exits early if `selectedExamId` or `editableExam` is missing
   *   - Condition 2: Coerces `maximum_marks` and each question's `allocated_marks` to `Number` before submission
   *   - Condition 3: Displays distinct success messages based on `publish` flag and resets `busy` in `finally`
   * Side Effects  : Calls `verifyIntelExaminationApi`, `loadBaseData`, `loadSelectedExamData`, and `notify`
   * ============================================================================
   */
  const handleVerifyExam = async (_publish) => {
    notifyUnderWork('Verify & Publish Examination');
  };

  /**
   * ============================================================================
   * Function      : handleUploadSyllabusMap
   * Module / Part : AcademicIntelligenceWorkspace Syllabus Handler (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Uploads the syllabus document to extract curriculum hierarchy
   *                 and auto-generate question-to-topic mappings for the selected exam.
   * Parameters    : None (reads `selectedExamId` and `syllabusFile` from state)
   * Returns       : {Promise<void>} Resolves after mapping generation and exam detail refresh
   * Conditions    :
   *   - Condition 1: Returns early if `selectedExamId` is falsy
   *   - Condition 2: Updates `editableMappings` with `res.mappings || []` and clears `syllabusFile`
   *   - Condition 3: Catches API errors to notify the user and resets `busy` in `finally`
   * Side Effects  : Calls `mapExaminationTopicsApi`, `loadSelectedExamData`, and `notify`
   * ============================================================================
   */
  const handleUploadSyllabusMap = async () => {
    notifyUnderWork('Syllabus Topic Mapping');
  };

  /**
   * ============================================================================
   * Function      : handleSaveMappings
   * Module / Part : AcademicIntelligenceWorkspace Syllabus Handler (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Persists user-reviewed question-to-topic syllabus mappings
   *                 as verified for the selected examination.
   * Parameters    : None (reads `selectedExamId` and `editableMappings` from state)
   * Returns       : {Promise<void>} Resolves after verifying mappings and refreshing exam data
   * Conditions    :
   *   - Condition 1: Returns early if `selectedExamId` is falsy
   *   - Condition 2: Sets `busy` during API execution and resets it in `finally`
   *   - Condition 3: Notifies user on success or surfaces error message on rejection
   * Side Effects  : Calls `verifyQuestionTopicMappingsApi`, `loadSelectedExamData`, and `notify`
   * ============================================================================
   */
  const handleSaveMappings = async () => {
    notifyUnderWork('Verify Question-to-Topic Mappings');
  };

  /**
   * ============================================================================
   * Function      : handleGenerateGrids
   * Module / Part : AcademicIntelligenceWorkspace Grid Handler (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Generates individual student evaluation grid sheets for the
   *                 selected examination filtered by academic year, class, and section.
   * Parameters    : None (reads `selectedExamId` and `gridFilter` from state)
   * Returns       : {Promise<void>} Resolves after generating grids and reloading exam data
   * Conditions    :
   *   - Condition 1: Returns early if `selectedExamId` is falsy
   *   - Condition 2: Reports newly created and reused grid counts from `res.created` and `res.reused`
   *   - Condition 3: Catches errors via `notify('error', ...)` and resets `busy` in `finally`
   * Side Effects  : Calls `generateStudentGridSheetsApi`, `loadSelectedExamData`, and `notify`
   * ============================================================================
   */
  const handleGenerateGrids = async () => {
    notifyUnderWork('Generate Student Grid Sheets');
  };

  /**
   * ============================================================================
   * Function      : handleBulkUpload
   * Module / Part : AcademicIntelligenceWorkspace Upload Handler (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Uploads completed grid sheets, evaluated student answer sheets,
   *                 and optional marking schemes in bulk for OCR/matching verification.
   * Parameters    : None (reads `selectedExamId`, `bulkGrids`, `bulkAnswers`, `bulkMarking`)
   * Returns       : {Promise<void>} Resolves after bulk processing and refreshing exam evaluations
   * Conditions    :
   *   - Condition 1: Returns early if `selectedExamId` is falsy
   *   - Condition 2: Displays error banner and aborts if all three file arrays are empty
   *   - Condition 3: Clears `bulkGrids`, `bulkAnswers`, and `bulkMarking` arrays on success and resets `busy` in `finally`
   * Side Effects  : Calls `bulkUploadEvaluationsApi`, `loadSelectedExamData`, and `notify`
   * ============================================================================
   */
  const handleBulkUpload = async () => {
    notifyUnderWork('Bulk Upload Completed Grids & Answer Sheets');
  };

  /**
   * ============================================================================
   * Function      : handleStartBatch
   * Module / Part : AcademicIntelligenceWorkspace Batch Handler (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Launches the 9-layer Claude AI analysis batch for verified
   *                 students in the selected exam and switches view to the Queue tab.
   * Parameters    : None (reads `selectedExamId` from state)
   * Returns       : {Promise<void>} Resolves after batch starts and initial status is fetched
   * Conditions    :
   *   - Condition 1: Returns early if `selectedExamId` is falsy
   *   - Condition 2: Updates `activeBatchId` to `res.batch_id` and sets `stageTab` to `'queue'`
   *   - Condition 3: Catches failures via `notify('error', ...)` and resets `busy` in `finally`
   * Side Effects  : Calls `startAnalysisBatchApi`, `refreshBatchStatus`, and `notify`; switches `stageTab`
   * ============================================================================
   */
  const handleStartBatch = async () => {
    notifyUnderWork('Start 9-Layer Claude Analysis Batch');
  };

  /**
   * ============================================================================
   * Function      : handleBatchControl
   * Module / Part : AcademicIntelligenceWorkspace Batch Handler (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Dispatches lifecycle control commands (`pause`, `resume`,
   *                 `retry-failed`, `cancel`) to the currently active analysis batch.
   * Parameters    : {string} action - Control command to apply to the active batch
   * Returns       : {Promise<void>} Resolves after control request and status refresh
   * Conditions    :
   *   - Condition 1: Returns early if `activeBatchId` is falsy
   *   - Condition 2: Sets `busy` flag while request is in flight and resets it in `finally`
   *   - Condition 3: Notifies user of success or failure and refreshes batch status
   * Side Effects  : Calls `controlBatchApi`, `refreshBatchStatus`, and `notify`
   * ============================================================================
   */
  const handleBatchControl = async (action) => {
    notifyUnderWork(`Batch Control (${action})`);
  };

  /**
   * ============================================================================
   * Function      : handleSaveManualCorrection
   * Module / Part : AcademicIntelligenceWorkspace Audit Handler (AcademicIntelligenceWorkspace.jsx)
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx -> AcademicIntelligenceWorkspace)
   * Description   : Submits an audited manual correction for a student's evaluation
   *                 mapping and question-level marks, then re-verifies the record.
   * Parameters    : None (reads `correctModalEval`, `correctReason`, `correctStudentUuid`, `correctRows`)
   * Returns       : {Promise<void>} Resolves after saving correction, closing modal, and reloading exam data
   * Conditions    :
   *   - Condition 1: Aborts and shows error banner if `!correctModalEval` or `!correctReason.trim()`
   *   - Condition 2: Coerces `allocated_marks` and `actual_marks` in `correctRows` to `Number`
   *   - Condition 3: Closes modal (`setCorrectModalEval(null)`) and clears `correctReason` on success; resets `busy` in `finally`
   * Side Effects  : Calls `manualCorrectEvaluationApi`, `loadSelectedExamData`, and `notify`
   * ============================================================================
   */
  const handleSaveManualCorrection = async () => {
    notifyUnderWork('Save Audited Manual Correction');
  };

  const syllabusTopicsList = (examDetail?.syllabus?.chapters || []).flatMap((ch) => ch.topics || []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <style>{`
        .ai-intel-input:focus {
          outline: none;
          border-color: #0284c7 !important;
          background: #ffffff !important;
          box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.16);
        }
        .ai-intel-tab {
          transition: all 0.2s ease;
        }
        .ai-intel-tab:hover {
          background: #eef2ff !important;
          color: #1e293b !important;
        }
      `}</style>
      {/* Header & School Context */}
      <div
        style={{
          ...panelStyle,
          background: 'linear-gradient(135deg, #ffffff 0%, #f0f9ff 58%, #eef2ff 100%)',
          border: '1px solid #dbeafe',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: 38, height: 38, borderRadius: '11px', background: 'linear-gradient(135deg, #0ea5e9, #4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 18px -6px rgba(37, 99, 235, 0.45)' }}>
              <Sparkles size={18} color="#ffffff" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>
                Academic Assessment &amp; AI Learning Intelligence Platform
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#475569' }}>
                School: <strong style={{ color: '#0f172a' }}>{structure.school?.school_name || schoolProfile?.schoolName || 'Partner School'}</strong>
                {' • '}Code: <code style={{ color: '#0284c7', background: '#e0f2fe', padding: '1px 6px', borderRadius: '5px', fontWeight: 700 }}>{structure.school?.school_code || schoolProfile?.schoolCode || 'AUTO'}</code>
                {' • '}Registered Students: <strong style={{ color: '#059669' }}>{enrolledStudents.length}</strong>
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <select
            className="ai-intel-input"
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            style={{ ...inputStyle, width: '250px' }}
          >
            <option value="">-- Select Examination --</option>
            {examinations.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.examination_name || 'Untitled'} ({ex.class_name} • {ex.status})
              </option>
            ))}
          </select>
          <button type="button" style={btnSecondary} onClick={() => setShowSetupBar((s) => !s)}>
            <Plus size={15} color="#0284c7" /> School Structure
          </button>
          <button type="button" style={btnSecondary} onClick={() => notifyUnderWork('Refresh Examination Workspace')}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      <div
        role="alert"
        style={{
          padding: '12px 16px',
          borderRadius: '12px',
          background: '#fffbeb',
          border: '1px solid #fde68a',
          color: '#92400e',
          fontWeight: 700,
          fontSize: '0.86rem',
          display: 'flex',
          alignItems: 'center',
          gap: '10px'
        }}
      >
        <AlertTriangle size={17} color="#d97706" />
        <span>Assessment conduction is under work. API actions under AI Learning Intelligence Platform are temporarily paused.</span>
      </div>

      {/* Notifications */}
      {banner.text && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '10px',
          background: banner.type === 'error' ? '#fef2f2' : '#ecfdf5',
          border: `1px solid ${banner.type === 'error' ? '#fca5a5' : '#6ee7b7'}`,
          color: banner.type === 'error' ? '#991b1b' : '#065f46',
          fontWeight: 600,
          fontSize: '0.88rem'
        }}>
          {banner.text}
        </div>
      )}

      {/* Collapsible Stage 1 School Structure Setup */}
      {showSetupBar && (
        <div style={{ ...panelStyle, borderColor: '#a7f3d0', background: 'linear-gradient(155deg, #ffffff 0%, #f0fdf4 100%)' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1rem', color: '#059669' }}>
            Stage 1: School Academic Structure (Years, Classes, Sections & Teachers)
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>Add Academic Year</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input style={inputStyle} value={newYearLabel} onChange={(e) => setNewYearLabel(e.target.value)} placeholder="e.g. 2026-27" />
                <button type="button" style={btnSecondary} onClick={() => notifyUnderWork('Add Academic Year')}>Add</button>
              </div>
              <small style={{ color: '#64748b' }}>Active: {(structure.academic_years || []).map((y) => y.year_label).join(', ') || 'None yet'}</small>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>Add Class & Sections</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input style={inputStyle} value={newClassName} onChange={(e) => setNewClassName(e.target.value)} placeholder="Class 6" />
                <input style={inputStyle} value={newSectionsCsv} onChange={(e) => setNewSectionsCsv(e.target.value)} placeholder="A, B" />
                <button type="button" style={btnSecondary} onClick={() => notifyUnderWork('Add Class & Sections')}>Add</button>
              </div>
              <small style={{ color: '#64748b' }}>
                Classes: {(structure.classes || []).map((c) => `${c.class_name}(${(c.sections || []).map((s) => s.section_name).join('/')})`).join(', ') || 'None'}
              </small>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>Add Subject Teacher</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input style={inputStyle} value={newTeacherName} onChange={(e) => setNewTeacherName(e.target.value)} placeholder="Teacher Name" />
                <input style={inputStyle} value={newTeacherSubject} onChange={(e) => setNewTeacherSubject(e.target.value)} placeholder="Mathematics" />
                <button type="button" style={btnSecondary} onClick={() => notifyUnderWork('Add Subject Teacher')}>Add</button>
              </div>
              <small style={{ color: '#64748b' }}>Teachers: {(structure.teachers || []).length}</small>
            </div>
          </div>
        </div>
      )}

      {/* Stage Switcher Navigation */}
      <div
        style={{
          display: 'flex',
          gap: '6px',
          flexWrap: 'wrap',
          padding: '6px',
          borderRadius: '14px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)'
        }}
      >
        {[
          { id: 'examinations', label: '1–3. Exam & Syllabus', icon: BookOpen },
          { id: 'grids', label: '4. Grid Sheets', icon: FileText },
          { id: 'uploads', label: '5–8. Bulk Upload & Verify', icon: Upload },
          { id: 'queue', label: '9. AI Batch Queue', icon: Layers },
          { id: 'class-teacher', label: 'Class & Teacher Insights', icon: BarChart3 },
          { id: 'principal', label: 'Principal Overview', icon: ShieldCheck },
          { id: 'student-report', label: 'Student Report', icon: GraduationCap }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = stageTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className="ai-intel-tab"
              onClick={() => setStageTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 13px',
                borderRadius: '10px',
                border: active ? '1px solid #c7d2fe' : '1px solid transparent',
                background: active ? 'linear-gradient(135deg, #2563eb, #4f46e5)' : 'transparent',
                color: active ? '#ffffff' : '#475569',
                fontWeight: active ? 700 : 600,
                fontSize: '0.81rem',
                cursor: 'pointer',
                boxShadow: active ? '0 6px 14px -4px rgba(37, 99, 235, 0.35)' : 'none'
              }}
            >
              <Icon size={14} color={active ? '#ffffff' : '#64748b'} /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* STAGE 2 & 3: EXAM CREATION, STRUCTURE VERIFICATION & SYLLABUS MAPPING */}
      {stageTab === 'examinations' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
          <form onSubmit={handleCreateExam} style={panelStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid #e2e8f0' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.06rem', fontWeight: 700, color: '#0f172a' }}>
                  Stage 2: Create Examination
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                  Upload a Question Paper &amp; Syllabus to extract questions, verify marks, and generate topic-mapped grids.
                </p>
              </div>
              <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd' }}>
                PDF • DOCX • JPG • PNG
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '16px' }}>
              <div>
                <label style={fieldLabelStyle}>Academic Year</label>
                <input className="ai-intel-input" style={inputStyle} placeholder="e.g. 2026-27" value={createHints.academic_year} onChange={(e) => setCreateHints({ ...createHints, academic_year: e.target.value })} />
              </div>
              <div>
                <label style={fieldLabelStyle}>Class</label>
                <input className="ai-intel-input" style={inputStyle} placeholder="Auto-detected if blank" value={createHints.class_name} onChange={(e) => setCreateHints({ ...createHints, class_name: e.target.value })} />
              </div>
              <div>
                <label style={fieldLabelStyle}>Section</label>
                <input className="ai-intel-input" style={inputStyle} placeholder="e.g. A (optional)" value={createHints.section_name} onChange={(e) => setCreateHints({ ...createHints, section_name: e.target.value })} />
              </div>
              <div>
                <label style={fieldLabelStyle}>Examination Name</label>
                <input className="ai-intel-input" style={inputStyle} placeholder="Auto-detected if blank" value={createHints.examination_name} onChange={(e) => setCreateHints({ ...createHints, examination_name: e.target.value })} />
              </div>
              <div>
                <label style={fieldLabelStyle}>Subject</label>
                <input className="ai-intel-input" style={inputStyle} placeholder="Auto-detected if blank" value={createHints.subject_name} onChange={(e) => setCreateHints({ ...createHints, subject_name: e.target.value })} />
              </div>
              <div>
                <label style={fieldLabelStyle}>Maximum Marks</label>
                <input className="ai-intel-input" style={inputStyle} type="number" step="0.5" placeholder="Auto-calculated if blank" value={createHints.maximum_marks} onChange={(e) => setCreateHints({ ...createHints, maximum_marks: e.target.value })} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '14px', marginBottom: '16px' }}>
              <div style={uploadBoxStyle}>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#0f172a' }}>
                  Question Paper (PDF, DOCX, JPG, PNG) <span style={{ color: '#0284c7' }}>*</span>
                </label>
                <input type="file" accept=".pdf,.docx,.doc,.jpg,.jpeg,.png" onChange={(e) => setQpFile(e.target.files?.[0] || null)} style={{ color: '#334155', fontSize: '0.82rem', colorScheme: 'light', maxWidth: '100%' }} />
              </div>
              <div style={{ ...uploadBoxStyle, borderColor: '#cbd5e1', background: '#f8fafc' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#0f172a' }}>
                  Syllabus / Topics Document (Optional)
                </label>
                <input type="file" accept=".pdf,.docx,.doc,.jpg,.jpeg,.png" onChange={(e) => setSyllabusFile(e.target.files?.[0] || null)} style={{ color: '#334155', fontSize: '0.82rem', colorScheme: 'light', maxWidth: '100%' }} />
              </div>
            </div>
            <button type="submit" style={btnPrimary} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              Extract &amp; Create Examination
            </button>
          </form>

          {editableExam && examDetail && (
            <div style={panelStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                    Verify Extracted Questions ({examDetail.examination.status})
                  </h3>
                  {(examDetail.examination.missing_fields?.length > 0 || examDetail.examination.ambiguities?.length > 0) && (
                    <p style={{ margin: '6px 0 0', color: '#b45309', fontSize: '0.82rem', fontWeight: 600 }}>
                      <AlertTriangle size={14} style={{ display: 'inline', marginRight: 4 }} />
                      Needs Confirmation: {[...(examDetail.examination.missing_fields || []), ...(examDetail.examination.ambiguities || [])].join(' | ')}
                    </p>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" style={btnSecondary} disabled={busy} onClick={() => handleVerifyExam(false)}>
                    Save Verified Draft
                  </button>
                  <button type="button" style={btnPrimary} disabled={busy} onClick={() => handleVerifyExam(true)}>
                    <CheckCircle2 size={15} /> Verify & Publish Exam
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', marginBottom: '14px' }}>
                <input style={inputStyle} value={editableExam.academic_year} onChange={(e) => setEditableExam({ ...editableExam, academic_year: e.target.value })} placeholder="Academic Year" />
                <input style={inputStyle} value={editableExam.class_name} onChange={(e) => setEditableExam({ ...editableExam, class_name: e.target.value })} placeholder="Class" />
                <input style={inputStyle} value={editableExam.section_name} onChange={(e) => setEditableExam({ ...editableExam, section_name: e.target.value })} placeholder="Section" />
                <input style={inputStyle} value={editableExam.examination_name} onChange={(e) => setEditableExam({ ...editableExam, examination_name: e.target.value })} placeholder="Examination Name" />
                <input style={inputStyle} value={editableExam.subject_name} onChange={(e) => setEditableExam({ ...editableExam, subject_name: e.target.value })} placeholder="Subject" />
                <input style={inputStyle} type="number" step="0.5" value={editableExam.maximum_marks} onChange={(e) => setEditableExam({ ...editableExam, maximum_marks: e.target.value })} placeholder="Max Marks" />
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc', textAlign: 'left', color: '#475569' }}>
                      <th style={{ padding: '8px' }}>Sec</th>
                      <th style={{ padding: '8px' }}>Q No</th>
                      <th style={{ padding: '8px' }}>Sub</th>
                      <th style={{ padding: '8px' }}>Question Text</th>
                      <th style={{ padding: '8px', width: '110px' }}>Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(editableExam.questions || []).map((q, idx) => (
                      <tr key={q.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '6px' }}>
                          <input style={inputStyle} value={q.section_no} onChange={(e) => {
                            const next = [...editableExam.questions];
                            next[idx] = { ...q, section_no: e.target.value };
                            setEditableExam({ ...editableExam, questions: next });
                          }} />
                        </td>
                        <td style={{ padding: '6px' }}>
                          <input style={inputStyle} value={q.question_number} onChange={(e) => {
                            const next = [...editableExam.questions];
                            next[idx] = { ...q, question_number: e.target.value };
                            setEditableExam({ ...editableExam, questions: next });
                          }} />
                        </td>
                        <td style={{ padding: '6px' }}>
                          <input style={inputStyle} value={q.subquestion_number || ''} onChange={(e) => {
                            const next = [...editableExam.questions];
                            next[idx] = { ...q, subquestion_number: e.target.value };
                            setEditableExam({ ...editableExam, questions: next });
                          }} />
                        </td>
                        <td style={{ padding: '6px' }}>
                          <input style={inputStyle} value={q.question_text} onChange={(e) => {
                            const next = [...editableExam.questions];
                            next[idx] = { ...q, question_text: e.target.value };
                            setEditableExam({ ...editableExam, questions: next });
                          }} />
                        </td>
                        <td style={{ padding: '6px' }}>
                          <input style={inputStyle} type="number" step="0.5" value={q.allocated_marks} onChange={(e) => {
                            const next = [...editableExam.questions];
                            next[idx] = { ...q, allocated_marks: e.target.value };
                            setEditableExam({ ...editableExam, questions: next });
                          }} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Stage 3: Question-to-Topic Syllabus Mapping */}
              <div style={{ marginTop: '20px', borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                  <h4 style={{ margin: 0, color: '#0284c7' }}>Stage 3: Syllabus Hierarchy & Question-to-Topic Mapping</h4>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input type="file" accept=".pdf,.docx,.doc,.jpg,.jpeg,.png" onChange={(e) => setSyllabusFile(e.target.files?.[0] || null)} style={{ color: '#334155', fontSize: '0.82rem', colorScheme: 'light' }} />
                    <button type="button" style={btnSecondary} disabled={busy} onClick={handleUploadSyllabusMap}>
                      Run Syllabus Topic Mapping
                    </button>
                    {editableMappings.length > 0 && (
                      <button type="button" style={btnPrimary} disabled={busy} onClick={handleSaveMappings}>
                        Verify Mappings
                      </button>
                    )}
                  </div>
                </div>

                {editableMappings.length > 0 ? (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc', textAlign: 'left', color: '#475569' }}>
                          <th style={{ padding: '8px' }}>Question</th>
                          <th style={{ padding: '8px' }}>Syllabus Topic</th>
                          <th style={{ padding: '8px' }}>Subtopic / Learning Objective</th>
                          <th style={{ padding: '8px' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {editableMappings.map((m, idx) => (
                          <tr key={m.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '8px', fontWeight: 600 }}>
                              {m.question_number}{m.subquestion_number ? `(${m.subquestion_number})` : ''} ({m.allocated_marks}m)
                            </td>
                            <td style={{ padding: '8px' }}>
                              <select
                                style={inputStyle}
                                value={m.topic_id}
                                onChange={(e) => {
                                  const t = syllabusTopicsList.find((item) => item.id === e.target.value);
                                  const next = [...editableMappings];
                                  next[idx] = {
                                    ...m,
                                    topic_id: e.target.value,
                                    topic_name: t?.topic_name || m.topic_name,
                                    subtopic_name: t?.subtopic_name || m.subtopic_name,
                                    mapping_status: 'VERIFIED'
                                  };
                                  setEditableMappings(next);
                                }}
                              >
                                {syllabusTopicsList.map((t) => (
                                  <option key={t.id} value={t.id}>{t.topic_name}</option>
                                ))}
                              </select>
                            </td>
                            <td style={{ padding: '8px', color: '#475569' }}>
                              {m.subtopic_name || m.learning_objective || 'Curriculum Objective'}
                            </td>
                            <td style={{ padding: '8px' }}>
                              <span style={{
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                background: m.mapping_status === 'REVIEW_REQUIRED' ? '#fef3c7' : '#d1fae5',
                                color: m.mapping_status === 'REVIEW_REQUIRED' ? '#b45309' : '#065f46'
                              }}>
                                {m.mapping_status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p style={{ fontSize: '0.84rem', color: '#64748b' }}>Upload a syllabus document to populate topics and map every exam question.</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STAGE 4: GRID SHEET GENERATION & DOWNLOADS */}
      {stageTab === 'grids' && (
        <div style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0284c7' }}>
              Stage 4: Individual Student Grid Sheets ({grids.length})
            </h3>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" style={btnPrimary} disabled={busy || !selectedExamId} onClick={handleGenerateGrids}>
                Generate Student Grids
              </button>
              {grids.length > 0 && (
                <>
                  <button type="button" style={btnSecondary} onClick={() => downloadBulkGridsZIP(selectedExamId, 'pdf')}>
                    <Download size={14} /> Bulk PDF ZIP
                  </button>
                  <button type="button" style={btnSecondary} onClick={() => downloadBulkGridsZIP(selectedExamId, 'xlsx')}>
                    <Download size={14} /> Bulk Excel ZIP
                  </button>
                </>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '16px' }}>
            <input style={inputStyle} value={gridFilter.academic_year} onChange={(e) => setGridFilter({ ...gridFilter, academic_year: e.target.value })} placeholder="Academic Year" />
            <input style={inputStyle} value={gridFilter.class_name} onChange={(e) => setGridFilter({ ...gridFilter, class_name: e.target.value })} placeholder="Class" />
            <input style={inputStyle} value={gridFilter.section_name} onChange={(e) => setGridFilter({ ...gridFilter, section_name: e.target.value })} placeholder="Section (optional)" />
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '8px' }}>Grid ID</th>
                  <th style={{ padding: '8px' }}>Roll No</th>
                  <th style={{ padding: '8px' }}>Student Name</th>
                  <th style={{ padding: '8px' }}>Class / Sec</th>
                  <th style={{ padding: '8px' }}>Status</th>
                  <th style={{ padding: '8px' }}>Downloads</th>
                </tr>
              </thead>
              <tbody>
                {grids.map((g) => (
                  <tr key={g.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '8px', fontFamily: 'monospace', color: '#0284c7', fontWeight: 700 }}>{g.id}</td>
                    <td style={{ padding: '8px', fontFamily: 'monospace' }}>{g.student_roll_number}</td>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{g.student_name}</td>
                    <td style={{ padding: '8px' }}>{g.class_name} {g.section_name}</td>
                    <td style={{ padding: '8px' }}>{g.status}</td>
                    <td style={{ padding: '8px', display: 'flex', gap: '6px' }}>
                      <button type="button" style={btnSecondary} onClick={() => downloadGridArtifactApi(g.id, 'pdf')}>PDF</button>
                      <button type="button" style={btnSecondary} onClick={() => downloadGridArtifactApi(g.id, 'png')}>PNG</button>
                      <button type="button" style={btnSecondary} onClick={() => downloadGridArtifactApi(g.id, 'xlsx')}>XLSX</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STAGE 6-8: BULK UPLOAD, MATCHING, VALIDATION & CORRECTION */}
      {stageTab === 'uploads' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={panelStyle}>
            <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', color: '#0284c7' }}>
              Stages 6–8: Bulk Upload Completed Grids & Evaluated Answer Sheets
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginBottom: '14px' }}>
              <div style={uploadBoxStyle}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#0f172a', marginBottom: '6px' }}>Completed Grid Sheets (XLSX, PDF, PNG, JPG, ZIP)</label>
                <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.xlsx,.zip" onChange={(e) => setBulkGrids(Array.from(e.target.files || []))} style={{ color: '#334155', fontSize: '0.8rem', colorScheme: 'light' }} />
              </div>
              <div style={uploadBoxStyle}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#0f172a', marginBottom: '6px' }}>Evaluated Student Answer Sheets (PDF, PNG, JPG, DOCX, ZIP)</label>
                <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.docx,.doc,.zip" onChange={(e) => setBulkAnswers(Array.from(e.target.files || []))} style={{ color: '#334155', fontSize: '0.8rem', colorScheme: 'light' }} />
              </div>
              <div style={{ ...uploadBoxStyle, borderColor: '#cbd5e1', background: '#f8fafc' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#0f172a', marginBottom: '6px' }}>Optional Marking Scheme / Model Answers</label>
                <input type="file" multiple accept=".pdf,.docx,.doc,.png,.jpg,.jpeg,.txt" onChange={(e) => setBulkMarking(Array.from(e.target.files || []))} style={{ color: '#334155', fontSize: '0.8rem', colorScheme: 'light' }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button type="button" style={btnPrimary} disabled={busy} onClick={handleBulkUpload}>
                <Upload size={15} /> Upload & Verify Documents
              </button>
              <button type="button" style={{ ...btnPrimary, background: 'linear-gradient(135deg, #059669, #10b981)' }} disabled={busy} onClick={handleStartBatch}>
                <Play size={15} /> Run 9-Layer Claude Analysis Batch (Verified Students)
              </button>
            </div>
          </div>

          <div style={panelStyle}>
            <h4 style={{ margin: '0 0 10px' }}>Evaluation Verification Queue ({evaluations.length})</h4>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc', textAlign: 'left', color: '#475569' }}>
                    <th style={{ padding: '8px' }}>Roll No</th>
                    <th style={{ padding: '8px' }}>Student</th>
                    <th style={{ padding: '8px' }}>Grid ID</th>
                    <th style={{ padding: '8px' }}>Marks</th>
                    <th style={{ padding: '8px' }}>Flags / Errors</th>
                    <th style={{ padding: '8px' }}>Status</th>
                    <th style={{ padding: '8px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluations.map((ev) => (
                    <tr key={ev.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px', fontFamily: 'monospace' }}>{ev.student_roll_number || '—'}</td>
                      <td style={{ padding: '8px', fontWeight: 600 }}>{ev.student_name || 'Unmatched'}</td>
                      <td style={{ padding: '8px', fontFamily: 'monospace' }}>{ev.grid_sheet_id || '—'}</td>
                      <td style={{ padding: '8px' }}>{ev.total_actual_marks} / {ev.total_allocated_marks} ({ev.percentage}%)</td>
                      <td style={{ padding: '8px', color: '#b45309', maxWidth: '280px' }}>
                        {[...(ev.mismatch_flags || []), ...(ev.validation_errors || [])].join('; ') || 'Clean'}
                      </td>
                      <td style={{ padding: '8px' }}>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          background: ev.status === 'VERIFIED' ? '#d1fae5' : '#fef3c7',
                          color: ev.status === 'VERIFIED' ? '#065f46' : '#b45309'
                        }}>{ev.status}</span>
                      </td>
                      <td style={{ padding: '8px' }}>
                        <button type="button" style={btnSecondary} onClick={() => {
                          setCorrectModalEval(ev);
                          setCorrectStudentUuid(ev.student_uuid || '');
                          setCorrectRows(ev.extracted_grid?.rows || []);
                          setCorrectReason('');
                        }}>
                          <Edit3 size={13} /> Correct / Verify
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* QUEUE MONITORING & BATCH CONTROLS */}
      {stageTab === 'queue' && (
        <div style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0284c7' }}>
                Persistent Evaluation Queue & 9-Layer Claude Orchestrator
              </h3>
              {batchData?.batch && (
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#64748b' }}>
                  Batch: <code>{batchData.batch.id}</code> • Status: <strong>{batchData.batch.status}</strong> •
                  Class Analysis: <strong>{batchData.batch.class_analysis_status}</strong> •
                  Completed: {batchData.batch.completed_jobs}/{batchData.batch.total_jobs} (Max Concurrent: {batchData.batch.max_concurrent_jobs})
                </p>
              )}
            </div>
            {activeBatchId && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" style={btnSecondary} onClick={() => handleBatchControl('pause')}><Pause size={14} /> Pause</button>
                <button type="button" style={btnSecondary} onClick={() => handleBatchControl('resume')}><Play size={14} /> Resume</button>
                <button type="button" style={btnSecondary} onClick={() => handleBatchControl('retry-failed')}><RefreshCw size={14} /> Retry Failed</button>
                <button type="button" style={btnSecondary} onClick={() => handleBatchControl('cancel')}><XCircle size={14} /> Cancel</button>
              </div>
            )}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
            <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '8px' }}>Roll No</th>
                  <th style={{ padding: '8px' }}>Student</th>
                  <th style={{ padding: '8px' }}>Status</th>
                  <th style={{ padding: '8px' }}>Completed Layer</th>
                  <th style={{ padding: '8px' }}>Attempts</th>
                  <th style={{ padding: '8px' }}>Error</th>
                </tr>
              </thead>
              <tbody>
                {(batchData?.jobs || []).map((j) => (
                  <tr key={j.job_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '8px', fontFamily: 'monospace' }}>{j.student_roll_number}</td>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{j.student_name}</td>
                    <td style={{ padding: '8px' }}>{j.status}</td>
                    <td style={{ padding: '8px' }}>Layer {j.completed_layers || 0} / 9</td>
                    <td style={{ padding: '8px' }}>{j.attempt_count}</td>
                    <td style={{ padding: '8px', color: '#dc2626' }}>{j.last_error || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CLASS & TEACHER INTELLIGENCE DASHBOARDS */}
      {stageTab === 'class-teacher' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {classReport ? (
            <div style={panelStyle}>
              <h3 style={{ margin: '0 0 12px', color: '#0284c7' }}>
                Class Intelligence ({classReport.class_name} {classReport.section_name} • {classReport.subject_name})
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                <div style={{ padding: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
                  <small style={{ color: '#64748b' }}>Evaluated Students</small>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#0f172a' }}>{classReport.students_evaluated}</div>
                </div>
                <div style={{ padding: '12px', background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '10px' }}>
                  <small style={{ color: '#0369a1' }}>Class Average</small>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#0284c7' }}>{classReport.class_average}</div>
                </div>
                <div style={{ padding: '12px', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '10px' }}>
                  <small style={{ color: '#047857' }}>Highest Marks</small>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#059669' }}>{classReport.highest_marks}</div>
                </div>
                <div style={{ padding: '12px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px' }}>
                  <small style={{ color: '#b45309' }}>Lowest Marks</small>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#d97706' }}>{classReport.lowest_marks}</div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '14px' }}>
                <div>
                  <h4 style={{ margin: '0 0 8px', color: '#d97706' }}>Common Conceptual Weaknesses</h4>
                  <ul>
                    {(classReport.interpretation?.common_conceptual_weaknesses || []).map((g, i) => <li key={i}>{g}</li>)}
                  </ul>
                  <h4 style={{ margin: '12px 0 8px', color: '#059669' }}>Topics Understood by Most</h4>
                  <ul>
                    {(classReport.interpretation?.topics_understood_by_most || []).map((g, i) => <li key={i}>{g}</li>)}
                  </ul>
                </div>
                <div>
                  <h4 style={{ margin: '0 0 8px', color: '#0284c7' }}>Topics Misunderstood & Collective Revision</h4>
                  <ul>
                    {(classReport.interpretation?.collective_revision_areas || classReport.interpretation?.topics_misunderstood_by_many || []).map((g, i) => <li key={i}>{g}</li>)}
                  </ul>
                  <p style={{ fontSize: '0.86rem', color: '#334155' }}>
                    {classReport.interpretation?.institutional_summary}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div style={panelStyle}>Class intelligence report will appear here after an evaluation batch completes.</div>
          )}

          {teacherReport && (
            <div style={panelStyle}>
              <h3 style={{ margin: '0 0 12px', color: '#059669' }}>Teacher Perspective & Reteaching Action Plan</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '12px' }}>
                <div>
                  <h4 style={{ color: '#d97706' }}>Topics Needing Reteaching</h4>
                  <ul>
                    {Object.entries(teacherReport.report?.topics_to_reteach_frequency || {}).map(([topic, cnt]) => (
                      <li key={topic}>{topic} ({cnt} students)</li>
                    ))}
                  </ul>
                  <h4 style={{ color: '#dc2626' }}>Common Conceptual Weaknesses</h4>
                  <ul>{(teacherReport.report?.common_weaknesses || []).map((t, i) => <li key={i}>{t}</li>)}</ul>
                </div>
                <div>
                  <h4 style={{ color: '#0284c7' }}>Suggested Classroom Interventions</h4>
                  <ul>
                    {(teacherReport.report?.classroom_interventions || []).map((item, i) => (
                      <li key={i}>
                        <strong>{item.topic}:</strong> {item.recommended_approach || item.issue_observed}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PRINCIPAL PERSPECTIVE */}
      {stageTab === 'principal' && (
        <div style={panelStyle}>
          <h3 style={{ margin: '0 0 12px', color: '#d97706' }}>Principal Institutional Intelligence</h3>
          {principalReport ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p style={{ margin: 0 }}>{principalReport.report?.institutional_summary}</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '14px' }}>
                <div>
                  <h4 style={{ color: '#dc2626' }}>Students Requiring Remedial Support</h4>
                  <ul>{(principalReport.report?.students_requiring_support || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
                <div>
                  <h4 style={{ color: '#0284c7' }}>Institutional Attention & Revision Areas</h4>
                  <ul>{(principalReport.report?.collective_revision_areas || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
                <div>
                  <h4 style={{ color: '#059669' }}>Recommended Remedial Actions</h4>
                  <ul>{(principalReport.report?.remedial_recommendations || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
              </div>
            </div>
          ) : (
            <p style={{ color: '#64748b' }}>Principal perspective report will populate automatically when batch analysis completes.</p>
          )}
        </div>
      )}

      {/* INDIVIDUAL STUDENT DEEP REPORT */}
      {stageTab === 'student-report' && (
        <div style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
            <h3 style={{ margin: 0, color: '#0284c7' }}>Individual Student Academic Intelligence Report</h3>
            <select
              value={selectedStudentUuid}
              onChange={(e) => setSelectedStudentUuid(e.target.value)}
              style={{ ...inputStyle, width: '280px' }}
            >
              <option value="">-- Select Evaluated Student --</option>
              {(classReport?.student_summaries || evaluations.filter((e) => e.student_uuid)).map((s) => (
                <option key={s.student_uuid} value={s.student_uuid}>
                  {s.student_roll_number} — {s.student_name} ({s.marks_obtained ?? s.total_actual_marks})
                </option>
              ))}
            </select>
          </div>

          {studentReport ? (() => {
            const mentor = studentReport.report?.layer6_student_mentor || {};
            const qList = studentReport.report?.layer3_questions?.analyses || [];
            const summaryText = studentReport.report?.layer9_report_summary?.student_report_summary || '';
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ padding: '14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ fontSize: '1.1rem', color: '#0f172a' }}>{studentReport.student_name}</strong> (Roll: <code>{studentReport.student_roll_number}</code>)
                    <div style={{ fontSize: '0.82rem', color: '#64748b' }}>Grid ID: {studentReport.grid_sheet_id} • Student UUID: {studentReport.student_uuid}</div>
                  </div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#059669' }}>
                    {studentReport.marks_obtained} / {studentReport.maximum_marks} ({studentReport.percentage}%)
                  </div>
                </div>
                {summaryText && <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155' }}>{summaryText}</p>}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
                  <div style={{ padding: '12px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                    <h4 style={{ margin: '0 0 8px', color: '#059669' }}>What Student Understands</h4>
                    <ul>{(mentor.what_student_understands || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fde68a' }}>
                    <h4 style={{ margin: '0 0 8px', color: '#d97706' }}>Partially Understood</h4>
                    <ul>{(mentor.what_student_partially_understands || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca' }}>
                    <h4 style={{ margin: '0 0 8px', color: '#dc2626' }}>Does Not Understand</h4>
                    <ul>{(mentor.what_student_does_not_understand || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', background: '#f0f9ff', border: '1px solid #bae6fd' }}>
                    <h4 style={{ margin: '0 0 8px', color: '#0284c7' }}>Recommended Study Plan</h4>
                    <ul>
                      {(mentor.what_student_should_study || []).map((item, i) => (
                        <li key={i}>
                          <strong>{item.topic}:</strong> {item.concept_explanation || item.learning_objective}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div>
                  <h4 style={{ margin: '0 0 8px', color: '#0f172a' }}>Question-Level Diagnosis & Evidence</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {qList.map((qb, i) => (
                      <div key={i} style={{ padding: '10px 14px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <strong>{qb.question_number} • {qb.topic}</strong>
                          <span>Marks: {qb.teacher_marks}/{qb.allocated_marks} • <code>{qb.understanding_classification}</code></span>
                        </div>
                        <p style={{ margin: '2px 0', fontSize: '0.84rem', color: '#334155' }}>{qb.explanation_of_mistake || qb.identified_mistake}</p>
                        <small style={{ color: '#64748b' }}>Evidence ({qb.page_reference}): {qb.evidence_from_answer} — Improve: {qb.suggested_improvement}</small>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })() : (
            <p style={{ color: '#64748b' }}>Select a student whose 9-layer analysis has completed.</p>
          )}
        </div>
      )}

      {/* MANUAL CORRECTION & MAPPING AUDIT MODAL */}
      {correctModalEval && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ ...panelStyle, maxWidth: '640px', width: '100%', maxHeight: '85vh', overflowY: 'auto' }}>
            <h3 style={{ margin: '0 0 12px', color: '#0284c7' }}>Audited Manual Evaluation Correction</h3>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Mapped Registered Student</label>
            <select style={{ ...inputStyle, marginBottom: '12px' }} value={correctStudentUuid} onChange={(e) => setCorrectStudentUuid(e.target.value)}>
              <option value="">-- Select Student --</option>
              {enrolledStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.rollNo || 'NoRoll'} — {s.studentName} ({s.grade} {s.section})
                </option>
              ))}
            </select>

            {correctRows.length > 0 && (
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>Question Marks</label>
                {correctRows.map((r, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ width: '90px' }}>{r.question_number}</span>
                    <span style={{ width: '90px', color: '#64748b' }}>Max: {r.allocated_marks}</span>
                    <input style={inputStyle} type="number" step="0.5" value={r.actual_marks} onChange={(e) => {
                      const next = [...correctRows];
                      next[idx] = { ...r, actual_marks: e.target.value };
                      setCorrectRows(next);
                    }} />
                  </div>
                ))}
              </div>
            )}

            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>Reason for Correction (Recorded in Audit Log) *</label>
            <input style={{ ...inputStyle, marginBottom: '14px' }} value={correctReason} onChange={(e) => setCorrectReason(e.target.value)} placeholder="e.g. Resolved roll number scan mismatch and confirmed teacher awarded marks" />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" style={btnSecondary} onClick={() => setCorrectModalEval(null)}>Cancel</button>
              <button type="button" style={btnPrimary} disabled={busy} onClick={handleSaveManualCorrection}>Save Audited Correction</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
