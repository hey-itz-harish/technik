import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  Users, 
  Search, 
  Plus, 
  Edit2, 
  Trash2, 
  Upload, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  X, 
  CheckSquare, 
  Square, 
  FileSpreadsheet, 
  Compass,
  Trophy,
  BookOpen
} from 'lucide-react';
import {
  createSchoolStudentApi,
  updateSchoolStudentApi,
  deleteSchoolStudentApi,
  bulkDeleteSchoolStudentsApi,
  uploadSchoolStudentsExcelApi,
  getSchoolExcelUploadsApi
} from '../services/api';

const GRADE_OPTIONS = [
  'Play School',
  'LKG',
  'UKG',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12'
];

/**
 * ============================================================================
 * Function      : StudentManager
 * Module / Part : School Portal Component (StudentManager.jsx)
 * Used In Pages : /schools (Schools.jsx)
 * Description   : Manages a school's enrolled student roster with search,
 *                 grade/year filtering, multi-select bulk deletion, single-row
 *                 add/edit modals, CSV template download, and Excel/CSV bulk import.
 * Parameters    : {Object} props - Component properties
 *                 {Object} [props.schoolProfile={}] - Active school metadata (id, schoolName, schoolCode)
 *                 {Array} [props.students=[]] - Array of enrolled student records
 *                 {boolean} [props.loading=false] - Roster loading flag
 *                 {Function} [props.onRefresh] - Callback invoked after roster mutations
 *                 {Function} [props.onOpenSkillCompass] - Optional callback to open Skill Compass per student
 *                 {Function} [props.onRegisterOlympiad] - Optional Olympiad registration prop
 *                 {Function} [props.onNominatePride] - Optional Pride nomination prop
 * Returns       : {JSX.Element} Rendered student management table, filter bar, toast, and modals
 * Conditions    :
 *   - Condition 1: Displays loading spinner when `loading` is true; otherwise renders filtered table
 *   - Condition 2: Shows empty state prompt adapted to active search/gradeFilter values when `filteredStudents.length === 0`
 *   - Condition 3: Renders Bulk Delete button only when `selectedIds.size > 0` and Skill Compass action only when `onOpenSkillCompass` is provided
 * Side Effects  : Manages local React state, executes student CRUD/import API calls via child handlers, and reads `sessionStorage` (`technik_school_id`)
 * ============================================================================
 */
