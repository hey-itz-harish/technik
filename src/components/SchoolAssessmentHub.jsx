import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText, Sparkles, Upload, Download,
  Plus, Layers, Cpu, Clock, Loader2, RefreshCw, Edit3, Eye
} from 'lucide-react';
import {
  getWorkflowCurriculumCatalogApi,
  listWorkflowGridTemplatesApi,
  listWorkflowExamsApi,
  createWorkflowExamApi,
  generateWorkflowPaperApi,
  uploadWorkflowPaperApi,
  generateOrReuseWorkflowGridsApi,
  uploadFilledWorkflowGridApi,
  evaluateWorkflowAnswerSheetsApi,
  getWorkflowExamResultsApi,
  humanCorrectWorkflowEvalApi,
  downloadWorkflowBlobApi
} from '../services/api';

const WORKFLOW_CATEGORIES = [
  { id: 'PAPER_ONLY', title: 'Category 1: Question Paper Only', desc: 'Generate question paper + answer key bank from Bloom’s & P1–P4 pool.' },
  { id: 'PAPER_AND_GRID', title: 'Category 2(i): Paper + Section Grid + Feedback', desc: 'Generate paper + section grid sheets, upload filled grid image for concept feedback.' },
  { id: 'UPLOADED_PAPER_AND_GRID', title: 'Category 2(ii): Own Paper + Grid + Feedback', desc: 'Upload your own question paper to build section grids & concept feedback.' },
  { id: 'FULL_EVALUATION', title: 'Category 3: Full Paper + Handwritten AI Eval', desc: 'Paper + handwritten sheet AI correction, <70% human review, filled grids & feedback.' }
];

const ROMAN_SECTION_OPTIONS = [
  { id: 'MCQ', label: 'MCQ' },
  { id: 'FILL_UP', label: 'Fill in the Blanks' },
  { id: 'ODD_ONE', label: 'Odd One Out' },
  { id: 'MATCH_FOLLOWING', label: 'Match Following' },
  { id: 'GIVE_REASON', label: 'Give Reason' },
  { id: 'SHORT_ANSWER', label: 'Short Answer' },
  { id: 'LONG_ANSWER', label: 'Long Answer' }
];

const cardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '16px',
  padding: '18px',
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
  fontSize: '0.84rem'
};

const labelStyle = {
  display: 'block',
  fontSize: '0.73rem',
  fontWeight: 700,
  color: '#475569',
  marginBottom: '5px',
  textTransform: 'uppercase'
};

/**
 * ============================================================================
 * Function      : SchoolAssessmentHub
 * Module / Part : School Portal Component
 * Used In Pages : /schools (Schools.jsx -> Academic tab)
 * Description   : Implements all 3 School Question Paper, Section Grid Sheet,
 *                 Handwritten AI Answer Sheet Evaluation, Human Correction Queue,
 *                 Concept Feedback, Upload Logs, and Per-Student Token Telemetry.
 * ============================================================================
 */
