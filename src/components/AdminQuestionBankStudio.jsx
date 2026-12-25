import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Sparkles, Upload, Trash2, BookOpen, Cpu, CheckCircle2,
  Loader2, RefreshCw, Database, FolderArchive, AlertTriangle, FileJson,
  Download, Info, Plus, X, ArrowRight, ArrowLeft, ChevronDown, ChevronUp
} from 'lucide-react';
import {
  uploadCurriculumMaterialApi,
  getCurriculumMaterialsApi,
  deleteCurriculumMaterialApi,
  inspectCurriculumZipApi,
  uploadCurriculumZipApi,
  getTopicJsonBundlesApi,
  downloadTopicJsonBundleApi,
  adminGenerateQuestionBankApi,
  getAdminQuestionBankApi,
  getAdminAITelemetryApi
} from '../services/api';

const ROMAN_SECTIONS = [
  { id: 'MCQ', label: 'MCQ (Multiple Choice)' },
  { id: 'FILL_UP', label: 'Fill in the Blanks' },
  { id: 'ODD_ONE', label: 'Odd One Out' },
  { id: 'MATCH_FOLLOWING', label: 'Match the Following' },
  { id: 'GIVE_REASON', label: 'Give Reason' },
  { id: 'SHORT_ANSWER', label: 'Short Answer' },
  { id: 'LONG_ANSWER', label: 'Long Answer' }
];

const SOURCE_TYPES = [
  { id: 'BOARD_PYQ', label: 'Previous Year Board PYQ' },
  { id: 'BOOK_BACK', label: 'Book-Back Questions' },
  { id: 'CONCEPT_SUMMARY', label: 'Concept Summary' },
  { id: 'TEXTBOOK', label: 'Textbook / Lesson Content' }
];

const cardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '16px',
  padding: '20px',
  boxShadow: '0 8px 24px -12px rgba(15, 23, 42, 0.08)',
  color: '#0f172a'
};

const inputStyle = {
  width: '100%',
  padding: '9px 12px',
  borderRadius: '9px',
  border: '1px solid #cbd5e1',
  background: '#f8fafc',
  color: '#0f172a',
  fontSize: '0.85rem'
};

const labelStyle = {
  display: 'block',
  fontSize: '0.75rem',
  fontWeight: 700,
  color: '#475569',
  marginBottom: '5px',
  textTransform: 'uppercase'
};

/**
 * ============================================================================
 * Function      : AdminQuestionBankStudio
 * Module / Part : Technik Admin Portal Component
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Guided 3-step Question Bank creation workflow (Step 1: Upload
 *                 Bulk ZIP or Single Source & Scrape Per-Topic JSON -> Step 2:
 *                 Configure Custom/Built-in Roman Sections & Generate P1..P4 +
 *                 Bloom's Questions with Anthropic -> Step 3: Review Question Bank),
 *                 with an optional process switcher for AI Tokens & Thinking Logs.
 * ============================================================================
 */