export default function StudentManager({
  schoolProfile = {},
  students = [],
  loading = false,
  externalSearch,
  onExternalSearchChange,
  onRefresh,
  onOpenSkillCompass,
  onRegisterOlympiad,
  onNominatePride
}) {
  // Search & Filter State
  const [search, setSearch] = useState('');
  const effectiveSearch = externalSearch !== undefined ? externalSearch : search;
  const setEffectiveSearch = (val) => {
    setSearch(val);
    if (typeof onExternalSearchChange === 'function') {
      onExternalSearchChange(val);
    }
  };
  const [gradeFilter, setGradeFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');

  // Multi-select state
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);

  // Form State
  const emptyForm = {
    id: '',
    studentName: '',
    rollNo: '',
    grade: 'Grade 4',
    section: 'A',
    gender: 'Male',
    fatherName: '',
    motherName: '',
    parentMobile: '',
    email: '',
    dob: '',
    academicYear: '2026-2027',
    address: ''
  };

  const [formData, setFormData] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState(null); // { type: 'success' | 'error', message: '' }

  // Excel Upload State
  const [excelFile, setExcelFile] = useState(null);
  const [isUploadingExcel, setIsUploadingExcel] = useState(false);
  const excelInputRef = React.useRef(null);
  const [excelUploads, setExcelUploads] = useState([]);
  const [loadingUploads, setLoadingUploads] = useState(false);
  const [showUploadsHistory, setShowUploadsHistory] = useState(true);

  /**
   * ============================================================================
   * Function      : loadStudentExcelUploads
   * Module / Part : StudentManager Upload History Fetcher (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Fetches metadata for previously uploaded student roster Excel/CSV
   *                 files (filename, uploader, timestamp, row counts) from the backend.
   * Parameters    : None
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sets loadingUploads true before calling getSchoolExcelUploadsApi('STUDENTS')
   *   - Condition 2: Populates excelUploads state when res?.success is truthy
   *   - Condition 3: Clears loadingUploads cleanly in finally even on transient errors
   * Side Effects  : Calls GET /api/school/excel-uploads?type=STUDENTS
   * ============================================================================
   */
  const loadStudentExcelUploads = useCallback(async () => {
    setLoadingUploads(true);
    try {
      const res = await getSchoolExcelUploadsApi('STUDENTS');
      if (res?.success) {
        setExcelUploads(Array.isArray(res.uploads) ? res.uploads : []);
      }
    } catch {
      // Non-blocking history load
    } finally {
      setLoadingUploads(false);
    }
  }, []);

  useEffect(() => {
    loadStudentExcelUploads();
  }, [loadStudentExcelUploads]);

  /**
   * ============================================================================
   * Function      : showToast
   * Module / Part : StudentManager Inner Helper (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Displays a transient feedback toast banner at the top-right
   *                 of the viewport and automatically clears it after 4 seconds.
   * Parameters    : {string} type - Notification type ('success' or 'error')
   *                 {string} message - Human-readable status or error message
   * Returns       : {void} Updates `toast` state
   * Conditions    :
   *   - Condition 1: Applies red background (`#ef4444`) when `type === 'error'` and green (`#10b981`) otherwise in JSX
   *   - Condition 2: Schedules automatic dismissal after 4000ms regardless of toast type
   *   - Condition 3: Overwrites any currently displayed toast message in state
   * Side Effects  : Mutates `toast` state and registers a `setTimeout` timer (4000ms)
   * ============================================================================
   */
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  // Filtered List
  const filteredStudents = useMemo(() => {
    return students.filter(st => {
      const q = effectiveSearch.trim().toLowerCase();
      const name = (st.studentName || st.name || '').toLowerCase();
      const roll = (st.rollNo || '').toLowerCase();
      const father = (st.fatherName || '').toLowerCase();
      const mother = (st.motherName || '').toLowerCase();
      const email = (st.email || '').toLowerCase();
      const grade = st.grade || '';

      const matchesSearch = !q || name.includes(q) || roll.includes(q) || father.includes(q) || mother.includes(q) || email.includes(q);
      const matchesGrade = gradeFilter === 'All' || grade.toLowerCase() === gradeFilter.toLowerCase();
      const matchesYear = yearFilter === 'All' || String(st.academicYear || st.year || '').includes(yearFilter);

      return matchesSearch && matchesGrade && matchesYear;
    });
  }, [students, effectiveSearch, gradeFilter, yearFilter]);

  // Selection Handlers
  /**
   * ============================================================================
   * Function      : handleToggleSelectAll
   * Module / Part : StudentManager Selection Handler (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Toggles selection of all currently filtered students in the
   *                 roster table for bulk operations.
   * Parameters    : None (reads `selectedIds` and `filteredStudents` from component state/memo)
   * Returns       : {void} Updates `selectedIds` Set state
   * Conditions    :
   *   - Condition 1: Clears `selectedIds` to an empty Set if `selectedIds.size === filteredStudents.length` and `filteredStudents.length > 0`
   *   - Condition 2: Otherwise populates `selectedIds` with all `s.id` values from `filteredStudents`
   *   - Condition 3: Only targets students matching current search, grade, and academic year filters
   * Side Effects  : Mutates `selectedIds` React state
   * ============================================================================
   */
  const handleToggleSelectAll = () => {
    if (selectedIds.size === filteredStudents.length && filteredStudents.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredStudents.map(s => s.id)));
    }
  };

  /**
   * ============================================================================
   * Function      : handleToggleSelectOne
   * Module / Part : StudentManager Selection Handler (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Toggles selection state for a single student row identified
   *                 by its unique ID inside `selectedIds`.
   * Parameters    : {string|number} id - Unique identifier of the student row
   * Returns       : {void} Updates `selectedIds` Set state via functional updater
   * Conditions    :
   *   - Condition 1: Creates a cloned `Set` from previous state to preserve immutability
   *   - Condition 2: Removes `id` if `next.has(id)` is true
   *   - Condition 3: Inserts `id` if not already present in the selection Set
   * Side Effects  : Mutates `selectedIds` React state
   * ============================================================================
   */
  const handleToggleSelectOne = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Validation
  /**
   * ============================================================================
   * Function      : validateForm
   * Module / Part : StudentManager Form Validator (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Validates required student fields and optional contact
   *                 formats before submitting add or edit student mutations.
   * Parameters    : None (reads `formData` state)
   * Returns       : {boolean} True when `errs` has zero keys, false otherwise
   * Conditions    :
   *   - Condition 1: Requires non-empty trimmed `formData.studentName`, truthy `formData.grade`, and truthy `formData.gender`
   *   - Condition 2: Validates `formData.parentMobile` (when provided) matches 10 digits after stripping spaces, `+`, and `-`
   *   - Condition 3: Validates `formData.email` (when provided) matches standard email regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`
   * Side Effects  : Updates `formErrors` React state with field-level error messages
   * ============================================================================
   */
  const validateForm = () => {
    const errs = {};
    if (!formData.studentName.trim()) {
      errs.studentName = 'Student name is required';
    }
    if (!formData.grade) {
      errs.grade = 'Grade is required';
    }
    if (!formData.gender) {
      errs.gender = 'Gender is required';
    }
    if (formData.parentMobile && !/^\d{10}$/.test(formData.parentMobile.trim().replace(/[\s+-]/g, ''))) {
      errs.parentMobile = 'Mobile number should be 10 digits';
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Invalid email address format';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Open Add Modal
  /**
   * ============================================================================
   * Function      : handleOpenAddModal
   * Module / Part : StudentManager Modal Handler (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Resets the student form to `emptyForm`, clears validation
   *                 errors, and opens the Add New Student modal.
   * Parameters    : None (uses `emptyForm` template object)
   * Returns       : {void} Updates modal and form state
   * Conditions    :
   *   - Condition 1: Resets `formData` to `emptyForm` with blank `id` so save submits as creation
   *   - Condition 2: Clears any stale `formErrors` from prior modal interactions
   *   - Condition 3: Sets `isAddModalOpen` to true
   * Side Effects  : Updates `formData`, `formErrors`, and `isAddModalOpen` React state
   * ============================================================================
   */
  const handleOpenAddModal = () => {
    setFormData(emptyForm);
    setFormErrors({});
    setIsAddModalOpen(true);
  };

  // Open Edit Modal
  /**
   * ============================================================================
   * Function      : handleOpenEditModal
   * Module / Part : StudentManager Modal Handler (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Populates the student form with an existing student's data,
   *                 clears prior validation errors, and opens the Edit Student modal.
   * Parameters    : {Object} st - Selected student record from `filteredStudents`
   * Returns       : {void} Updates form, error, and edit modal visibility state
   * Conditions    :
   *   - Condition 1: Falls back `studentName` to `st.name || ''` and `academicYear` to `st.year || '2026-2027'`
   *   - Condition 2: Defaults `grade`, `section`, and `gender` to `'Grade 4'`, `'A'`, and `'Male'` when missing
   *   - Condition 3: Clears `formErrors` and sets `isEditModalOpen` to true
   * Side Effects  : Updates `formData`, `formErrors`, and `isEditModalOpen` React state
   * ============================================================================
   */
  const handleOpenEditModal = (st) => {
    setFormData({
      id: st.id,
      studentName: st.studentName || st.name || '',
      rollNo: st.rollNo || '',
      grade: st.grade || 'Grade 4',
      section: st.section || 'A',
      gender: st.gender || 'Male',
      fatherName: st.fatherName || '',
      motherName: st.motherName || '',
      parentMobile: st.parentMobile || '',
      email: st.email || '',
      dob: st.dob || '',
      academicYear: st.academicYear || st.year || '2026-2027',
      address: st.address || ''
    });
    setFormErrors({});
    setIsEditModalOpen(true);
  };

  // Save Single Student (Add or Edit)
  /**
   * ============================================================================
   * Function      : handleSaveStudent
   * Module / Part : StudentManager Submit Handler (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Validates the student form and dispatches either an update
   *                 or creation API request, then refreshes the parent roster.
   * Parameters    : {Event} e - Form submission event
   * Returns       : {Promise<void>} Resolves after API save, toast notification, and optional refresh
   * Conditions    :
   *   - Condition 1: Prevents default form submit and aborts early if `validateForm()` returns false
   *   - Condition 2: Calls `updateSchoolStudentApi` when `formData.id` is truthy; otherwise calls `createSchoolStudentApi`
   *   - Condition 3: Catches API errors to display an error toast and always resets `isSubmitting` in `finally`
   * Side Effects  : Network API calls (`updateSchoolStudentApi` / `createSchoolStudentApi`), reads `sessionStorage.getItem('technik_school_id')`, invokes `onRefresh` and `showToast`
   * ============================================================================
   */
  const handleSaveStudent = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      if (formData.id) {
        // Edit
        await updateSchoolStudentApi(formData.id, {
          ...formData,
          schoolId: schoolProfile.id || sessionStorage.getItem('technik_school_id') || ''
        });
        showToast('success', `Student "${formData.studentName}" updated successfully.`);
        setIsEditModalOpen(false);
      } else {
        // Add
        await createSchoolStudentApi({
          ...formData,
          schoolId: schoolProfile.id || sessionStorage.getItem('technik_school_id') || '',
          schoolName: schoolProfile.schoolName || '',
          schoolCode: schoolProfile.schoolCode || ''
        });
        showToast('success', `Student "${formData.studentName}" added to roster.`);
        setIsAddModalOpen(false);
      }
      if (onRefresh) await onRefresh();
    } catch (err) {
      showToast('error', err.message || 'Failed to save student record');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Single Student
  /**
   * ============================================================================
   * Function      : handleDeleteOne
   * Module / Part : StudentManager Delete Handler (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Prompts for confirmation and deletes a single student record
   *                 from the school roster, updating selection state and refreshing.
   * Parameters    : {Object} st - Student record targeted for deletion
   * Returns       : {Promise<void>} Resolves once deletion and optional roster refresh complete
   * Conditions    :
   *   - Condition 1: Aborts immediately if `window.confirm` is cancelled by the user
   *   - Condition 2: Removes `st.id` from `selectedIds` Set after successful API deletion
   *   - Condition 3: Invokes `onRefresh()` if provided, or displays an error toast if the API throws
   * Side Effects  : Browser `window.confirm` dialog, API call (`deleteSchoolStudentApi`), `selectedIds` state update, `showToast`, and optional `onRefresh`
   * ============================================================================
   */
  const handleDeleteOne = async (st) => {
    const confirmName = window.confirm(`Are you sure you want to delete "${st.studentName || st.name}" from your school roster?`);
    if (!confirmName) return;

    try {
      await deleteSchoolStudentApi(st.id);
      showToast('success', `Deleted "${st.studentName || st.name}".`);
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(st.id);
        return next;
      });
      if (onRefresh) await onRefresh();
    } catch (err) {
      showToast('error', err.message || 'Failed to delete student');
    }
  };

  // Bulk Delete
  /**
   * ============================================================================
   * Function      : handleBulkDelete
   * Module / Part : StudentManager Bulk Action Handler (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Confirms and permanently deletes all currently selected
   *                 students in a single bulk API request.
   * Parameters    : None (reads `selectedIds` Set from component state)
   * Returns       : {Promise<void>} Resolves after bulk deletion and roster refresh
   * Conditions    :
   *   - Condition 1: Returns early when `selectedIds.size === 0`
   *   - Condition 2: Aborts if the user cancels the `window.confirm` confirmation prompt
   *   - Condition 3: Clears `selectedIds` and refreshes roster on success; shows error toast on failure
   * Side Effects  : Browser `window.confirm` dialog, API call (`bulkDeleteSchoolStudentsApi`), `selectedIds` reset, `showToast`, and optional `onRefresh`
   * ============================================================================
   */
  const handleBulkDelete = async () => {
    const count = selectedIds.size;
    if (count === 0) return;

    const confirmMsg = window.confirm(`Are you sure you want to permanently delete ${count} selected student(s)? This action cannot be undone.`);
    if (!confirmMsg) return;

    try {
      const idsArray = Array.from(selectedIds);
      await bulkDeleteSchoolStudentsApi(idsArray);
      showToast('success', `Successfully deleted ${count} student(s).`);
      setSelectedIds(new Set());
      if (onRefresh) await onRefresh();
    } catch (err) {
      showToast('error', err.message || 'Bulk deletion failed');
    }
  };

  // Excel / CSV Upload Handler
  /**
   * ============================================================================
   * Function      : handleUploadExcel
   * Module / Part : StudentManager Import Handler (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Uploads a selected Excel (.xlsx/.xls) or CSV roster file via
   *                 multipart FormData to bulk-import or update school students.
   * Parameters    : {Event} e - Form submission event from the Excel import modal
   * Returns       : {Promise<void>} Resolves after import completes and upload state resets
   * Conditions    :
   *   - Condition 1: Prevents default submit and shows error toast if `excelFile` is null
   *   - Condition 2: Appends `schoolId` from `schoolProfile.id` or `sessionStorage` when non-empty
   *   - Condition 3: Closes modal, resets `excelFile` to null, triggers `onRefresh`, and resets `isUploadingExcel` in `finally`
   * Side Effects  : Multipart API call (`uploadSchoolStudentsExcelApi`), reads `sessionStorage.getItem('technik_school_id')`, mutates modal/upload state, invokes `showToast` and `onRefresh`
   * ============================================================================
   */
  const handleUploadExcel = async (e) => {
    e.preventDefault();
    if (!excelFile) {
      showToast('error', 'Please select an Excel (.xlsx/.xls) or CSV file first');
      return;
    }

    setIsUploadingExcel(true);
    try {
      const formDataUpload = new FormData();
      formDataUpload.append('file', excelFile);
      const schoolId = schoolProfile.id || sessionStorage.getItem('technik_school_id') || '';
      if (schoolId) formDataUpload.append('schoolId', schoolId);

      const res = await uploadSchoolStudentsExcelApi(formDataUpload);
      const added = Number(res?.importedCount ?? res?.imported ?? 0);
      const updated = Number(res?.updatedCount ?? 0);
      const skipped = Number(res?.failedCount ?? 0);
      const summaryParts = [];
      if (added > 0) summaryParts.push(`${added} added`);
      if (updated > 0) summaryParts.push(`${updated} updated`);
      if (skipped > 0) summaryParts.push(`${skipped} skipped`);
      const summaryText = summaryParts.length > 0 ? summaryParts.join(', ') : `${res?.totalRows || res?.count || 'Students'} processed`;
      showToast('success', `Import complete: ${summaryText}.`);
      setIsExcelModalOpen(false);
      setExcelFile(null);
      if (excelInputRef.current) excelInputRef.current.value = '';
      await loadStudentExcelUploads();
      if (onRefresh) await onRefresh();
    } catch (err) {
      showToast('error', err.message || 'Failed to import Excel/CSV file');
    } finally {
      setIsUploadingExcel(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleOpenExcelModal
   * Module / Part : StudentManager Modal Helper (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Clears any previously chosen Excel/CSV file state and native
   *                 file input value before opening the bulk student import modal.
   * Parameters    : None
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Resets `excelFile` state to `null`
   *   - Condition 2: Clears `excelInputRef.current.value` if mounted in DOM
   *   - Condition 3: Opens the import modal by setting `isExcelModalOpen` to `true`
   * Side Effects  : Updates `excelFile`, `excelInputRef`, and `isExcelModalOpen` state
   * ============================================================================
   */
  const handleOpenExcelModal = () => {
    setExcelFile(null);
    if (excelInputRef.current) excelInputRef.current.value = '';
    setIsExcelModalOpen(true);
  };

  /**
   * ============================================================================
   * Function      : handleCloseExcelModal
   * Module / Part : StudentManager Modal Helper (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Closes the bulk student import modal and discards any selected
   *                 file so reopening Import Excel starts with a clean file picker.
   * Parameters    : None
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Ignores close requests while `isUploadingExcel` is true
   *   - Condition 2: Resets `excelFile` to `null` and clears `excelInputRef.current.value`
   *   - Condition 3: Closes the modal via `setIsExcelModalOpen(false)`
   * Side Effects  : Updates `excelFile`, `excelInputRef`, and `isExcelModalOpen` state
   * ============================================================================
   */
  const handleCloseExcelModal = () => {
    if (isUploadingExcel) return;
    setIsExcelModalOpen(false);
    setExcelFile(null);
    if (excelInputRef.current) excelInputRef.current.value = '';
  };

  // Download Sample CSV
  /**
   * ============================================================================
   * Function      : handleDownloadSampleCsv
   * Module / Part : StudentManager Export Helper (StudentManager.jsx)
   * Used In Pages : /schools (Schools.jsx -> StudentManager)
   * Description   : Generates a sample CSV template containing expected student
   *                 roster headers and two example rows, then triggers browser download.
   * Parameters    : None
   * Returns       : {void}
   * Conditions    :
   *   - Condition 1: Includes CSV columns for Student Name, Roll Number, Grade, Section, Gender, Father Name, Mother Name, Parent Mobile, Email, and Academic Year
   *   - Condition 2: Creates a UTF-8 CSV `Blob` and object URL for download
   *   - Condition 3: Appends and immediately removes the temporary anchor element after clicking
   * Side Effects  : Creates an object URL via `URL.createObjectURL`, temporarily mutates `document.body`, and triggers a file download (`technik_student_roster_template.csv`)
   * ============================================================================
   */
  const handleDownloadSampleCsv = () => {
    const headers = 'Student Name,Roll Number,Grade,Section,Gender,Father Name,Mother Name,Parent Mobile,Email,Academic Year\n';
    const sample1 = 'Aarav Sharma,101,Grade 4,A,Male,Ramesh Sharma,Sunita Sharma,9876543210,aarav.parent@example.com,2026-2027\n';
    const sample2 = 'Diya Patel,102,Grade 5,B,Female,Kiran Patel,Meena Patel,9876543211,diya.parent@example.com,2026-2027\n';
    const blob = new Blob([headers + sample1 + sample2], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'technik_student_roster_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={styles.container}>
      {/* Toast Notification */}
      {toast && (
        <div style={{
          ...styles.toast,
          background: toast.type === 'error' ? '#ef4444' : '#10b981'
        }}>
          {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Roster Header */}
      <div style={styles.headerRow}>
        <div>
          <h2 style={styles.title}>Student Roster &amp; Management</h2>
          <p style={styles.subtitle}>
            Add, update, import, and manage enrolled students from {schoolProfile.schoolName || 'your school'}.
          </p>
        </div>

        {/* Action Buttons */}
        <div style={styles.actionGroup}>
          {selectedIds.size > 0 && (
            <button 
              onClick={handleBulkDelete}
              style={styles.bulkDeleteBtn}
              title="Delete all selected students"
            >
              <Trash2 size={16} />
              <span>Delete Selected ({selectedIds.size})</span>
            </button>
          )}

          <button 
            onClick={handleOpenExcelModal}
            style={styles.secondaryBtn}
          >
            <FileSpreadsheet size={16} />
            <span>Import Excel / CSV</span>
          </button>

          <button 
            onClick={handleOpenAddModal}
            style={styles.primaryBtn}
          >
            <Plus size={16} />
            <span>+ Add Student</span>
          </button>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div style={styles.filterRow}>
        <div style={styles.searchBox}>
          <Search size={16} color="#64748b" style={{ marginRight: '0.4rem' }} />
          <input
            type="text"
            placeholder="Search by student name, roll no, father, mother, or email..."
            value={effectiveSearch}
            onChange={(e) => setEffectiveSearch(e.target.value)}
            style={styles.searchInput}
          />
        </div>

        <div style={styles.filtersGroup}>
          <div style={styles.filterItem}>
            <label style={styles.filterLabel}>Grade:</label>
            <select 
              value={gradeFilter} 
              onChange={(e) => setGradeFilter(e.target.value)}
              style={styles.selectFilter}
            >
              <option value="All">All Grades</option>
              {GRADE_OPTIONS.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>

          <div style={styles.filterItem}>
            <label style={styles.filterLabel}>Year:</label>
            <select 
              value={yearFilter} 
              onChange={(e) => setYearFilter(e.target.value)}
              style={styles.selectFilter}
            >
              <option value="All">All Years</option>
              <option value="2026">2026-2027</option>
              <option value="2025">2025-2026</option>
              <option value="2024">2024-2025</option>
            </select>
          </div>
        </div>
      </div>

      {/* Uploaded Student Excel Files History */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '14px',
          padding: '14px 18px',
          marginBottom: '16px',
          boxShadow: '0 4px 14px -8px rgba(15, 23, 42, 0.08)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileSpreadsheet size={17} color="#059669" />
            <strong style={{ fontSize: '0.92rem', color: '#0f172a' }}>
              Uploaded Student Excel Files ({excelUploads.length})
            </strong>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Tracks filename, uploader identity, and upload timestamp
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={loadStudentExcelUploads}
              style={{
                padding: '5px 10px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#334155',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {loadingUploads ? 'Refreshing...' : 'Refresh'}
            </button>
            {excelUploads.length > 0 && (
              <button
                type="button"
                onClick={() => setShowUploadsHistory((prev) => !prev)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {showUploadsHistory ? 'Hide' : 'Show'}
              </button>
            )}
          </div>
        </div>

        {showUploadsHistory && (
          excelUploads.length === 0 ? (
            <div style={{ marginTop: '8px', fontSize: '0.8rem', color: '#64748b' }}>
              No Excel/CSV files have been uploaded yet for this school.
            </div>
          ) : (
            <div style={{ marginTop: '10px', overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', color: '#475569', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '8px 10px' }}>File Name</th>
                    <th style={{ padding: '8px 10px' }}>Uploaded By</th>
                    <th style={{ padding: '8px 10px' }}>Uploaded At</th>
                    <th style={{ padding: '8px 10px' }}>Records Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {excelUploads.map((up) => (
                    <tr key={up.id} style={{ borderBottom: '1px solid #f1f5f9', color: '#0f172a' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 700 }}>
                        {up.fileName}{' '}
                        <span style={{ fontWeight: 500, color: '#64748b', fontSize: '0.74rem' }}>
                          ({Math.max(0.1, (up.fileSizeBytes || 0) / 1024).toFixed(1)} KB)
                        </span>
                      </td>
                      <td style={{ padding: '8px 10px' }}>
                        <span style={{ fontWeight: 600 }}>{up.uploadedByName || up.uploadedByEmail}</span>
                        {up.uploadedByEmail && (
                          <span style={{ color: '#64748b', fontSize: '0.74rem', display: 'block' }}>
                            {up.uploadedByEmail} • {up.uploadedByRole || 'SCHOOL_ADMIN'}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '8px 10px', color: '#334155', whiteSpace: 'nowrap' }}>
                        {up.uploadedAt ? new Date(up.uploadedAt).toLocaleString('en-IN') : '-'}
                      </td>
                      <td style={{ padding: '8px 10px' }}>
                        <span style={{ padding: '2px 8px', borderRadius: '999px', background: '#ecfdf5', color: '#047857', fontWeight: 700, fontSize: '0.73rem' }}>
                          {up.importedCount || 0} added, {up.updatedCount || 0} updated
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {/* Students Table */}
      <div style={styles.tableCard}>
        {loading ? (
          <div style={styles.loadingBox}>
            <Loader2 size={32} className="spin" color="#2563eb" />
            <p style={{ marginTop: '0.5rem', color: '#64748b' }}>Loading students list...</p>
          </div>
        ) : (
          <div style={styles.tableResponsive}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeaderRow}>
                  <th style={{ ...styles.thCell, width: '40px', textAlign: 'center' }}>
                    <button
                      type="button"
                      onClick={handleToggleSelectAll}
                      style={styles.checkboxBtn}
                      title="Select / Deselect All"
                    >
                      {selectedIds.size > 0 && selectedIds.size === filteredStudents.length ? (
                        <CheckSquare size={18} color="#2563eb" />
                      ) : (
                        <Square size={18} color="#94a3b8" />
                      )}
                    </button>
                  </th>
                  <th style={styles.thCell}>STUDENT NAME &amp; ROLL</th>
                  <th style={styles.thCell}>GRADE &amp; SEC</th>
                  <th style={styles.thCell}>GENDER</th>
                  <th style={styles.thCell}>PARENTS (FATHER &amp; MOTHER)</th>
                  <th style={styles.thCell}>CONTACT</th>
                  <th style={{ ...styles.thCell, textAlign: 'right' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={styles.emptyCell}>
                      <Users size={36} color="#cbd5e1" style={{ margin: '0 auto 0.75rem auto' }} />
                      <p style={{ fontWeight: 600, color: '#475569' }}>No student records found</p>
                      <p style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                        {effectiveSearch || gradeFilter !== 'All' 
                          ? 'Try clearing the search query or grade filters.' 
                          : 'Click "+ Add Student" or "Import Excel / CSV" to enrol your first student.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((st) => {
                    const isSelected = selectedIds.has(st.id);
                    const name = st.studentName || st.name || 'Unnamed';
                    const initials = name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();

                    return (
                      <tr 
                        key={st.id} 
                        style={{
                          ...styles.tableBodyRow,
                          background: isSelected ? 'rgba(37, 99, 235, 0.04)' : '#ffffff'
                        }}
                      >
                        <td style={{ ...styles.tdCell, textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleToggleSelectOne(st.id)}
                            style={styles.checkboxBtn}
                          >
                            {isSelected ? (
                              <CheckSquare size={18} color="#2563eb" />
                            ) : (
                              <Square size={18} color="#cbd5e1" />
                            )}
                          </button>
                        </td>

                        <td style={styles.tdCell}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div style={styles.avatarCircle}>{initials}</div>
                            <div>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{name}</div>
                              {st.rollNo && (
                                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Roll: {st.rollNo}</div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td style={styles.tdCell}>
                          <span style={styles.gradeBadge}>
                            {st.grade || 'N/A'}{st.section ? ` - ${st.section}` : ''}
                          </span>
                        </td>

                        <td style={styles.tdCell}>
                          <span style={{ color: '#475569' }}>{st.gender || 'Not specified'}</span>
                        </td>

                        <td style={styles.tdCell}>
                          <div>
                            <div style={{ fontSize: '0.85rem', color: '#1e293b' }}>
                              <strong>F:</strong> {st.fatherName || '—'}
                            </div>
                            <div style={{ fontSize: '0.85rem', color: '#1e293b' }}>
                              <strong>M:</strong> {st.motherName || '—'}
                            </div>
                          </div>
                        </td>

                        <td style={styles.tdCell}>
                          <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                            <div>{st.parentMobile || 'No mobile'}</div>
                            <div style={{ color: '#94a3b8' }}>{st.email || 'No email'}</div>
                          </div>
                        </td>

                        <td style={{ ...styles.tdCell, textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center' }}>
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(st)}
                              style={styles.iconBtn}
                              title="Edit Student Details"
                            >
                              <Edit2 size={15} color="#2563eb" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOne(st)}
                              style={{ ...styles.iconBtn, borderColor: '#fecaca', background: '#fef2f2' }}
                              title="Delete Student"
                            >
                              <Trash2 size={15} color="#ef4444" />
                            </button>
                            {onOpenSkillCompass && (
                              <button
                                type="button"
                                onClick={() => onOpenSkillCompass(st)}
                                style={styles.skillCompassBtn}
                                title="Open Skill Compass Analysis"
                              >
                                <Compass size={14} />
                              </button>
                            )}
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
      </div>

      {/* ===================================================================== */}
      {/* ADD / EDIT STUDENT MODAL                                              */}
      {/* ===================================================================== */}
      {(isAddModalOpen || isEditModalOpen) && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>
                {formData.id ? 'Edit Student Details' : 'Add New Student'}
              </h3>
              <button 
                onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }}
                style={styles.modalCloseBtn}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} style={styles.modalForm}>
              <div style={styles.formGrid2}>
                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Student Full Name <span style={styles.req}>*</span></label>
                  <input
                    type="text"
                    style={{
                      ...styles.inputField,
                      ...(formErrors.studentName ? styles.inputError : {})
                    }}
                    placeholder="e.g. Aarav Sharma"
                    value={formData.studentName}
                    onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                  />
                  {formErrors.studentName && <span style={styles.errText}>{formErrors.studentName}</span>}
                </div>

                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Roll Number / Student ID</label>
                  <input
                    type="text"
                    style={styles.inputField}
                    placeholder="e.g. 2026-101"
                    value={formData.rollNo}
                    onChange={(e) => setFormData({ ...formData, rollNo: e.target.value })}
                  />
                </div>
              </div>

              <div style={styles.formGrid3}>
                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Grade / Class <span style={styles.req}>*</span></label>
                  <select
                    style={styles.inputField}
                    value={formData.grade}
                    onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                  >
                    {GRADE_OPTIONS.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>

                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Section</label>
                  <input
                    type="text"
                    style={styles.inputField}
                    placeholder="e.g. A"
                    value={formData.section}
                    onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                  />
                </div>

                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Gender <span style={styles.req}>*</span></label>
                  <select
                    style={styles.inputField}
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div style={styles.formGrid2}>
                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Father Name</label>
                  <input
                    type="text"
                    style={styles.inputField}
                    placeholder="Father's full name"
                    value={formData.fatherName}
                    onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                  />
                </div>

                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Mother Name</label>
                  <input
                    type="text"
                    style={styles.inputField}
                    placeholder="Mother's full name"
                    value={formData.motherName}
                    onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                  />
                </div>
              </div>

              <div style={styles.formGrid2}>
                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Parent Mobile Number</label>
                  <input
                    type="tel"
                    style={{
                      ...styles.inputField,
                      ...(formErrors.parentMobile ? styles.inputError : {})
                    }}
                    placeholder="10-digit mobile number"
                    value={formData.parentMobile}
                    onChange={(e) => setFormData({ ...formData, parentMobile: e.target.value })}
                  />
                  {formErrors.parentMobile && <span style={styles.errText}>{formErrors.parentMobile}</span>}
                </div>

                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Parent / Student Email</label>
                  <input
                    type="email"
                    style={{
                      ...styles.inputField,
                      ...(formErrors.email ? styles.inputError : {})
                    }}
                    placeholder="parent@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                  {formErrors.email && <span style={styles.errText}>{formErrors.email}</span>}
                </div>
              </div>

              <div style={styles.formGrid2}>
                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Academic Year</label>
                  <input
                    type="text"
                    style={styles.inputField}
                    placeholder="e.g. 2026-2027"
                    value={formData.academicYear}
                    onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                  />
                </div>

                <div style={styles.formCol}>
                  <label style={styles.inputLabel}>Date of Birth (Optional)</label>
                  <input
                    type="date"
                    style={styles.inputField}
                    value={formData.dob}
                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                  />
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={styles.submitBtn}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{formData.id ? 'Save Changes' : 'Add Student'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* EXCEL / CSV IMPORT MODAL                                              */}
      {/* ===================================================================== */}
      {isExcelModalOpen && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <FileSpreadsheet size={20} color="#10b981" />
                <h3 style={styles.modalTitle}>Import Students via Excel / CSV</h3>
              </div>
              <button onClick={handleCloseExcelModal} style={styles.modalCloseBtn}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUploadExcel} style={styles.modalForm}>
              <p style={{ fontSize: '0.88rem', color: '#64748b', margin: '0 0 1rem 0' }}>
                Upload your school roster file to add or update multiple students in bulk. Existing students matching by Roll Number or Name + Grade will be automatically updated.
              </p>

              {/* Download Template Banner */}
              <div style={styles.templateBanner}>
                <div>
                  <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.85rem' }}>Need the format template?</div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Download sample CSV template with Father &amp; Mother Name columns.</div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadSampleCsv}
                  style={styles.downloadTemplateBtn}
                >
                  <Download size={14} />
                  <span>Download Sample CSV</span>
                </button>
              </div>

              {/* File Input Box */}
              <div style={styles.dropZone}>
                <Upload size={32} color="#94a3b8" style={{ marginBottom: '0.5rem' }} />
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                  onChange={(e) => setExcelFile(e.target.files?.[0] || null)}
                  style={{ display: 'block', margin: '0.5rem auto' }}
                />
                {excelFile && (
                  <div style={{ marginTop: '0.5rem', fontWeight: 600, color: '#10b981', fontSize: '0.85rem' }}>
                    Selected: {excelFile.name} ({(excelFile.size / 1024).toFixed(1)} KB)
                  </div>
                )}
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  onClick={handleCloseExcelModal}
                  style={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!excelFile || isUploadingExcel}
                  style={styles.submitBtn}
                >
                  {isUploadingExcel ? (
                    <>
                      <Loader2 size={16} className="spin" />
                      <span>Importing...</span>
                    </>
                  ) : (
                    <span>Upload &amp; Import</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// STYLES
// ----------------------------------------------------------------------------
const styles = {
  container: {
    width: '100%'
  },
  toast: {
    position: 'fixed',
    top: '20px',
    right: '20px',
    zIndex: 9999,
    padding: '12px 18px',
    borderRadius: '10px',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.2)',
    fontWeight: 600,
    fontSize: '0.88rem'
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: '1rem',
    marginBottom: '1.25rem'
  },
  title: {
    fontSize: '1.45rem',
    fontWeight: 800,
    color: '#0f172a',
    margin: 0
  },
  subtitle: {
    fontSize: '0.88rem',
    color: '#64748b',
    margin: '0.25rem 0 0 0'
  },
  actionGroup: {
    display: 'flex',
    gap: '0.65rem',
    flexWrap: 'wrap',
    alignItems: 'center'
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.65rem 1.15rem',
    background: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '0.86rem',
    cursor: 'pointer',
    transition: 'background 0.2s'
  },
  secondaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.65rem 1.1rem',
    background: '#f8fafc',
    color: '#0f172a',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '0.86rem',
    cursor: 'pointer'
  },
  bulkDeleteBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.65rem 1.1rem',
    background: '#fef2f2',
    color: '#dc2626',
    border: '1px solid #fecaca',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '0.86rem',
    cursor: 'pointer'
  },
  filterRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.85rem',
    background: '#ffffff',
    padding: '0.85rem 1rem',
    borderRadius: '12px',
    border: '1px solid #e2e8f0',
    marginBottom: '1.25rem'
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    flex: '1 1 300px',
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '0.45rem 0.75rem'
  },
  searchInput: {
    border: 'none',
    background: 'transparent',
    outline: 'none',
    width: '100%',
    fontSize: '0.85rem',
    color: '#0f172a'
  },
  filtersGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.85rem',
    flexWrap: 'wrap'
  },
  filterItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem'
  },
  filterLabel: {
    fontSize: '0.82rem',
    fontWeight: 700,
    color: '#475569'
  },
  selectFilter: {
    padding: '0.4rem 0.75rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    fontSize: '0.84rem',
    color: '#0f172a',
    outline: 'none'
  },
  tableCard: {
    background: '#ffffff',
    borderRadius: '14px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 4px 15px -3px rgba(0,0,0,0.04)',
    overflow: 'hidden'
  },
  tableResponsive: {
    overflowX: 'auto',
    width: '100%'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
    fontSize: '0.85rem'
  },
  tableHeaderRow: {
    background: '#f8fafc',
    borderBottom: '1px solid #e2e8f0'
  },
  thCell: {
    padding: '0.85rem 1rem',
    fontSize: '0.74rem',
    fontWeight: 800,
    color: '#475569',
    letterSpacing: '0.04em'
  },
  tableBodyRow: {
    borderBottom: '1px solid #f1f5f9',
    transition: 'background 0.15s'
  },
  tdCell: {
    padding: '0.85rem 1rem',
    verticalAlign: 'middle',
    color: '#1e293b'
  },
  emptyCell: {
    padding: '3.5rem 1rem',
    textAlign: 'center'
  },
  checkboxBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center'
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
    fontWeight: 700,
    fontSize: '0.78rem',
    flexShrink: 0
  },
  gradeBadge: {
    display: 'inline-block',
    padding: '0.25rem 0.6rem',
    borderRadius: '999px',
    fontSize: '0.76rem',
    fontWeight: 700,
    background: '#eff6ff',
    color: '#2563eb',
    border: '1px solid #bfdbfe'
  },
  iconBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.15s'
  },
  skillCompassBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    border: '1px solid #fed7aa',
    background: '#fff7ed',
    color: '#ea580c',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  loadingBox: {
    padding: '3rem',
    textAlign: 'center'
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    padding: '1rem',
    backdropFilter: 'blur(3px)'
  },
  modalCard: {
    background: '#ffffff',
    borderRadius: '16px',
    width: '100%',
    maxWidth: '650px',
    maxHeight: '90vh',
    overflowY: 'auto',
    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)'
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1.25rem 1.5rem',
    borderBottom: '1px solid #e2e8f0'
  },
  modalTitle: {
    fontSize: '1.15rem',
    fontWeight: 800,
    color: '#0f172a',
    margin: 0
  },
  modalCloseBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: '#64748b'
  },
  modalForm: {
    padding: '1.25rem 1.5rem'
  },
  formGrid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '1rem',
    marginBottom: '1rem'
  },
  formGrid3: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: '1rem',
    marginBottom: '1rem'
  },
  formCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem'
  },
  inputLabel: {
    fontSize: '0.8rem',
    fontWeight: 700,
    color: '#334155'
  },
  req: {
    color: '#ef4444'
  },
  inputField: {
    padding: '0.55rem 0.8rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.85rem',
    color: '#0f172a',
    outline: 'none'
  },
  inputError: {
    borderColor: '#ef4444'
  },
  errText: {
    fontSize: '0.74rem',
    color: '#ef4444'
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '1.5rem',
    paddingTop: '1rem',
    borderTop: '1px solid #e2e8f0'
  },
  cancelBtn: {
    padding: '0.6rem 1.25rem',
    background: '#f1f5f9',
    color: '#475569',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '0.85rem',
    cursor: 'pointer'
  },
  submitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    padding: '0.6rem 1.35rem',
    background: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '0.85rem',
    cursor: 'pointer'
  },
  templateBanner: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.75rem',
    padding: '0.85rem 1rem',
    background: '#f0fdf4',
    border: '1px solid #bbf7d0',
    borderRadius: '10px',
    marginBottom: '1.25rem'
  },
  downloadTemplateBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.45rem 0.85rem',
    background: '#ffffff',
    color: '#16a34a',
    border: '1px solid #86efac',
    borderRadius: '6px',
    fontWeight: 700,
    fontSize: '0.78rem',
    cursor: 'pointer'
  },
  dropZone: {
    border: '2px dashed #cbd5e1',
    borderRadius: '12px',
    padding: '2rem 1rem',
    textAlign: 'center',
    background: '#f8fafc',
    cursor: 'pointer'
  }
};
