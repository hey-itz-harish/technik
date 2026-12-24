import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  UserCheck,
  Plus,
  Edit3,
  Trash2,
  Phone,
  Mail,
  RefreshCw,
  Loader2,
  X,
  Save,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  ChevronDown,
  Check,
  Award,
  FileSpreadsheet,
  Upload,
  Download,
  AlertTriangle,
  CheckCircle2,
  Search,
  Copy
} from 'lucide-react';
import {
  getSchoolCoordinatorsApi,
  createSchoolCoordinatorApi,
  updateSchoolCoordinatorApi,
  deleteSchoolCoordinatorApi,
  getSchoolStudyMaterialsApi,
  bulkUploadHandlingTeachersExcelApi,
  getSchoolExcelUploadsApi
} from '../services/api';

const STANDARD_SCHOOL_CLASSES = [
  'Play School',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12'
];

/**
 * ============================================================================
 * Function      : mergeUniqueOptions
 * Module / Part : ManageCoordinators / Multi-Select Option Deduplicator
 * Used In Pages : /schools (ManageCoordinators.jsx)
 * Description   : Combines primary, secondary, and currently selected option
 *                 lists into a single trimmed, case-insensitively deduplicated
 *                 array while preserving display priority order.
 * Parameters    : ...lists (Array<Array<string>>) - Variable option lists to merge
 * Returns       : Array<string> - Deduplicated array of non-empty option labels
 * Conditions    :
 *   - Condition 1: Ignores non-array inputs and non-string/blank items safely.
 *   - Condition 2: Preserves the first seen casing when merging duplicates.
 *   - Condition 3: Returns an empty array if all supplied lists contain no labels.
 * Side Effects  : None (pure helper)
 * ============================================================================
 */
