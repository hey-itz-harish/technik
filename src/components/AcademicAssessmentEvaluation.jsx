import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ChevronRight,
  ArrowLeft,
  Users,
  Award,
  ShieldAlert,
  Search,
  Filter,
  Download,
  Trash2,
  Edit3,
  Check,
  X,
  BookOpen,
  Calendar,
  Layers,
  GraduationCap,
  Loader2,
  ExternalLink,
  ChevronDown
} from 'lucide-react';
import {
  createAcademicAssessmentApi,
  getAcademicAssessmentsApi,
  getAcademicAssessmentByIdApi,
  getAssessmentStudentsApi,
  evaluateStudentAssessmentApi,
  promoteStudentAssessmentApi,
  debarStudentAssessmentApi,
  batchActionAssessmentApi,
  deleteAcademicAssessmentApi
} from '../services/api';
import AcademicIntelligenceWorkspace from './AcademicIntelligenceWorkspace';

/**
 * ============================================================================
 * Function      : AcademicAssessmentEvaluation
 * Module / Part : AcademicAssessmentEvaluation Component
 * Used In Pages : /schools (Schools.jsx)
 * Description   : School portal component for managing academic assessments, AI-scraped question papers, 6-property answer sheet evaluation grids, and student promote/debar workflows.
 * Parameters    : Props { schoolProfile, enrolledStudents = [] } and internal React state hooks
 * Returns       : Rendered JSX for either AcademicIntelligenceWorkspace (v2) or legacy V1 assessment views and modals
 * Conditions    :
 *   - Condition 1: Renders AcademicIntelligenceWorkspace when platformMode === 'v2', otherwise legacy V1 UI
 *   - Condition 2: Switches sub-views between 'list', 'create', and 'detail' (requires activeAssessment)
 *   - Condition 3: Conditionally renders loading spinners, empty states, grading modal, and promote/debar modal
 * Side Effects  : Fetches school assessments on schoolProfile?.id change and executes assessment CRUD/evaluation API calls
 * ============================================================================
 */