export default function AdminQuestionBankStudio({ onShowToast }) {
  // Primary mode: 'pipeline' (3-step wizard) | 'telemetry' (other process choice)
  const [workspaceMode, setWorkspaceMode] = useState('pipeline');
  const [pipelineStep, setPipelineStep] = useState(1); // 1 | 2 | 3
  const [uploadMethod, setUploadMethod] = useState('zip'); // 'zip' | 'single'
  const [showZipGuide, setShowZipGuide] = useState(false);
  const [showAdvancedAI, setShowAdvancedAI] = useState(false);

  const [materials, setMaterials] = useState([]);
  const [topicBundles, setTopicBundles] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [telemetryData, setTelemetryData] = useState({ summary: {}, logs: [] });
  const [loading, setLoading] = useState(false);

  // Bulk ZIP upload + conflict inspection state
  const [zipFile, setZipFile] = useState(null);
  const [zipFileInputKey, setZipFileInputKey] = useState(0);
  const [inspectingZip, setInspectingZip] = useState(false);
  const [zipInspectResult, setZipInspectResult] = useState(null);
  const [conflictMode, setConflictMode] = useState('SKIP_EXISTING');
  const [uploadingZip, setUploadingZip] = useState(false);
  const [zipUploadResult, setZipUploadResult] = useState(null);
  const [bundleFilter, setBundleFilter] = useState({ className: 'All', subjectName: 'All' });

  // Single Curriculum Material state
  const [matForm, setMatForm] = useState({
    className: 'Class 10',
    subjectName: 'Science',
    chapterTitle: '',
    topicName: '',
    sourceType: 'BOARD_PYQ',
    title: '',
    conceptSummary: ''
  });
  const [matFile, setMatFile] = useState(null);
  const [uploadingMat, setUploadingMat] = useState(false);

  // Generate Question Bank state
  const [genForm, setGenForm] = useState({
    className: 'Class 10',
    subjectName: 'Science',
    chapterTitle: '',
    topicName: '',
    conceptSummary: '',
    topicJsonId: '',
    questionsPerSection: 30,
    thinkingBudget: 4096,
    romanSections: ['MCQ', 'FILL_UP', 'SHORT_ANSWER']
  });
  const [customRomanTypes, setCustomRomanTypes] = useState([]);
  const [customRomanInput, setCustomRomanInput] = useState('');
  const [selectedMaterialIds, setSelectedMaterialIds] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [genResult, setGenResult] = useState(null);

  // Bank filter state
  const [bankFilter, setBankFilter] = useState({
    className: 'All',
    subjectName: 'All',
    topicName: '',
    romanSectionType: 'All',
    priorityCode: 'ALL'
  });

  const onShowToastRef = useRef(onShowToast);
  useEffect(() => {
    onShowToastRef.current = onShowToast;
  }, [onShowToast]);

  const notify = useCallback((msg, type = 'success') => {
    if (typeof onShowToastRef.current === 'function') {
      onShowToastRef.current(msg, type);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, bRes, qRes, tRes] = await Promise.all([
        getCurriculumMaterialsApi(),
        getTopicJsonBundlesApi(bundleFilter),
        getAdminQuestionBankApi(bankFilter),
        getAdminAITelemetryApi()
      ]);
      if (mRes?.success) setMaterials(mRes.materials || []);
      if (bRes?.success) setTopicBundles(bRes.bundles || []);
      if (qRes?.success) setQuestions(qRes.questions || []);
      if (tRes?.success) setTelemetryData({ summary: tRes.summary || {}, logs: tRes.logs || [] });
    } catch (err) {
      notify(err.message || 'Failed loading Question Bank workspace', 'error');
    } finally {
      setLoading(false);
    }
  }, [bankFilter, bundleFilter, notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleInspectZip = async () => {
    if (!zipFile) {
      notify('Please choose a .zip file first', 'error');
      return;
    }
    setInspectingZip(true);
    setZipInspectResult(null);
    setZipUploadResult(null);
    try {
      const fd = new FormData();
      fd.append('file', zipFile);
      const res = await inspectCurriculumZipApi(fd);
      if (res?.success) {
        setZipInspectResult(res);
        if (res.has_conflicts) {
          notify(`Found ${res.summary?.conflict_files || 0} conflicting file(s) already in DB — choose Skip or Overwrite before saving.`, 'warning');
        } else {
          notify(`ZIP inspected cleanly: ${res.summary?.valid_files || 0} file(s) across ${res.summary?.topics_count || 0} topic(s). Ready to scrape JSON.`);
        }
      }
    } catch (err) {
      notify(err.message || 'Failed inspecting ZIP archive', 'error');
    } finally {
      setInspectingZip(false);
    }
  };

  const handleUploadZip = async () => {
    if (!zipFile) {
      notify('Please select a .zip archive first', 'error');
      return;
    }
    setUploadingZip(true);
    try {
      const fd = new FormData();
      fd.append('file', zipFile);
      fd.append('conflict_mode', zipInspectResult?.has_conflicts ? conflictMode : 'ABORT_ON_CONFLICT');
      const res = await uploadCurriculumZipApi(fd);
      if (res?.status === 409) {
        setZipInspectResult(res);
        notify(res.error || 'Duplicate materials detected — select Skip or Overwrite and retry.', 'warning');
        return;
      }
      if (res?.success) {
        setZipUploadResult(res);
        setZipInspectResult(null);
        setZipFile(null);
        setZipFileInputKey((k) => k + 1);
        const firstBundle = (res.topic_json_files || [])[0];
        if (firstBundle) {
          setGenForm((prev) => ({
            ...prev,
            className: firstBundle.class_name,
            subjectName: firstBundle.subject_name,
            topicName: firstBundle.topic_name,
            topicJsonId: firstBundle.id
          }));
        }
        notify(`Saved ${res.stored_materials} file(s) and built ${(res.topic_json_files || []).length} per-topic JSON file(s).`);
        await loadAll();
      }
    } catch (err) {
      notify(err.message || 'ZIP upload & scraping failed', 'error');
    } finally {
      setUploadingZip(false);
    }
  };

  const handleDownloadJsonBundle = async (bundle) => {
    try {
      const cleanName = `${bundle.class_name}_${bundle.subject_name}_${bundle.topic_name}.json`.replace(/[^a-zA-Z0-9._-]+/g, '_');
      await downloadTopicJsonBundleApi(bundle.id, cleanName);
    } catch (err) {
      notify(err.message || 'Failed downloading scraped JSON file', 'error');
    }
  };

  const handleProceedBundleToStep2 = (bundle) => {
    setGenForm((prev) => ({
      ...prev,
      className: bundle.class_name,
      subjectName: bundle.subject_name,
      topicName: bundle.topic_name,
      topicJsonId: bundle.id
    }));
    setWorkspaceMode('pipeline');
    setPipelineStep(2);
    notify(`Loaded ${bundle.class_name} / ${bundle.subject_name} / ${bundle.topic_name} into Step 2`);
  };

  const handleUploadMaterial = async (e) => {
    e.preventDefault();
    setUploadingMat(true);
    try {
      const fd = new FormData();
      fd.append('class_name', matForm.className);
      fd.append('subject_name', matForm.subjectName);
      fd.append('chapter_title', matForm.chapterTitle);
      fd.append('topic_name', matForm.topicName);
      fd.append('source_type', matForm.sourceType);
      fd.append('title', matForm.title);
      fd.append('concept_summary', matForm.conceptSummary);
      if (matFile) fd.append('file', matFile);
      const res = await uploadCurriculumMaterialApi(fd);
      if (res?.success) {
        notify('Curriculum material stored successfully');
        setGenForm((prev) => ({
          ...prev,
          className: matForm.className || prev.className,
          subjectName: matForm.subjectName || prev.subjectName,
          chapterTitle: matForm.chapterTitle || prev.chapterTitle,
          topicName: matForm.topicName || prev.topicName
        }));
        setMatForm({ ...matForm, title: '', conceptSummary: '' });
        setMatFile(null);
        await loadAll();
      }
    } catch (err) {
      notify(err.message || 'Upload failed', 'error');
    } finally {
      setUploadingMat(false);
    }
  };

  const handleDeleteMaterial = async (id) => {
    try {
      await deleteCurriculumMaterialApi(id);
      notify('Curriculum material removed');
      await loadAll();
    } catch (err) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const allRomanSections = useMemo(() => {
    const map = new Map(ROMAN_SECTIONS.map((rs) => [rs.id, rs]));
    customRomanTypes.forEach((ct) => {
      if (!map.has(ct.id)) map.set(ct.id, ct);
    });
    questions.forEach((q) => {
      const code = (q.roman_section_type || '').trim();
      if (code && !map.has(code)) {
        const pretty = code.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
        map.set(code, { id: code, label: pretty, custom: true });
      }
    });
    return Array.from(map.values());
  }, [customRomanTypes, questions]);

  const handleAddCustomRomanType = () => {
    const raw = customRomanInput.trim();
    if (!raw) return;
    const code = raw
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60);
    if (!code) {
      notify('Enter a valid question type name (letters or numbers)', 'error');
      return;
    }
    if (!allRomanSections.some((s) => s.id === code)) {
      setCustomRomanTypes((prev) => [...prev, { id: code, label: raw, custom: true }]);
    }
    setGenForm((prev) => ({
      ...prev,
      romanSections: prev.romanSections.includes(code) ? prev.romanSections : [...prev.romanSections, code]
    }));
    setCustomRomanInput('');
  };

  const handleRemoveCustomRomanType = (code) => {
    setCustomRomanTypes((prev) => prev.filter((item) => item.id !== code));
    setGenForm((prev) => {
      const next = prev.romanSections.filter((s) => s !== code);
      return { ...prev, romanSections: next.length ? next : ['SHORT_ANSWER'] };
    });
  };

  const toggleRomanSection = (secId) => {
    setGenForm((prev) => {
      const exists = prev.romanSections.includes(secId);
      const next = exists
        ? prev.romanSections.filter((s) => s !== secId)
        : [...prev.romanSections, secId];
      return { ...prev, romanSections: next.length ? next : [secId] };
    });
  };

  const handleGenerateBank = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setGenResult(null);
    try {
      const res = await adminGenerateQuestionBankApi({
        class_name: genForm.className,
        subject_name: genForm.subjectName,
        chapter_title: genForm.chapterTitle,
        topic_name: genForm.topicName,
        concept_summary: genForm.conceptSummary,
        topic_json_id: genForm.topicJsonId,
        material_ids: selectedMaterialIds,
        roman_sections: genForm.romanSections,
        questions_per_section: Number(genForm.questionsPerSection) || 30,
        thinking_budget: Number(genForm.thinkingBudget) || 4096
      });
      if (res?.success) {
        setGenResult(res);
        notify(`Generated ${res.total_inserted} categorized Bloom's & P1–P4 questions`);
        await loadAll();
      }
    } catch (err) {
      notify(err.message || 'Anthropic Question Bank generation failed', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const stepsMeta = [
    { num: 1, title: 'Upload & Scrape Topics', subtitle: `${topicBundles.length} Topic JSONs · ${materials.length} Sources` },
    { num: 2, title: 'Generate with Anthropic AI', subtitle: `${genForm.romanSections.length} Roman Section(s)` },
    { num: 3, title: 'Review Question Bank', subtitle: `${questions.length} Verified Questions` }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Top Process Switcher + Refresh */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '4px', borderRadius: '12px', border: '1px solid #e2e8f0', gap: '4px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setWorkspaceMode('pipeline')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '8px 14px',
              borderRadius: '9px',
              border: 'none',
              background: workspaceMode === 'pipeline' ? 'linear-gradient(135deg, #4f46e5, #7c3aed)' : 'transparent',
              color: workspaceMode === 'pipeline' ? '#ffffff' : '#475569',
              fontWeight: 700,
              fontSize: '0.82rem',
              cursor: 'pointer'
            }}
          >
            <Sparkles size={14} /> Step-by-Step Question Bank Pipeline
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceMode('telemetry')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '8px 14px',
              borderRadius: '9px',
              border: 'none',
              background: workspaceMode === 'telemetry' ? '#0f172a' : 'transparent',
              color: workspaceMode === 'telemetry' ? '#ffffff' : '#475569',
              fontWeight: 700,
              fontSize: '0.82rem',
              cursor: 'pointer'
            }}
          >
            <Cpu size={14} /> AI Tokens &amp; Thinking Logs ({telemetryData.summary?.total_calls || 0})
          </button>
        </div>

        <button
          type="button"
          onClick={loadAll}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 13px', borderRadius: '9px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
        >
          <RefreshCw size={14} className={loading ? 'spin-loader' : ''} /> Refresh
        </button>
      </div>

      {/* MAIN WORKFLOW: STEP-BY-STEP 3-STEP PIPELINE */}
      {workspaceMode === 'pipeline' && (
        <>
          {/* Clickable 3-Step Visual Stepper */}
          <div style={{ ...cardStyle, padding: '14px 18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '10px' }}>
            {stepsMeta.map((st) => {
              const isActive = pipelineStep === st.num;
              const isDone = pipelineStep > st.num;
              return (
                <button
                  key={st.num}
                  type="button"
                  onClick={() => setPipelineStep(st.num)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '11px',
                    padding: '10px 13px',
                    borderRadius: '12px',
                    border: isActive ? '2px solid #4f46e5' : isDone ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
                    background: isActive ? '#eef2ff' : isDone ? '#ecfdf5' : '#f8fafc',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '999px',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '0.85rem',
                    background: isActive ? '#4f46e5' : isDone ? '#10b981' : '#cbd5e1',
                    color: '#ffffff'
                  }}>
                    {isDone ? '✓' : st.num}
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.86rem', color: isActive ? '#312e81' : '#0f172a' }}>
                      Step {st.num}: {st.title}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '1px' }}>{st.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* STEP 1: UPLOAD CURRICULUM SOURCES (CHOICE: BULK ZIP OR SINGLE SOURCE) */}
          {pipelineStep === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800 }}>Step 1: Choose How to Upload Curriculum Material</h3>
                    <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                      Upload a structured ZIP folder to scrape all topics into JSON automatically, or add a single file / concept summary.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPipelineStep(2)}
                    style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid #4f46e5', background: '#eef2ff', color: '#3730a3', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    Skip to Step 2: Generate with AI <ArrowRight size={14} />
                  </button>
                </div>

                {/* Upload Method Choice Toggle */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setUploadMethod('zip')}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '12px',
                      border: `2px solid ${uploadMethod === 'zip' ? '#4f46e5' : '#e2e8f0'}`,
                      background: uploadMethod === 'zip' ? '#eef2ff' : '#f8fafc',
                      textAlign: 'left',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.88rem', color: uploadMethod === 'zip' ? '#312e81' : '#0f172a' }}>
                      <FolderArchive size={16} /> Choice A: Bulk ZIP Folder (Recommended)
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '3px' }}>
                      Upload Class → Subject → Lesson Materials &amp; Question Banks ZIP with duplicate checks &amp; per-topic JSON scraping.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setUploadMethod('single')}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '12px',
                      border: `2px solid ${uploadMethod === 'single' ? '#4f46e5' : '#e2e8f0'}`,
                      background: uploadMethod === 'single' ? '#eef2ff' : '#f8fafc',
                      textAlign: 'left',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.88rem', color: uploadMethod === 'single' ? '#312e81' : '#0f172a' }}>
                      <BookOpen size={16} /> Choice B: Single File / Concept Notes
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '3px' }}>
                      Quickly upload one PDF / DOCX / TXT file or paste concept notes for a single chapter.
                    </div>
                  </button>
                </div>

                {/* CHOICE A: BULK ZIP UPLOAD */}
                {uploadMethod === 'zip' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingTop: '6px' }}>
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowZipGuide((v) => !v)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', border: '1px solid #c7d2fe', background: '#eef2ff', color: '#3730a3', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
                      >
                        <Info size={14} /> {showZipGuide ? 'Hide' : 'Show'} Required ZIP Folder Guide
                        {showZipGuide ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>

                      {showZipGuide && (
                        <div style={{ marginTop: '10px', padding: '12px 14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #c7d2fe', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '12px' }}>
                          <pre style={{ margin: 0, padding: '10px 12px', borderRadius: '9px', background: '#0f172a', color: '#e2e8f0', fontSize: '0.75rem', lineHeight: 1.45, overflowX: 'auto' }}>
{`Curriculum_Upload.zip
└── Class 10/
    └── Science/
        ├── Lesson Materials/
        │   └── Chemical Reactions/
        │       └── notes.pdf (.doc/.docx/.txt)
        └── Question Banks/
            └── Chemical Reactions/
                └── board_pyq.pdf`}
                          </pre>
                          <div style={{ fontSize: '0.78rem', color: '#334155', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            <div><strong>1. Folder Order:</strong> Class → Subject → <code>Lesson Materials</code> &amp; <code>Question Banks</code> → Topic Name → files.</div>
                            <div><strong>2. Pre-Save Conflict Check:</strong> Inspect scans existing uploads before saving or updating.</div>
                            <div><strong>3. Server-Disk JSON:</strong> Scraped text per topic is written as a standalone <code>.json</code> file on server disk and auto-attached to Anthropic in Step 2.</div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', padding: '12px', borderRadius: '10px', background: '#f8fafc', border: '1px dashed #cbd5e1' }}>
                      <input
                        key={zipFileInputKey}
                        type="file"
                        accept=".zip"
                        onChange={(e) => {
                          setZipFile(e.target.files?.[0] || null);
                          setZipInspectResult(null);
                          setZipUploadResult(null);
                        }}
                      />
                      <button
                        type="button"
                        disabled={!zipFile || inspectingZip || uploadingZip}
                        onClick={handleInspectZip}
                        style={{ padding: '9px 15px', borderRadius: '9px', border: '1px solid #4f46e5', background: '#eef2ff', color: '#3730a3', fontWeight: 700, fontSize: '0.82rem', cursor: !zipFile ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        {inspectingZip ? <Loader2 size={15} className="spin-loader" /> : <FolderArchive size={15} />}
                        {inspectingZip ? 'Inspecting ZIP...' : 'Check ZIP & Duplicates'}
                      </button>
                      <button
                        type="button"
                        disabled={!zipFile || inspectingZip || uploadingZip || !zipInspectResult}
                        onClick={handleUploadZip}
                        style={{ padding: '9px 17px', borderRadius: '9px', border: 'none', background: !zipInspectResult ? '#cbd5e1' : 'linear-gradient(135deg, #4f46e5, #0ea5e9)', color: '#ffffff', fontWeight: 700, fontSize: '0.82rem', cursor: !zipInspectResult ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        {uploadingZip ? <Loader2 size={15} className="spin-loader" /> : <Upload size={15} />}
                        {uploadingZip ? 'Extracting & Building JSONs...' : 'Save & Scrape Topic JSONs'}
                      </button>
                    </div>

                    {zipInspectResult && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', borderRadius: '11px', background: '#f8fafc', border: `1px solid ${zipInspectResult.has_conflicts ? '#fbbf24' : '#a7f3d0'}` }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ fontWeight: 800, fontSize: '0.88rem', color: zipInspectResult.has_conflicts ? '#92400e' : '#065f46', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {zipInspectResult.has_conflicts ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
                            {zipInspectResult.zip_name}: {zipInspectResult.summary?.valid_files || 0} valid file(s) across {zipInspectResult.summary?.topics_count || 0} topic(s)
                            {zipInspectResult.has_conflicts ? ` — ${zipInspectResult.summary?.conflict_files || 0} duplicate(s) found` : ' — Ready to extract'}
                          </div>
                          {zipInspectResult.has_conflicts && (
                            <select
                              style={{ ...inputStyle, width: 'auto', padding: '6px 10px', fontSize: '0.79rem', borderColor: '#f59e0b', background: '#fffbeb' }}
                              value={conflictMode}
                              onChange={(e) => setConflictMode(e.target.value)}
                            >
                              <option value="SKIP_EXISTING">Skip Existing Conflicts</option>
                              <option value="OVERWRITE_EXISTING">Overwrite Existing &amp; Rebuild JSON</option>
                            </select>
                          )}
                        </div>
                        <div style={{ overflowX: 'auto', maxHeight: '220px', overflowY: 'auto' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'left', background: '#ffffff' }}>
                            <thead>
                              <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                                <th style={{ padding: '6px 9px' }}>Class / Subject</th>
                                <th style={{ padding: '6px 9px' }}>Topic</th>
                                <th style={{ padding: '6px 9px' }}>Materials / QBs</th>
                                <th style={{ padding: '6px 9px' }}>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(zipInspectResult.topic_groups || []).map((tg, idx) => (
                                <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                  <td style={{ padding: '6px 9px' }}><strong>{tg.class_name}</strong> · {tg.subject_name}</td>
                                  <td style={{ padding: '6px 9px', fontWeight: 700 }}>{tg.topic_name}</td>
                                  <td style={{ padding: '6px 9px' }}>Mat: {tg.topic_materials_count} · QB: {tg.question_banks_count}</td>
                                  <td style={{ padding: '6px 9px', fontWeight: 700, color: tg.conflict ? '#b45309' : '#059669' }}>
                                    {tg.conflict ? `Conflict (Existing: ${tg.existing_material_count}M / ${tg.existing_qb_count}QB)` : 'New Topic'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {zipUploadResult && (
                      <div style={{ padding: '12px 14px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '0.82rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                        <div>
                          <strong>Done:</strong> Saved {zipUploadResult.stored_materials} file(s) and built {(zipUploadResult.topic_json_files || []).length} topic JSON file(s).
                        </div>
                        <button
                          type="button"
                          onClick={() => setPipelineStep(2)}
                          style={{ padding: '7px 14px', borderRadius: '8px', border: 'none', background: '#059669', color: '#ffffff', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                        >
                          Continue to Step 2: Generate AI Questions <ArrowRight size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* CHOICE B: SINGLE FILE / CONCEPT UPLOAD */}
                {uploadMethod === 'single' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px', paddingTop: '6px' }}>
                    <form onSubmit={handleUploadMaterial} style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '9px' }}>
                        <div>
                          <label style={labelStyle}>Class *</label>
                          <input style={inputStyle} value={matForm.className} onChange={(e) => setMatForm({ ...matForm, className: e.target.value })} required />
                        </div>
                        <div>
                          <label style={labelStyle}>Subject *</label>
                          <input style={inputStyle} value={matForm.subjectName} onChange={(e) => setMatForm({ ...matForm, subjectName: e.target.value })} required />
                        </div>
                        <div>
                          <label style={labelStyle}>Chapter</label>
                          <input style={inputStyle} value={matForm.chapterTitle} onChange={(e) => setMatForm({ ...matForm, chapterTitle: e.target.value })} placeholder="e.g. Quadratic Equations" />
                        </div>
                        <div>
                          <label style={labelStyle}>Topic</label>
                          <input style={inputStyle} value={matForm.topicName} onChange={(e) => setMatForm({ ...matForm, topicName: e.target.value })} placeholder="e.g. Discriminant & Roots" />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '9px' }}>
                        <div>
                          <label style={labelStyle}>Source Type *</label>
                          <select style={inputStyle} value={matForm.sourceType} onChange={(e) => setMatForm({ ...matForm, sourceType: e.target.value })}>
                            {SOURCE_TYPES.map((st) => <option key={st.id} value={st.id}>{st.label}</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={labelStyle}>Title</label>
                          <input style={inputStyle} value={matForm.title} onChange={(e) => setMatForm({ ...matForm, title: e.target.value })} placeholder="e.g. CBSE PYQ 2025 Set" />
                        </div>
                      </div>
                      <div>
                        <label style={labelStyle}>Concept Summary / Notes</label>
                        <textarea rows={2} style={inputStyle} value={matForm.conceptSummary} onChange={(e) => setMatForm({ ...matForm, conceptSummary: e.target.value })} placeholder="Key definitions, formulas, and concept takeaways..." />
                      </div>
                      <div>
                        <label style={labelStyle}>Attach PDF / DOCX / TXT</label>
                        <input type="file" accept=".pdf,.doc,.docx,.txt" onChange={(e) => setMatFile(e.target.files?.[0] || null)} />
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button type="submit" disabled={uploadingMat} style={{ padding: '9px 15px', borderRadius: '9px', border: 'none', background: 'linear-gradient(135deg, #4f46e5, #0ea5e9)', color: '#ffffff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          {uploadingMat ? <Loader2 size={15} className="spin-loader" /> : <Upload size={15} />}
                          {uploadingMat ? 'Saving...' : 'Save Single Source'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPipelineStep(2)}
                          style={{ padding: '9px 14px', borderRadius: '9px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                        >
                          Next: Step 2 <ArrowRight size={14} />
                        </button>
                      </div>
                    </form>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '350px', overflowY: 'auto' }}>
                      <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#334155' }}>Stored Single Sources ({materials.length})</div>
                      {materials.length === 0 ? (
                        <div style={{ padding: '20px', textAlign: 'center', color: '#64748b', fontSize: '0.82rem', background: '#f8fafc', borderRadius: '10px', border: '1px dashed #cbd5e1' }}>
                          No individual sources uploaded yet.
                        </div>
                      ) : materials.map((m) => (
                        <div key={m.id} style={{ padding: '9px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{m.title}</div>
                            <div style={{ fontSize: '0.74rem', color: '#475569' }}>
                              <strong>{m.source_type}</strong> · {m.class_name} · {m.subject_name} {m.topic_name ? `· ${m.topic_name}` : ''}
                            </div>
                          </div>
                          <button type="button" onClick={() => handleDeleteMaterial(m.id)} style={{ padding: '5px', borderRadius: '7px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', cursor: 'pointer' }}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Scraped Topic JSON Files Ready for Step 2 */}
              <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <FileJson size={16} color="#4f46e5" /> Ready Scraped Topic JSON Files ({topicBundles.length})
                    </h4>
                    <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                      Click &quot;Use in Step 2&quot; on any topic to auto-attach its JSON file to Anthropic.
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input style={{ ...inputStyle, width: '130px' }} placeholder="Filter Class..." value={bundleFilter.className} onChange={(e) => setBundleFilter({ ...bundleFilter, className: e.target.value })} />
                    <input style={{ ...inputStyle, width: '130px' }} placeholder="Filter Subject..." value={bundleFilter.subjectName} onChange={(e) => setBundleFilter({ ...bundleFilter, subjectName: e.target.value })} />
                  </div>
                </div>

                {topicBundles.length === 0 ? (
                  <div style={{ padding: '18px', textAlign: 'center', color: '#64748b', fontSize: '0.82rem' }}>
                    No scraped topic JSON files yet. Upload a curriculum ZIP above or skip to Step 2 with single sources.
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.79rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                          <th style={{ padding: '7px' }}>Class / Subject</th>
                          <th style={{ padding: '7px' }}>Topic</th>
                          <th style={{ padding: '7px' }}>Sources</th>
                          <th style={{ padding: '7px' }}>Disk Status</th>
                          <th style={{ padding: '7px' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {topicBundles.map((b) => (
                          <tr key={b.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '7px' }}><strong>{b.class_name}</strong> · {b.subject_name}</td>
                            <td style={{ padding: '7px', fontWeight: 700 }}>{b.topic_name}</td>
                            <td style={{ padding: '7px' }}>Mat: <strong>{b.topic_materials_count}</strong> · QB: <strong>{b.question_banks_count}</strong></td>
                            <td style={{ padding: '7px', fontSize: '0.73rem' }}>
                              <span style={{ padding: '2px 7px', borderRadius: '999px', background: b.file_exists_on_disk ? '#dcfce7' : '#fee2e2', color: b.file_exists_on_disk ? '#166534' : '#991b1b', fontWeight: 700 }}>
                                {b.file_exists_on_disk ? `Ready (${Math.max(1, Math.round((b.json_size_bytes || 0) / 1024))} KB)` : 'Missing'}
                              </span>
                            </td>
                            <td style={{ padding: '7px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button type="button" onClick={() => handleDownloadJsonBundle(b)} style={{ padding: '5px 8px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontWeight: 700, fontSize: '0.73rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <Download size={12} /> JSON
                              </button>
                              <button type="button" onClick={() => handleProceedBundleToStep2(b)} style={{ padding: '5px 10px', borderRadius: '7px', border: 'none', background: '#4f46e5', color: '#ffffff', fontWeight: 700, fontSize: '0.73rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                Use in Step 2 <ArrowRight size={12} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: CONFIGURE QUESTION TYPES & GENERATE WITH ANTHROPIC AI */}
          {pipelineStep === 2 && (
            <form onSubmit={handleGenerateBank} style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800 }}>Step 2: Generate Question Bank with Anthropic AI</h3>
                  <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                    Pick a scraped Topic JSON (or enter topic manually), select or add custom Roman sections, and generate P1–P4 + Bloom&apos;s questions.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={() => setPipelineStep(1)} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <ArrowLeft size={13} /> Back to Step 1
                  </button>
                  <button type="button" onClick={() => setPipelineStep(3)} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    Skip to Step 3: View Bank <ArrowRight size={13} />
                  </button>
                </div>
              </div>

              {/* Quick Topic JSON Picker */}
              <div style={{ padding: '12px 14px', borderRadius: '12px', background: '#eef2ff', border: '1px solid #c7d2fe' }}>
                <label style={{ ...labelStyle, color: '#312e81' }}>1. Select Scraped Topic JSON Source (Auto-fills Class, Subject &amp; Topic)</label>
                <select
                  style={{ ...inputStyle, background: '#ffffff' }}
                  value={genForm.topicJsonId}
                  onChange={(e) => {
                    const chosen = topicBundles.find((b) => b.id === e.target.value);
                    if (chosen) {
                      setGenForm((prev) => ({
                        ...prev,
                        topicJsonId: chosen.id,
                        className: chosen.class_name,
                        subjectName: chosen.subject_name,
                        topicName: chosen.topic_name
                      }));
                    } else {
                      setGenForm((prev) => ({ ...prev, topicJsonId: '' }));
                    }
                  }}
                >
                  <option value="">Auto-match by Class + Subject + Topic below (or use uploaded single sources)</option>
                  {topicBundles.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.class_name} / {b.subject_name} / {b.topic_name} ({b.topic_materials_count} materials, {b.question_banks_count} QBs — {Math.max(1, Math.round((b.json_size_bytes || 0) / 1024))} KB)
                    </option>
                  ))}
                </select>
              </div>

              {/* Target Details */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Class *</label>
                  <input style={inputStyle} value={genForm.className} onChange={(e) => setGenForm({ ...genForm, className: e.target.value })} required />
                </div>
                <div>
                  <label style={labelStyle}>Subject *</label>
                  <input style={inputStyle} value={genForm.subjectName} onChange={(e) => setGenForm({ ...genForm, subjectName: e.target.value })} required />
                </div>
                <div>
                  <label style={labelStyle}>Topic / Concept *</label>
                  <input style={inputStyle} value={genForm.topicName} onChange={(e) => setGenForm({ ...genForm, topicName: e.target.value })} placeholder="e.g. Ohm's Law & Circuits" required />
                </div>
                <div>
                  <label style={labelStyle}>Chapter (Optional)</label>
                  <input style={inputStyle} value={genForm.chapterTitle} onChange={(e) => setGenForm({ ...genForm, chapterTitle: e.target.value })} placeholder="e.g. Electricity" />
                </div>
              </div>

              {/* Roman Sections + Custom Question Type */}
              <div>
                <label style={labelStyle}>2. Select Roman Section Question Types (or Add Custom Type)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  {allRomanSections.map((rs) => {
                    const checked = genForm.romanSections.includes(rs.id);
                    return (
                      <div
                        key={rs.id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '6px 12px',
                          borderRadius: '999px',
                          border: `1px solid ${checked ? '#4f46e5' : '#cbd5e1'}`,
                          background: checked ? '#eef2ff' : '#ffffff',
                          color: checked ? '#4338ca' : '#475569',
                          fontWeight: 700,
                          fontSize: '0.78rem'
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => toggleRomanSection(rs.id)}
                          style={{ border: 'none', background: 'transparent', color: 'inherit', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', padding: 0 }}
                        >
                          {checked ? '✓ ' : ''}{rs.label}
                        </button>
                        {rs.custom && (
                          <button
                            type="button"
                            title="Remove custom question type"
                            onClick={() => handleRemoveCustomRomanType(rs.id)}
                            style={{ border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center' }}
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px', alignItems: 'center' }}>
                  <input
                    type="text"
                    style={{ ...inputStyle, maxWidth: '320px' }}
                    value={customRomanInput}
                    onChange={(e) => setCustomRomanInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomRomanType();
                      }
                    }}
                    placeholder="Custom question type (e.g. Assertion & Reason, True or False, Case Study)"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomRomanType}
                    style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid #4f46e5', background: '#ffffff', color: '#4338ca', fontWeight: 700, fontSize: '0.79rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    <Plus size={14} /> Add Custom Type
                  </button>
                </div>
              </div>

              {/* Optional AI Settings & Additional Context (Collapsible) */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '10px 14px', background: '#f8fafc' }}>
                <button
                  type="button"
                  onClick={() => setShowAdvancedAI((v) => !v)}
                  style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem', color: '#334155' }}
                >
                  <span>Optional Settings: Question Count ({genForm.questionsPerSection}/section), Thinking Budget ({genForm.thinkingBudget}) &amp; Concept Notes</span>
                  {showAdvancedAI ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>

                {showAdvancedAI && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '10px' }}>
                      <div>
                        <label style={labelStyle}>Questions Per Roman Section (Max 30)</label>
                        <input type="number" min={1} max={30} style={{ ...inputStyle, background: '#ffffff' }} value={genForm.questionsPerSection} onChange={(e) => setGenForm({ ...genForm, questionsPerSection: e.target.value })} />
                      </div>
                      <div>
                        <label style={labelStyle}>Thinking Token Budget</label>
                        <input type="number" min={1024} max={16000} style={{ ...inputStyle, background: '#ffffff' }} value={genForm.thinkingBudget} onChange={(e) => setGenForm({ ...genForm, thinkingBudget: e.target.value })} />
                      </div>
                    </div>

                    <div>
                      <label style={labelStyle}>Extra Concept Summary Notes (Optional)</label>
                      <textarea rows={2} style={{ ...inputStyle, background: '#ffffff' }} value={genForm.conceptSummary} onChange={(e) => setGenForm({ ...genForm, conceptSummary: e.target.value })} placeholder="Key formulas, laws, board focus areas, common traps..." />
                    </div>

                    {materials.length > 0 && (
                      <div>
                        <label style={labelStyle}>Pin Specific Single Sources (Optional — defaults to all matching Class + Subject)</label>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                          {materials
                            .filter((m) => m.class_name.toLowerCase() === genForm.className.toLowerCase() && m.subject_name.toLowerCase() === genForm.subjectName.toLowerCase())
                            .map((m) => {
                              const sel = selectedMaterialIds.includes(m.id);
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => setSelectedMaterialIds((prev) => sel ? prev.filter((x) => x !== m.id) : [...prev, m.id])}
                                  style={{ padding: '5px 10px', borderRadius: '8px', border: `1px solid ${sel ? '#0d9488' : '#cbd5e1'}`, background: sel ? '#ecfdf5' : '#ffffff', color: sel ? '#047857' : '#334155', fontSize: '0.76rem', fontWeight: 600, cursor: 'pointer' }}
                                >
                                  {sel ? '✓ ' : ''}[{m.source_type}] {m.title}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button type="submit" disabled={generating} style={{ padding: '11px 22px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', color: '#ffffff', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', alignSelf: 'flex-start' }}>
                {generating ? <Loader2 size={16} className="spin-loader" /> : <Sparkles size={16} />}
                {generating ? 'Running Anthropic Extended Thinking & Question Generation...' : 'Generate Bloom + P1–P4 Question Bank'}
              </button>

              {genResult && (
                <div style={{ padding: '14px', borderRadius: '12px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <CheckCircle2 size={16} /> Generated {genResult.total_inserted} Verified Questions (Batch {genResult.batch_id})
                    </div>
                    <div style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                      Tokens — Input: <strong>{genResult.telemetry?.input_tokens}</strong> · Output: <strong>{genResult.telemetry?.output_tokens}</strong> · Thinking: <strong>{genResult.telemetry?.thinking_tokens}</strong> · Duration: <strong>{((genResult.telemetry?.duration_ms || 0) / 1000).toFixed(2)}s</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPipelineStep(3)}
                    style={{ padding: '8px 15px', borderRadius: '9px', border: 'none', background: '#059669', color: '#ffffff', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    Step 3: Review Question Bank <ArrowRight size={14} />
                  </button>
                </div>
              )}
            </form>
          )}

          {/* STEP 3: REVIEW & FILTER GLOBAL QUESTION BANK */}
          {pipelineStep === 3 && (
            <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Database size={17} color="#4f46e5" /> Step 3: Verified Global Question Bank ({questions.length})
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                    Schools map papers directly from this verified pool without duplicate questions.
                  </p>
                </div>
                <button type="button" onClick={() => setPipelineStep(2)} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <ArrowLeft size={13} /> Back to Step 2: Generate More
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
                <input style={inputStyle} placeholder="Class (e.g. Class 10 or All)" value={bankFilter.className} onChange={(e) => setBankFilter({ ...bankFilter, className: e.target.value })} />
                <input style={inputStyle} placeholder="Subject (e.g. Science or All)" value={bankFilter.subjectName} onChange={(e) => setBankFilter({ ...bankFilter, subjectName: e.target.value })} />
                <input style={inputStyle} placeholder="Search Topic..." value={bankFilter.topicName} onChange={(e) => setBankFilter({ ...bankFilter, topicName: e.target.value })} />
                <select style={inputStyle} value={bankFilter.romanSectionType} onChange={(e) => setBankFilter({ ...bankFilter, romanSectionType: e.target.value })}>
                  <option value="All">All Roman Sections</option>
                  {allRomanSections.map((rs) => <option key={rs.id} value={rs.id}>{rs.label}</option>)}
                </select>
                <select style={inputStyle} value={bankFilter.priorityCode} onChange={(e) => setBankFilter({ ...bankFilter, priorityCode: e.target.value })}>
                  <option value="ALL">All Priorities (P1–P4)</option>
                  <option value="P4">P4 (Easy)</option>
                  <option value="P3">P3 (Medium)</option>
                  <option value="P2">P2 (Hard)</option>
                  <option value="P1">P1 (Extremely Difficult)</option>
                </select>
              </div>

              {questions.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '0.84rem', background: '#f8fafc', borderRadius: '10px' }}>
                  No matching questions found. Run Step 2 to generate questions or adjust filters above.
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                        <th style={{ padding: '8px' }}>Class / Subject / Topic</th>
                        <th style={{ padding: '8px' }}>Section</th>
                        <th style={{ padding: '8px' }}>Priority</th>
                        <th style={{ padding: '8px' }}>Bloom&apos;s</th>
                        <th style={{ padding: '8px' }}>Source</th>
                        <th style={{ padding: '8px' }}>Question &amp; Answer Key</th>
                      </tr>
                    </thead>
                    <tbody>
                      {questions.map((q) => (
                        <tr key={q.id} style={{ borderBottom: '1px solid #f1f5f9', verticalAlign: 'top' }}>
                          <td style={{ padding: '8px' }}>
                            <strong>{q.class_name}</strong> · {q.subject_name}
                            <div style={{ color: '#64748b', fontSize: '0.74rem' }}>{q.topic_name}</div>
                          </td>
                          <td style={{ padding: '8px', fontWeight: 700 }}>{q.roman_section_type}</td>
                          <td style={{ padding: '8px' }}>
                            <span style={{ padding: '2px 7px', borderRadius: '6px', background: '#eef2ff', color: '#4338ca', fontWeight: 800 }}>{q.priority_code}</span>
                          </td>
                          <td style={{ padding: '8px' }}>{q.bloom_level}</td>
                          <td style={{ padding: '8px', fontWeight: 700, color: q.source_tier === 'BOARD_PYQ' ? '#047857' : '#334155' }}>{q.source_tier}</td>
                          <td style={{ padding: '8px', maxWidth: '460px' }}>
                            <div style={{ fontWeight: 600 }}>{q.question_text} ({q.allocated_marks}M)</div>
                            <div style={{ color: '#047857', fontSize: '0.75rem', marginTop: '3px' }}>Key: {q.model_answer}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* OTHER PROCESS: AI TOKENS & THINKING AUDIT LOGS */}
      {workspaceMode === 'telemetry' && (
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Anthropic AI Token &amp; Thinking Duration Audit</h3>
            <button type="button" onClick={() => setWorkspaceMode('pipeline')} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <ArrowLeft size={13} /> Back to Step-by-Step Setup
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
            {[
              { label: 'Anthropic API Calls', val: telemetryData.summary?.total_calls || 0 },
              { label: 'Input Tokens', val: telemetryData.summary?.input_tokens || 0 },
              { label: 'Output Tokens', val: telemetryData.summary?.output_tokens || 0 },
              { label: 'Thinking Tokens', val: telemetryData.summary?.thinking_tokens || 0 },
              { label: 'Total AI Time (s)', val: ((telemetryData.summary?.total_ms || 0) / 1000).toFixed(1) }
            ].map((stat) => (
              <div key={stat.label} style={{ padding: '12px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700 }}>{stat.label}</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>{stat.val}</div>
              </div>
            ))}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                  <th style={{ padding: '8px' }}>Stage</th>
                  <th style={{ padding: '8px' }}>School / Exam</th>
                  <th style={{ padding: '8px' }}>Student UUID</th>
                  <th style={{ padding: '8px' }}>Input / Output / Thinking Tokens</th>
                  <th style={{ padding: '8px' }}>Thinking / Total Time</th>
                  <th style={{ padding: '8px' }}>Confidence</th>
                  <th style={{ padding: '8px' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {(telemetryData.logs || []).map((l) => (
                  <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '8px', fontWeight: 700 }}>{l.process_stage}</td>
                    <td style={{ padding: '8px' }}>{l.school_id} {l.examination_id ? `/ ${l.examination_id}` : ''}</td>
                    <td style={{ padding: '8px', color: '#64748b' }}>{l.student_uuid || '-'}</td>
                    <td style={{ padding: '8px' }}>{l.input_tokens} / {l.output_tokens} / <strong>{l.thinking_tokens}</strong></td>
                    <td style={{ padding: '8px' }}>{l.thinking_ms}ms / <strong>{l.execution_ms}ms</strong></td>
                    <td style={{ padding: '8px' }}>{l.confidence_pct ? `${l.confidence_pct.toFixed(0)}%` : '-'}</td>
                    <td style={{ padding: '8px' }}>{l.api_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
