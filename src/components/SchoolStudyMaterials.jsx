import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { BookOpen, Search, Eye, Lock, FileText, Loader2, RefreshCw } from 'lucide-react';
import { getSchoolStudyMaterialsApi } from '../services/api';

/**
 * ============================================================================
 * Function      : loadSecurePdfReader
 * Module / Part : SchoolStudyMaterials / Dynamic Chunk Loader
 * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx)
 * Description   : Dynamically imports SecurePdfViewer so pdf.js and secure reader components are code-split and loaded only when a school opens or prefetches a material.
 * Parameters    : None
 * Returns       : Promise<typeof import('./SecurePdfViewer')> — dynamic ES module promise for SecurePdfViewer
 * Conditions    :
 *   - Condition 1: Passed to React.lazy() to render SecurePdfViewer within a Suspense boundary.
 *   - Condition 2: Called by prefetchSecurePdfReader() on hover, focus, or click before opening the viewer.
 *   - Condition 3: Relies on bundler code-splitting to resolve './SecurePdfViewer'.
 * Side Effects  : Triggers network/module fetch for the SecurePdfViewer bundle chunk on first invocation.
 * ============================================================================
 */
const loadSecurePdfReader = () => import('./SecurePdfViewer');
const SecurePdfViewer = lazy(loadSecurePdfReader);

/**
 * ============================================================================
 * Function      : prefetchSecurePdfReader
 * Module / Part : SchoolStudyMaterials / Chunk Prefetch Helper
 * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx)
 * Description   : Preloads the lazy SecurePdfViewer module chunk on button hover, focus, or click while swallowing prefetch errors cleanly.
 * Parameters    : None
 * Returns       : void
 * Conditions    :
 *   - Condition 1: Invokes loadSecurePdfReader() to warm the module cache ahead of modal mount.
 *   - Condition 2: Attaches .catch(() => {}) so failed prefetches never trigger unhandled promise rejections.
 *   - Condition 3: Idempotent across repeated hover/focus events via ES dynamic import caching.
 * Side Effects  : Initiates asynchronous module chunk prefetch via loadSecurePdfReader().
 * ============================================================================
 */
function prefetchSecurePdfReader() {
  loadSecurePdfReader().catch(() => {});
}

/**
 * ============================================================================
 * Function      : SchoolStudyMaterials
 * Module / Part : SchoolStudyMaterials / School Portal Study Materials Library Component
 * Used In Pages : /schools (Schools.jsx)
 * Description   : Displays published class- and subject-wise curriculum PDFs in the School Portal with class, subject, and search filters, and opens selected documents in the watermarked, read-only SecurePdfViewer.
 * Parameters    : { schoolProfile } — authenticated school profile object containing schoolCode, email, and schoolName for watermark labeling
 * Returns       : JSX.Element — library banner, filter controls, material cards grid, empty/loading/error states, and lazy SecurePdfViewer modal
 * Conditions    :
 *   - Condition 1: Builds viewerLabel from non-empty schoolCode, email, and schoolName fields, falling back to 'Authorized School'.
 *   - Condition 2: Renders loading spinner, empty-library message, or error banner depending on loading, materials.length, and error states.
 *   - Condition 3: Mounts lazy SecurePdfViewer with forAdmin={false} when activeMaterial is set and clears it via onClose.
 * Side Effects  : Fetches school study materials on mount and filter changes; requests document fullscreen when opening a protected PDF.
 * ============================================================================
 */
