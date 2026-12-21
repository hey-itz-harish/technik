import React, { useState, useEffect, useCallback } from 'react';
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
  background: 'rgba(10, 25, 47, 0.85)',
  border: '1px solid rgba(56, 189, 248, 0.2)',
  borderRadius: '14px',
  padding: '20px',
  color: '#e2e8f0'
};

const inputStyle = {
  width: '100%',
  padding: '9px 12px',
  borderRadius: '8px',
  border: '1px solid rgba(148, 163, 184, 0.28)',
  background: 'rgba(15, 23, 42, 0.8)',
  color: '#f8fafc',
  fontSize: '0.88rem'
};

const btnPrimary = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '9px 16px',
  borderRadius: '8px',
  border: 'none',
  background: 'linear-gradient(135deg, #0284c7, #0ea5e9)',
  color: '#fff',
  fontWeight: 600,
  fontSize: '0.85rem',
  cursor: 'pointer'
};

const btnSecondary = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '8px 14px',
  borderRadius: '8px',
  border: '1px solid rgba(148, 163, 184, 0.35)',
  background: 'rgba(15, 23, 42, 0.65)',
  color: '#e2e8f0',
  fontWeight: 500,
  fontSize: '0.82rem',
  cursor: 'pointer'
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
export default function AcademicIntelligenceWorkspace({ schoolProfile, enrolledStudents = [] }) {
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
  const loadBaseData = useCallback(async () => {
    try {
      const [sRes, eRes] = await Promise.all([
        getAcademicIntelStructureApi(),
        listIntelExaminationsApi()
      ]);
      if (sRes?.success) setStructure(sRes);
      if (eRes?.success) {
        setExaminations(eRes.examinations || []);
        if (!selectedExamId && eRes.examinations?.length > 0) {
          setSelectedExamId(eRes.examinations[0].id);
        }
      }
    } catch (err) {
      notify('error', err.message || 'Failed to load academic workspace');
    }
  }, [selectedExamId]);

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
      if (detail.batches?.length > 0 && !activeBatchId) {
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
  }, [activeBatchId]);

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
      if (!selectedStudentUuid && cRes.student_summaries?.length > 0) {
        setSelectedStudentUuid(cRes.student_summaries[0].student_uuid);
      }
    }
    if (tRes?.success) setTeacherReport(tRes);
    if (pRes?.success) setPrincipalReport(pRes);
  }, [selectedStudentUuid]);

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
    if (!qpFile) {
      notify('error', 'Please attach the Question Paper document (PDF, DOCX, JPG, or PNG).');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('question_paper', qpFile);
      if (syllabusFile) fd.append('syllabus', syllabusFile);
      Object.entries(createHints).forEach(([k, v]) => {
        if (String(v).trim() !== '') fd.append(k, String(v).trim());
      });
      const res = await createIntelExaminationApi(fd);
      notify('success', `Examination created (${res.questions?.length || 0} questions extracted). Please verify metadata & marks.`);
      setQpFile(null);
      setSyllabusFile(null);
      await loadBaseData();
      setSelectedExamId(res.examination_id);
      await loadSelectedExamData(res.examination_id);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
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
  const handleVerifyExam = async (publish) => {
    if (!selectedExamId || !editableExam) return;
    setBusy(true);
    try {
      await verifyIntelExaminationApi(selectedExamId, {
        ...editableExam,
        maximum_marks: Number(editableExam.maximum_marks),
        questions: (editableExam.questions || []).map((q) => ({
          ...q,
          allocated_marks: Number(q.allocated_marks)
        })),
        publish
      });
      notify('success', publish ? 'Examination verified & published.' : 'Examination verified.');
      await loadBaseData();
      await loadSelectedExamData(selectedExamId);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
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
    if (!selectedExamId) return;
    setBusy(true);
    try {
      const res = await mapExaminationTopicsApi(selectedExamId, syllabusFile);
      setEditableMappings(res.mappings || []);
      notify('success', 'Syllabus extracted and question-to-topic mappings generated from uploaded syllabus.');
      setSyllabusFile(null);
      await loadSelectedExamData(selectedExamId);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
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
    if (!selectedExamId) return;
    setBusy(true);
    try {
      await verifyQuestionTopicMappingsApi(selectedExamId, editableMappings);
      notify('success', 'Question-to-topic mappings verified cleanly.');
      await loadSelectedExamData(selectedExamId);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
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
    if (!selectedExamId) return;
    setBusy(true);
    try {
      const res = await generateStudentGridSheetsApi(selectedExamId, gridFilter);
      notify('success', `Grid sheets ready: ${res.created} newly generated, ${res.reused} existing reused.`);
      await loadSelectedExamData(selectedExamId);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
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
    if (!selectedExamId) return;
    if (bulkGrids.length === 0 && bulkAnswers.length === 0 && bulkMarking.length === 0) {
      notify('error', 'Select completed grid sheets, evaluated answer sheets, or marking scheme files.');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      bulkGrids.forEach((f) => fd.append('completed_grids', f));
      bulkAnswers.forEach((f) => fd.append('answer_sheets', f));
      bulkMarking.forEach((f) => fd.append('marking_scheme', f));
      const res = await bulkUploadEvaluationsApi(selectedExamId, fd);
      notify('success', `Processed ${res.evaluations?.length || 0} completed grids and ${res.answer_sheets?.length || 0} answer sheets.`);
      setBulkGrids([]);
      setBulkAnswers([]);
      setBulkMarking([]);
      await loadSelectedExamData(selectedExamId);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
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
    if (!selectedExamId) return;
    setBusy(true);
    try {
      const res = await startAnalysisBatchApi(selectedExamId);
      setActiveBatchId(res.batch_id);
      setStageTab('queue');
      notify('success', `Batch ${res.batch_id} started (${res.total_jobs} verified students, max ${res.max_concurrent_jobs} concurrent jobs).`);
      await refreshBatchStatus(res.batch_id);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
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
    if (!activeBatchId) return;
    setBusy(true);
    try {
      await controlBatchApi(activeBatchId, action);
      notify('success', `Batch action "${action}" applied cleanly.`);
      await refreshBatchStatus(activeBatchId);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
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
    if (!correctModalEval || !correctReason.trim()) {
      notify('error', 'Audit reason is mandatory for manual evaluation corrections.');
      return;
    }
    setBusy(true);
    try {
      await manualCorrectEvaluationApi(correctModalEval.id, {
        student_uuid: correctStudentUuid,
        rows: correctRows.map((r) => ({
          question_number: r.question_number,
          allocated_marks: Number(r.allocated_marks),
          actual_marks: Number(r.actual_marks)
        })),
        reason: correctReason.trim()
      });
      setCorrectModalEval(null);
      setCorrectReason('');
      notify('success', 'Correction saved & audited. Record re-verified.');
      await loadSelectedExamData(selectedExamId);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const syllabusTopicsList = (examDetail?.syllabus?.chapters || []).flatMap((ch) => ch.topics || []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header & School Context */}
      <div style={{ ...panelStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Sparkles size={20} color="#38bdf8" />
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#f8fafc' }}>
              Academic Assessment & AI Learning Intelligence Platform
            </h2>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#94a3b8' }}>
            School: <strong style={{ color: '#e2e8f0' }}>{structure.school?.school_name || schoolProfile?.schoolName || 'Partner School'}</strong>
            {' • '}Code: <code style={{ color: '#38bdf8' }}>{structure.school?.school_code || schoolProfile?.schoolCode || 'AUTO'}</code>
            {' • '}Registered Students: <strong style={{ color: '#34d399' }}>{enrolledStudents.length}</strong>
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <select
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
            <Plus size={15} /> School Structure
          </button>
          <button type="button" style={btnSecondary} onClick={loadBaseData}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* Notifications */}
      {banner.text && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '10px',
          background: banner.type === 'error' ? 'rgba(239, 68, 68, 0.16)' : 'rgba(16, 185, 129, 0.16)',
          border: `1px solid ${banner.type === 'error' ? '#ef4444' : '#10b981'}`,
          color: banner.type === 'error' ? '#fecaca' : '#a7f3d0',
          fontSize: '0.88rem'
        }}>
          {banner.text}
        </div>
      )}

      {/* Collapsible Stage 1 School Structure Setup */}
      {showSetupBar && (
        <div style={{ ...panelStyle, borderColor: 'rgba(16, 185, 129, 0.35)' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1rem', color: '#34d399' }}>
            Stage 1: School Academic Structure (Years, Classes, Sections & Teachers)
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Add Academic Year</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input style={inputStyle} value={newYearLabel} onChange={(e) => setNewYearLabel(e.target.value)} placeholder="e.g. 2026-27" />
                <button type="button" style={btnSecondary} onClick={async () => {
                  await createAcademicYearApi({ year_label: newYearLabel });
                  await loadBaseData();
                  notify('success', 'Academic year saved.');
                }}>Add</button>
              </div>
              <small style={{ color: '#94a3b8' }}>Active: {(structure.academic_years || []).map((y) => y.year_label).join(', ') || 'None yet'}</small>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Add Class & Sections</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input style={inputStyle} value={newClassName} onChange={(e) => setNewClassName(e.target.value)} placeholder="Class 6" />
                <input style={inputStyle} value={newSectionsCsv} onChange={(e) => setNewSectionsCsv(e.target.value)} placeholder="A, B" />
                <button type="button" style={btnSecondary} onClick={async () => {
                  if (!newClassName.trim()) return;
                  await createSchoolClassApi({
                    class_name: newClassName,
                    sections: newSectionsCsv.split(',').map((s) => s.trim()).filter(Boolean)
                  });
                  setNewClassName('');
                  await loadBaseData();
                  notify('success', 'Class & sections added.');
                }}>Add</button>
              </div>
              <small style={{ color: '#94a3b8' }}>
                Classes: {(structure.classes || []).map((c) => `${c.class_name}(${(c.sections || []).map((s) => s.section_name).join('/')})`).join(', ') || 'None'}
              </small>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Add Subject Teacher</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input style={inputStyle} value={newTeacherName} onChange={(e) => setNewTeacherName(e.target.value)} placeholder="Teacher Name" />
                <input style={inputStyle} value={newTeacherSubject} onChange={(e) => setNewTeacherSubject(e.target.value)} placeholder="Mathematics" />
                <button type="button" style={btnSecondary} onClick={async () => {
                  if (!newTeacherName.trim()) return;
                  await createSchoolTeacherApi({ name: newTeacherName, subject_specialization: newTeacherSubject });
                  setNewTeacherName('');
                  await loadBaseData();
                  notify('success', 'Teacher added.');
                }}>Add</button>
              </div>
              <small style={{ color: '#94a3b8' }}>Teachers: {(structure.teachers || []).length}</small>
            </div>
          </div>
        </div>
      )}

      {/* Stage Switcher Navigation */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {[
          { id: 'examinations', label: '1-3. Exam & Syllabus Mapping', icon: BookOpen },
          { id: 'grids', label: '4. Student Grid Sheets', icon: FileText },
          { id: 'uploads', label: '5-8. Bulk Upload & Verification', icon: Upload },
          { id: 'queue', label: '9. AI Batch Queue & Layers', icon: Layers },
          { id: 'class-teacher', label: 'Class & Teacher Intelligence', icon: BarChart3 },
          { id: 'principal', label: 'Principal Overview', icon: ShieldCheck },
          { id: 'student-report', label: 'Student Deep Report', icon: GraduationCap }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = stageTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStageTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 14px',
                borderRadius: '10px',
                border: active ? '1px solid #38bdf8' : '1px solid rgba(148,163,184,0.2)',
                background: active ? 'rgba(14, 165, 233, 0.22)' : 'rgba(15, 23, 42, 0.65)',
                color: active ? '#f8fafc' : '#94a3b8',
                fontWeight: active ? 600 : 500,
                fontSize: '0.82rem',
                cursor: 'pointer'
              }}
            >
              <Icon size={15} /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* STAGE 2 & 3: EXAM CREATION, STRUCTURE VERIFICATION & SYLLABUS MAPPING */}
      {stageTab === 'examinations' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
          <form onSubmit={handleCreateExam} style={panelStyle}>
            <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', color: '#38bdf8' }}>
              Stage 2: Create Examination (Upload Question Paper & Syllabus)
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', marginBottom: '12px' }}>
              <input style={inputStyle} placeholder="Academic Year (e.g. 2026-27)" value={createHints.academic_year} onChange={(e) => setCreateHints({ ...createHints, academic_year: e.target.value })} />
              <input style={inputStyle} placeholder="Class (auto-detected if blank)" value={createHints.class_name} onChange={(e) => setCreateHints({ ...createHints, class_name: e.target.value })} />
              <input style={inputStyle} placeholder="Section (e.g. A)" value={createHints.section_name} onChange={(e) => setCreateHints({ ...createHints, section_name: e.target.value })} />
              <input style={inputStyle} placeholder="Exam Name (auto-detected if blank)" value={createHints.examination_name} onChange={(e) => setCreateHints({ ...createHints, examination_name: e.target.value })} />
              <input style={inputStyle} placeholder="Subject (auto-detected if blank)" value={createHints.subject_name} onChange={(e) => setCreateHints({ ...createHints, subject_name: e.target.value })} />
              <input style={inputStyle} type="number" step="0.5" placeholder="Max Marks (auto if blank)" value={createHints.maximum_marks} onChange={(e) => setCreateHints({ ...createHints, maximum_marks: e.target.value })} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginBottom: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '6px', color: '#cbd5e1' }}>
                  Question Paper (PDF, DOCX, JPG, PNG) *
                </label>
                <input type="file" accept=".pdf,.docx,.doc,.jpg,.jpeg,.png" onChange={(e) => setQpFile(e.target.files?.[0] || null)} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '6px', color: '#cbd5e1' }}>
                  Syllabus / Topics Document (PDF, DOCX, JPG, PNG)
                </label>
                <input type="file" accept=".pdf,.docx,.doc,.jpg,.jpeg,.png" onChange={(e) => setSyllabusFile(e.target.files?.[0] || null)} />
              </div>
            </div>
            <button type="submit" style={btnPrimary} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              Extract & Create Examination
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
                    <p style={{ margin: '6px 0 0', color: '#fbbf24', fontSize: '0.82rem' }}>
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
                    <tr style={{ borderBottom: '1px solid rgba(148,163,184,0.2)', textAlign: 'left', color: '#94a3b8' }}>
                      <th style={{ padding: '8px' }}>Sec</th>
                      <th style={{ padding: '8px' }}>Q No</th>
                      <th style={{ padding: '8px' }}>Sub</th>
                      <th style={{ padding: '8px' }}>Question Text</th>
                      <th style={{ padding: '8px', width: '110px' }}>Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(editableExam.questions || []).map((q, idx) => (
                      <tr key={q.id || idx} style={{ borderBottom: '1px solid rgba(148,163,184,0.1)' }}>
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
              <div style={{ marginTop: '20px', borderTop: '1px solid rgba(148,163,184,0.2)', paddingTop: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                  <h4 style={{ margin: 0, color: '#38bdf8' }}>Stage 3: Syllabus Hierarchy & Question-to-Topic Mapping</h4>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input type="file" accept=".pdf,.docx,.doc,.jpg,.jpeg,.png" onChange={(e) => setSyllabusFile(e.target.files?.[0] || null)} />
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
                        <tr style={{ borderBottom: '1px solid rgba(148,163,184,0.2)', textAlign: 'left', color: '#94a3b8' }}>
                          <th style={{ padding: '8px' }}>Question</th>
                          <th style={{ padding: '8px' }}>Syllabus Topic</th>
                          <th style={{ padding: '8px' }}>Subtopic / Learning Objective</th>
                          <th style={{ padding: '8px' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {editableMappings.map((m, idx) => (
                          <tr key={m.id || idx} style={{ borderBottom: '1px solid rgba(148,163,184,0.1)' }}>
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
                            <td style={{ padding: '8px', color: '#cbd5e1' }}>
                              {m.subtopic_name || m.learning_objective || 'Curriculum Objective'}
                            </td>
                            <td style={{ padding: '8px' }}>
                              <span style={{
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontSize: '0.75rem',
                                background: m.mapping_status === 'REVIEW_REQUIRED' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                                color: m.mapping_status === 'REVIEW_REQUIRED' ? '#fbbf24' : '#34d399'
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
                  <p style={{ fontSize: '0.84rem', color: '#94a3b8' }}>Upload a syllabus document to populate topics and map every exam question.</p>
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
            <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#38bdf8' }}>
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
                <tr style={{ borderBottom: '1px solid rgba(148,163,184,0.2)', textAlign: 'left', color: '#94a3b8' }}>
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
                  <tr key={g.id} style={{ borderBottom: '1px solid rgba(148,163,184,0.1)' }}>
                    <td style={{ padding: '8px', fontFamily: 'monospace', color: '#38bdf8' }}>{g.id}</td>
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
            <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', color: '#38bdf8' }}>
              Stages 6–8: Bulk Upload Completed Grids & Evaluated Answer Sheets
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginBottom: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '6px' }}>Completed Grid Sheets (XLSX, PDF, PNG, JPG, ZIP)</label>
                <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.xlsx,.zip" onChange={(e) => setBulkGrids(Array.from(e.target.files || []))} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '6px' }}>Evaluated Student Answer Sheets (PDF, PNG, JPG, DOCX, ZIP)</label>
                <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.docx,.doc,.zip" onChange={(e) => setBulkAnswers(Array.from(e.target.files || []))} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '6px' }}>Optional Marking Scheme / Model Answers</label>
                <input type="file" multiple accept=".pdf,.docx,.doc,.png,.jpg,.jpeg,.txt" onChange={(e) => setBulkMarking(Array.from(e.target.files || []))} />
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
                  <tr style={{ borderBottom: '1px solid rgba(148,163,184,0.2)', textAlign: 'left', color: '#94a3b8' }}>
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
                    <tr key={ev.id} style={{ borderBottom: '1px solid rgba(148,163,184,0.1)' }}>
                      <td style={{ padding: '8px', fontFamily: 'monospace' }}>{ev.student_roll_number || '—'}</td>
                      <td style={{ padding: '8px', fontWeight: 600 }}>{ev.student_name || 'Unmatched'}</td>
                      <td style={{ padding: '8px', fontFamily: 'monospace' }}>{ev.grid_sheet_id || '—'}</td>
                      <td style={{ padding: '8px' }}>{ev.total_actual_marks} / {ev.total_allocated_marks} ({ev.percentage}%)</td>
                      <td style={{ padding: '8px', color: '#fbbf24', maxWidth: '280px' }}>
                        {[...(ev.mismatch_flags || []), ...(ev.validation_errors || [])].join('; ') || 'Clean'}
                      </td>
                      <td style={{ padding: '8px' }}>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          background: ev.status === 'VERIFIED' ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.2)',
                          color: ev.status === 'VERIFIED' ? '#34d399' : '#fbbf24'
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
              <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#38bdf8' }}>
                Persistent Evaluation Queue & 9-Layer Claude Orchestrator
              </h3>
              {batchData?.batch && (
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#94a3b8' }}>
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
                <tr style={{ borderBottom: '1px solid rgba(148,163,184,0.2)', textAlign: 'left', color: '#94a3b8' }}>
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
                  <tr key={j.job_id} style={{ borderBottom: '1px solid rgba(148,163,184,0.1)' }}>
                    <td style={{ padding: '8px', fontFamily: 'monospace' }}>{j.student_roll_number}</td>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{j.student_name}</td>
                    <td style={{ padding: '8px' }}>{j.status}</td>
                    <td style={{ padding: '8px' }}>Layer {j.completed_layers || 0} / 9</td>
                    <td style={{ padding: '8px' }}>{j.attempt_count}</td>
                    <td style={{ padding: '8px', color: '#fca5a5' }}>{j.last_error || '—'}</td>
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
              <h3 style={{ margin: '0 0 12px', color: '#38bdf8' }}>
                Class Intelligence ({classReport.class_name} {classReport.section_name} • {classReport.subject_name})
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                <div style={{ padding: '12px', background: 'rgba(15,23,42,0.7)', borderRadius: '10px' }}>
                  <small style={{ color: '#94a3b8' }}>Evaluated Students</small>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{classReport.students_evaluated}</div>
                </div>
                <div style={{ padding: '12px', background: 'rgba(15,23,42,0.7)', borderRadius: '10px' }}>
                  <small style={{ color: '#94a3b8' }}>Class Average</small>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#38bdf8' }}>{classReport.class_average}</div>
                </div>
                <div style={{ padding: '12px', background: 'rgba(15,23,42,0.7)', borderRadius: '10px' }}>
                  <small style={{ color: '#94a3b8' }}>Highest Marks</small>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#34d399' }}>{classReport.highest_marks}</div>
                </div>
                <div style={{ padding: '12px', background: 'rgba(15,23,42,0.7)', borderRadius: '10px' }}>
                  <small style={{ color: '#94a3b8' }}>Lowest Marks</small>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#fbbf24' }}>{classReport.lowest_marks}</div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                <div>
                  <h4 style={{ margin: '0 0 8px', color: '#fbbf24' }}>Common Conceptual Weaknesses</h4>
                  <ul>
                    {(classReport.interpretation?.common_conceptual_weaknesses || []).map((g, i) => <li key={i}>{g}</li>)}
                  </ul>
                  <h4 style={{ margin: '12px 0 8px', color: '#34d399' }}>Topics Understood by Most</h4>
                  <ul>
                    {(classReport.interpretation?.topics_understood_by_most || []).map((g, i) => <li key={i}>{g}</li>)}
                  </ul>
                </div>
                <div>
                  <h4 style={{ margin: '0 0 8px', color: '#38bdf8' }}>Topics Misunderstood & Collective Revision</h4>
                  <ul>
                    {(classReport.interpretation?.collective_revision_areas || classReport.interpretation?.topics_misunderstood_by_many || []).map((g, i) => <li key={i}>{g}</li>)}
                  </ul>
                  <p style={{ fontSize: '0.86rem', color: '#cbd5e1' }}>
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
              <h3 style={{ margin: '0 0 12px', color: '#34d399' }}>Teacher Perspective & Reteaching Action Plan</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                <div>
                  <h4 style={{ color: '#fbbf24' }}>Topics Needing Reteaching</h4>
                  <ul>
                    {Object.entries(teacherReport.report?.topics_to_reteach_frequency || {}).map(([topic, cnt]) => (
                      <li key={topic}>{topic} ({cnt} students)</li>
                    ))}
                  </ul>
                  <h4 style={{ color: '#f87171' }}>Common Conceptual Weaknesses</h4>
                  <ul>{(teacherReport.report?.common_weaknesses || []).map((t, i) => <li key={i}>{t}</li>)}</ul>
                </div>
                <div>
                  <h4 style={{ color: '#38bdf8' }}>Suggested Classroom Interventions</h4>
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
          <h3 style={{ margin: '0 0 12px', color: '#f59e0b' }}>Principal Institutional Intelligence</h3>
          {principalReport ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p style={{ margin: 0 }}>{principalReport.report?.institutional_summary}</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                <div>
                  <h4 style={{ color: '#ef4444' }}>Students Requiring Remedial Support</h4>
                  <ul>{(principalReport.report?.students_requiring_support || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
                <div>
                  <h4 style={{ color: '#38bdf8' }}>Institutional Attention & Revision Areas</h4>
                  <ul>{(principalReport.report?.collective_revision_areas || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
                <div>
                  <h4 style={{ color: '#34d399' }}>Recommended Remedial Actions</h4>
                  <ul>{(principalReport.report?.remedial_recommendations || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
              </div>
            </div>
          ) : (
            <p style={{ color: '#94a3b8' }}>Principal perspective report will populate automatically when batch analysis completes.</p>
          )}
        </div>
      )}

      {/* INDIVIDUAL STUDENT DEEP REPORT */}
      {stageTab === 'student-report' && (
        <div style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
            <h3 style={{ margin: 0, color: '#38bdf8' }}>Individual Student Academic Intelligence Report</h3>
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
                <div style={{ padding: '14px', borderRadius: '10px', background: 'rgba(15,23,42,0.7)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ fontSize: '1.1rem' }}>{studentReport.student_name}</strong> (Roll: <code>{studentReport.student_roll_number}</code>)
                    <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>Grid ID: {studentReport.grid_sheet_id} • Student UUID: {studentReport.student_uuid}</div>
                  </div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#34d399' }}>
                    {studentReport.marks_obtained} / {studentReport.maximum_marks} ({studentReport.percentage}%)
                  </div>
                </div>
                {summaryText && <p style={{ margin: 0, fontSize: '0.9rem', color: '#e2e8f0' }}>{summaryText}</p>}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
                  <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid rgba(16,185,129,0.3)' }}>
                    <h4 style={{ margin: '0 0 8px', color: '#34d399' }}>What Student Understands</h4>
                    <ul>{(mentor.what_student_understands || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid rgba(245,158,11,0.3)' }}>
                    <h4 style={{ margin: '0 0 8px', color: '#fbbf24' }}>Partially Understood</h4>
                    <ul>{(mentor.what_student_partially_understands || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid rgba(239,68,68,0.3)' }}>
                    <h4 style={{ margin: '0 0 8px', color: '#f87171' }}>Does Not Understand</h4>
                    <ul>{(mentor.what_student_does_not_understand || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid rgba(56,189,248,0.3)' }}>
                    <h4 style={{ margin: '0 0 8px', color: '#38bdf8' }}>Recommended Study Plan</h4>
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
                  <h4 style={{ margin: '0 0 8px' }}>Question-Level Diagnosis & Evidence</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {qList.map((qb, i) => (
                      <div key={i} style={{ padding: '10px 14px', borderRadius: '8px', background: 'rgba(15,23,42,0.55)', border: '1px solid rgba(148,163,184,0.15)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <strong>{qb.question_number} • {qb.topic}</strong>
                          <span>Marks: {qb.teacher_marks}/{qb.allocated_marks} • <code>{qb.understanding_classification}</code></span>
                        </div>
                        <p style={{ margin: '2px 0', fontSize: '0.84rem', color: '#cbd5e1' }}>{qb.explanation_of_mistake || qb.identified_mistake}</p>
                        <small style={{ color: '#94a3b8' }}>Evidence ({qb.page_reference}): {qb.evidence_from_answer} — Improve: {qb.suggested_improvement}</small>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })() : (
            <p style={{ color: '#94a3b8' }}>Select a student whose 9-layer analysis has completed.</p>
          )}
        </div>
      )}

      {/* MANUAL CORRECTION & MAPPING AUDIT MODAL */}
      {correctModalEval && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(2, 6, 23, 0.8)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ ...panelStyle, maxWidth: '640px', width: '100%', maxHeight: '85vh', overflowY: 'auto' }}>
            <h3 style={{ margin: '0 0 12px', color: '#38bdf8' }}>Audited Manual Evaluation Correction</h3>
            <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '4px' }}>Mapped Registered Student</label>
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
                <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '6px' }}>Question Marks</label>
                {correctRows.map((r, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ width: '90px' }}>{r.question_number}</span>
                    <span style={{ width: '90px', color: '#94a3b8' }}>Max: {r.allocated_marks}</span>
                    <input style={inputStyle} type="number" step="0.5" value={r.actual_marks} onChange={(e) => {
                      const next = [...correctRows];
                      next[idx] = { ...r, actual_marks: e.target.value };
                      setCorrectRows(next);
                    }} />
                  </div>
                ))}
              </div>
            )}

            <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '4px' }}>Reason for Correction (Recorded in Audit Log) *</label>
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