export default function SchoolAssessmentHub() {
  const [catalog, setCatalog] = useState([]);
  const [exams, setExams] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [examResults, setExamResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  // Create exam form
  const [createOpen, setCreateOpen] = useState(false);
  const [examForm, setExamForm] = useState(() => ({
    workflowCategory: 'FULL_EVALUATION',
    examinationName: '',
    className: 'Class 10',
    sectionName: '',
    subjectName: 'Science',
    academicYear: '2026-27',
    examinationDate: new Date().toISOString().split('T')[0],
    fullMarkMatchThresholdPct: 60,
    minReadabilityThresholdPct: 70
  }));

  // Blueprint builder
  const [selectedTopics, setSelectedTopics] = useState([]);
  const [overallPriority, setOverallPriority] = useState('ALL');
  const [sectionsBlueprint, setSectionsBlueprint] = useState([
    { section_no: 'I', section_title: 'Objective MCQ', roman_section_type: 'MCQ', question_count: 5, marks_per_question: 1, priority_code: 'P4' },
    { section_no: 'II', section_title: 'Short Answer Questions', roman_section_type: 'SHORT_ANSWER', question_count: 3, marks_per_question: 3, priority_code: 'P3' },
    { section_no: 'III', section_title: 'Long Answer Questions', roman_section_type: 'LONG_ANSWER', question_count: 2, marks_per_question: 5, priority_code: 'P2' }
  ]);
  const romanSectionOptions = useMemo(() => {
    const map = new Map(ROMAN_SECTION_OPTIONS.map((o) => [o.id, o]));
    catalog.forEach((c) => {
      const code = (c.roman_section_type || '').trim();
      if (code && !map.has(code)) {
        const label = code.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
        map.set(code, { id: code, label });
      }
    });
    return Array.from(map.values());
  }, [catalog]);

  // Grid & Upload actions
  const [gridMode, setGridMode] = useState('CREATE_NEW');
  const [templateGridId, setTemplateGridId] = useState('');
  const [examinerName, setExaminerName] = useState('');
  const [paperFile, setPaperFile] = useState(null);
  const [gridImageFile, setGridImageFile] = useState(null);
  const [answerFiles, setAnswerFiles] = useState([]);
  const [busyAction, setBusyAction] = useState('');
  const [expandedStudentId, setExpandedStudentId] = useState('');
  const [humanEditEval, setHumanEditEval] = useState(null);
  const [humanMarksInput, setHumanMarksInput] = useState('');
  const [humanReasonInput, setHumanReasonInput] = useState('Manual examiner verification completed');

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, exRes, tplRes] = await Promise.all([
        getWorkflowCurriculumCatalogApi(),
        listWorkflowExamsApi(),
        listWorkflowGridTemplatesApi()
      ]);
      if (catRes?.success) setCatalog(catRes.catalog || []);
      if (exRes?.success) {
        const list = exRes.examinations || [];
        setExams(list);
        if (!selectedExamId && list.length > 0) {
          setSelectedExamId(list[0].id);
        }
      }
      if (tplRes?.success) setTemplates(tplRes.templates || []);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed loading assessment workspace' });
    } finally {
      setLoading(false);
    }
  }, [selectedExamId]);

  const loadExamResults = useCallback(async (eid) => {
    if (!eid) {
      setExamResults(null);
      return;
    }
    try {
      const res = await getWorkflowExamResultsApi(eid);
      if (res?.success) setExamResults(res);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed fetching exam details' });
    }
  }, []);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (selectedExamId) loadExamResults(selectedExamId);
  }, [selectedExamId, loadExamResults]);

  const activeExam = examResults?.examination || exams.find((e) => e.id === selectedExamId) || null;

  const availableTopicsForExam = useMemo(() => {
    if (!activeExam) return [];
    const set = new Set();
    catalog.forEach((c) => {
      if (
        c.class_name.toLowerCase() === String(activeExam.class_name || '').toLowerCase() &&
        c.subject_name.toLowerCase() === String(activeExam.subject_name || '').toLowerCase()
      ) {
        if (c.topic_name) set.add(c.topic_name);
      }
    });
    return Array.from(set).sort();
  }, [catalog, activeExam]);

  const handleCreateExam = async (e) => {
    e.preventDefault();
    setBusyAction('creating');
    setBanner({ type: '', text: '' });
    try {
      const res = await createWorkflowExamApi({
        workflow_category: examForm.workflowCategory,
        examination_name: examForm.examinationName,
        class_name: examForm.className,
        section_name: examForm.sectionName,
        subject_name: examForm.subjectName,
        academic_year: examForm.academicYear,
        examination_date: examForm.examinationDate,
        full_mark_match_threshold_pct: Number(examForm.fullMarkMatchThresholdPct) || 60,
        min_readability_threshold_pct: Number(examForm.minReadabilityThresholdPct) || 70
      });
      if (res?.success) {
        setBanner({ type: 'success', text: `Examination created (${res.workflow_category})` });
        setCreateOpen(false);
        setExamForm({ ...examForm, examinationName: '' });
        setSelectedExamId(res.examination_id);
        await loadBase();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed creating examination' });
    } finally {
      setBusyAction('');
    }
  };

  const handleGeneratePaper = async () => {
    if (!selectedExamId) return;
    setBusyAction('paper');
    setBanner({ type: '', text: '' });
    try {
      const res = await generateWorkflowPaperApi(selectedExamId, {
        topics: selectedTopics,
        overall_priority: overallPriority,
        sections: sectionsBlueprint.map((s) => ({
          ...s,
          question_count: Number(s.question_count) || 1,
          marks_per_question: Number(s.marks_per_question) || 1
        }))
      });
      if (res?.success) {
        setBanner({ type: 'success', text: `Question Paper (${res.question_count} non-duplicate Qs, ${res.total_marks} Marks) & Answer Bank generated!` });
        await loadExamResults(selectedExamId);
      }
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Paper generation failed' });
    } finally {
      setBusyAction('');
    }
  };

  const handleUploadOwnPaper = async (e) => {
    e.preventDefault();
    if (!paperFile || !selectedExamId) return;
    setBusyAction('upload-paper');
    setBanner({ type: '', text: '' });
    try {
      const fd = new FormData();
      fd.append('file', paperFile);
      const res = await uploadWorkflowPaperApi(selectedExamId, fd);
      if (res?.success) {
        setBanner({ type: 'success', text: `Parsed ${res.question_count} questions (${res.total_marks} Marks) from uploaded paper.` });
        setPaperFile(null);
        await loadExamResults(selectedExamId);
      }
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed parsing uploaded question paper' });
    } finally {
      setBusyAction('');
    }
  };

  const handleGenerateGrids = async () => {
    if (!selectedExamId) return;
    setBusyAction('grids');
    setBanner({ type: '', text: '' });
    try {
      const res = await generateOrReuseWorkflowGridsApi(selectedExamId, {
        mode: gridMode,
        template_grid_id: templateGridId,
        examiner_name: examinerName
      });
      if (res?.success) {
        setBanner({
          type: 'success',
          text: `${res.reused ? 'Reused existing template &' : 'Generated via Anthropic &'} built ${(res.section_sheets || []).length} blank section grid sheet(s).`
        });
        await loadExamResults(selectedExamId);
        await loadBase();
      }
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Grid sheet generation failed' });
    } finally {
      setBusyAction('');
    }
  };

  const handleUploadFilledGrid = async (e) => {
    e.preventDefault();
    if (!gridImageFile || !selectedExamId) return;
    setBusyAction('upload-grid');
    setBanner({ type: '', text: '' });
    try {
      const fd = new FormData();
      fd.append('file', gridImageFile);
      const firstGridId = examResults?.section_grids?.[0]?.id || '';
      if (firstGridId) fd.append('grid_id', firstGridId);
      const res = await uploadFilledWorkflowGridApi(selectedExamId, fd);
      if (res?.success) {
        setBanner({
          type: res.needs_human_correction ? 'error' : 'success',
          text: `Extracted marks for ${res.students_processed} student(s) (Readability: ${Math.round(res.understandability_pct || 0)}%).${res.needs_human_correction ? ' Below 70% readability — human correction flagged!' : ' Student Concept Feedback ready!'}`
        });
        setGridImageFile(null);
        await loadExamResults(selectedExamId);
      }
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Filled grid extraction failed' });
    } finally {
      setBusyAction('');
    }
  };

  const handleEvaluateAnswerSheets = async (e) => {
    e.preventDefault();
    if (!answerFiles.length || !selectedExamId) return;
    setBusyAction('eval-sheets');
    setBanner({ type: '', text: '' });
    try {
      const fd = new FormData();
      answerFiles.forEach((f) => fd.append('files', f));
      const res = await evaluateWorkflowAnswerSheetsApi(selectedExamId, fd);
      if (res?.success) {
        setBanner({ type: 'success', text: `Evaluated ${(res.evaluated || []).length} handwritten answer sheet(s), generated feedback & filled section grids.` });
        setAnswerFiles([]);
        await loadExamResults(selectedExamId);
      }
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Handwritten answer evaluation failed' });
    } finally {
      setBusyAction('');
    }
  };

  const handleSaveHumanCorrection = async (e) => {
    e.preventDefault();
    if (!humanEditEval) return;
    setBusyAction('human-fix');
    try {
      await humanCorrectWorkflowEvalApi(humanEditEval.id, {
        total_actual_marks: Number(humanMarksInput) || 0,
        question_grading: Array.isArray(humanEditEval.question_grading) ? humanEditEval.question_grading : [],
        reason: humanReasonInput
      });
      setHumanEditEval(null);
      setBanner({ type: 'success', text: 'Human correction saved & filled section grid updated.' });
      await loadExamResults(selectedExamId);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed saving human correction' });
    } finally {
      setBusyAction('');
    }
  };

  const cat = activeExam?.workflow_category || 'PAPER_AND_GRID';
  const showsPaperGen = cat === 'PAPER_ONLY' || cat === 'PAPER_AND_GRID' || cat === 'FULL_EVALUATION';
  const showsPaperUpload = cat === 'UPLOADED_PAPER_AND_GRID';
  const showsGrids = cat !== 'PAPER_ONLY';
  const showsGridOCRUpload = cat === 'PAPER_AND_GRID' || cat === 'UPLOADED_PAPER_AND_GRID';
  const showsHandwrittenEval = cat === 'FULL_EVALUATION';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Top Action & Exam Selector Header */}
      <div style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', background: 'linear-gradient(135deg, #ffffff 0%, #eef2ff 100%)' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
            Question Paper, Section Grid &amp; AI Evaluation Hub
          </h2>
          <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#475569' }}>
            Choose Category 1 (Paper Only), Category 2 (Paper/Upload + Section Grid + Feedback), or Category 3 (Full Paper + Handwritten AI Evaluation + Feedback).
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            style={{ ...inputStyle, width: 'auto', minWidth: '220px', fontWeight: 700 }}
          >
            <option value="">-- Select Examination --</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.examination_name} ({ex.class_name} · {ex.subject_name})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setCreateOpen((v) => !v)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 15px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', color: '#ffffff', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
          >
            <Plus size={14} /> New Examination
          </button>
          <button
            type="button"
            onClick={() => { loadBase(); if (selectedExamId) loadExamResults(selectedExamId); }}
            style={{ padding: '9px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#ffffff', cursor: 'pointer' }}
            title="Refresh"
          >
            <RefreshCw size={15} className={loading ? 'spin-loader' : ''} />
          </button>
        </div>
      </div>

      {banner.text && (
        <div style={{ padding: '12px 14px', borderRadius: '12px', background: banner.type === 'error' ? '#fef2f2' : '#ecfdf5', border: `1px solid ${banner.type === 'error' ? '#fecaca' : '#a7f3d0'}`, color: banner.type === 'error' ? '#991b1b' : '#065f46', fontWeight: 700, fontSize: '0.84rem' }}>
          {banner.text}
        </div>
      )}

      {/* NEW EXAMINATION FORM */}
      {createOpen && (
        <form onSubmit={handleCreateExam} style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '12px', borderColor: '#c7d2fe' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Step 1: Configure New Examination &amp; Workflow Category</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '8px' }}>
            {WORKFLOW_CATEGORIES.map((cItem) => {
              const sel = examForm.workflowCategory === cItem.id;
              return (
                <button
                  key={cItem.id}
                  type="button"
                  onClick={() => setExamForm({ ...examForm, workflowCategory: cItem.id })}
                  style={{
                    textAlign: 'left',
                    padding: '11px',
                    borderRadius: '12px',
                    border: `2px solid ${sel ? '#4f46e5' : '#e2e8f0'}`,
                    background: sel ? '#eef2ff' : '#f8fafc',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.82rem', color: sel ? '#4338ca' : '#0f172a' }}>{cItem.title}</div>
                  <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '3px' }}>{cItem.desc}</div>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 175px), 1fr))', gap: '10px' }}>
            <div>
              <label style={labelStyle}>Examination Name *</label>
              <input style={inputStyle} value={examForm.examinationName} onChange={(e) => setExamForm({ ...examForm, examinationName: e.target.value })} placeholder="e.g. Term-I Science Exam" required />
            </div>
            <div>
              <label style={labelStyle}>Class *</label>
              <input style={inputStyle} value={examForm.className} onChange={(e) => setExamForm({ ...examForm, className: e.target.value })} required />
            </div>
            <div>
              <label style={labelStyle}>Section (optional = All)</label>
              <input style={inputStyle} value={examForm.sectionName} onChange={(e) => setExamForm({ ...examForm, sectionName: e.target.value })} placeholder="e.g. A" />
            </div>
            <div>
              <label style={labelStyle}>Subject *</label>
              <input style={inputStyle} value={examForm.subjectName} onChange={(e) => setExamForm({ ...examForm, subjectName: e.target.value })} required />
            </div>
            <div>
              <label style={labelStyle}>Exam Date</label>
              <input type="date" style={inputStyle} value={examForm.examinationDate} onChange={(e) => setExamForm({ ...examForm, examinationDate: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Full-Mark Match Threshold (%)</label>
              <input type="number" min={30} max={100} style={inputStyle} value={examForm.fullMarkMatchThresholdPct} onChange={(e) => setExamForm({ ...examForm, fullMarkMatchThresholdPct: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Min Readability Threshold (%)</label>
              <input type="number" min={40} max={95} style={inputStyle} value={examForm.minReadabilityThresholdPct} onChange={(e) => setExamForm({ ...examForm, minReadabilityThresholdPct: e.target.value })} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" onClick={() => setCreateOpen(false)} style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={busyAction === 'creating'} style={{ padding: '8px 18px', borderRadius: '9px', border: 'none', background: '#4f46e5', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}>
              {busyAction === 'creating' ? 'Creating...' : 'Create Exam'}
            </button>
          </div>
        </form>
      )}

      {!activeExam ? (
        <div style={{ ...cardStyle, textAlign: 'center', padding: '32px', color: '#64748b' }}>
          Click <strong>+ New Examination</strong> to start Question Paper Generation, Section Grid Sheets, or Handwritten AI Evaluation.
        </div>
      ) : (
        <>
          {/* EXAM TELEMETRY & STATUS SUMMARY */}
          <div style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
            <div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ padding: '3px 9px', borderRadius: '999px', background: '#eef2ff', color: '#4338ca', fontWeight: 800, fontSize: '0.73rem' }}>{activeExam.workflow_category}</span>
                <span style={{ padding: '3px 9px', borderRadius: '999px', background: '#ecfdf5', color: '#047857', fontWeight: 800, fontSize: '0.73rem' }}>{activeExam.status}</span>
                <span style={{ fontSize: '0.8rem', color: '#475569' }}>
                  Full Mark Rule: <strong>&ge;{activeExam.full_mark_match_threshold_pct}%</strong> · Human Review: <strong>&lt;{activeExam.min_readability_threshold_pct}%</strong>
                </span>
              </div>
              <div style={{ fontWeight: 800, fontSize: '1.04rem', marginTop: '4px' }}>
                {activeExam.examination_name} — {activeExam.class_name} · {activeExam.subject_name} ({activeExam.maximum_marks || 0} Marks)
              </div>
            </div>
            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '0.78rem', color: '#334155', background: '#f8fafc', padding: '8px 12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <span><Cpu size={13} style={{ verticalAlign: 'middle' }} /> Exam AI Tokens: <strong>{examResults?.examination?.telemetry?.total_tokens || 0}</strong> (Thinking: <strong>{examResults?.examination?.telemetry?.thinking_tokens || 0}</strong>)</span>
              <span><Clock size={13} style={{ verticalAlign: 'middle' }} /> AI Time: <strong>{(((examResults?.examination?.telemetry?.duration_ms) || 0) / 1000).toFixed(2)}s</strong></span>
            </div>
          </div>

          {/* STEP A1: PAPER GENERATION FROM ADMIN QUESTION BANK (CATEGORIES 1, 2i, 3) */}
          {showsPaperGen && (
            <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Step 1: Generate Non-Duplicate Question Paper &amp; Answer Key Bank</h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                    Select topics &amp; priority (P4=Easy .. P1=Extremely Difficult) per Roman section. Prioritizes Board PYQs → Book-Back → AI Twisted.
                  </p>
                </div>
                {activeExam.generated_paper_id && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button type="button" onClick={() => downloadWorkflowBlobApi(examResults?.paper?.paper_pdf_url, `${activeExam.examination_name}_Paper.pdf`)} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', gap: '5px', alignItems: 'center' }}>
                      <Download size={13} /> Question Paper PDF
                    </button>
                    <button type="button" onClick={() => downloadWorkflowBlobApi(examResults?.paper?.key_pdf_url, `${activeExam.examination_name}_AnswerKey.pdf`)} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #a7f3d0', background: '#ecfdf5', color: '#047857', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', gap: '5px', alignItems: 'center' }}>
                      <Download size={13} /> Answer Key Bank PDF
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label style={labelStyle}>Available Admin Topics ({availableTopicsForExam.length} found — leave unchecked to include all)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {availableTopicsForExam.length === 0 ? (
                    <span style={{ fontSize: '0.78rem', color: '#b45309' }}>Ask Technik Admin to generate questions for {activeExam.class_name} · {activeExam.subject_name} first.</span>
                  ) : availableTopicsForExam.map((tp) => {
                    const checked = selectedTopics.includes(tp);
                    return (
                      <button
                        key={tp}
                        type="button"
                        onClick={() => setSelectedTopics((prev) => checked ? prev.filter((x) => x !== tp) : [...prev, tp])}
                        style={{ padding: '4px 10px', borderRadius: '999px', border: `1px solid ${checked ? '#4f46e5' : '#cbd5e1'}`, background: checked ? '#eef2ff' : '#f8fafc', color: checked ? '#4338ca' : '#334155', fontSize: '0.76rem', fontWeight: 600, cursor: 'pointer' }}
                      >
                        {checked ? '✓ ' : ''}{tp}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div>
                  <label style={labelStyle}>Overall Default Difficulty</label>
                  <select style={{ ...inputStyle, width: '210px' }} value={overallPriority} onChange={(e) => setOverallPriority(e.target.value)}>
                    <option value="ALL">Mix / Use Per-Section Below</option>
                    <option value="P4">P4 — Easy</option>
                    <option value="P3">P3 — Medium</option>
                    <option value="P2">P2 — Hard</option>
                    <option value="P1">P1 — Extremely Difficult</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setSectionsBlueprint((prev) => [...prev, { section_no: `R${prev.length + 1}`, section_title: 'New Section', roman_section_type: 'GIVE_REASON', question_count: 2, marks_per_question: 2, priority_code: 'P3' }])}
                  style={{ marginTop: '18px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
                >
                  + Add Roman Section
                </button>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '6px' }}>Roman</th>
                      <th style={{ padding: '6px' }}>Section Title</th>
                      <th style={{ padding: '6px' }}>Question Type</th>
                      <th style={{ padding: '6px' }}>Count</th>
                      <th style={{ padding: '6px' }}>Marks / Q</th>
                      <th style={{ padding: '6px' }}>Priority</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sectionsBlueprint.map((sec, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '5px' }}><input style={inputStyle} value={sec.section_no} onChange={(e) => { const n = [...sectionsBlueprint]; n[i].section_no = e.target.value; setSectionsBlueprint(n); }} /></td>
                        <td style={{ padding: '5px' }}><input style={inputStyle} value={sec.section_title} onChange={(e) => { const n = [...sectionsBlueprint]; n[i].section_title = e.target.value; setSectionsBlueprint(n); }} /></td>
                        <td style={{ padding: '5px' }}>
                          <select style={inputStyle} value={sec.roman_section_type} onChange={(e) => { const n = [...sectionsBlueprint]; n[i].roman_section_type = e.target.value; setSectionsBlueprint(n); }}>
                            {romanSectionOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                          </select>
                        </td>
                        <td style={{ padding: '5px', width: '80px' }}><input type="number" min={1} max={30} style={inputStyle} value={sec.question_count} onChange={(e) => { const n = [...sectionsBlueprint]; n[i].question_count = e.target.value; setSectionsBlueprint(n); }} /></td>
                        <td style={{ padding: '5px', width: '80px' }}><input type="number" min={1} max={20} style={inputStyle} value={sec.marks_per_question} onChange={(e) => { const n = [...sectionsBlueprint]; n[i].marks_per_question = e.target.value; setSectionsBlueprint(n); }} /></td>
                        <td style={{ padding: '5px' }}>
                          <select style={inputStyle} value={sec.priority_code} onChange={(e) => { const n = [...sectionsBlueprint]; n[i].priority_code = e.target.value; setSectionsBlueprint(n); }}>
                            <option value="P4">P4 (Easy)</option>
                            <option value="P3">P3 (Medium)</option>
                            <option value="P2">P2 (Hard)</option>
                            <option value="P1">P1 (Extreme)</option>
                            <option value="ALL">Any</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button type="button" onClick={handleGeneratePaper} disabled={busyAction === 'paper'} style={{ alignSelf: 'flex-start', padding: '10px 18px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #4f46e5, #0ea5e9)', color: '#ffffff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                {busyAction === 'paper' ? <Loader2 size={15} className="spin-loader" /> : <FileText size={15} />}
                {busyAction === 'paper' ? 'Mapping Non-Duplicate Questions...' : 'Generate Question Paper & Answer Key'}
              </button>
            </div>
          )}

          {/* STEP A2: CATEGORY 2(ii) — SCHOOL UPLOADS EXISTING QUESTION PAPER */}
          {showsPaperUpload && (
            <form onSubmit={handleUploadOwnPaper} style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Step 1 (Category 2ii): Upload Your Question Paper</h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                Anthropic AI extracts your Roman sections, questions, marks, and syllabus topics automatically so blank Class+Section Grid Sheets can be generated.
              </p>
              <input type="file" accept=".pdf,.docx,.png,.jpg,.jpeg" onChange={(e) => setPaperFile(e.target.files?.[0] || null)} required />
              <button type="submit" disabled={!paperFile || busyAction === 'upload-paper'} style={{ alignSelf: 'flex-start', padding: '9px 16px', borderRadius: '10px', border: 'none', background: '#4f46e5', color: '#ffffff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                {busyAction === 'upload-paper' ? <Loader2 size={14} className="spin-loader" /> : <Upload size={14} />}
                {busyAction === 'upload-paper' ? 'Parsing with Anthropic...' : 'Upload & Parse Question Paper'}
              </button>
            </form>
          )}

          {/* STEP B: SECTION GRID SHEETS (CREATE NEW OR REUSE EXISTING TEMPLATE) */}
          {showsGrids && (
            <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Step 2: Class &amp; Section Blank Grid Sheets (Marks Entry Sheet)</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '10px', alignItems: 'end' }}>
                <div>
                  <label style={labelStyle}>Grid Sheet Mode</label>
                  <select style={inputStyle} value={gridMode} onChange={(e) => setGridMode(e.target.value)}>
                    <option value="CREATE_NEW">Create New Grid Sheet (Anthropic AI + Renderer)</option>
                    <option value="REUSE_EXISTING">Reuse Existing Grid Sheet Template (Swap Exam &amp; Students)</option>
                  </select>
                </div>
                {gridMode === 'REUSE_EXISTING' && (
                  <div>
                    <label style={labelStyle}>Select Saved Grid Sheet Template</label>
                    <select style={inputStyle} value={templateGridId} onChange={(e) => setTemplateGridId(e.target.value)}>
                      <option value="">-- Choose Existing Grid --</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.examination_name} ({t.class_name} Sec {t.section_name})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label style={labelStyle}>Examiner Name (optional)</label>
                  <input style={inputStyle} value={examinerName} onChange={(e) => setExaminerName(e.target.value)} placeholder="e.g. Mrs. Kavitha R." />
                </div>
                <button type="button" onClick={handleGenerateGrids} disabled={busyAction === 'grids'} style={{ padding: '9px 16px', borderRadius: '10px', border: 'none', background: '#0d9488', color: '#ffffff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', justifyContent: 'center', gap: '6px', alignItems: 'center' }}>
                  {busyAction === 'grids' ? <Loader2 size={14} className="spin-loader" /> : <Layers size={14} />}
                  {busyAction === 'grids' ? 'Building Section Grids...' : 'Build Section Grid Sheets'}
                </button>
              </div>

              {(examResults?.section_grids || []).length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  {examResults.section_grids.map((g) => (
                    <div key={g.id} style={{ padding: '11px 14px', borderRadius: '12px', border: '1px solid #cbd5e1', background: '#f8fafc', minWidth: '250px' }}>
                      <div style={{ fontWeight: 800, fontSize: '0.86rem' }}>
                        {g.class_name} — Sec {g.section_name} ({g.student_count} Students)
                      </div>
                      <div style={{ fontSize: '0.73rem', color: '#64748b', marginBottom: '8px' }}>
                        {g.reused ? 'Reused Template' : 'Anthropic Layout'} · Status: {g.status}
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button type="button" onClick={() => downloadWorkflowBlobApi(g.blank_pdf_url, `Grid_${g.class_name}_Sec_${g.section_name}_Blank.pdf`)} style={{ padding: '5px 9px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#ffffff', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>Blank PDF</button>
                        <button type="button" onClick={() => downloadWorkflowBlobApi(g.blank_png_url, `Grid_${g.class_name}_Sec_${g.section_name}_Blank.png`)} style={{ padding: '5px 9px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#ffffff', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>Blank PNG</button>
                        {g.has_filled && (
                          <>
                            <button type="button" onClick={() => downloadWorkflowBlobApi(g.filled_pdf_url, `Grid_${g.class_name}_Sec_${g.section_name}_Filled.pdf`)} style={{ padding: '5px 9px', borderRadius: '7px', border: '1px solid #a7f3d0', background: '#ecfdf5', color: '#047857', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>Filled PDF</button>
                            <button type="button" onClick={() => downloadWorkflowBlobApi(g.filled_png_url, `Grid_${g.class_name}_Sec_${g.section_name}_Filled.png`)} style={{ padding: '5px 9px', borderRadius: '7px', border: '1px solid #a7f3d0', background: '#ecfdf5', color: '#047857', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>Filled PNG</button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP C1: CATEGORY 2(i) & 2(ii) — UPLOAD FILLED GRID SHEET IMAGE */}
          {showsGridOCRUpload && (
            <form onSubmit={handleUploadFilledGrid} style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Step 3 (Category 2): Upload Completed Section Grid Sheet Image / PDF</h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                Stored on server disk (never as DB binary) with uploader audit logs. Anthropic OCR extracts student marks and generates per-question Concept Feedback.
              </p>
              <input type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={(e) => setGridImageFile(e.target.files?.[0] || null)} required />
              <button type="submit" disabled={!gridImageFile || busyAction === 'upload-grid'} style={{ alignSelf: 'flex-start', padding: '9px 16px', borderRadius: '10px', border: 'none', background: '#0284c7', color: '#ffffff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                {busyAction === 'upload-grid' ? <Loader2 size={14} className="spin-loader" /> : <Sparkles size={14} />}
                {busyAction === 'upload-grid' ? 'Extracting Marks & Generating Concept Feedback...' : 'Upload Grid Marks & Generate Feedback'}
              </button>
            </form>
          )}

          {/* STEP C2: CATEGORY 3 — UPLOAD HANDWRITTEN ANSWER SHEETS FOR ANTHROPIC EVALUATION */}
          {showsHandwrittenEval && (
            <form onSubmit={handleEvaluateAnswerSheets} style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Step 3 (Category 3): Upload Handwritten Student Answer Sheets (Disk Storage + AI Eval)</h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                Files are stored directly on server disk with upload metadata &amp; audit logs. Anthropic evaluates vs Answer Key Bank (&ge;{activeExam.full_mark_match_threshold_pct}% = full marks; &lt;{activeExam.min_readability_threshold_pct}% legibility = Human Correction Queue) and builds filled section grids + concept feedback.
              </p>
              <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => setAnswerFiles(Array.from(e.target.files || []))} required />
              <button type="submit" disabled={answerFiles.length === 0 || busyAction === 'eval-sheets'} style={{ alignSelf: 'flex-start', padding: '10px 18px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #4f46e5, #0d9488)', color: '#ffffff', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', gap: '7px', alignItems: 'center' }}>
                {busyAction === 'eval-sheets' ? <Loader2 size={15} className="spin-loader" /> : <Sparkles size={15} />}
                {busyAction === 'eval-sheets' ? 'Evaluating Sheets with Anthropic Extended Thinking...' : `Evaluate ${answerFiles.length || ''} Handwritten Sheet(s)`}
              </button>
            </form>
          )}

          {/* STEP D: EVALUATIONS, CONCEPT FEEDBACK & PER-STUDENT TELEMETRY */}
          {(examResults?.evaluations || []).length > 0 && (
            <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>
                Student Results, Concept Feedback &amp; Per-Student AI Token / Time Usage ({examResults.evaluations.length})
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                      <th style={{ padding: '8px' }}>Student</th>
                      <th style={{ padding: '8px' }}>Score</th>
                      <th style={{ padding: '8px' }}>Readability</th>
                      <th style={{ padding: '8px' }}>AI Tokens (Eval / Feedback / Total)</th>
                      <th style={{ padding: '8px' }}>Time Taken</th>
                      <th style={{ padding: '8px' }}>Status &amp; Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {examResults.evaluations.map((ev) => {
                      const open = expandedStudentId === ev.id;
                      const tel = ev.telemetry || {};
                      const fbList = ev.concept_feedback?.question_feedback || [];
                      return (
                        <React.Fragment key={ev.id}>
                          <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '8px' }}>
                              <strong>{ev.student_name}</strong>
                              <div style={{ fontSize: '0.73rem', color: '#64748b' }}>Roll: {ev.roll_no || '-'} · Sec {ev.section_name || '-'}</div>
                            </td>
                            <td style={{ padding: '8px', fontWeight: 800 }}>
                              {ev.total_actual_marks} / {ev.total_allocated_marks} ({Number(ev.percentage || 0).toFixed(1)}%)
                              {ev.full_mark_threshold_applied && <div style={{ fontSize: '0.7rem', color: '#047857' }}>✓ Threshold full mark applied</div>}
                            </td>
                            <td style={{ padding: '8px' }}>{Number(ev.understandability_pct || 0).toFixed(0)}%</td>
                            <td style={{ padding: '8px', fontSize: '0.75rem' }}>
                              Eval: {(tel.eval_input_tokens || 0) + (tel.eval_output_tokens || 0)} · FB: {(tel.feedback_input_tokens || 0) + (tel.feedback_output_tokens || 0)}
                              <div><strong>Total: {tel.total_student_tokens || 0}</strong> (Think: {(tel.eval_thinking_tokens || 0) + (tel.feedback_thinking_tokens || 0)})</div>
                            </td>
                            <td style={{ padding: '8px', fontWeight: 700 }}>{((tel.total_student_ms || 0) / 1000).toFixed(2)}s</td>
                            <td style={{ padding: '8px', display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                              <span style={{
                                padding: '3px 8px',
                                borderRadius: '999px',
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                background: ev.needs_human_correction ? '#fef2f2' : '#ecfdf5',
                                color: ev.needs_human_correction ? '#b91c1c' : '#047857'
                              }}>
                                {ev.status}
                              </span>
                              <button type="button" onClick={() => setExpandedStudentId(open ? '' : ev.id)} style={{ padding: '4px 9px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#ffffff', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <Eye size={12} /> {open ? 'Hide' : 'Feedback'}
                              </button>
                              {ev.needs_human_correction && (
                                <button type="button" onClick={() => { setHumanEditEval(ev); setHumanMarksInput(String(ev.total_actual_marks || 0)); }} style={{ padding: '4px 9px', borderRadius: '7px', border: '1px solid #fde68a', background: '#fffbeb', color: '#b45309', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <Edit3 size={12} /> Human Fix
                                </button>
                              )}
                            </td>
                          </tr>
                          {open && (
                            <tr>
                              <td colSpan={6} style={{ padding: '12px', background: '#f8fafc' }}>
                                <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: '6px' }}>
                                  Concept Improvement Feedback — {ev.concept_feedback?.overall_summary || 'Focus areas for reduced-mark questions'}
                                </div>
                                {fbList.length === 0 ? (
                                  <div style={{ fontSize: '0.78rem', color: '#047857' }}>No reduced-mark questions! Full marks achieved.</div>
                                ) : (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    {fbList.map((item, idx) => (
                                      <div key={idx} style={{ padding: '10px', borderRadius: '10px', background: '#ffffff', border: '1px solid #e2e8f0' }}>
                                        <div style={{ fontWeight: 800, fontSize: '0.8rem', color: '#4338ca' }}>
                                          {item.question_number} · Topic: {item.topic_name} ({item.concept_name}) — {item.obtained_marks}/{item.allocated_marks} Marks
                                        </div>
                                        <div style={{ fontSize: '0.77rem', color: '#475569', marginTop: '3px' }}>
                                          <strong>Student Answer / Mark:</strong> {item.student_answer_or_mark}
                                        </div>
                                        <div style={{ fontSize: '0.78rem', color: '#0f172a', marginTop: '4px' }}>
                                          <strong>What to Focus On:</strong> {item.what_to_focus_on}
                                        </div>
                                        <div style={{ fontSize: '0.78rem', color: '#0f172a', marginTop: '2px' }}>
                                          <strong>How to Understand Concept:</strong> {item.how_to_understand_concept}
                                        </div>
                                        <div style={{ fontSize: '0.76rem', color: '#047857', marginTop: '2px' }}>
                                          <strong>Practice Next:</strong> {item.practice_next_step}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ANSWER SHEET / GRID UPLOAD AUDIT LOGS */}
          {(examResults?.upload_logs || []).length > 0 && (
            <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800 }}>
                Uploaded Answer Sheets &amp; Grid Files Audit Log ({examResults.upload_logs.length})
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                      <th style={{ padding: '7px' }}>File Name &amp; Type</th>
                      <th style={{ padding: '7px' }}>Uploaded By</th>
                      <th style={{ padding: '7px' }}>Uploaded At</th>
                      <th style={{ padding: '7px' }}>Understandability &amp; Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {examResults.upload_logs.map((u) => (
                      <tr key={u.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '7px' }}><strong>{u.file_name}</strong> ({Math.max(1, Math.round((u.file_size_bytes || 0) / 1024))} KB) · <span style={{ color: '#4338ca' }}>{u.upload_type}</span></td>
                        <td style={{ padding: '7px' }}>{u.uploaded_by_name} ({u.uploaded_by_email}) · {u.uploaded_by_role}</td>
                        <td style={{ padding: '7px' }}>{u.created_at ? new Date(u.created_at).toLocaleString() : '-'}</td>
                        <td style={{ padding: '7px' }}>{Number(u.understandability_pct || 0).toFixed(0)}% · <strong>{u.status}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* HUMAN CORRECTION MODAL (<70% READABILITY QUEUE) */}
      {humanEditEval && (
        <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <form onSubmit={handleSaveHumanCorrection} style={{ ...cardStyle, width: '100%', maxWidth: '460px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
              Human Correction Needed (&lt;70% Readability) — {humanEditEval.student_name}
            </h3>
            <div>
              <label style={labelStyle}>Verified Total Actual Marks (out of {humanEditEval.total_allocated_marks})</label>
              <input type="number" step="0.5" min={0} max={humanEditEval.total_allocated_marks} style={inputStyle} value={humanMarksInput} onChange={(e) => setHumanMarksInput(e.target.value)} required />
            </div>
            <div>
              <label style={labelStyle}>Verification Remarks</label>
              <input style={inputStyle} value={humanReasonInput} onChange={(e) => setHumanReasonInput(e.target.value)} required />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setHumanEditEval(null)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
              <button type="submit" disabled={busyAction === 'human-fix'} style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#059669', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}>
                {busyAction === 'human-fix' ? 'Saving...' : 'Save Human Verification'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