export default function SchoolStudyMaterials({ schoolProfile }) {
  const [materials, setMaterials] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedClass, setSelectedClass] = useState('All');
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeMaterial, setActiveMaterial] = useState(null);

  /**
   * ============================================================================
   * Function      : loadMaterials
   * Module / Part : SchoolStudyMaterials / Materials Fetch Callback
   * Used In Pages : /schools (Schools.jsx -> SchoolStudyMaterials.jsx)
   * Description   : Fetches published study materials and available class/subject filter options from the school study materials API based on current filters and search input.
   * Parameters    : None (reads selectedClass, selectedSubject, and searchQuery via useCallback dependencies)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sets loading to true and clears previous error before calling getSchoolStudyMaterialsApi with trimmed searchQuery.
   *   - Condition 2: Updates materials (defaulting to []) when res?.success is truthy, and updates classes/subjects only when non-empty arrays are returned.
   *   - Condition 3: Stores err.message in error state on failure and always resets loading to false in finally.
   * Side Effects  : Calls getSchoolStudyMaterialsApi and updates loading, error, materials, classes, and subjects states.
   * ============================================================================
   */
  const loadMaterials = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getSchoolStudyMaterialsApi({
        className: selectedClass,
        subjectName: selectedSubject,
        search: searchQuery.trim()
      });
      if (res?.success) {
        setMaterials(res.materials || []);
        if (res.classes?.length) setClasses(res.classes);
        if (res.subjects?.length) setSubjects(res.subjects);
      }
    } catch (err) {
      setError(err.message || 'Failed to load study materials');
    } finally {
      setLoading(false);
    }
  }, [selectedClass, selectedSubject, searchQuery]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  const viewerLabel = [
    schoolProfile?.schoolCode,
    schoolProfile?.email,
    schoolProfile?.schoolName
  ]
    .filter(Boolean)
    .join(' • ') || 'Authorized School';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', color: '#e2e8f0' }}>
      {/* Banner Header */}
      <div
        style={{
          background: 'rgba(10, 25, 47, 0.85)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          borderRadius: '16px',
          padding: '22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <BookOpen size={20} color="#38bdf8" />
            <h2 style={{ margin: 0, fontSize: '1.3rem', color: '#f8fafc' }}>
              Technik Study Materials Library (Class & Subject Wise)
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', color: '#94a3b8' }}>
            Read-only curriculum PDFs published by Technik Admins. Opened inside a protected, <strong style={{ color: '#fda4af' }}>TECHNIK</strong>-watermarked canvas viewer.
          </p>
        </div>

        <button
          type="button"
          onClick={loadMaterials}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '9px 15px',
            borderRadius: '10px',
            border: '1px solid rgba(148,163,184,0.35)',
            background: 'rgba(15,23,42,0.8)',
            color: '#f8fafc',
            cursor: 'pointer',
            fontSize: '0.85rem'
          }}
        >
          <RefreshCw size={15} /> Refresh Library
        </button>
      </div>

      {/* Filters */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '12px',
          background: 'rgba(10, 25, 47, 0.75)',
          border: '1px solid rgba(148, 163, 184, 0.18)',
          borderRadius: '14px',
          padding: '16px'
        }}
      >
        <div>
          <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '6px' }}>Class</label>
          <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} style={selectStyle}>
            <option value="All">All Classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '6px' }}>Subject</label>
          <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)} style={selectStyle}>
            <option value="All">All Subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '6px' }}>Search Topic / Title</label>
          <div style={{ position: 'relative' }}>
            <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 10, top: 11 }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search material title..."
              style={{ ...selectStyle, paddingLeft: '32px' }}
            />
          </div>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: '10px', background: 'rgba(239,68,68,0.16)', border: '1px solid #ef4444', color: '#fecaca' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '48px', textAlign: 'center', color: '#94a3b8' }}>
          <Loader2 size={28} className="animate-spin" style={{ margin: '0 auto 10px' }} />
          Loading class & subject materials...
        </div>
      ) : materials.length === 0 ? (
        <div style={{ padding: '48px', textAlign: 'center', background: 'rgba(10, 25, 47, 0.7)', borderRadius: '14px', color: '#94a3b8' }}>
          No published study materials found for the selected class/subject filter.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
          {materials.map((mat) => (
            <div
              key={mat.id}
              style={{
                background: 'rgba(15, 23, 42, 0.85)',
                border: '1px solid rgba(56, 189, 248, 0.22)',
                borderRadius: '14px',
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: 'rgba(14,165,233,0.18)', color: '#38bdf8' }}>
                      {mat.class_name} • {mat.subject_name}
                    </span>
                    <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '0.7rem', fontWeight: 700, background: 'rgba(99,102,241,0.22)', color: '#c7d2fe' }}>
                      {mat.version || 'v1.0'}
                    </span>
                  </div>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', color: '#fda4af' }}>
                    <Lock size={12} /> Read-Only
                  </span>
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: '#f8fafc' }}>{mat.title}</h3>
                {mat.description && (
                  <p style={{ margin: '0 0 10px', fontSize: '0.84rem', color: '#94a3b8', lineHeight: 1.45 }}>
                    {mat.description}
                  </p>
                )}
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: '#64748b', marginBottom: '12px' }}>
                  <FileText size={13} /> {Math.max(1, Math.round((mat.file_size_bytes || 0) / 1024))} KB PDF
                </div>
                <button
                  type="button"
                  onMouseEnter={prefetchSecurePdfReader}
                  onFocus={prefetchSecurePdfReader}
                  onClick={() => {
                    prefetchSecurePdfReader();
                    if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
                      document.documentElement.requestFullscreen().catch(() => {});
                    }
                    setActiveMaterial(mat);
                  }}
                  style={{
                    width: '100%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #be123c, #e11d48)',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.86rem',
                    cursor: 'pointer'
                  }}
                >
                  <Eye size={16} /> Read Watermarked PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeMaterial && (
        <Suspense
          fallback={
            <div
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 10000,
                background: '#0b1120',
                color: '#f8fafc',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px'
              }}
            >
              <Loader2 size={34} className="animate-spin" color="#6366f1" />
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Preparing Protected PDF Reader...</div>
            </div>
          }
        >
          <SecurePdfViewer
            documentId={activeMaterial.id}
            viewerLabel={viewerLabel}
            title={activeMaterial.title}
            subtitle={[activeMaterial.class_name, activeMaterial.subject_name].filter(Boolean).join(' • ')}
            forAdmin={false}
            onClose={() => setActiveMaterial(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

const selectStyle = {
  width: '100%',
  padding: '9px 12px',
  borderRadius: '8px',
  border: '1px solid rgba(148, 163, 184, 0.3)',
  background: 'rgba(15, 23, 42, 0.9)',
  color: '#f8fafc',
  fontSize: '0.86rem'
};