function mergeUniqueOptions(...lists) {
  const seen = new Set();
  const merged = [];
  lists.forEach((list) => {
    if (!Array.isArray(list)) return;
    list.forEach((raw) => {
      const clean = String(raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(clean);
    });
  });
  return merged;
}

/**
 * ============================================================================
 * Function      : MultiSelectDropdown
 * Module / Part : ManageCoordinators / Reusable Multi-Select Dropdown Input
 * Used In Pages : /schools (ManageCoordinators.jsx -> Handling Teacher Modal)
 * Description   : Renders an accessible light-themed multi-select dropdown with
 *                 search filtering, checkbox items, quick clear action, and
 *                 removable pill chips for Handling Classes and LMS Subjects.
 * Parameters    : { label, placeholder, options, selected, onChange, accentColor, emptyHint }
 * Returns       : JSX.Element - Interactive multi-select dropdown field
 * Conditions    :
 *   - Condition 1: Closes dropdown automatically when user clicks outside or presses Escape.
 *   - Condition 2: Filters displayed options live by search query when options exceed 5 items.
 *   - Condition 3: Toggles selected items case-insensitively via onChange callback and displays removable chips.
 * Side Effects  : Registers/removes document mousedown & keydown listeners while mounted.
 * ============================================================================
 */
function MultiSelectDropdown({
  label,
  placeholder,
  options = [],
  selected = [],
  onChange,
  accentColor = '#4f46e5',
  emptyHint = 'No options available'
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const selectedKeys = useMemo(
    () => new Set((Array.isArray(selected) ? selected : []).map((v) => String(v).trim().toLowerCase())),
    [selected]
  );

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, search]);

  /**
   * ============================================================================
   * Function      : toggleOption
   * Module / Part : MultiSelectDropdown / Option Toggle Helper
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Adds or removes a clicked option value from the controlled
   *                 selected array using case-insensitive matching.
   * Parameters    : opt (string) - Option value clicked by user
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Removes item if already present case-insensitively in selected.
   *   - Condition 2: Appends item if not present in selected.
   *   - Condition 3: Invokes onChange with updated array only when onChange is a function.
   * Side Effects  : Updates parent form selection state via onChange.
   * ============================================================================
   */
  const toggleOption = (opt) => {
    if (typeof onChange !== 'function') return;
    const clean = String(opt || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (selectedKeys.has(key)) {
      onChange(selected.filter((item) => String(item).trim().toLowerCase() !== key));
    } else {
      onChange([...selected, clean]);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <label style={labelStyle}>{label}</label>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        style={{
          ...inputStyle,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          cursor: 'pointer',
          textAlign: 'left',
          minHeight: '42px',
          borderColor: open ? accentColor : '#cbd5e1',
          backgroundColor: '#ffffff'
        }}
      >
        <span
          style={{
            color: selected.length > 0 ? '#0f172a' : '#64748b',
            fontWeight: selected.length > 0 ? 600 : 400,
            fontSize: '0.84rem',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          {selected.length > 0
            ? `${selected.length} selected (${selected.slice(0, 2).join(', ')}${selected.length > 2 ? `, +${selected.length - 2}` : ''})`
            : placeholder}
        </span>
        <ChevronDown
          size={16}
          color="#64748b"
          style={{
            flexShrink: 0,
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.16s ease'
          }}
        />
      </button>

      {selected.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '7px' }}>
          {selected.map((item) => (
            <span
              key={item}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '3px 9px',
                borderRadius: '999px',
                background: '#eef2ff',
                color: '#3730a3',
                border: '1px solid #c7d2fe',
                fontSize: '0.73rem',
                fontWeight: 700
              }}
            >
              {item}
              <button
                type="button"
                onClick={() => toggleOption(item)}
                aria-label={`Remove ${item}`}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  cursor: 'pointer',
                  color: '#4338ca',
                  display: 'inline-flex',
                  alignItems: 'center'
                }}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {open && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 'calc(100% + 4px)',
            zIndex: 40,
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '12px',
            boxShadow: '0 18px 38px -8px rgba(15, 23, 42, 0.22)',
            padding: '8px',
            maxHeight: '235px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px'
          }}
        >
          {options.length > 5 && (
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter options..."
              style={{
                width: '100%',
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                color: '#0f172a',
                fontSize: '0.8rem'
              }}
            />
          )}

          <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '3px', maxHeight: '165px' }}>
            {filteredOptions.length === 0 ? (
              <div style={{ padding: '10px', fontSize: '0.78rem', color: '#64748b', textAlign: 'center' }}>
                {emptyHint}
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isChecked = selectedKeys.has(opt.toLowerCase());
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => toggleOption(opt)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      width: '100%',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      background: isChecked ? '#eef2ff' : 'transparent',
                      color: isChecked ? '#312e81' : '#1e293b',
                      fontWeight: isChecked ? 700 : 500,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <span>{opt}</span>
                    <span
                      style={{
                        width: 17,
                        height: 17,
                        borderRadius: '5px',
                        border: `1.5px solid ${isChecked ? accentColor : '#cbd5e1'}`,
                        background: isChecked ? accentColor : '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#ffffff',
                        flexShrink: 0
                      }}
                    >
                      {isChecked && <Check size={12} />}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {selected.length > 0 && (
            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '5px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => onChange([])}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#dc2626',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: '2px 6px'
                }}
              >
                Clear Selection
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * ============================================================================
 * Function      : LmsSubjectReferenceNote
 * Module / Part : ManageCoordinators / Searchable LMS Subject Reference Note
 * Used In Pages : /schools (ManageCoordinators.jsx -> Handling Teachers & Bulk Upload Modal)
 * Description   : Displays a searchable reference note listing the exact LMS-uploaded
 *                 subject names used in the single Handling Teacher subject dropdown
 *                 so admins preparing Bulk Upload Excel files can copy exact names.
 * Parameters    : { subjects, loading, compact }
 * Returns       : JSX.Element - Searchable LMS subject note card
 * Conditions    :
 *   - Condition 1: Filters subjects case-insensitively as the user types in the search box.
 *   - Condition 2: Copies clicked subject names to the clipboard when navigator.clipboard is available.
 *   - Condition 3: Cleans up copy feedback timers safely on unmount or consecutive clicks.
 * Side Effects  : Writes selected subject name to clipboard and updates transient copy feedback state.
 * ============================================================================
 */
function LmsSubjectReferenceNote({ subjects = [], loading = false, compact = false }) {
  const [query, setQuery] = useState('');
  const [copiedSubject, setCopiedSubject] = useState('');
  const copyTimerRef = useRef(null);

  useEffect(() => () => {
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
  }, []);

  const filteredSubjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter((subj) => String(subj).toLowerCase().includes(q));
  }, [subjects, query]);

  /**
   * ============================================================================
   * Function      : handleCopySubject
   * Module / Part : LmsSubjectReferenceNote / Clipboard Copy Helper
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Copies the exact LMS subject label clicked by the user so they
   *                 can paste it cleanly into Bulk Upload Excel spreadsheets.
   * Parameters    : subjectName (string) - Exact LMS subject name to copy
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Uses navigator.clipboard.writeText when supported by browser context.
   *   - Condition 2: Sets copiedSubject state for 1.8 seconds before resetting.
   * Side Effects  : Writes to OS clipboard and schedules state reset timer.
   * ============================================================================
   */
  const handleCopySubject = async (subjectName) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(subjectName);
      }
      setCopiedSubject(subjectName);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => setCopiedSubject(''), 1800);
    } catch {
      // Clipboard may be blocked on insecure origins; ignore silently
    }
  };

  return (
    <div
      style={{
        marginBottom: compact ? 0 : '16px',
        padding: compact ? '11px 13px' : '13px 15px',
        borderRadius: '12px',
        background: 'linear-gradient(135deg, #eef2ff 0%, #f8fafc 100%)',
        border: '1px solid #c7d2fe',
        display: 'flex',
        flexDirection: 'column',
        gap: '9px'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', minWidth: 0, flex: '1 1 260px' }}>
          <BookOpen size={16} color="#4f46e5" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '0.79rem', color: '#1e1b4b', lineHeight: 1.4 }}>
            <strong>Note — Valid LMS Subject Names (for Excel &amp; Teacher Tagging):</strong>{' '}
            <span style={{ color: '#475569' }}>
              Use the exact subject name below (matching the dropdown in Add Handling Teacher). Click any subject to copy.
            </span>
          </div>
        </div>
        <span
          style={{
            padding: '2px 9px',
            borderRadius: '999px',
            background: '#ffffff',
            border: '1px solid #c7d2fe',
            color: '#4338ca',
            fontSize: '0.72rem',
            fontWeight: 700,
            whiteSpace: 'nowrap'
          }}
        >
          {loading ? 'Loading subjects...' : `${filteredSubjects.length} of ${subjects.length} subjects`}
        </span>
      </div>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search size={14} color="#64748b" style={{ position: 'absolute', left: '10px', pointerEvents: 'none' }} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search exact LMS subject name..."
          aria-label="Search valid LMS subject names"
          style={{
            width: '100%',
            padding: '7px 30px 7px 30px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#0f172a',
            fontSize: '0.8rem',
            outline: 'none'
          }}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear subject search"
            style={{
              position: 'absolute',
              right: '8px',
              border: 'none',
              background: 'transparent',
              color: '#64748b',
              cursor: 'pointer',
              padding: '2px',
              display: 'inline-flex',
              alignItems: 'center'
            }}
          >
            <X size={13} />
          </button>
        )}
      </div>

      {loading && subjects.length === 0 ? (
        <div style={{ fontSize: '0.78rem', color: '#475569' }}>
          Fetching published LMS subjects from Technik Portal...
        </div>
      ) : subjects.length === 0 ? (
        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
          No LMS subjects published by Technik Admins yet.
        </div>
      ) : filteredSubjects.length === 0 ? (
        <div style={{ fontSize: '0.78rem', color: '#b91c1c', fontWeight: 600 }}>
          No LMS subjects match &quot;{query.trim()}&quot;.
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            maxHeight: compact ? '96px' : '124px',
            overflowY: 'auto',
            paddingRight: '4px'
          }}
        >
          {filteredSubjects.map((subj) => {
            const isCopied = copiedSubject === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => handleCopySubject(subj)}
                title={`Click to copy "${subj}"`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  border: `1px solid ${isCopied ? '#6ee7b7' : '#cbd5e1'}`,
                  background: isCopied ? '#ecfdf5' : '#ffffff',
                  color: isCopied ? '#047857' : '#1e293b',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <span>{subj}</span>
                {isCopied ? <Check size={11} color="#059669" /> : <Copy size={11} color="#64748b" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * ============================================================================
 * Function      : ManageCoordinators
 * Module / Part : ManageCoordinators (School Portal Component)
 * Used In Pages : /schools (Schools.jsx -> Manage Coordinators / Handling Teachers tab)
 * Description   : Light-themed management workspace separating Olympiad Coordinators
 *                 and Handling Teachers. Automatically displays "Handling Teachers" only
 *                 when both Olympiad and Pride Award modules are locked for the school,
 *                 and provides multi-select LMS subject & class tagging for Handling Teachers.
 * Parameters    : { schoolProfile = {}, onCoordinatorUpdated }
 * Returns       : JSX.Element - Separated coordinator/teacher workspace and create/edit modal
 * Conditions    :
 *   - Condition 1: When olympiadAccess || prideAwardAccess is false, shows Handling Teachers screen only and hides Olympiad Coordinators.
 *   - Condition 2: Fetches uploaded LMS subjects and classes via getSchoolStudyMaterialsApi for Handling Teacher multi-select dropdowns.
 *   - Condition 3: Enforces School Admin permission for add/edit/delete mutations and scopes teacher LMS access via tagged classes & subjects.
 * Side Effects  : Calls Coordinator CRUD APIs and School Study Materials catalog API on mount and mutations.
 * ============================================================================
 */
export default function ManageCoordinators({ schoolProfile = {}, onCoordinatorUpdated }) {
  const [coordinators, setCoordinators] = useState([]);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [modalError, setModalError] = useState('');

  const [lmsClasses, setLmsClasses] = useState([]);
  const [lmsSubjects, setLmsSubjects] = useState([]);
  const [loadingLmsOptions, setLoadingLmsOptions] = useState(false);

  const currentSchoolRole = (schoolProfile?.schoolRole || 'SCHOOL_ADMIN').toUpperCase();
  const isSchoolAdmin = currentSchoolRole === 'SCHOOL_ADMIN';
  const hasOlympiadOrPrideAccess = Boolean(schoolProfile?.olympiadAccess || schoolProfile?.prideAwardAccess);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [saving, setSaving] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkFile, setBulkFile] = useState(null);
  const [bulkValidating, setBulkValidating] = useState(false);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [bulkErrors, setBulkErrors] = useState([]);
  const [bulkPreview, setBulkPreview] = useState(null);
  const bulkInputRef = useRef(null);
  const [teacherUploads, setTeacherUploads] = useState([]);
  const [form, setForm] = useState({
    principalName: schoolProfile?.principalName || '',
    coordinatorName: '',
    role: 'TEACHER',
    coordinatorMobile: '',
    coordinatorEmail: '',
    regenerateTempPassword: false,
    handlingClasses: [],
    handlingSubjects: []
  });

  const onCoordinatorUpdatedRef = useRef(onCoordinatorUpdated);

  useEffect(() => {
    onCoordinatorUpdatedRef.current = onCoordinatorUpdated;
  }, [onCoordinatorUpdated]);

  /**
   * ============================================================================
   * Function      : loadCoordinators
   * Module / Part : ManageCoordinators / Fetch List Callback
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Loads active coordinators and handling teachers for the current
   *                 school from GET /api/school/coordinators and updates state.
   * Parameters    : None
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sets loading true before requesting getSchoolCoordinatorsApi().
   *   - Condition 2: Stores normalized list in coordinators state when res?.success is truthy.
   *   - Condition 3: Invokes onCoordinatorUpdatedRef safely via stable ref to sync sidebar badges.
   * Side Effects  : Network GET /api/school/coordinators and React state updates.
   * ============================================================================
   */
  const loadCoordinators = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getSchoolCoordinatorsApi();
      if (res?.success) {
        const list = res.coordinators || [];
        setCoordinators(list);
        if (typeof onCoordinatorUpdatedRef.current === 'function') {
          onCoordinatorUpdatedRef.current(list);
        }
      }
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to load staff records' });
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * ============================================================================
   * Function      : loadLmsCatalogOptions
   * Module / Part : ManageCoordinators / LMS Subjects & Classes Loader
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Queries published study materials metadata so Handling Teacher
   *                 creation and update modals display subjects uploaded in Technik
   *                 Portal by admins along with matching classes.
   * Parameters    : None
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Calls getSchoolStudyMaterialsApi() with default unfiltered query.
   *   - Condition 2: Extracts unique sorted subjects from res.subjects (or materials fallback) and stores in lmsSubjects.
   *   - Condition 3: Extracts uploaded classes from res.classes (excluding "All Classes" duplicates) and stores in lmsClasses.
   * Side Effects  : Network GET /api/school/study-materials and updates lmsSubjects/lmsClasses state.
   * ============================================================================
   */
  const loadLmsCatalogOptions = useCallback(async () => {
    setLoadingLmsOptions(true);
    try {
      const res = await getSchoolStudyMaterialsApi();
      if (res?.success) {
        const rawSubjects = Array.isArray(res.subjects) && res.subjects.length
          ? res.subjects
          : (res.materials || []).map((m) => m.subject_name);
        const rawClasses = Array.isArray(res.classes) && res.classes.length
          ? res.classes
          : (res.materials || []).map((m) => m.class_name);
        setLmsSubjects(mergeUniqueOptions(rawSubjects).sort((a, b) => a.localeCompare(b)));
        setLmsClasses(mergeUniqueOptions(rawClasses));
      }
    } catch {
      // Preserve previously fetched options on transient network errors
    } finally {
      setLoadingLmsOptions(false);
    }
  }, []);

  /**
   * ============================================================================
   * Function      : loadTeacherExcelUploads
   * Module / Part : ManageCoordinators / Bulk Excel Upload History Fetcher
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Retrieves uploaded Handling Teachers Excel/CSV file metadata
   *                 (filename, uploader identity, timestamp, counts) for the school.
   * Parameters    : None
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Calls getSchoolExcelUploadsApi('HANDLING_TEACHERS').
   *   - Condition 2: Stores returned uploads list when res?.success is truthy.
   *   - Condition 3: Ignores non-critical fetch failures without blocking coordinator cards.
   * Side Effects  : Calls GET /api/school/excel-uploads?type=HANDLING_TEACHERS and sets teacherUploads.
   * ============================================================================
   */
  const loadTeacherExcelUploads = useCallback(async () => {
    try {
      const res = await getSchoolExcelUploadsApi('HANDLING_TEACHERS');
      if (res?.success) {
        setTeacherUploads(Array.isArray(res.uploads) ? res.uploads : []);
      }
    } catch {
      // Non-blocking upload history load
    }
  }, []);

  useEffect(() => {
    loadCoordinators();
    loadLmsCatalogOptions();
    loadTeacherExcelUploads();
  }, [loadCoordinators, loadLmsCatalogOptions, loadTeacherExcelUploads]);

  const adminContacts = useMemo(
    () => coordinators.filter((c) => (c.role || '').toUpperCase() === 'SCHOOL_ADMIN'),
    [coordinators]
  );

  const olympiadCoordinators = useMemo(
    () => coordinators.filter((c) => (c.role || 'TECHNIK_COORDINATOR').toUpperCase() === 'TECHNIK_COORDINATOR'),
    [coordinators]
  );

  const handlingTeachers = useMemo(
    () => coordinators.filter((c) => (c.role || '').toUpperCase() === 'TEACHER'),
    [coordinators]
  );

  const subjectOptions = useMemo(
    () => mergeUniqueOptions(lmsSubjects, form.handlingSubjects),
    [lmsSubjects, form.handlingSubjects]
  );

  const classOptions = useMemo(
    () => mergeUniqueOptions(lmsClasses, STANDARD_SCHOOL_CLASSES, form.handlingClasses),
    [lmsClasses, form.handlingClasses]
  );

  /**
   * ============================================================================
   * Function      : handleOpenAdd
   * Module / Part : ManageCoordinators / Open Add Modal Handler
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Resets the modal form for adding either an Olympiad Coordinator
   *                 or a Handling Teacher (forced to TEACHER when Olympiad & Pride
   *                 Award modules are locked).
   * Parameters    : defaultRole (string) - 'TEACHER' or 'TECHNIK_COORDINATOR'
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Blocks non-SCHOOL_ADMIN accounts with an authorization error banner.
   *   - Condition 2: Forces role to 'TEACHER' whenever !hasOlympiadOrPrideAccess.
   *   - Condition 3: Clears editingId, resets handlingClasses/handlingSubjects, and opens modal.
   * Side Effects  : Updates editingId, modalError, form, and modalOpen states.
   * ============================================================================
   */
  const handleOpenAdd = (defaultRole = 'TEACHER') => {
    if (!isSchoolAdmin) {
      setBanner({ type: 'error', text: 'Only the primary School Admin can add coordinators or teachers for this school.' });
      return;
    }
    const targetRole = !hasOlympiadOrPrideAccess
      ? 'TEACHER'
      : defaultRole === 'TECHNIK_COORDINATOR'
        ? 'TECHNIK_COORDINATOR'
        : 'TEACHER';

    setEditingId('');
    setModalError('');
    setForm({
      principalName: schoolProfile?.principalName || coordinators[0]?.principalName || '',
      coordinatorName: '',
      role: targetRole,
      coordinatorMobile: '',
      coordinatorEmail: '',
      regenerateTempPassword: false,
      handlingClasses: [],
      handlingSubjects: []
    });
    setModalOpen(true);
  };

  /**
   * ============================================================================
   * Function      : handleOpenEdit
   * Module / Part : ManageCoordinators / Open Edit Modal Handler
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Populates the modal form with an existing coordinator or handling
   *                 teacher record including tagged handlingClasses and handlingSubjects.
   * Parameters    : coord (Object) - Selected coordinator/teacher record
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Returns early if coord?.id is missing or caller is not SCHOOL_ADMIN.
   *   - Condition 2: Forces role to 'TEACHER' when editing under locked Olympiad & Pride Award mode.
   *   - Condition 3: Prefills handlingClasses and handlingSubjects arrays from the record and opens modal.
   * Side Effects  : Updates editingId, modalError, form, and modalOpen states.
   * ============================================================================
   */
  const handleOpenEdit = (coord) => {
    if (!coord?.id || !isSchoolAdmin) return;
    setEditingId(coord.id);
    setModalError('');
    const rawRole = (coord.role || 'TECHNIK_COORDINATOR').toUpperCase();
    const normalizedRole =
      rawRole === 'SCHOOL_ADMIN'
        ? 'SCHOOL_ADMIN'
        : !hasOlympiadOrPrideAccess || rawRole === 'TEACHER'
          ? 'TEACHER'
          : 'TECHNIK_COORDINATOR';

    setForm({
      principalName: coord.principalName || schoolProfile?.principalName || '',
      coordinatorName: coord.coordinatorName || '',
      role: normalizedRole,
      coordinatorMobile: coord.coordinatorMobile || '',
      coordinatorEmail: coord.coordinatorEmail || '',
      regenerateTempPassword: false,
      handlingClasses: Array.isArray(coord.handlingClasses) ? coord.handlingClasses : [],
      handlingSubjects: Array.isArray(coord.handlingSubjects) ? coord.handlingSubjects : []
    });
    setModalOpen(true);
  };

  /**
   * ============================================================================
   * Function      : handleSubmit
   * Module / Part : ManageCoordinators / Add or Update Submit Handler
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Validates coordinator/teacher fields (including mandatory contact
   *                 fields and Handling Teacher class & LMS subject assignments), sends
   *                 POST or PUT request, and refreshes the roster.
   * Parameters    : e (FormEvent) - Form submission event
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Requires valid name, 10–15 digit mobile number, and email address.
   *   - Condition 2: For role === 'TEACHER', requires at least one Handling Subject and one Handling Class.
   *   - Condition 3: Sends handlingClasses and handlingSubjects to POST/PUT /api/school/coordinators and refreshes list.
   * Side Effects  : Calls createSchoolCoordinatorApi or updateSchoolCoordinatorApi and updates UI state.
   * ============================================================================
   */
  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanName = form.coordinatorName.trim();
    const cleanMobile = form.coordinatorMobile.trim();
    const mobileDigits = cleanMobile.replace(/\D/g, '');
    const cleanEmail = form.coordinatorEmail.trim();

    const roleVal =
      !hasOlympiadOrPrideAccess || form.role === 'TEACHER'
        ? 'TEACHER'
        : 'TECHNIK_COORDINATOR';

    if (!cleanName) {
      setModalError('Name is required.');
      return;
    }
    if (roleVal !== 'TEACHER') {
      if (!cleanMobile || mobileDigits.length < 10 || mobileDigits.length > 15) {
        setModalError('Valid Mobile Number (10–15 digits) is mandatory for Olympiad Coordinators.');
        return;
      }
    } else if (cleanMobile && (mobileDigits.length < 10 || mobileDigits.length > 15)) {
      setModalError('If provided, Mobile Number must contain 10–15 digits.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setModalError('Valid Email Address is mandatory for School Portal login & OTP.');
      return;
    }

    const cleanClasses = roleVal === 'TEACHER' ? mergeUniqueOptions(form.handlingClasses) : [];
    const cleanSubjects = roleVal === 'TEACHER' ? mergeUniqueOptions(form.handlingSubjects) : [];

    if (roleVal === 'TEACHER') {
      if (cleanSubjects.length === 0) {
        setModalError('Please select at least one LMS Subject for this Handling Teacher.');
        return;
      }
      if (cleanClasses.length === 0) {
        setModalError('Please select at least one Class for this Handling Teacher.');
        return;
      }
    }

    setSaving(true);
    setModalError('');
    setBanner({ type: '', text: '' });
    try {
      const roleDesignation = roleVal === 'TEACHER' ? 'Handling Teacher' : 'Olympiad Coordinator';
      const payload = {
        principalName: form.principalName.trim(),
        coordinatorName: cleanName,
        role: editingId && form.role === 'SCHOOL_ADMIN' ? undefined : roleVal,
        coordinatorDesignation: roleDesignation,
        coordinatorMobile: cleanMobile,
        coordinatorEmail: cleanEmail,
        handlingClasses: cleanClasses,
        handlingSubjects: cleanSubjects
      };
      if (editingId) {
        if (form.regenerateTempPassword) {
          payload.regenerateTempPassword = true;
        }
        const res = await updateSchoolCoordinatorApi(editingId, payload);
        setBanner({
          type: 'success',
          text: form.regenerateTempPassword
            ? res?.emailSent
              ? `Updated "${payload.coordinatorName}" and emailed a new temporary login password to ${cleanEmail}.`
              : `Updated "${payload.coordinatorName}", but sending the temporary password email failed.`
            : `Updated ${roleDesignation} "${payload.coordinatorName}" successfully.`
        });
      } else {
        const res = await createSchoolCoordinatorApi(payload);
        setBanner({
          type: res?.emailSent === false ? 'error' : 'success',
          text:
            res?.emailSent === false
              ? res?.emailWarning || `Added ${roleDesignation} "${payload.coordinatorName}", but sending temporary login credentials email failed.`
              : `Added ${roleDesignation} "${payload.coordinatorName}" and emailed login credentials to ${cleanEmail}.`
        });
      }
      setModalOpen(false);
      await loadCoordinators();
    } catch (err) {
      setModalError(err.message || 'Failed saving record');
    } finally {
      setSaving(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleDelete
   * Module / Part : ManageCoordinators / Soft Delete Handler
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Confirms and soft-deletes a coordinator or handling teacher
   *                 from the school's active roster.
   * Parameters    : coord (Object) - Record containing id, role, and coordinatorName
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Returns early if coord?.id is missing or user cancels confirmation.
   *   - Condition 2: Calls deleteSchoolCoordinatorApi(coord.id) and reloads list via loadCoordinators().
   *   - Condition 3: Displays confirmation or error text in the top banner.
   * Side Effects  : Sends DELETE /api/school/coordinators/:id and refreshes roster.
   * ============================================================================
   */
  const handleDelete = async (coord) => {
    if (!coord?.id) return;
    const entityLabel = (coord.role || '').toUpperCase() === 'TEACHER' ? 'handling teacher' : 'coordinator';
    if (!window.confirm(`Remove ${entityLabel} "${coord.coordinatorName || 'this entry'}"?`)) return;
    try {
      await deleteSchoolCoordinatorApi(coord.id);
      setBanner({
        type: 'success',
        text: `${(coord.role || '').toUpperCase() === 'TEACHER' ? 'Handling Teacher' : 'Coordinator'} removed from active roster.`
      });
      await loadCoordinators();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || `Failed to remove ${entityLabel}` });
    }
  };

  /**
   * ============================================================================
   * Function      : handleOpenBulkModal
   * Module / Part : ManageCoordinators / Open Bulk Excel Import Modal
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Resets any previous file selection, validation errors, and
   *                 teacher preview before opening the Handling Teachers bulk import modal.
   * Parameters    : None
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Blocks non-SCHOOL_ADMIN accounts with an error banner.
   *   - Condition 2: Clears bulkFile, bulkErrors, bulkPreview, and bulkInputRef value.
   *   - Condition 3: Opens the modal by setting bulkModalOpen to true.
   * Side Effects  : Updates bulk modal states and resets native file input value.
   * ============================================================================
   */
  const handleOpenBulkModal = () => {
    if (!isSchoolAdmin) {
      setBanner({ type: 'error', text: 'Only the primary School Admin can bulk upload Handling Teachers.' });
      return;
    }
    setBulkFile(null);
    setBulkErrors([]);
    setBulkPreview(null);
    if (bulkInputRef.current) bulkInputRef.current.value = '';
    setBulkModalOpen(true);
  };

  /**
   * ============================================================================
   * Function      : handleCloseBulkModal
   * Module / Part : ManageCoordinators / Close Bulk Excel Import Modal
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Closes the bulk Handling Teachers import modal and clears any
   *                 previously chosen file, validation messages, and preview rows.
   * Parameters    : None
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Ignores close requests while bulkValidating or bulkUploading is active.
   *   - Condition 2: Resets bulkFile, bulkErrors, bulkPreview, and native input value.
   *   - Condition 3: Sets bulkModalOpen to false.
   * Side Effects  : Updates bulk modal states and clears file input element.
   * ============================================================================
   */
  const handleCloseBulkModal = () => {
    if (bulkValidating || bulkUploading) return;
    setBulkModalOpen(false);
    setBulkFile(null);
    setBulkErrors([]);
    setBulkPreview(null);
    if (bulkInputRef.current) bulkInputRef.current.value = '';
  };

  /**
   * ============================================================================
   * Function      : handleDownloadTeacherTemplate
   * Module / Part : ManageCoordinators / Sample Handling Teachers Template Export
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Generates a ready-to-fill CSV template containing expected
   *                 Handling Teacher headers (Teacher Name, Email, Handling Classes,
   *                 Handling Subjects, Mobile Number, Principal Name) and downloads it.
   * Parameters    : None
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Uses published LMS subjects & classes when available for realistic examples.
   *   - Condition 2: Demonstrates optional Mobile Number and comma-separated multi-class/subject syntax.
   *   - Condition 3: Triggers browser download named technik_handling_teachers_template.csv.
   * Side Effects  : Creates object URL and temporarily clicks an anchor element.
   * ============================================================================
   */
  const handleDownloadTeacherTemplate = () => {
    const sampleSub1 = lmsSubjects[0] || 'Physics';
    const sampleSub2 = lmsSubjects[1] || lmsSubjects[0] || 'Mathematics';
    const sampleCls1 = lmsClasses[0] || 'Class 10';
    const sampleCls2 = lmsClasses[1] || 'Class 12';
    const prin = (schoolProfile?.principalName || 'Dr. Principal').replace(/"/g, '""');
    const headers = 'Teacher Name,Email,Handling Classes,Handling Subjects,Mobile Number,Principal Name\n';
    const row1 = `"Mrs. Anitha Ramesh","anitha.teacher@example.com","${sampleCls1}, ${sampleCls2}","${sampleSub1}, ${sampleSub2}","","${prin}"\n`;
    const row2 = `"Mr. Karthik Sundar","karthik.teacher@example.com","${sampleCls1}","${sampleSub1}","9876543210","${prin}"\n`;
    const blob = new Blob([headers + row1 + row2], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'technik_handling_teachers_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  /**
   * ============================================================================
   * Function      : handleBulkFileSelect
   * Module / Part : ManageCoordinators / Pre-Upload Filename, Header & DB Checker
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Validates filename/extension immediately in the browser and invokes
   *                 POST /api/school/coordinators/bulk-excel?validateOnly=true before
   *                 uploading so headers, row fields, and active DB duplicate emails are surfaced upfront.
   * Parameters    : e (ChangeEvent<HTMLInputElement>) - File picker change event
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Checks filename extension (.xlsx, .xlsm, .csv) and non-empty file size <= 10 MB locally before network request.
   *   - Condition 2: Runs validateOnly=true against backend; populates combined bulkErrors array if any header/row/DB issue is detected.
   *   - Condition 3: Stores validated teacher preview list in bulkPreview only when 0 errors are returned.
   * Side Effects  : Updates bulkFile, bulkValidating, bulkErrors, and bulkPreview states.
   * ============================================================================
   */
  const handleBulkFileSelect = async (e) => {
    const selected = e.target.files?.[0] || null;
    setBulkErrors([]);
    setBulkPreview(null);
    setBulkFile(selected);
    if (!selected) return;

    const cleanName = String(selected.name || '').trim();
    const lowerName = cleanName.toLowerCase();
    if (!cleanName || !(lowerName.endsWith('.xlsx') || lowerName.endsWith('.xlsm') || lowerName.endsWith('.csv'))) {
      setBulkErrors([
        `Invalid filename "${cleanName || 'unknown'}": please choose an Excel (.xlsx / .xlsm) or .csv file.`
      ]);
      return;
    }
    if (selected.size === 0) {
      setBulkErrors([`File "${cleanName}" is empty (0 bytes).`]);
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setBulkErrors([`File "${cleanName}" exceeds the 10 MB limit.`]);
      return;
    }

    setBulkValidating(true);
    try {
      const res = await bulkUploadHandlingTeachersExcelApi(selected, { validateOnly: true });
      setBulkPreview(res);
    } catch (err) {
      const errList =
        Array.isArray(err?.errors) && err.errors.length > 0
          ? err.errors
          : String(err?.message || 'Excel validation failed')
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean);
      setBulkErrors(errList);
    } finally {
      setBulkValidating(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleBulkUploadSubmit
   * Module / Part : ManageCoordinators / Commit Pre-Validated Bulk Handling Teachers
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Commits the already pre-validated Excel/CSV Handling Teachers file,
   *                 tagging every row to the current schoolId and emailing temporary credentials.
   * Parameters    : e (FormEvent) - Form submission event
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Prevents upload if no file is selected, validation is running, or bulkErrors is non-empty.
   *   - Condition 2: Calls bulkUploadHandlingTeachersExcelApi(bulkFile, { validateOnly: false }) on submit.
   *   - Condition 3: Closes modal, clears file states, reloads coordinators, and displays import banner on success; displays any server errors inside bulkErrors on failure.
   * Side Effects  : Calls POST /api/school/coordinators/bulk-excel and refreshes roster via loadCoordinators().
   * ============================================================================
   */
  const handleBulkUploadSubmit = async (e) => {
    e.preventDefault();
    if (!bulkFile || bulkValidating || bulkErrors.length > 0 || !bulkPreview?.valid) {
      return;
    }
    setBulkUploading(true);
    try {
      const res = await bulkUploadHandlingTeachersExcelApi(bulkFile, { validateOnly: false });
      setBanner({
        type: 'success',
        text:
          res?.message ||
          `Imported ${res?.importedCount || 0} Handling Teacher(s) tagged to ${schoolProfile?.schoolCode || 'your school'}.`
      });
      setBulkModalOpen(false);
      setBulkFile(null);
      setBulkPreview(null);
      setBulkErrors([]);
      if (bulkInputRef.current) bulkInputRef.current.value = '';
      await Promise.all([loadCoordinators(), loadTeacherExcelUploads()]);
    } catch (err) {
      const errList =
        Array.isArray(err?.errors) && err.errors.length > 0
          ? err.errors
          : String(err?.message || 'Bulk upload failed')
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean);
      setBulkErrors(errList);
      setBulkPreview(null);
    } finally {
      setBulkUploading(false);
    }
  };

  /**
   * ============================================================================
   * Function      : renderStaffCard
   * Module / Part : ManageCoordinators / Card Renderer
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Renders an individual card for either an Olympiad Coordinator or
   *                 a Handling Teacher, including LMS tagged classes/subjects chips and
   *                 Edit/Delete controls for School Admin.
   * Parameters    : coord (Object), idx (number), accentList (Array<string>)
   * Returns       : JSX.Element - Styled staff card
   * Conditions    :
   *   - Condition 1: Highlights role badge distinctly for TEACHER vs TECHNIK_COORDINATOR.
   *   - Condition 2: Renders Handling Classes and Handling Subjects pill tags on TEACHER cards.
   *   - Condition 3: Renders Edit and Delete buttons only when isSchoolAdmin && coord.role !== 'SCHOOL_ADMIN'.
   * Side Effects  : None (triggers handleOpenEdit / handleDelete on button clicks)
   * ============================================================================
   */
  const renderStaffCard = (coord, idx, accentList) => {
    const isTeacher = (coord.role || '').toUpperCase() === 'TEACHER';
    const accent = accentList[idx % accentList.length];
    const classesList = Array.isArray(coord.handlingClasses) ? coord.handlingClasses : [];
    const subjectsList = Array.isArray(coord.handlingSubjects) ? coord.handlingSubjects : [];

    return (
      <div
        key={coord.id}
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          borderTop: `4px solid ${accent}`,
          padding: '18px 20px',
          boxShadow: '0 10px 26px -12px rgba(15, 23, 42, 0.1)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '12px'
        }}
      >
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                {coord.coordinatorName}
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: isTeacher ? '#fef3c7' : '#ccfbf1',
                    color: isTeacher ? '#b45309' : '#0f766e',
                    fontSize: '0.73rem',
                    fontWeight: 800
                  }}
                >
                  {isTeacher ? <GraduationCap size={12} /> : <Award size={12} />}
                  {isTeacher ? 'Handling Teacher' : 'Olympiad Coordinator'}
                </span>
              </div>
            </div>
          </div>

          {isTeacher && (
            <div
              style={{
                marginBottom: '10px',
                padding: '10px 11px',
                borderRadius: '11px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px'
              }}
            >
              <div>
                <div style={{ fontSize: '0.69rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: '4px' }}>
                  Handling Classes
                </div>
                {classesList.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {classesList.map((cls) => (
                      <span
                        key={cls}
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: '#e0f2fe',
                          color: '#0369a1',
                          fontSize: '0.72rem',
                          fontWeight: 700
                        }}
                      >
                        {cls}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span style={{ fontSize: '0.75rem', color: '#dc2626', fontWeight: 600 }}>No classes assigned</span>
                )}
              </div>
              <div>
                <div style={{ fontSize: '0.69rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: '4px' }}>
                  LMS Subjects
                </div>
                {subjectsList.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {subjectsList.map((sub) => (
                      <span
                        key={sub}
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: '#eef2ff',
                          color: '#4338ca',
                          fontSize: '0.72rem',
                          fontWeight: 700
                        }}
                      >
                        {sub}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span style={{ fontSize: '0.75rem', color: '#dc2626', fontWeight: 600 }}>No LMS subjects assigned</span>
                )}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.83rem', color: '#475569' }}>
            {coord.principalName && (
              <div>
                Principal: <strong style={{ color: '#0f172a' }}>{coord.principalName}</strong>
              </div>
            )}
            {coord.coordinatorMobile && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Phone size={13} color="#0d9488" /> {coord.coordinatorMobile}
              </div>
            )}
            {coord.coordinatorEmail && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Mail size={13} color="#4f46e5" /> {coord.coordinatorEmail}
              </div>
            )}
            {coord.hasPortalLogin && (
              <div style={{ fontSize: '0.74rem', color: coord.mustChangePassword ? '#d97706' : '#059669', fontWeight: 700 }}>
                Portal Login:{' '}
                {coord.mustChangePassword
                  ? 'Temp Password Emailed (First-Login Change Pending)'
                  : coord.twoFactorEnable
                    ? 'Email + Authenticator App'
                    : 'Active (Email OTP)'}
              </div>
            )}
          </div>
        </div>

        {isSchoolAdmin && (
          <div style={{ display: 'flex', gap: '8px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
            <button
              type="button"
              onClick={() => handleOpenEdit(coord)}
              style={{
                flex: 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                padding: '7px 10px',
                borderRadius: '8px',
                border: '1px solid #c7d2fe',
                background: '#eef2ff',
                color: '#4338ca',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              <Edit3 size={13} /> Edit
            </button>
            <button
              type="button"
              onClick={() => handleDelete(coord)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '8px',
                border: '1px solid #fecaca',
                background: '#fef2f2',
                color: '#b91c1c',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}
      </div>
    );
  };

  const isTeacherModalRole = !hasOlympiadOrPrideAccess || form.role === 'TEACHER';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', colorScheme: 'light' }}>
      {/* Vibrant Header Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #ffffff 0%, #f0fdfa 55%, #eef2ff 100%)',
          border: '1px solid #cbd5e1',
          borderRadius: '18px',
          padding: '22px 24px',
          boxShadow: '0 10px 30px -10px rgba(15, 23, 42, 0.08)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: '14px',
              background: hasOlympiadOrPrideAccess
                ? 'linear-gradient(135deg, #0d9488 0%, #0ea5e9 100%)'
                : 'linear-gradient(135deg, #d97706 0%, #4f46e5 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              boxShadow: '0 8px 20px -4px rgba(13, 148, 136, 0.4)'
            }}
          >
            {hasOlympiadOrPrideAccess ? <UserCheck size={22} /> : <GraduationCap size={22} />}
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
              {hasOlympiadOrPrideAccess ? 'Olympiad Coordinators & Handling Teachers' : 'Handling Teachers'}
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '0.86rem', color: '#475569' }}>
              {hasOlympiadOrPrideAccess
                ? isSchoolAdmin
                  ? 'Manage Olympiad Coordinators for competitions and Handling Teachers tagged with LMS Classes & Subjects.'
                  : 'Viewing Olympiad Coordinators and Handling Teachers assigned to this school.'
                : 'Add and manage subject Handling Teachers. Each teacher sees only the LMS PDFs matching their tagged classes & subjects.'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span
            style={{
              padding: '6px 12px',
              borderRadius: '999px',
              background: isSchoolAdmin ? '#eef2ff' : '#f1f5f9',
              color: isSchoolAdmin ? '#4338ca' : '#475569',
              border: `1px solid ${isSchoolAdmin ? '#c7d2fe' : '#cbd5e1'}`,
              fontSize: '0.76rem',
              fontWeight: 700
            }}
          >
            Your Role: {currentSchoolRole === 'TEACHER' ? 'Handling Teacher' : currentSchoolRole === 'TECHNIK_COORDINATOR' ? 'Olympiad Coordinator' : 'School Admin'}
          </span>
          <button
            type="button"
            onClick={() => {
              loadCoordinators();
              loadLmsCatalogOptions();
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontWeight: 600,
              fontSize: '0.84rem',
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
          {isSchoolAdmin && hasOlympiadOrPrideAccess && (
            <button
              type="button"
              onClick={() => handleOpenAdd('TECHNIK_COORDINATOR')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 16px',
                borderRadius: '10px',
                border: '1px solid #0d9488',
                background: '#f0fdfa',
                color: '#0f766e',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer'
              }}
            >
              <Plus size={15} /> Add Olympiad Coordinator
            </button>
          )}
          {isSchoolAdmin && (
            <button
              type="button"
              onClick={() => handleOpenAdd('TEACHER')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 18px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #4f46e5 0%, #0d9488 100%)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
                boxShadow: '0 8px 20px -4px rgba(79, 70, 229, 0.4)'
              }}
            >
              <Plus size={16} /> Add Handling Teacher
            </button>
          )}
        </div>
      </div>

      {banner.text && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '12px',
            background: banner.type === 'error' ? '#fef2f2' : '#ecfdf5',
            border: `1px solid ${banner.type === 'error' ? '#fecaca' : '#a7f3d0'}`,
            color: banner.type === 'error' ? '#991b1b' : '#065f46',
            fontWeight: 600,
            fontSize: '0.86rem'
          }}
        >
          {banner.text}
        </div>
      )}

      {/* Primary School Admin Owner Strip */}
      {adminContacts.length > 0 && (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderLeft: '4px solid #4f46e5',
            borderRadius: '14px',
            padding: '14px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 10px',
                borderRadius: '999px',
                background: '#e0e7ff',
                color: '#3730a3',
                fontSize: '0.73rem',
                fontWeight: 800
              }}
            >
              <ShieldCheck size={12} /> School Portal Admin (Primary)
            </span>
            <strong style={{ color: '#0f172a', fontSize: '0.94rem' }}>{adminContacts[0].coordinatorName}</strong>
            {adminContacts[0].coordinatorEmail && (
              <span style={{ fontSize: '0.82rem', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Mail size={13} color="#4f46e5" /> {adminContacts[0].coordinatorEmail}
              </span>
            )}
            {adminContacts[0].coordinatorMobile && (
              <span style={{ fontSize: '0.82rem', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <Phone size={13} color="#0d9488" /> {adminContacts[0].coordinatorMobile}
              </span>
            )}
          </div>
          <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
            Primary Admin Account (Locked)
          </span>
        </div>
      )}

      {loading ? (
        <div style={{ padding: '48px', textAlign: 'center', background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', color: '#64748b' }}>
          <Loader2 size={28} className="animate-spin" style={{ margin: '0 auto 10px', color: '#0d9488' }} />
          Loading {hasOlympiadOrPrideAccess ? 'coordinators & handling teachers' : 'handling teachers'}...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* SECTION 1 (Only when Olympiad or Pride Award is unlocked): OLYMPIAD COORDINATORS */}
          {hasOlympiadOrPrideAccess && (
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '18px',
                padding: '20px',
                boxShadow: '0 8px 24px -14px rgba(15, 23, 42, 0.08)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: 34, height: 34, borderRadius: '10px', background: '#ccfbf1', color: '#0f766e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Award size={18} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.04rem', fontWeight: 800, color: '#0f172a' }}>
                      Olympiad &amp; Pride Coordinators ({olympiadCoordinators.length})
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                      Dedicated coordinators managing Olympiad &amp; Pride Award student registrations.
                    </p>
                  </div>
                </div>
                {isSchoolAdmin && (
                  <button
                    type="button"
                    onClick={() => handleOpenAdd('TECHNIK_COORDINATOR')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '7px 14px',
                      borderRadius: '9px',
                      border: '1px solid #99f6e4',
                      background: '#f0fdfa',
                      color: '#0f766e',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    <Plus size={14} /> Add Olympiad Coordinator
                  </button>
                )}
              </div>

              {olympiadCoordinators.length === 0 ? (
                <div style={{ padding: '28px 20px', textAlign: 'center', background: '#f8fafc', borderRadius: '14px', border: '1px dashed #cbd5e1', color: '#64748b', fontSize: '0.86rem' }}>
                  No Olympiad Coordinators added yet. Add one to delegate Olympiad &amp; Pride nominations.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 275px), 1fr))', gap: '16px' }}>
                  {olympiadCoordinators.map((coord, idx) => renderStaffCard(coord, idx, ['#0d9488', '#0284c7', '#4f46e5']))}
                </div>
              )}
            </div>
          )}

          {/* SECTION 2 (Always shown; sole section when Olympiad & Pride are locked): HANDLING TEACHERS */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '18px',
              padding: '20px',
              boxShadow: '0 8px 24px -14px rgba(15, 23, 42, 0.08)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: 34, height: 34, borderRadius: '10px', background: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <BookOpen size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.04rem', fontWeight: 800, color: '#0f172a' }}>
                    Handling Teachers ({handlingTeachers.length})
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                    Teachers tagged to specific Classes and Admin-uploaded LMS Subjects. Logging in shows only their assigned LMS PDFs.
                  </p>
                </div>
              </div>
              {isSchoolAdmin && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleOpenBulkModal}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '7px 14px',
                      borderRadius: '9px',
                      border: '1px solid #86efac',
                      background: '#ecfdf5',
                      color: '#047857',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    <FileSpreadsheet size={14} /> Bulk Upload Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenAdd('TEACHER')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '7px 14px',
                      borderRadius: '9px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    <Plus size={14} /> Add Handling Teacher
                  </button>
                </div>
              )}
            </div>

            <LmsSubjectReferenceNote subjects={lmsSubjects} loading={loadingLmsOptions} />

            {handlingTeachers.length === 0 ? (
              <div style={{ padding: '32px 20px', textAlign: 'center', background: '#f8fafc', borderRadius: '14px', border: '1px dashed #cbd5e1', color: '#64748b' }}>
                <GraduationCap size={30} color="#d97706" style={{ margin: '0 auto 8px' }} />
                <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                  No Handling Teachers added yet
                </div>
                <p style={{ margin: '0 0 12px', fontSize: '0.83rem' }}>
                  Add teachers and assign their Classes and LMS Subjects so they can log in and access scoped study materials.
                </p>
                {isSchoolAdmin && (
                  <button
                    type="button"
                    onClick={() => handleOpenAdd('TEACHER')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 16px',
                      borderRadius: '9px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #4f46e5 0%, #0d9488 100%)',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.83rem',
                      cursor: 'pointer'
                    }}
                  >
                    <Plus size={15} /> Add First Handling Teacher
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 275px), 1fr))', gap: '16px' }}>
                {handlingTeachers.map((coord, idx) => renderStaffCard(coord, idx, ['#d97706', '#4f46e5', '#db2777', '#0d9488']))}
              </div>
            )}

            {/* Uploaded Handling Teachers Excel Files History */}
            <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FileSpreadsheet size={16} color="#059669" />
                  <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>
                    Uploaded Handling Teachers Excel Files ({teacherUploads.length})
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={loadTeacherExcelUploads}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '7px',
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#334155',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Refresh Files
                </button>
              </div>
              {teacherUploads.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  No Handling Teachers Excel/CSV files uploaded yet.
                </div>
              ) : (
                <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', color: '#475569', borderBottom: '1px solid #e2e8f0' }}>
                        <th style={{ padding: '8px 10px' }}>File Name</th>
                        <th style={{ padding: '8px 10px' }}>Uploaded By</th>
                        <th style={{ padding: '8px 10px' }}>Uploaded At</th>
                        <th style={{ padding: '8px 10px' }}>Teachers Imported</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teacherUploads.map((up) => (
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
                              {up.importedCount || 0} tagged
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isTeacherModalRole ? 'Handling Teacher Details' : 'Olympiad Coordinator Details'}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9990,
            background: 'rgba(15, 23, 42, 0.48)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <form
            onSubmit={handleSubmit}
            style={{
              width: '100%',
              maxWidth: '580px',
              maxHeight: '90vh',
              overflowY: 'auto',
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: '18px',
              border: '1px solid #e2e8f0',
              padding: '24px',
              boxShadow: '0 24px 48px rgba(15, 23, 42, 0.24)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#0f172a' }}>
                {editingId
                  ? isTeacherModalRole
                    ? 'Edit Handling Teacher'
                    : 'Edit Olympiad Coordinator'
                  : isTeacherModalRole
                    ? 'Add Handling Teacher'
                    : 'Add Olympiad Coordinator'}
              </h3>
              <button
                type="button"
                onClick={() => !saving && setModalOpen(false)}
                style={{ padding: '6px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                style={{
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: '0.83rem',
                  fontWeight: 600
                }}
              >
                {modalError}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: hasOlympiadOrPrideAccess ? 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))' : '1fr', gap: '12px' }}>
              <div>
                <label style={labelStyle}>
                  {isTeacherModalRole ? 'Handling Teacher Name *' : 'Coordinator Name *'}
                </label>
                <input
                  style={inputStyle}
                  value={form.coordinatorName}
                  onChange={(e) => setForm({ ...form, coordinatorName: e.target.value })}
                  placeholder={isTeacherModalRole ? 'e.g. Mrs. Anitha Ramesh' : 'e.g. Dr. Kavitha Sundar'}
                  required
                />
              </div>

              {hasOlympiadOrPrideAccess && (
                <div>
                  <label style={labelStyle}>Staff Category *</label>
                  <select
                    style={inputStyle}
                    value={form.role}
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      setModalError('');
                      setForm({
                        ...form,
                        role: nextRole
                      });
                    }}
                  >
                    <option value="TEACHER">Handling Teacher (LMS Access)</option>
                    <option value="TECHNIK_COORDINATOR">Olympiad Coordinator</option>
                  </select>
                </div>
              )}
            </div>

            {isTeacherModalRole && (
              <div
                style={{
                  padding: '14px',
                  borderRadius: '14px',
                  background: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)',
                  border: '1px solid #c7d2fe',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#312e81' }}>
                    LMS Subjects &amp; Classes Assignment
                  </span>
                  {loadingLmsOptions && (
                    <span style={{ fontSize: '0.73rem', color: '#4f46e5', fontWeight: 600 }}>
                      Loading Admin LMS subjects...
                    </span>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '12px' }}>
                  <MultiSelectDropdown
                    label="Handling Subjects (LMS Uploaded) *"
                    placeholder="Select 1 or more LMS subjects..."
                    options={subjectOptions}
                    selected={form.handlingSubjects}
                    onChange={(nextSubjects) => setForm({ ...form, handlingSubjects: nextSubjects })}
                    accentColor="#4f46e5"
                    emptyHint="No LMS subjects published by Technik Admins yet"
                  />

                  <MultiSelectDropdown
                    label="Handling Classes *"
                    placeholder="Select 1 or more classes..."
                    options={classOptions}
                    selected={form.handlingClasses}
                    onChange={(nextClasses) => setForm({ ...form, handlingClasses: nextClasses })}
                    accentColor="#0d9488"
                    emptyHint="No classes matching search"
                  />
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: '12px' }}>
              <div>
                <label style={labelStyle}>
                  {isTeacherModalRole ? 'Mobile Number (Optional)' : 'Mobile Number *'}
                </label>
                <input
                  type="tel"
                  style={inputStyle}
                  value={form.coordinatorMobile}
                  onChange={(e) => setForm({ ...form, coordinatorMobile: e.target.value })}
                  placeholder={isTeacherModalRole ? 'Optional (e.g. +91 98XXXXXXXX)' : '+91 98XXXXXXXX'}
                  required={!isTeacherModalRole}
                />
              </div>
              <div>
                <label style={labelStyle}>Email Address *</label>
                <input
                  type="email"
                  style={inputStyle}
                  value={form.coordinatorEmail}
                  onChange={(e) => setForm({ ...form, coordinatorEmail: e.target.value })}
                  placeholder="teacher@school.edu"
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
              <div>
                <label style={labelStyle}>Principal Name</label>
                <input
                  style={inputStyle}
                  value={form.principalName}
                  onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                  placeholder="School Principal Name"
                />
              </div>
            </div>

            {editingId ? (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '11px 14px',
                  borderRadius: '11px',
                  background: form.regenerateTempPassword ? '#fffbeb' : '#f8fafc',
                  border: `1px solid ${form.regenerateTempPassword ? '#fcd34d' : '#e2e8f0'}`,
                  cursor: 'pointer',
                  fontSize: '0.82rem',
                  color: '#334155',
                  fontWeight: 600
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(form.regenerateTempPassword)}
                  onChange={(e) => setForm({ ...form, regenerateTempPassword: e.target.checked })}
                />
                Generate &amp; email a new temporary password (requires password change on next login)
              </label>
            ) : (
              <div
                style={{
                  padding: '11px 14px',
                  borderRadius: '11px',
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  fontSize: '0.81rem',
                  color: '#065f46',
                  lineHeight: 1.45,
                  fontWeight: 600
                }}
              >
                A temporary login password will be automatically generated and emailed to this address. They will be prompted to set a new password upon first login.
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '12px', borderTop: '1px solid #e2e8f0' }}>
              <button
                type="button"
                onClick={() => !saving && setModalOpen(false)}
                style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontWeight: 600, fontSize: '0.84rem', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '8px 18px',
                  borderRadius: '9px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #0d9488 0%, #4f46e5 100%)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Save Changes'
                    : isTeacherModalRole
                      ? 'Add Handling Teacher'
                      : 'Add Olympiad Coordinator'}
              </button>
            </div>
          </form>
        </div>
      )}

      {bulkModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bulk Upload Handling Teachers via Excel"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9992,
            background: 'rgba(15, 23, 42, 0.48)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <form
            onSubmit={handleBulkUploadSubmit}
            style={{
              width: '100%',
              maxWidth: '640px',
              maxHeight: '90vh',
              overflowY: 'auto',
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: '18px',
              border: '1px solid #e2e8f0',
              padding: '24px',
              boxShadow: '0 24px 48px rgba(15, 23, 42, 0.24)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                <FileSpreadsheet size={20} color="#059669" />
                <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#0f172a' }}>
                  Bulk Upload Handling Teachers (Excel / CSV)
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseBulkModal}
                style={{ padding: '6px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: '12px',
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px'
              }}
            >
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#065f46' }}>
                  Required Headers: Teacher Name, Email, Handling Classes, Handling Subjects
                </div>
                <div style={{ fontSize: '0.77rem', color: '#047857', marginTop: '2px' }}>
                  Optional: Mobile Number, Principal Name. Separate multiple classes/subjects with commas (e.g. &quot;Class 10, Class 12&quot;).
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadTeacherTemplate}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 12px',
                  borderRadius: '8px',
                  border: '1px solid #86efac',
                  background: '#ffffff',
                  color: '#047857',
                  fontWeight: 700,
                  fontSize: '0.78rem',
                  cursor: 'pointer'
                }}
              >
                <Download size={14} /> Sample Template
              </button>
            </div>

            <LmsSubjectReferenceNote subjects={lmsSubjects} loading={loadingLmsOptions} compact />

            <div
              style={{
                border: '2px dashed #cbd5e1',
                borderRadius: '14px',
                padding: '20px',
                textAlign: 'center',
                background: '#f8fafc'
              }}
            >
              <Upload size={28} color="#64748b" style={{ margin: '0 auto 8px' }} />
              <div style={{ fontSize: '0.83rem', color: '#475569', marginBottom: '10px' }}>
                Select a <strong>.xlsx</strong>, <strong>.xlsm</strong>, or <strong>.csv</strong> file. Filename, headers, LMS subjects, and active DB emails are checked automatically before uploading.
              </div>
              <input
                ref={bulkInputRef}
                type="file"
                accept=".xlsx,.xlsm,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                onChange={handleBulkFileSelect}
                style={{ display: 'block', margin: '0 auto', fontSize: '0.84rem' }}
              />
              {bulkFile && (
                <div style={{ marginTop: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#0f172a' }}>
                  File: {bulkFile.name} ({(bulkFile.size / 1024).toFixed(1)} KB)
                </div>
              )}
            </div>

            {bulkValidating && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: '#eef2ff',
                  border: '1px solid #c7d2fe',
                  color: '#3730a3',
                  fontSize: '0.83rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <Loader2 size={16} className="animate-spin" />
                Checking filename, Excel headers, rows, and existing accounts in database...
              </div>
            )}

            {bulkErrors.length > 0 && (
              <div
                role="alert"
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '0.86rem', marginBottom: '8px' }}>
                  <AlertTriangle size={16} color="#dc2626" />
                  Pre-Upload Check Failed ({bulkErrors.length} issue{bulkErrors.length > 1 ? 's' : ''} found — fix and re-select file):
                </div>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.8rem', lineHeight: 1.55, maxHeight: '190px', overflowY: 'auto' }}>
                  {bulkErrors.map((errLine, idx) => (
                    <li key={idx}>{errLine}</li>
                  ))}
                </ul>
              </div>
            )}

            {bulkPreview?.valid && bulkErrors.length === 0 && (
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  color: '#065f46'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '0.86rem', marginBottom: '8px' }}>
                  <CheckCircle2 size={16} color="#059669" />
                  Pre-Upload Check Passed: {bulkPreview.total} Handling Teacher{bulkPreview.total > 1 ? 's' : ''} ready to tag to {bulkPreview.schoolCode || schoolProfile?.schoolCode || 'School'}
                </div>
                <div style={{ maxHeight: '170px', overflowY: 'auto', background: '#ffffff', borderRadius: '8px', border: '1px solid #d1fae5' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', color: '#475569', borderBottom: '1px solid #e2e8f0' }}>
                        <th style={{ padding: '6px 8px' }}>Row</th>
                        <th style={{ padding: '6px 8px' }}>Teacher Name</th>
                        <th style={{ padding: '6px 8px' }}>Email</th>
                        <th style={{ padding: '6px 8px' }}>Classes</th>
                        <th style={{ padding: '6px 8px' }}>Subjects</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(bulkPreview.teachers || []).map((t) => (
                        <tr key={t.rowNumber} style={{ borderBottom: '1px solid #f1f5f9', color: '#0f172a' }}>
                          <td style={{ padding: '6px 8px', fontWeight: 700 }}>{t.rowNumber}</td>
                          <td style={{ padding: '6px 8px', fontWeight: 600 }}>{t.coordinatorName}</td>
                          <td style={{ padding: '6px 8px' }}>{t.coordinatorEmail}</td>
                          <td style={{ padding: '6px 8px' }}>{(t.handlingClasses || []).join(', ')}</td>
                          <td style={{ padding: '6px 8px' }}>{(t.handlingSubjects || []).join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '12px', borderTop: '1px solid #e2e8f0' }}>
              <button
                type="button"
                onClick={handleCloseBulkModal}
                disabled={bulkUploading}
                style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontWeight: 600, fontSize: '0.84rem', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!bulkFile || bulkValidating || bulkUploading || bulkErrors.length > 0 || !bulkPreview?.valid}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '8px 18px',
                  borderRadius: '9px',
                  border: 'none',
                  background: !bulkFile || bulkValidating || bulkUploading || bulkErrors.length > 0 || !bulkPreview?.valid
                    ? '#94a3b8'
                    : 'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: !bulkFile || bulkValidating || bulkUploading || bulkErrors.length > 0 || !bulkPreview?.valid ? 'not-allowed' : 'pointer'
                }}
              >
                {bulkUploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                {bulkUploading ? 'Uploading & Tagging...' : 'Upload & Tag Handling Teachers'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '0.78rem',
  fontWeight: 700,
  color: '#334155',
  marginBottom: '5px'
};

const inputStyle = {
  width: '100%',
  padding: '9px 12px',
  borderRadius: '9px',
  border: '1px solid #cbd5e1',
  backgroundColor: '#f8fafc',
  color: '#0f172a',
  colorScheme: 'light',
  fontSize: '0.86rem'
};