export default function AcademicAssessmentEvaluation({ schoolProfile, enrolledStudents = [] }) {
  const [platformMode, setPlatformMode] = useState('v2');
  // Navigation / sub-view state: 'list' | 'create' | 'detail'
  const [view, setView] = useState('list');
  const [assessments, setAssessments] = useState([]);
  const [loadingAssessments, setLoadingAssessments] = useState(false);
  const [activeAssessment, setActiveAssessment] = useState(null);

  // Creation Form State
  const [examName, setExamName] = useState('');
  const [targetClass, setTargetClass] = useState('');
  const [examDate, setExamDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');
  const [createdSummary, setCreatedSummary] = useState(null);

  // Student Evaluation & Grid State
  const [assessmentStudents, setAssessmentStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);

  // Evaluation Modal / Answer Sheet Grid Drawer State
  const [gradingStudent, setGradingStudent] = useState(null);
  const [gradingGrid, setGradingGrid] = useState([]);
  const [evaluatorNotes, setEvaluatorNotes] = useState('');
  const [isSavingEvaluation, setIsSavingEvaluation] = useState(false);
  const [evalSuccessMsg, setEvalSuccessMsg] = useState('');

  // Promote / Debar Modal State
  const [actionStudent, setActionStudent] = useState(null);
  const [actionType, setActionType] = useState(''); // 'promote' | 'debar'
  const [debarReason, setDebarReason] = useState('');
  const [promoteNextGrade, setPromoteNextGrade] = useState(false);
  const [nextGradeValue, setNextGradeValue] = useState('');
  const [actionRemarks, setActionRemarks] = useState('');
  const [isPerformingAction, setIsPerformingAction] = useState(false);

  // Extract distinct classes from existing student roster
  const availableClasses = useMemo(() => {
    const set = new Set();
    enrolledStudents.forEach((s) => {
      const cls = (s.grade || s.class || '').trim();
      if (cls) set.add(cls);
    });
    return Array.from(set).sort();
  }, [enrolledStudents]);

  // Load assessments for current school
  /**
   * ============================================================================
   * Function      : fetchAssessments
   * Module / Part : AcademicAssessmentEvaluation Component Helper
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Loads the list of academic assessments associated with the current school profile.
   * Parameters    : None (reads schoolProfile?.id from component scope)
   * Returns       : Promise<void> updating assessments and loadingAssessments state
   * Conditions    :
   *   - Condition 1: Falls back to empty string if schoolProfile?.id is undefined
   *   - Condition 2: Updates assessments state only when res && res.assessments is present
   *   - Condition 3: Logs errors to console and clears loadingAssessments in finally block
   * Side Effects  : Calls getAcademicAssessmentsApi, updates React state, logs to console.error on failure
   * ============================================================================
   */
  const fetchAssessments = async () => {
    try {
      setLoadingAssessments(true);
      const res = await getAcademicAssessmentsApi(schoolProfile?.id || '');
      if (res && res.assessments) {
        setAssessments(res.assessments);
      }
    } catch (err) {
      console.error('Failed to load academic assessments:', err);
    } finally {
      setLoadingAssessments(false);
    }
  };

  useEffect(() => {
    fetchAssessments();
  }, [schoolProfile?.id]);

  // Load student evaluations for selected assessment
  /**
   * ============================================================================
   * Function      : fetchStudentsForAssessment
   * Module / Part : AcademicAssessmentEvaluation Component Helper
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Fetches mapped student evaluation records for a specific assessment filtered by status.
   * Parameters    : asmId (string | number), statusFilter (from component state)
   * Returns       : Promise<void> updating assessmentStudents and loadingStudents state
   * Conditions    :
   *   - Condition 1: Passes asmId and current statusFilter to getAssessmentStudentsApi
   *   - Condition 2: Updates assessmentStudents state only when res && res.students is returned
   *   - Condition 3: Logs errors to console and resets loadingStudents to false in finally block
   * Side Effects  : Calls getAssessmentStudentsApi, updates React state, logs to console.error on failure
   * ============================================================================
   */
  const fetchStudentsForAssessment = async (asmId) => {
    try {
      setLoadingStudents(true);
      const res = await getAssessmentStudentsApi(asmId, statusFilter);
      if (res && res.students) {
        setAssessmentStudents(res.students);
      }
    } catch (err) {
      console.error('Failed to load assessment students:', err);
    } finally {
      setLoadingStudents(false);
    }
  };

  // Open detail view
  /**
   * ============================================================================
   * Function      : handleOpenAssessment
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Opens the detail evaluation grid view for the selected academic assessment.
   * Parameters    : asm (assessment object with id and metadata)
   * Returns       : void (transitions view state and triggers student list loading)
   * Conditions    :
   *   - Condition 1: Stores selected assessment in activeAssessment and sets view to 'detail'
   *   - Condition 2: Resets selectedStudentIds to an empty array before loading new records
   *   - Condition 3: Triggers fetchStudentsForAssessment with asm.id
   * Side Effects  : Updates activeAssessment, view, and selectedStudentIds state; triggers API fetch
   * ============================================================================
   */
  const handleOpenAssessment = (asm) => {
    setActiveAssessment(asm);
    setView('detail');
    setSelectedStudentIds([]);
    fetchStudentsForAssessment(asm.id);
  };

  // File selection & strict .doc / .docx check
  /**
   * ============================================================================
   * Function      : handleFileChange
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Validates the selected question paper Word document for extension and file size limits.
   * Parameters    : e (React file input ChangeEvent)
   * Returns       : void (updates selectedFile or fileError state)
   * Conditions    :
   *   - Condition 1: Returns early if no file is selected in e.target.files
   *   - Condition 2: Rejects files whose lowercase filename does not end with .doc or .docx
   *   - Condition 3: Rejects files larger than 25MB (25 * 1024 * 1024 bytes) and clears selectedFile
   * Side Effects  : Updates fileError and selectedFile React state
   * ============================================================================
   */
  const handleFileChange = (e) => {
    setFileError('');
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const fileName = file.name.toLowerCase();
    if (!fileName.endsWith('.doc') && !fileName.endsWith('.docx')) {
      setFileError('Invalid file type. Only Word documents (.doc or .docx) are allowed.');
      setSelectedFile(null);
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setFileError('File size exceeds the 25MB limit.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  // Handle Assessment Creation with AI Scrape
  /**
   * ============================================================================
   * Function      : handleCreateAssessment
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Validates form inputs, uploads the question paper Word document via FormData, and triggers AI scraping and student mapping.
   * Parameters    : e (React FormEvent); reads examName, targetClass, examDate, selectedFile, schoolProfile
   * Returns       : Promise<void> updating creation status, summary, and assessment list
   * Conditions    :
   *   - Condition 1: Requires non-empty examName.trim(), targetClass.trim(), and selectedFile before API submission
   *   - Condition 2: Appends schoolProfile.id to FormData only when available; checks res && res.success
   *   - Condition 3: Displays res?.error or caught err.message in createError and clears isSubmitting
   * Side Effects  : Calls e.preventDefault(), createAcademicAssessmentApi, fetchAssessments(), and updates form state
   * ============================================================================
   */
  const handleCreateAssessment = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreateSuccess('');
    setCreatedSummary(null);

    if (!examName.trim()) {
      setCreateError('Please enter the Exam Name.');
      return;
    }
    if (!targetClass.trim()) {
      setCreateError('Please specify the Class / Grade for this assessment.');
      return;
    }
    if (!selectedFile) {
      setCreateError('Please select a question paper Word document (.doc or .docx).');
      return;
    }

    const formData = new FormData();
    formData.append('exam_name', examName.trim());
    formData.append('class', targetClass.trim());
    formData.append('exam_date', examDate);
    formData.append('question_paper', selectedFile);
    if (schoolProfile?.id) {
      formData.append('schoolId', schoolProfile.id);
    }

    try {
      setIsSubmitting(true);
      const res = await createAcademicAssessmentApi(formData);
      setIsSubmitting(false);

      if (res && res.success) {
        setCreateSuccess(res.message || 'Academic assessment created and students mapped successfully!');
        setCreatedSummary(res);
        // Refresh assessments list
        fetchAssessments();
      } else {
        setCreateError(res?.error || 'Failed to create assessment.');
      }
    } catch (err) {
      setIsSubmitting(false);
      setCreateError(err.message || 'Error uploading document and parsing questions.');
    }
  };

  // Open Grading Drawer with 6-Property Grid
  /**
   * ============================================================================
   * Function      : handleOpenGrading
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Initializes and opens the 6-property answer sheet evaluation grid modal for a student.
   * Parameters    : student (mapped student record); reads activeAssessment from state
   * Returns       : void (populates gradingStudent, gradingGrid, and evaluatorNotes state)
   * Conditions    :
   *   - Condition 1: Deep-clones student.grid_data when it is a non-empty array
   *   - Condition 2: Generates initial grid rows from activeAssessment.questions when student has no saved grid_data
   *   - Condition 3: Defaults evaluatorNotes to student.evaluator_notes || '' and clears evalSuccessMsg
   * Side Effects  : Updates gradingStudent, evaluatorNotes, evalSuccessMsg, and gradingGrid state
   * ============================================================================
   */
  const handleOpenGrading = (student) => {
    setGradingStudent(student);
    setEvaluatorNotes(student.evaluator_notes || '');
    setEvalSuccessMsg('');

    // If student already has grid_data, use it; otherwise clone template from assessment questions
    if (student.grid_data && Array.isArray(student.grid_data) && student.grid_data.length > 0) {
      setGradingGrid(JSON.parse(JSON.stringify(student.grid_data)));
    } else if (activeAssessment && activeAssessment.questions) {
      const generated = [];
      activeAssessment.questions.forEach((sess) => {
        (sess.questions || []).forEach((q) => {
          generated.push({
            session_no: sess.session_no,
            question_number: q.question_number,
            session_allocated_mark: sess.session_allocated_mark,
            question_allocated_mark: q.question_allocated_mark,
            answer_mark: 0.0,
            exam_name: activeAssessment.exam_name,
            exam_date: activeAssessment.exam_date
          });
        });
      });
      setGradingGrid(generated);
    }
  };

  // Update mark for a specific question in grid
  /**
   * ============================================================================
   * Function      : handleAnswerMarkChange
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Updates and clamps the awarded answer mark for a specific question row in the grading grid.
   * Parameters    : index (number row index), value (string | number entered mark); reads gradingGrid
   * Returns       : void (updates gradingGrid state)
   * Conditions    :
   *   - Condition 1: Parses numeric input via parseFloat and converts NaN values to 0
   *   - Condition 2: Clamps negative marks up to 0
   *   - Condition 3: Caps awarded mark at row.question_allocated_mark
   * Side Effects  : Updates gradingGrid React state with the clamped answer_mark value
   * ============================================================================
   */
  const handleAnswerMarkChange = (index, value) => {
    const updated = [...gradingGrid];
    const row = updated[index];
    let numVal = parseFloat(value);
    if (isNaN(numVal)) numVal = 0;
    if (numVal < 0) numVal = 0;
    if (numVal > row.question_allocated_mark) {
      numVal = row.question_allocated_mark;
    }
    row.answer_mark = numVal;
    setGradingGrid(updated);
  };

  // Calculate live score
  const liveScoredTotal = useMemo(() => {
    return gradingGrid.reduce((sum, item) => sum + (parseFloat(item.answer_mark) || 0), 0);
  }, [gradingGrid]);

  const liveMaxTotal = useMemo(() => {
    return gradingGrid.reduce((sum, item) => sum + (parseFloat(item.question_allocated_mark) || 0), 0);
  }, [gradingGrid]);

  const livePercentage = useMemo(() => {
    if (liveMaxTotal === 0) return 0;
    return ((liveScoredTotal / liveMaxTotal) * 100).toFixed(1);
  }, [liveScoredTotal, liveMaxTotal]);

  // Save student evaluation
  /**
   * ============================================================================
   * Function      : handleSaveEvaluation
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Submits the student's evaluated answer grid and notes to the backend and updates the local student table.
   * Parameters    : None (reads gradingStudent, activeAssessment, gradingGrid, evaluatorNotes)
   * Returns       : Promise<void> persisting evaluation and closing the modal after confirmation
   * Conditions    :
   *   - Condition 1: Returns early if !gradingStudent || !activeAssessment
   *   - Condition 2: On res && res.success, updates matching student in assessmentStudents to 'Evaluated'
   *   - Condition 3: Catches API errors, clears isSavingEvaluation, and shows browser alert with error message
   * Side Effects  : Calls evaluateStudentAssessmentApi, sets a 1200ms setTimeout to close modal, calls alert on failure
   * ============================================================================
   */
  const handleSaveEvaluation = async () => {
    if (!gradingStudent || !activeAssessment) return;
    try {
      setIsSavingEvaluation(true);
      const res = await evaluateStudentAssessmentApi(activeAssessment.id, {
        studentId: gradingStudent.student_id,
        gridData: gradingGrid,
        evaluatorNotes: evaluatorNotes
      });
      setIsSavingEvaluation(false);

      if (res && res.success) {
        setEvalSuccessMsg(`Evaluation Saved! Scored ${res.obtained_marks} / ${res.total_marks} (${res.percentage}%).`);
        // Update local list
        setAssessmentStudents((prev) =>
          prev.map((s) =>
            s.student_id === gradingStudent.student_id
              ? {
                  ...s,
                  status: 'Evaluated',
                  obtained_marks: res.obtained_marks,
                  percentage: res.percentage,
                  grid_data: gradingGrid,
                  evaluator_notes: evaluatorNotes
                }
              : s
          )
        );
        setTimeout(() => {
          setGradingStudent(null);
        }, 1200);
      }
    } catch (err) {
      setIsSavingEvaluation(false);
      alert('Failed to save evaluation: ' + err.message);
    }
  };

  // Open Promote / Debar Modal
  /**
   * ============================================================================
   * Function      : handleOpenActionModal
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Opens the promotion or debarment confirmation modal and resets its form fields.
   * Parameters    : student (target student object), type ('promote' | 'debar')
   * Returns       : void (updates modal target and clears prior form inputs)
   * Conditions    :
   *   - Condition 1: Sets actionStudent and actionType ('promote' or 'debar')
   *   - Condition 2: Resets debarReason, nextGradeValue, and actionRemarks to empty strings
   *   - Condition 3: Resets promoteNextGrade flag to false
   * Side Effects  : Updates action modal React state variables
   * ============================================================================
   */
  const handleOpenActionModal = (student, type) => {
    setActionStudent(student);
    setActionType(type);
    setDebarReason('');
    setPromoteNextGrade(false);
    setNextGradeValue('');
    setActionRemarks('');
  };

  // Confirm Promote or Debar
  /**
   * ============================================================================
   * Function      : handleConfirmAction
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Executes the confirmed promote or debar action against the backend and updates the local student row.
   * Parameters    : None (reads actionStudent, activeAssessment, actionType, debarReason, promoteNextGrade, nextGradeValue, actionRemarks)
   * Returns       : Promise<void> updating student status and closing the action modal
   * Conditions    :
   *   - Condition 1: Returns early if !actionStudent || !activeAssessment
   *   - Condition 2: Branches between 'promote' and 'debar'; requires non-empty debarReason.trim() for 'debar'
   *   - Condition 3: Updates matching student in assessmentStudents when res && res.success; alerts on error
   * Side Effects  : Calls promoteStudentAssessmentApi or debarStudentAssessmentApi, invokes alert on error, updates state
   * ============================================================================
   */
  const handleConfirmAction = async () => {
    if (!actionStudent || !activeAssessment) return;
    setIsPerformingAction(true);
    try {
      if (actionType === 'promote') {
        const res = await promoteStudentAssessmentApi(activeAssessment.id, {
          studentId: actionStudent.student_id,
          promoteNextGrade,
          nextGrade: nextGradeValue,
          remarks: actionRemarks
        });
        if (res && res.success) {
          setAssessmentStudents((prev) =>
            prev.map((s) =>
              s.student_id === actionStudent.student_id
                ? { ...s, status: 'Promoted', class: promoteNextGrade && nextGradeValue ? nextGradeValue : s.class }
                : s
            )
          );
        }
      } else if (actionType === 'debar') {
        if (!debarReason.trim()) {
          alert('Please enter an official reason for debarment.');
          setIsPerformingAction(false);
          return;
        }
        const res = await debarStudentAssessmentApi(activeAssessment.id, {
          studentId: actionStudent.student_id,
          debarReason
        });
        if (res && res.success) {
          setAssessmentStudents((prev) =>
            prev.map((s) =>
              s.student_id === actionStudent.student_id
                ? { ...s, status: 'Debarred', debar_reason: debarReason }
                : s
            )
          );
        }
      }
      setIsPerformingAction(false);
      setActionStudent(null);
    } catch (err) {
      setIsPerformingAction(false);
      alert('Action failed: ' + err.message);
    }
  };

  // Batch Promote / Debar
  /**
   * ============================================================================
   * Function      : handleBatchAction
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Performs a confirmed batch promote or debar operation across all currently selected students.
   * Parameters    : action ('promote' | 'debar'); reads selectedStudentIds and activeAssessment
   * Returns       : Promise<void> applying batch status updates and refreshing the student list
   * Conditions    :
   *   - Condition 1: Alerts and returns early if selectedStudentIds.length === 0
   *   - Condition 2: Prompts user confirmation via window.confirm and requests debar reason via prompt when action === 'debar'
   *   - Condition 3: On res && res.success, alerts res.message, reloads students, and clears selectedStudentIds
   * Side Effects  : Calls window.confirm, prompt, alert, batchActionAssessmentApi, and fetchStudentsForAssessment
   * ============================================================================
   */
  const handleBatchAction = async (action) => {
    if (selectedStudentIds.length === 0) {
      alert('Please select at least one student.');
      return;
    }
    const confirmMsg =
      action === 'promote'
        ? `Are you sure you want to promote ${selectedStudentIds.length} selected students?`
        : `Are you sure you want to debar ${selectedStudentIds.length} selected students?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const reason = action === 'debar' ? prompt('Enter debarment reason for selected students:') || 'Batch Debarred' : '';
      const res = await batchActionAssessmentApi(activeAssessment.id, {
        studentIds: selectedStudentIds,
        action,
        debarReason: reason
      });
      if (res && res.success) {
        alert(res.message);
        fetchStudentsForAssessment(activeAssessment.id);
        setSelectedStudentIds([]);
      }
    } catch (err) {
      alert('Batch action failed: ' + err.message);
    }
  };

  // Export Grid to CSV
  /**
   * ============================================================================
   * Function      : handleExportCSV
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Builds a CSV export of all mapped student evaluation grids and triggers a browser file download.
   * Parameters    : None (reads assessmentStudents and activeAssessment from component scope)
   * Returns       : void (generates CSV data URI and initiates download)
   * Conditions    :
   *   - Condition 1: Alerts and returns early if !assessmentStudents || assessmentStudents.length === 0
   *   - Condition 2: Emits a single placeholder row ('-') when a student's grid_data array is empty
   *   - Condition 3: Emits one row per question entry when student.grid_data is populated
   * Side Effects  : Calls alert on empty data, creates/appends/clicks/removes a temporary anchor element in document.body
   * ============================================================================
   */
  const handleExportCSV = () => {
    if (!assessmentStudents || assessmentStudents.length === 0) {
      alert('No student evaluation records to export.');
      return;
    }

    const headers = [
      'Student Name',
      'Student ID',
      'Class',
      'Exam Name',
      'Exam Date',
      'Status',
      'Session No (Roman)',
      'Question No',
      'Session Allocated Mark',
      'Question Allocated Mark',
      'Answer Mark',
      'Total Scored',
      'Percentage (%)',
      'Debar Reason'
    ];

    const rows = [];
    assessmentStudents.forEach((student) => {
      const grid = student.grid_data || [];
      if (grid.length === 0) {
        rows.push([
          `"${student.student_name}"`,
          `"${student.student_id}"`,
          `"${student.class}"`,
          `"${student.exam_name}"`,
          `"${student.exam_date}"`,
          `"${student.status}"`,
          '-',
          '-',
          '-',
          '-',
          '-',
          student.obtained_marks,
          student.percentage,
          `"${student.debar_reason || ''}"`
        ]);
      } else {
        grid.forEach((item) => {
          rows.push([
            `"${student.student_name}"`,
            `"${student.student_id}"`,
            `"${student.class}"`,
            `"${item.exam_name || student.exam_name}"`,
            `"${item.exam_date || student.exam_date}"`,
            `"${student.status}"`,
            `"${item.session_no}"`,
            item.question_number,
            item.session_allocated_mark,
            item.question_allocated_mark,
            item.answer_mark,
            student.obtained_marks,
            student.percentage,
            `"${student.debar_reason || ''}"`
          ]);
        });
      }
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${activeAssessment?.exam_name || 'Academic_Assessment'}_Grid.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Delete Assessment
  /**
   * ============================================================================
   * Function      : handleDeleteAssessment
   * Module / Part : AcademicAssessmentEvaluation Event Handler
   * Used In Pages : /schools (Schools.jsx -> AcademicAssessmentEvaluation.jsx)
   * Description   : Deletes an academic assessment and its evaluations after user confirmation.
   * Parameters    : asmId (string | number assessment ID), e (React MouseEvent)
   * Returns       : Promise<void> removing the deleted assessment from local state
   * Conditions    :
   *   - Condition 1: Calls e.stopPropagation() so clicking delete does not open the assessment card
   *   - Condition 2: Aborts deletion if user declines window.confirm
   *   - Condition 3: Removes item from assessments on res && res.success and resets view to 'list' if active
   * Side Effects  : Calls e.stopPropagation(), window.confirm, deleteAcademicAssessmentApi, alert on error, updates state
   * ============================================================================
   */
  const handleDeleteAssessment = async (asmId, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this assessment and all student evaluations?')) return;
    try {
      const res = await deleteAcademicAssessmentApi(asmId);
      if (res && res.success) {
        setAssessments((prev) => prev.filter((a) => a.id !== asmId));
        if (activeAssessment?.id === asmId) {
          setView('list');
          setActiveAssessment(null);
        }
      }
    } catch (err) {
      alert('Delete failed: ' + err.message);
    }
  };

  // Filtered Students List
  const filteredStudents = useMemo(() => {
    return assessmentStudents.filter((s) => {
      const matchSearch =
        !searchQuery ||
        s.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.student_id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = statusFilter === 'All' || s.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [assessmentStudents, searchQuery, statusFilter]);

  // Overall Stats
  const totalAssessmentsCount = assessments.length;
  const totalStudentsEvaluated = assessments.reduce((sum, a) => sum + (a.evaluated_students || 0), 0);
  const totalStudentsPromoted = assessments.reduce((sum, a) => sum + (a.promoted_students || 0), 0);
  const totalStudentsDebarred = assessments.reduce((sum, a) => sum + (a.debarred_students || 0), 0);

  const modeBar = (
    <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
      <button
        type="button"
        onClick={() => setPlatformMode('v2')}
        style={{
          padding: '8px 14px',
          borderRadius: '8px',
          border: platformMode === 'v2' ? '1px solid #38bdf8' : '1px solid rgba(148,163,184,0.25)',
          background: platformMode === 'v2' ? 'rgba(14,165,233,0.2)' : 'rgba(15,23,42,0.7)',
          color: '#f8fafc',
          fontWeight: 600,
          fontSize: '0.84rem',
          cursor: 'pointer'
        }}
      >
        AI Learning Intelligence Platform (Stages 1–10)
      </button>
      <button
        type="button"
        onClick={() => setPlatformMode('v1')}
        style={{
          padding: '8px 14px',
          borderRadius: '8px',
          border: platformMode === 'v1' ? '1px solid #38bdf8' : '1px solid rgba(148,163,184,0.25)',
          background: platformMode === 'v1' ? 'rgba(14,165,233,0.2)' : 'rgba(15,23,42,0.7)',
          color: '#cbd5e1',
          fontWeight: 500,
          fontSize: '0.84rem',
          cursor: 'pointer'
        }}
      >
        Quick Grid Worksheets (Legacy V1)
      </button>
    </div>
  );

  if (platformMode === 'v2') {
    return (
      <div>
        {modeBar}
        <AcademicIntelligenceWorkspace schoolProfile={schoolProfile} enrolledStudents={enrolledStudents} />
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {modeBar}
      {/* ========================================================================= */}
      {/* TOP HEADER & ACTION BAR                                                   */}
      {/* ========================================================================= */}
      <div style={styles.headerBox}>
        <div>
          <div style={styles.badgeRow}>
            <span style={styles.badgePill}>
              <Sparkles size={13} color="#fbbf24" /> AI-Powered Question Paper Scraper
            </span>
            <span style={styles.badgePillBlue}>
              <Layers size={13} color="#38bdf8" /> 6-Property Answer Sheet Grid
            </span>
          </div>
          <h2 style={styles.mainHeading}>Academic Assessment & Evaluation Setup</h2>
          <p style={styles.subHeading}>
            Upload question paper Word documents, scrape Roman numeral sessions with OpenAI, map class students automatically, evaluate answer sheet marks, and promote or debar candidates.
          </p>
        </div>

        <div style={styles.headerBtnGroup}>
          {view !== 'list' && (
            <button
              onClick={() => {
                setView('list');
                setActiveAssessment(null);
                setCreatedSummary(null);
              }}
              style={styles.backBtn}
            >
              <ArrowLeft size={16} /> Back to Assessments
            </button>
          )}

          {view === 'list' && (
            <button onClick={() => setView('create')} style={styles.createBtn}>
              <Upload size={16} /> Create New Assessment
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* OVERVIEW STATS CARDS                                                      */}
      {/* ========================================================================= */}
      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <div style={{ ...styles.statIconCircle, background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
            <BookOpen size={20} />
          </div>
          <div>
            <div style={styles.statValue}>{totalAssessmentsCount}</div>
            <div style={styles.statLabel}>Total Assessments</div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={{ ...styles.statIconCircle, background: 'rgba(52, 211, 153, 0.15)', color: '#34d399' }}>
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div style={styles.statValue}>{totalStudentsEvaluated}</div>
            <div style={styles.statLabel}>Evaluated Students</div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={{ ...styles.statIconCircle, background: 'rgba(251, 191, 36, 0.15)', color: '#fbbf24' }}>
            <Award size={20} />
          </div>
          <div>
            <div style={styles.statValue}>{totalStudentsPromoted}</div>
            <div style={styles.statLabel}>Promoted Students</div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={{ ...styles.statIconCircle, background: 'rgba(248, 113, 113, 0.15)', color: '#f87171' }}>
            <ShieldAlert size={20} />
          </div>
          <div>
            <div style={styles.statValue}>{totalStudentsDebarred}</div>
            <div style={styles.statLabel}>Debarred Students</div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: ASSESSMENTS LIST VIEW                                             */}
      {/* ========================================================================= */}
      {view === 'list' && (
        <div style={styles.sectionContainer}>
          <div style={styles.sectionHeaderRow}>
            <h3 style={styles.sectionTitle}>
              <BookOpen size={18} color="#38bdf8" /> Scheduled & Active Academic Assessments
            </h3>
            <span style={styles.countText}>{assessments.length} assessment(s) found</span>
          </div>

          {loadingAssessments ? (
            <div style={styles.loadingBox}>
              <Loader2 size={32} className="spin-icon" color="#38bdf8" />
              <p style={{ marginTop: 12, color: '#94a3b8' }}>Loading school assessments...</p>
            </div>
          ) : assessments.length === 0 ? (
            <div style={styles.emptyStateBox}>
              <div style={styles.emptyIconCircle}>
                <FileText size={36} color="#38bdf8" />
              </div>
              <h4 style={styles.emptyTitle}>No Academic Assessments Created Yet</h4>
              <p style={styles.emptyDesc}>
                Upload an examination question paper document (.doc/.docx) to automatically scrape sessions, roman numerals, and questions with OpenAI, generate the answer sheet grid, and evaluate your students.
              </p>
              <button onClick={() => setView('create')} style={styles.createBtn}>
                <Upload size={16} /> Setup First Assessment
              </button>
            </div>
          ) : (
            <div style={styles.assessmentGridCards}>
              {assessments.map((asm) => (
                <div key={asm.id} style={styles.assessmentCard} onClick={() => handleOpenAssessment(asm)}>
                  <div style={styles.asmCardTop}>
                    <div style={styles.asmClassPill}>Class {asm.class}</div>
                    <div style={styles.asmDate}>
                      <Calendar size={13} /> {asm.exam_date}
                    </div>
                  </div>

                  <h4 style={styles.asmCardTitle}>{asm.exam_name}</h4>

                  <div style={styles.asmMetaGrid}>
                    <div style={styles.asmMetaItem}>
                      <span style={styles.asmMetaLabel}>Questions</span>
                      <span style={styles.asmMetaValue}>{asm.number_of_questions} Qs</span>
                    </div>
                    <div style={styles.asmMetaItem}>
                      <span style={styles.asmMetaLabel}>Total Marks</span>
                      <span style={styles.asmMetaValue}>{asm.total_mark} M</span>
                    </div>
                    <div style={styles.asmMetaItem}>
                      <span style={styles.asmMetaLabel}>Mapped Students</span>
                      <span style={styles.asmMetaValue}>{asm.total_students || 0}</span>
                    </div>
                  </div>

                  {/* Progress Stats */}
                  <div style={styles.asmProgressRow}>
                    <span style={styles.statusPillGreen}>
                      <CheckCircle2 size={12} /> {asm.evaluated_students || 0} Evaluated
                    </span>
                    <span style={styles.statusPillGold}>
                      <Award size={12} /> {asm.promoted_students || 0} Promoted
                    </span>
                    {asm.debarred_students > 0 && (
                      <span style={styles.statusPillRed}>
                        <ShieldAlert size={12} /> {asm.debarred_students} Debarred
                      </span>
                    )}
                  </div>

                  {/* Footer & Actions */}
                  <div style={styles.asmCardFooter}>
                    <span style={styles.openDetailsLink}>
                      Open Student Grid <ChevronRight size={14} />
                    </span>
                    <button
                      onClick={(e) => handleDeleteAssessment(asm.id, e)}
                      style={styles.deleteAsmBtn}
                      title="Delete Assessment"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: CREATE ASSESSMENT & AI DOCUMENT SCRAPER SETUP                     */}
      {/* ========================================================================= */}
      {view === 'create' && (
        <div style={styles.formContainerCard}>
          <div style={styles.formHeaderRow}>
            <div>
              <h3 style={styles.formTitle}>Setup Examination & Scrape Question Paper</h3>
              <p style={styles.formSub}>
                Upload a Word document (.doc or .docx). The OpenAI scraper extracts Roman numeral sessions, allocated marks, and generates the 6-property student answer sheet grid.
              </p>
            </div>
          </div>

          {createError && (
            <div style={styles.alertError}>
              <AlertCircle size={18} color="#ef4444" />
              <span>{createError}</span>
            </div>
          )}

          {createSuccess && (
            <div style={styles.alertSuccess}>
              <CheckCircle2 size={18} color="#10b981" />
              <span>{createSuccess}</span>
            </div>
          )}

          {/* Success summary preview if scraped */}
          {createdSummary && (
            <div style={styles.scrapedSummaryBox}>
              <div style={styles.summaryTop}>
                <Sparkles size={20} color="#fbbf24" />
                <h4 style={styles.summaryTitle}>Document Successfully Scraped & Grid Generated!</h4>
              </div>
              <p style={styles.summaryDesc}>
                OpenAI detected <strong>{createdSummary.assessment?.number_of_questions} questions</strong> across Roman numeral sessions, allocated a total of <strong>{createdSummary.assessment?.total_mark} marks</strong>, and mapped <strong>{createdSummary.assessment?.total_students} students</strong> from your school's Class {createdSummary.assessment?.class} roster.
              </p>

              {/* Roman Numeral Sessions breakdown */}
              {createdSummary.scraped_data?.sessions && (
                <div style={styles.sessionsPreviewWrap}>
                  <div style={styles.sessionsPreviewTitle}>Extracted Roman Numeral Sessions:</div>
                  <div style={styles.sessionsPillList}>
                    {createdSummary.scraped_data.sessions.map((sess, idx) => (
                      <div key={idx} style={styles.sessPillItem}>
                        <strong>Session {sess.session_no}:</strong> {sess.session_title || 'General'} — {sess.questions?.length || 0} Questions ({sess.session_allocated_mark} Marks)
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ marginTop: 20 }}>
                <button
                  onClick={() => handleOpenAssessment(createdSummary.assessment)}
                  style={styles.proceedGridBtn}
                >
                  <Users size={16} /> Open Answer Sheet Evaluation Grid &rarr;
                </button>
              </div>
            </div>
          )}

          {!createdSummary && (
            <form onSubmit={handleCreateAssessment} style={styles.createForm}>
              <div style={styles.formRowTwo}>
                <div style={styles.fieldCol}>
                  <label style={styles.label}>
                    Exam Name <span style={styles.reqStar}>*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Term 1 Robotics & Applied Science Exam"
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    style={styles.textInput}
                    required
                  />
                </div>

                <div style={styles.fieldCol}>
                  <label style={styles.label}>
                    Exam Date <span style={styles.reqStar}>*</span>
                  </label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    style={styles.textInput}
                    required
                  />
                </div>
              </div>

              <div style={styles.fieldCol}>
                <label style={styles.label}>
                  Target Class / Grade <span style={styles.reqStar}>*</span>
                  <span style={styles.fieldHint}> (Auto-maps all enrolled students in this class)</span>
                </label>
                <div style={styles.classInputRow}>
                  <input
                    type="text"
                    placeholder="e.g. Grade 5, Class 6, Jr Level..."
                    value={targetClass}
                    onChange={(e) => setTargetClass(e.target.value)}
                    style={styles.textInput}
                    required
                  />
                  {availableClasses.length > 0 && (
                    <div style={styles.quickClassPills}>
                      <span style={{ fontSize: 12, color: '#94a3b8' }}>Detected classes:</span>
                      {availableClasses.map((cls) => (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => setTargetClass(cls)}
                          style={{
                            ...styles.quickClassBtn,
                            ...(targetClass === cls ? styles.quickClassBtnActive : {})
                          }}
                        >
                          {cls}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* STRICT WORD DOC UPLOAD FIELD */}
              <div style={styles.fieldCol}>
                <label style={styles.label}>
                  Question Paper Document <span style={styles.reqStar}>*</span>
                  <span style={styles.docBadge}>.doc or .docx only</span>
                </label>

                <div
                  style={{
                    ...styles.fileDropZone,
                    ...(selectedFile ? styles.fileDropZoneActive : {})
                  }}
                  onClick={() => document.getElementById('questionPaperFileInput').click()}
                >
                  <input
                    id="questionPaperFileInput"
                    type="file"
                    accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />

                  <div style={styles.dropZoneIconCircle}>
                    <FileText size={32} color={selectedFile ? '#10b981' : '#38bdf8'} />
                  </div>

                  {selectedFile ? (
                    <div>
                      <div style={styles.selectedFileName}>{selectedFile.name}</div>
                      <div style={styles.selectedFileSize}>
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB &bull; Word Document Ready for AI Scraping
                      </div>
                      <div style={styles.changeFileText}>Click to change document</div>
                    </div>
                  ) : (
                    <div>
                      <div style={styles.dropZoneTitle}>Click to upload Question Paper Document</div>
                      <div style={styles.dropZoneSub}>Strictly supports .doc and .docx files (up to 25MB)</div>
                    </div>
                  )}
                </div>

                {fileError && <div style={styles.fieldErrorText}>{fileError}</div>}
              </div>

              <div style={styles.submitActionsRow}>
                <button
                  type="button"
                  onClick={() => setView('list')}
                  style={styles.cancelBtn}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={styles.submitAiBtn}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={18} className="spin-icon" />
                      <span>Parsing Document & OpenAI Question Scraper in Progress...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={18} color="#fbbf24" />
                      <span>Scrape Paper & Generate Answer Sheet Grid</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 3: STUDENT EVALUATION GRID & ANSWER SHEET GRADING VIEW               */}
      {/* ========================================================================= */}
      {view === 'detail' && activeAssessment && (
        <div style={styles.detailContainer}>
          {/* ASSESSMENT DETAILS HEADER BANNER */}
          <div style={styles.asmDetailBanner}>
            <div style={styles.bannerLeft}>
              <div style={styles.bannerPillRow}>
                <span style={styles.asmClassPill}>Class {activeAssessment.class}</span>
                <span style={styles.asmDate}>
                  <Calendar size={13} /> {activeAssessment.exam_date}
                </span>
                <span style={styles.badgePillBlue}>
                  <BookOpen size={13} /> {activeAssessment.number_of_questions} Total Questions
                </span>
                <span style={styles.badgePill}>
                  <Award size={13} /> {activeAssessment.total_mark} Total Marks
                </span>
              </div>
              <h3 style={styles.bannerExamName}>{activeAssessment.exam_name}</h3>
              <p style={styles.bannerSchoolName}>
                Registered School: {activeAssessment.school_name} &bull; {assessmentStudents.length} Students Mapped
              </p>
            </div>

            <div style={styles.bannerRight}>
              {activeAssessment.exam_question_paper_document_path && (
                <a
                  href={activeAssessment.exam_question_paper_document_path}
                  target="_blank"
                  rel="noreferrer"
                  style={styles.downloadDocBtn}
                >
                  <Download size={14} /> Download Question Paper
                </a>
              )}
              <button onClick={handleExportCSV} style={styles.exportCsvBtn}>
                <Download size={14} /> Export Grid as CSV
              </button>
            </div>
          </div>

          {/* SEARCH, STATUS FILTER & BATCH ACTIONS TOOLBAR */}
          <div style={styles.toolbarRow}>
            <div style={styles.searchWrapper}>
              <Search size={16} color="#94a3b8" style={{ marginRight: 8 }} />
              <input
                type="text"
                placeholder="Search student name or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={styles.searchInput}
              />
            </div>

            <div style={styles.filterPills}>
              {['All', 'Pending', 'Evaluated', 'Promoted', 'Debarred'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  style={{
                    ...styles.statusFilterBtn,
                    ...(statusFilter === st ? styles.statusFilterBtnActive : {})
                  }}
                >
                  {st}
                </button>
              ))}
            </div>

            {selectedStudentIds.length > 0 && (
              <div style={styles.batchBtnRow}>
                <span style={{ fontSize: 13, color: '#fbbf24', fontWeight: 600 }}>
                  {selectedStudentIds.length} Selected
                </span>
                <button onClick={() => handleBatchAction('promote')} style={styles.batchPromoteBtn}>
                  <Award size={14} /> Batch Promote
                </button>
                <button onClick={() => handleBatchAction('debar')} style={styles.batchDebarBtn}>
                  <ShieldAlert size={14} /> Batch Debar
                </button>
              </div>
            )}
          </div>

          {/* STUDENT ANSWER SHEET EVALUATION TABLE */}
          {loadingStudents ? (
            <div style={styles.loadingBox}>
              <Loader2 size={32} className="spin-icon" color="#38bdf8" />
              <p style={{ marginTop: 12, color: '#94a3b8' }}>Loading mapped student answer sheets...</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div style={styles.emptyStateBox}>
              <Users size={36} color="#64748b" />
              <h4 style={styles.emptyTitle}>No Students Found</h4>
              <p style={styles.emptyDesc}>
                No students match your filter criteria or no enrolled students found in school roster matching Class {activeAssessment.class}.
              </p>
            </div>
          ) : (
            <div style={styles.tableCard}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.tableHeaderRow}>
                    <th style={{ ...styles.th, width: 40 }}>
                      <input
                        type="checkbox"
                        checked={
                          filteredStudents.length > 0 &&
                          selectedStudentIds.length === filteredStudents.length
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedStudentIds(filteredStudents.map((s) => s.student_id));
                          } else {
                            setSelectedStudentIds([]);
                          }
                        }}
                      />
                    </th>
                    <th style={styles.th}>Student Details</th>
                    <th style={styles.th}>Class / Grade</th>
                    <th style={styles.th}>Evaluation Status</th>
                    <th style={styles.th}>Score (Total: {activeAssessment.total_mark} M)</th>
                    <th style={styles.th}>Percentage</th>
                    <th style={{ ...styles.th, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student) => {
                    const isSelected = selectedStudentIds.includes(student.student_id);
                    return (
                      <tr
                        key={student.student_id}
                        style={{
                          ...styles.tableRow,
                          ...(isSelected ? styles.tableRowSelected : {})
                        }}
                      >
                        <td style={styles.td}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedStudentIds((prev) => [...prev, student.student_id]);
                              } else {
                                setSelectedStudentIds((prev) => prev.filter((id) => id !== student.student_id));
                              }
                            }}
                          />
                        </td>

                        <td style={styles.td}>
                          <div style={styles.studentNameText}>{student.student_name}</div>
                          <div style={styles.studentIdText}>ID: {student.student_id}</div>
                          {student.debar_reason && (
                            <div style={styles.debarReasonText}>Debar reason: {student.debar_reason}</div>
                          )}
                        </td>

                        <td style={styles.td}>
                          <span style={styles.classBadge}>{student.class}</span>
                        </td>

                        <td style={styles.td}>
                          {student.status === 'Evaluated' && (
                            <span style={styles.statusPillGreen}>
                              <CheckCircle2 size={12} /> Evaluated
                            </span>
                          )}
                          {student.status === 'Promoted' && (
                            <span style={styles.statusPillGold}>
                              <Award size={12} /> Promoted
                            </span>
                          )}
                          {student.status === 'Debarred' && (
                            <span style={styles.statusPillRed}>
                              <ShieldAlert size={12} /> Debarred
                            </span>
                          )}
                          {(!student.status || student.status === 'Pending') && (
                            <span style={styles.statusPillYellow}>
                              <Clock size={12} /> Pending Evaluation
                            </span>
                          )}
                        </td>

                        <td style={styles.td}>
                          <span style={styles.scoreText}>
                            <strong>{student.obtained_marks || 0}</strong> / {student.total_marks || activeAssessment.total_mark} M
                          </span>
                        </td>

                        <td style={styles.td}>
                          <div style={styles.percentageBarWrap}>
                            <div
                              style={{
                                ...styles.percentageBarFill,
                                width: `${Math.min(100, student.percentage || 0)}%`,
                                background:
                                  (student.percentage || 0) >= 75
                                    ? '#10b981'
                                    : (student.percentage || 0) >= 40
                                    ? '#fbbf24'
                                    : '#f87171'
                              }}
                            />
                          </div>
                          <span style={styles.percentageText}>{student.percentage || 0}%</span>
                        </td>

                        <td style={{ ...styles.td, textAlign: 'right' }}>
                          <div style={styles.actionBtnGroup}>
                            {/* EVALUATE / GRADE BUTTON */}
                            <button
                              onClick={() => handleOpenGrading(student)}
                              style={styles.gradeBtn}
                              title="Evaluate Answer Sheet Grid"
                            >
                              <Edit3 size={13} /> Evaluate Grid
                            </button>

                            {/* PROMOTE BUTTON */}
                            <button
                              onClick={() => handleOpenActionModal(student, 'promote')}
                              style={styles.promoteBtn}
                              title="Promote Student"
                            >
                              <Award size={13} /> Promote
                            </button>

                            {/* DEBAR BUTTON */}
                            <button
                              onClick={() => handleOpenActionModal(student, 'debar')}
                              style={styles.debarBtn}
                              title="Debar Student"
                            >
                              <ShieldAlert size={13} /> Debar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ANSWER SHEET 6-PROPERTIES EVALUATION GRID MODAL                   */}
      {/* ========================================================================= */}
      {gradingStudent && (
        <div style={styles.modalOverlay}>
          <div style={styles.gradingModalBox}>
            <div style={styles.modalHeader}>
              <div>
                <span style={styles.badgePillBlue}>
                  <BookOpen size={13} /> 6-Property Answer Sheet Evaluation
                </span>
                <h3 style={styles.modalTitle}>
                  Evaluating: <span style={{ color: '#38bdf8' }}>{gradingStudent.student_name}</span>
                </h3>
                <p style={styles.modalSub}>
                  Assessment: {activeAssessment?.exam_name} &bull; Class: {gradingStudent.class} &bull; Exam Date: {activeAssessment?.exam_date}
                </p>
              </div>

              <button onClick={() => setGradingStudent(null)} style={styles.modalCloseBtn}>
                <X size={20} />
              </button>
            </div>

            {evalSuccessMsg && (
              <div style={styles.alertSuccess}>
                <CheckCircle2 size={18} color="#10b981" />
                <span>{evalSuccessMsg}</span>
              </div>
            )}

            {/* LIVE SCORE STATS BAR */}
            <div style={styles.liveScoreBar}>
              <div style={styles.liveScoreItem}>
                <span style={styles.liveScoreLabel}>Total Marks Scored:</span>
                <span style={styles.liveScoreValue}>
                  {liveScoredTotal} / {liveMaxTotal} Marks
                </span>
              </div>
              <div style={styles.liveScoreItem}>
                <span style={styles.liveScoreLabel}>Percentage:</span>
                <span style={styles.liveScoreValue}>{livePercentage}%</span>
              </div>
              <div style={styles.liveScoreItem}>
                <span style={styles.liveScoreLabel}>Questions Count:</span>
                <span style={styles.liveScoreValue}>{gradingGrid.length} Questions</span>
              </div>
            </div>

            {/* THE EXACT 6 PROPERTIES GRID TABLE */}
            <div style={styles.gridTableScrollWrap}>
              <table style={styles.gridTable}>
                <thead>
                  <tr style={styles.gridTableHeaderRow}>
                    <th style={styles.gth}>1. Session No (Roman)</th>
                    <th style={styles.gth}>2. Question No</th>
                    <th style={styles.gth}>3. Session Allocated Mark</th>
                    <th style={styles.gth}>4. Question Allocated Mark</th>
                    <th style={styles.gth}>5. Answer Mark (Score Awarded)</th>
                    <th style={styles.gth}>6. Exam Name</th>
                    <th style={styles.gth}>7. Exam Date</th>
                  </tr>
                </thead>
                <tbody>
                  {gradingGrid.map((row, idx) => (
                    <tr key={idx} style={styles.gridTableRow}>
                      <td style={styles.gtd}>
                        <span style={styles.romanPill}>Session {row.session_no}</span>
                      </td>

                      <td style={styles.gtd}>
                        <strong>Q{row.question_number}</strong>
                      </td>

                      <td style={styles.gtd}>
                        <span style={{ color: '#94a3b8' }}>{row.session_allocated_mark} M</span>
                      </td>

                      <td style={styles.gtd}>
                        <span style={{ color: '#fbbf24', fontWeight: 600 }}>{row.question_allocated_mark} M</span>
                      </td>

                      <td style={styles.gtd}>
                        <div style={styles.markInputWrap}>
                          <input
                            type="number"
                            min="0"
                            max={row.question_allocated_mark}
                            step="0.5"
                            value={row.answer_mark}
                            onChange={(e) => handleAnswerMarkChange(idx, e.target.value)}
                            style={styles.markInput}
                          />
                          <span style={styles.maxMarkHint}>/ {row.question_allocated_mark}</span>
                        </div>
                      </td>

                      <td style={styles.gtd}>
                        <span style={styles.gridExamName}>{row.exam_name || activeAssessment?.exam_name}</span>
                      </td>

                      <td style={styles.gtd}>
                        <span style={{ color: '#94a3b8' }}>{row.exam_date || activeAssessment?.exam_date}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* EVALUATOR FEEDBACK / NOTES */}
            <div style={{ marginTop: 20 }}>
              <label style={styles.label}>Evaluator Feedback & Performance Remarks</label>
              <textarea
                rows={2}
                placeholder="Optional remarks regarding conceptual clarity, areas of improvement, or teacher observations..."
                value={evaluatorNotes}
                onChange={(e) => setEvaluatorNotes(e.target.value)}
                style={styles.textareaInput}
              />
            </div>

            {/* MODAL ACTIONS */}
            <div style={styles.modalActionsRow}>
              <button
                type="button"
                onClick={() => setGradingStudent(null)}
                style={styles.cancelBtn}
                disabled={isSavingEvaluation}
              >
                Close
              </button>

              <button
                type="button"
                onClick={handleSaveEvaluation}
                style={styles.saveEvaluationBtn}
                disabled={isSavingEvaluation}
              >
                {isSavingEvaluation ? (
                  <>
                    <Loader2 size={16} className="spin-icon" />
                    <span>Saving Answer Sheet Marks...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Save Evaluation Grid & Update Student Record</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: PROMOTE / DEBAR MODAL                                            */}
      {/* ========================================================================= */}
      {actionStudent && (
        <div style={styles.modalOverlay}>
          <div style={styles.actionModalBox}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>
                {actionType === 'promote' ? 'Promote Student Assessment' : 'Debar Student from Assessment'}
              </h3>
              <button onClick={() => setActionStudent(null)} style={styles.modalCloseBtn}>
                <X size={20} />
              </button>
            </div>

            <p style={styles.modalSub}>
              Student: <strong>{actionStudent.student_name}</strong> (ID: {actionStudent.student_id}) &bull; Current Class: {actionStudent.class}
            </p>

            {actionType === 'promote' ? (
              <div style={{ marginTop: 16 }}>
                <div style={styles.promoteNoticeBox}>
                  <Award size={24} color="#fbbf24" style={{ flexShrink: 0 }} />
                  <div>
                    <h5 style={{ margin: '0 0 4px', color: '#fbbf24', fontSize: 14 }}>Academic Promotion</h5>
                    <p style={{ margin: 0, fontSize: 13, color: '#e2e8f0' }}>
                      Marking this student as <strong>Promoted</strong> acknowledges successful qualification and updates their assessment record in the school database.
                    </p>
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <label style={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={promoteNextGrade}
                      onChange={(e) => setPromoteNextGrade(e.target.checked)}
                      style={{ marginRight: 8 }}
                    />
                    <span>Advance student to next Academic Grade / Class</span>
                  </label>
                </div>

                {promoteNextGrade && (
                  <div style={{ marginTop: 12 }}>
                    <label style={styles.label}>Next Class / Grade Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Grade 6, Senior Level..."
                      value={nextGradeValue}
                      onChange={(e) => setNextGradeValue(e.target.value)}
                      style={styles.textInput}
                    />
                  </div>
                )}

                <div style={{ marginTop: 12 }}>
                  <label style={styles.label}>Promotion Remarks (Optional)</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Promoted with distinction in Science assessment."
                    value={actionRemarks}
                    onChange={(e) => setActionRemarks(e.target.value)}
                    style={styles.textareaInput}
                  />
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 16 }}>
                <div style={styles.debarNoticeBox}>
                  <ShieldAlert size={24} color="#f87171" style={{ flexShrink: 0 }} />
                  <div>
                    <h5 style={{ margin: '0 0 4px', color: '#f87171', fontSize: 14 }}>Official Debarment</h5>
                    <p style={{ margin: 0, fontSize: 13, color: '#e2e8f0' }}>
                      Debarring a student excludes them from this assessment outcome. An official administrative reason is required.
                    </p>
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <label style={styles.label}>
                    Reason for Debarment <span style={styles.reqStar}>*</span>
                  </label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Unauthorized absence, academic malpractice, non-submission of prerequisites..."
                    value={debarReason}
                    onChange={(e) => setDebarReason(e.target.value)}
                    style={styles.textareaInput}
                    required
                  />
                </div>
              </div>
            )}

            <div style={styles.modalActionsRow}>
              <button
                type="button"
                onClick={() => setActionStudent(null)}
                style={styles.cancelBtn}
                disabled={isPerformingAction}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmAction}
                style={actionType === 'promote' ? styles.confirmPromoteBtn : styles.confirmDebarBtn}
                disabled={isPerformingAction}
              >
                {isPerformingAction ? (
                  <>
                    <Loader2 size={16} className="spin-icon" />
                    <span>Processing...</span>
                  </>
                ) : actionType === 'promote' ? (
                  <>
                    <Award size={16} /> Confirm Promotion
                  </>
                ) : (
                  <>
                    <ShieldAlert size={16} /> Confirm Debarment
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Styles matching the Technik Design System
const styles = {
  container: {
    padding: '16px 0',
    color: '#e2e8f0',
    fontFamily: 'Inter, sans-serif'
  },
  headerBox: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 24,
    paddingBottom: 20,
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
  },
  badgeRow: {
    display: 'flex',
    gap: 8,
    marginBottom: 8
  },
  badgePill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 600,
    background: 'rgba(251, 191, 36, 0.12)',
    color: '#fbbf24',
    border: '1px solid rgba(251, 191, 36, 0.3)'
  },
  badgePillBlue: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 600,
    background: 'rgba(56, 189, 248, 0.12)',
    color: '#38bdf8',
    border: '1px solid rgba(56, 189, 248, 0.3)'
  },
  mainHeading: {
    margin: '0 0 6px',
    fontSize: 24,
    fontWeight: 700,
    color: '#ffffff'
  },
  subHeading: {
    margin: 0,
    fontSize: 14,
    color: '#94a3b8',
    maxWidth: 750,
    lineHeight: 1.5
  },
  headerBtnGroup: {
    display: 'flex',
    gap: 10
  },
  createBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 18px',
    borderRadius: 8,
    background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
    color: '#ffffff',
    fontWeight: 600,
    fontSize: 14,
    border: 'none',
    cursor: 'pointer',
    boxShadow: '0 4px 14px rgba(2, 132, 199, 0.35)',
    transition: 'all 0.2s ease'
  },
  backBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 16px',
    borderRadius: 8,
    background: 'rgba(255, 255, 255, 0.06)',
    color: '#e2e8f0',
    fontWeight: 500,
    fontSize: 14,
    border: '1px solid rgba(255, 255, 255, 0.12)',
    cursor: 'pointer'
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 16,
    marginBottom: 28
  },
  statCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    padding: '16px 20px',
    borderRadius: 12,
    background: 'rgba(15, 23, 42, 0.65)',
    border: '1px solid rgba(255, 255, 255, 0.08)'
  },
  statIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  statValue: {
    fontSize: 22,
    fontWeight: 700,
    color: '#ffffff',
    lineHeight: 1.2
  },
  statLabel: {
    fontSize: 12,
    color: '#94a3b8'
  },
  sectionContainer: {
    background: 'rgba(15, 23, 42, 0.45)',
    borderRadius: 14,
    padding: 20,
    border: '1px solid rgba(255, 255, 255, 0.07)'
  },
  sectionHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    margin: 0,
    fontSize: 16,
    fontWeight: 600,
    color: '#ffffff'
  },
  countText: {
    fontSize: 13,
    color: '#94a3b8'
  },
  assessmentGridCards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
    gap: 18
  },
  assessmentCard: {
    background: 'rgba(15, 23, 42, 0.8)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 18,
    cursor: 'pointer',
    transition: 'all 0.25s ease',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between'
  },
  asmCardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  asmClassPill: {
    display: 'inline-flex',
    padding: '3px 10px',
    borderRadius: 6,
    background: 'rgba(56, 189, 248, 0.15)',
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: 600
  },
  asmDate: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 12,
    color: '#94a3b8'
  },
  asmCardTitle: {
    margin: '0 0 14px',
    fontSize: 16,
    fontWeight: 600,
    color: '#ffffff',
    lineHeight: 1.3
  },
  asmMetaGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 8,
    padding: '10px 12px',
    background: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 8,
    marginBottom: 14
  },
  asmMetaItem: {
    display: 'flex',
    flexDirection: 'column'
  },
  asmMetaLabel: {
    fontSize: 11,
    color: '#64748b'
  },
  asmMetaValue: {
    fontSize: 13,
    fontWeight: 600,
    color: '#f8fafc',
    marginTop: 2
  },
  asmProgressRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14
  },
  statusPillGreen: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '3px 8px',
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 600,
    background: 'rgba(16, 185, 129, 0.15)',
    color: '#10b981'
  },
  statusPillGold: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '3px 8px',
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 600,
    background: 'rgba(251, 191, 36, 0.15)',
    color: '#fbbf24'
  },
  statusPillRed: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '3px 8px',
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 600,
    background: 'rgba(239, 68, 68, 0.15)',
    color: '#ef4444'
  },
  statusPillYellow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '3px 8px',
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 600,
    background: 'rgba(234, 179, 8, 0.15)',
    color: '#eab308'
  },
  asmCardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
    paddingTop: 12
  },
  openDetailsLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: 600
  },
  deleteAsmBtn: {
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
    padding: 4,
    borderRadius: 4,
    transition: 'color 0.2s',
    '&:hover': { color: '#ef4444' }
  },
  emptyStateBox: {
    textAlign: 'center',
    padding: '48px 24px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center'
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    background: 'rgba(56, 189, 248, 0.12)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16
  },
  emptyTitle: {
    margin: '0 0 8px',
    fontSize: 18,
    fontWeight: 600,
    color: '#ffffff'
  },
  emptyDesc: {
    margin: '0 0 20px',
    fontSize: 14,
    color: '#94a3b8',
    maxWidth: 520,
    lineHeight: 1.5
  },
  loadingBox: {
    textAlign: 'center',
    padding: 60
  },
  formContainerCard: {
    background: 'rgba(15, 23, 42, 0.65)',
    borderRadius: 14,
    padding: 28,
    border: '1px solid rgba(255, 255, 255, 0.1)',
    maxWidth: 820,
    margin: '0 auto'
  },
  formHeaderRow: {
    marginBottom: 24,
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
    paddingBottom: 16
  },
  formTitle: {
    margin: '0 0 6px',
    fontSize: 20,
    fontWeight: 700,
    color: '#ffffff'
  },
  formSub: {
    margin: 0,
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 1.5
  },
  createForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20
  },
  formRowTwo: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: 16
  },
  fieldCol: {
    display: 'flex',
    flexDirection: 'column'
  },
  label: {
    fontSize: 13,
    fontWeight: 600,
    color: '#e2e8f0',
    marginBottom: 8
  },
  reqStar: {
    color: '#ef4444'
  },
  fieldHint: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: 400
  },
  docBadge: {
    marginLeft: 8,
    fontSize: 11,
    padding: '2px 8px',
    borderRadius: 4,
    background: 'rgba(16, 185, 129, 0.15)',
    color: '#10b981',
    fontWeight: 600
  },
  textInput: {
    padding: '11px 14px',
    borderRadius: 8,
    background: 'rgba(0, 0, 0, 0.35)',
    border: '1px solid rgba(255, 255, 255, 0.15)',
    color: '#ffffff',
    fontSize: 14,
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box'
  },
  textareaInput: {
    padding: '11px 14px',
    borderRadius: 8,
    background: 'rgba(0, 0, 0, 0.35)',
    border: '1px solid rgba(255, 255, 255, 0.15)',
    color: '#ffffff',
    fontSize: 14,
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
    resize: 'vertical'
  },
  classInputRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8
  },
  quickClassPills: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6
  },
  quickClassBtn: {
    padding: '4px 10px',
    borderRadius: 6,
    background: 'rgba(255, 255, 255, 0.06)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    color: '#cbd5e1',
    fontSize: 12,
    cursor: 'pointer'
  },
  quickClassBtnActive: {
    background: 'rgba(56, 189, 248, 0.2)',
    borderColor: '#38bdf8',
    color: '#38bdf8',
    fontWeight: 600
  },
  fileDropZone: {
    border: '2px dashed rgba(56, 189, 248, 0.4)',
    borderRadius: 12,
    padding: '32px 20px',
    textAlign: 'center',
    cursor: 'pointer',
    background: 'rgba(56, 189, 248, 0.03)',
    transition: 'all 0.2s ease',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center'
  },
  fileDropZoneActive: {
    borderColor: '#10b981',
    background: 'rgba(16, 185, 129, 0.05)'
  },
  dropZoneIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    background: 'rgba(255, 255, 255, 0.05)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12
  },
  dropZoneTitle: {
    fontSize: 15,
    fontWeight: 600,
    color: '#ffffff',
    marginBottom: 4
  },
  dropZoneSub: {
    fontSize: 13,
    color: '#94a3b8'
  },
  selectedFileName: {
    fontSize: 15,
    fontWeight: 600,
    color: '#10b981',
    marginBottom: 4
  },
  selectedFileSize: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 8
  },
  changeFileText: {
    fontSize: 12,
    color: '#38bdf8',
    textDecoration: 'underline'
  },
  fieldErrorText: {
    marginTop: 6,
    fontSize: 12,
    color: '#ef4444'
  },
  submitActionsRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 10
  },
  cancelBtn: {
    padding: '11px 20px',
    borderRadius: 8,
    background: 'rgba(255, 255, 255, 0.08)',
    border: 'none',
    color: '#cbd5e1',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer'
  },
  submitAiBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '11px 24px',
    borderRadius: 8,
    background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 600,
    border: 'none',
    cursor: 'pointer',
    boxShadow: '0 4px 14px rgba(2, 132, 199, 0.35)'
  },
  alertError: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '12px 16px',
    borderRadius: 8,
    background: 'rgba(239, 68, 68, 0.15)',
    border: '1px solid rgba(239, 68, 68, 0.35)',
    color: '#fca5a5',
    fontSize: 13,
    marginBottom: 18
  },
  alertSuccess: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '12px 16px',
    borderRadius: 8,
    background: 'rgba(16, 185, 129, 0.15)',
    border: '1px solid rgba(16, 185, 129, 0.35)',
    color: '#6ee7b7',
    fontSize: 13,
    marginBottom: 18
  },
  scrapedSummaryBox: {
    background: 'rgba(2, 132, 199, 0.1)',
    border: '1px solid rgba(56, 189, 248, 0.3)',
    borderRadius: 12,
    padding: 24,
    marginTop: 10
  },
  summaryTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8
  },
  summaryTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 700,
    color: '#ffffff'
  },
  summaryDesc: {
    margin: 0,
    fontSize: 14,
    color: '#cbd5e1',
    lineHeight: 1.5
  },
  sessionsPreviewWrap: {
    marginTop: 16,
    paddingTop: 16,
    borderTop: '1px solid rgba(255, 255, 255, 0.1)'
  },
  sessionsPreviewTitle: {
    fontSize: 13,
    fontWeight: 600,
    color: '#94a3b8',
    marginBottom: 8
  },
  sessionsPillList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6
  },
  sessPillItem: {
    padding: '8px 12px',
    borderRadius: 6,
    background: 'rgba(0, 0, 0, 0.3)',
    fontSize: 13,
    color: '#f8fafc'
  },
  proceedGridBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '12px 24px',
    borderRadius: 8,
    background: '#10b981',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 600,
    border: 'none',
    cursor: 'pointer'
  },
  detailContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 18
  },
  asmDetailBanner: {
    background: 'rgba(15, 23, 42, 0.8)',
    borderRadius: 14,
    padding: '20px 24px',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16
  },
  bannerLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6
  },
  bannerPillRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8
  },
  bannerExamName: {
    margin: 0,
    fontSize: 22,
    fontWeight: 700,
    color: '#ffffff'
  },
  bannerSchoolName: {
    margin: 0,
    fontSize: 13,
    color: '#94a3b8'
  },
  bannerRight: {
    display: 'flex',
    gap: 10
  },
  downloadDocBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 14px',
    borderRadius: 6,
    background: 'rgba(56, 189, 248, 0.15)',
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: 600,
    textDecoration: 'none',
    border: '1px solid rgba(56, 189, 248, 0.3)'
  },
  exportCsvBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 14px',
    borderRadius: 6,
    background: 'rgba(255, 255, 255, 0.08)',
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 600,
    border: '1px solid rgba(255, 255, 255, 0.15)',
    cursor: 'pointer'
  },
  toolbarRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12
  },
  searchWrapper: {
    display: 'flex',
    alignItems: 'center',
    background: 'rgba(0, 0, 0, 0.3)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: 8,
    padding: '6px 12px',
    width: 260
  },
  searchInput: {
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: '#ffffff',
    fontSize: 13,
    width: '100%'
  },
  filterPills: {
    display: 'flex',
    gap: 6
  },
  statusFilterBtn: {
    padding: '6px 12px',
    borderRadius: 6,
    background: 'rgba(255, 255, 255, 0.06)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer'
  },
  statusFilterBtnActive: {
    background: 'rgba(56, 189, 248, 0.2)',
    borderColor: '#38bdf8',
    color: '#38bdf8',
    fontWeight: 600
  },
  batchBtnRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10
  },
  batchPromoteBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '6px 12px',
    borderRadius: 6,
    background: 'rgba(251, 191, 36, 0.2)',
    color: '#fbbf24',
    border: '1px solid #fbbf24',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer'
  },
  batchDebarBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '6px 12px',
    borderRadius: 6,
    background: 'rgba(239, 68, 68, 0.2)',
    color: '#f87171',
    border: '1px solid #f87171',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer'
  },
  tableCard: {
    background: 'rgba(15, 23, 42, 0.7)',
    borderRadius: 12,
    border: '1px solid rgba(255, 255, 255, 0.08)',
    overflow: 'hidden'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left'
  },
  tableHeaderRow: {
    background: 'rgba(0, 0, 0, 0.3)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
  },
  th: {
    padding: '12px 16px',
    fontSize: 12,
    fontWeight: 600,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.04em'
  },
  tableRow: {
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    transition: 'background 0.15s ease'
  },
  tableRowSelected: {
    background: 'rgba(56, 189, 248, 0.08)'
  },
  td: {
    padding: '14px 16px',
    fontSize: 13,
    verticalAlign: 'middle'
  },
  studentNameText: {
    fontWeight: 600,
    color: '#ffffff'
  },
  studentIdText: {
    fontSize: 11,
    color: '#64748b'
  },
  debarReasonText: {
    fontSize: 11,
    color: '#f87171',
    marginTop: 2
  },
  classBadge: {
    padding: '3px 8px',
    borderRadius: 4,
    background: 'rgba(255, 255, 255, 0.08)',
    fontSize: 12,
    color: '#cbd5e1'
  },
  scoreText: {
    fontSize: 13,
    color: '#e2e8f0'
  },
  percentageBarWrap: {
    width: 80,
    height: 6,
    borderRadius: 3,
    background: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
    marginBottom: 4
  },
  percentageBarFill: {
    height: '100%',
    borderRadius: 3
  },
  percentageText: {
    fontSize: 11,
    fontWeight: 600,
    color: '#94a3b8'
  },
  actionBtnGroup: {
    display: 'inline-flex',
    gap: 6
  },
  gradeBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '5px 10px',
    borderRadius: 6,
    background: 'rgba(2, 132, 199, 0.2)',
    color: '#38bdf8',
    border: '1px solid rgba(56, 189, 248, 0.4)',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer'
  },
  promoteBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '5px 10px',
    borderRadius: 6,
    background: 'rgba(251, 191, 36, 0.15)',
    color: '#fbbf24',
    border: '1px solid rgba(251, 191, 36, 0.4)',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer'
  },
  debarBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '5px 10px',
    borderRadius: 6,
    background: 'rgba(239, 68, 68, 0.15)',
    color: '#f87171',
    border: '1px solid rgba(239, 68, 68, 0.4)',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer'
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.8)',
    backdropFilter: 'blur(5px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    padding: 16
  },
  gradingModalBox: {
    background: '#0a1628',
    border: '1px solid rgba(56, 189, 248, 0.3)',
    borderRadius: 16,
    width: '100%',
    maxWidth: 950,
    maxHeight: '90vh',
    display: 'flex',
    flexDirection: 'column',
    padding: 24,
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6)'
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
    paddingBottom: 16,
    marginBottom: 16
  },
  modalTitle: {
    margin: '6px 0 4px',
    fontSize: 20,
    fontWeight: 700,
    color: '#ffffff'
  },
  modalSub: {
    margin: 0,
    fontSize: 13,
    color: '#94a3b8'
  },
  modalCloseBtn: {
    background: 'transparent',
    border: 'none',
    color: '#94a3b8',
    cursor: 'pointer',
    padding: 4
  },
  liveScoreBar: {
    display: 'flex',
    justifyContent: 'space-around',
    background: 'rgba(2, 132, 199, 0.12)',
    border: '1px solid rgba(56, 189, 248, 0.25)',
    borderRadius: 8,
    padding: '12px 16px',
    marginBottom: 16
  },
  liveScoreItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  },
  liveScoreLabel: {
    fontSize: 13,
    color: '#94a3b8'
  },
  liveScoreValue: {
    fontSize: 15,
    fontWeight: 700,
    color: '#38bdf8'
  },
  gridTableScrollWrap: {
    overflowY: 'auto',
    maxHeight: 380,
    borderRadius: 8,
    border: '1px solid rgba(255, 255, 255, 0.08)'
  },
  gridTable: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left'
  },
  gridTableHeaderRow: {
    background: '#040d1a',
    position: 'sticky',
    top: 0,
    zIndex: 2,
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
  },
  gth: {
    padding: '10px 12px',
    fontSize: 11,
    fontWeight: 600,
    color: '#94a3b8',
    textTransform: 'uppercase'
  },
  gridTableRow: {
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)'
  },
  gtd: {
    padding: '10px 12px',
    fontSize: 13,
    verticalAlign: 'middle'
  },
  romanPill: {
    display: 'inline-flex',
    padding: '3px 8px',
    borderRadius: 4,
    background: 'rgba(251, 191, 36, 0.15)',
    color: '#fbbf24',
    fontSize: 12,
    fontWeight: 600
  },
  markInputWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  },
  markInput: {
    width: 64,
    padding: '6px 8px',
    borderRadius: 6,
    background: 'rgba(0, 0, 0, 0.5)',
    border: '1px solid rgba(56, 189, 248, 0.5)',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 600,
    outline: 'none',
    textAlign: 'center'
  },
  maxMarkHint: {
    fontSize: 11,
    color: '#64748b'
  },
  gridExamName: {
    fontSize: 12,
    color: '#cbd5e1',
    maxWidth: 160,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    display: 'block'
  },
  modalActionsRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 20,
    paddingTop: 16,
    borderTop: '1px solid rgba(255, 255, 255, 0.08)'
  },
  saveEvaluationBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '11px 24px',
    borderRadius: 8,
    background: '#10b981',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 600,
    border: 'none',
    cursor: 'pointer'
  },
  actionModalBox: {
    background: '#0a1628',
    border: '1px solid rgba(255, 255, 255, 0.15)',
    borderRadius: 14,
    width: '100%',
    maxWidth: 520,
    padding: 24,
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6)'
  },
  promoteNoticeBox: {
    display: 'flex',
    gap: 12,
    padding: 14,
    borderRadius: 8,
    background: 'rgba(251, 191, 36, 0.1)',
    border: '1px solid rgba(251, 191, 36, 0.3)'
  },
  debarNoticeBox: {
    display: 'flex',
    gap: 12,
    padding: 14,
    borderRadius: 8,
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.3)'
  },
  checkboxLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: 13,
    color: '#e2e8f0',
    cursor: 'pointer'
  },
  confirmPromoteBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 20px',
    borderRadius: 8,
    background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 600,
    border: 'none',
    cursor: 'pointer'
  },
  confirmDebarBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 20px',
    borderRadius: 8,
    background: '#dc2626',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 600,
    border: 'none',
    cursor: 'pointer'
  }
};

