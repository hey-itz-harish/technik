import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import { BookOpen, Upload, Trash2, Eye, CheckCircle2, Clock, RefreshCw, ShieldAlert, Loader2, Edit3, X, Save, Lock } from 'lucide-react';
import {
  uploadAdminStudyMaterialApi,
  getAdminStudyMaterialsApi,
  updateAdminStudyMaterialApi,
  deleteAdminStudyMaterialApi,
  getAuthenticatedAdminIdentity
} from '../services/api';

/**
 * ============================================================================
 * Function      : loadSecurePdfReader
 * Module / Part : AdminStudyMaterialsManager / Dynamic Chunk Loader
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
 * Description   : Dynamically imports the SecurePdfViewer component chunk so pdf.js and reader dependencies load on demand rather than inflating the initial admin portal bundle.
 * Parameters    : None
 * Returns       : Promise<typeof import('./SecurePdfViewer')> — dynamic ES module promise for SecurePdfViewer
 * Conditions    :
 *   - Condition 1: Passed directly to React.lazy() for Suspense-wrapped rendering when previewing a PDF.
 *   - Condition 2: Also invoked by prefetchSecurePdfReader() on hover/focus/click to warm the chunk early.
 *   - Condition 3: Relies on bundler code-splitting to resolve './SecurePdfViewer'.
 * Side Effects  : Triggers network/module fetch for the SecurePdfViewer bundle chunk on first call.
 * ============================================================================
 */
const loadSecurePdfReader = () => import('./SecurePdfViewer');
const SecurePdfViewer = lazy(loadSecurePdfReader);

/**
 * ============================================================================
 * Function      : prefetchSecurePdfReader
 * Module / Part : AdminStudyMaterialsManager / Chunk Prefetch Helper
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
 * Description   : Preloads the lazy SecurePdfViewer chunk on button hover, focus, or click and silently ignores transient prefetch errors.
 * Parameters    : None
 * Returns       : void
 * Conditions    :
 *   - Condition 1: Calls loadSecurePdfReader() to warm the browser module cache before modal mount.
 *   - Condition 2: Attaches a .catch(() => {}) handler so failed background prefetches do not cause unhandled rejections.
 *   - Condition 3: Safe to call repeatedly as dynamic import() memoizes resolved module promises.
 * Side Effects  : Initiates asynchronous module chunk prefetch via loadSecurePdfReader().
 * ============================================================================
 */
function prefetchSecurePdfReader() {
  loadSecurePdfReader().catch(() => {});
}

/**
 * ============================================================================
 * Function      : AdminStudyMaterialsManager
 * Module / Part : AdminStudyMaterialsManager / Admin Study Materials CRUD & Preview Component
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Provides Technik administrators with an interface to upload class- and subject-wise protected study material PDFs, filter and inspect view/security-alert counts, toggle PUBLISHED/DRAFT visibility, delete materials, and preview watermarked PDFs inside SecurePdfViewer.
 * Parameters    : { adminEmail = '' } — optional authenticated admin email prop used for watermark labeling
 * Returns       : JSX.Element — upload form card, filterable curriculum materials table, status banner, and lazy SecurePdfViewer modal
 * Conditions    :
 *   - Condition 1: Resolves viewerLabel from adminEmail prop, falling back to getAuthenticatedAdminIdentity() or 'Authorized Admin'.
 *   - Condition 2: Renders feedback banner when msg.text is non-empty using error or success color schemes.
 *   - Condition 3: Mounts lazy SecurePdfViewer inside Suspense when previewMaterial is selected, passing forAdmin={true}.
 * Side Effects  : Fetches, uploads, updates, and archives study materials via backend APIs; triggers document fullscreen request on preview click.
 * ============================================================================
 */
export default function AdminStudyMaterialsManager({ adminEmail = '' }) {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [previewMaterial, setPreviewMaterial] = useState(null);

  const [title, setTitle] = useState('');
  const [className, setClassName] = useState('Class 6');
  const [subjectName, setSubjectName] = useState('Mathematics');
  const [version, setVersion] = useState('v1.0');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('PUBLISHED');
  const [pdfFile, setPdfFile] = useState(null);
  const fileInputRef = useRef(null);

  const [editingMaterial, setEditingMaterial] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editVersion, setEditVersion] = useState('v1.0');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState('PUBLISHED');
  const [editPdfFile, setEditPdfFile] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const editFileInputRef = useRef(null);

  const [filterClass, setFilterClass] = useState('All');
  const [filterSubject, setFilterSubject] = useState('All');

  /**
   * ============================================================================
   * Function      : fetchMaterials
   * Module / Part : AdminStudyMaterialsManager / Materials Fetch Callback
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Queries the admin study materials catalog endpoint using the active class and subject filters and updates component state.
   * Parameters    : None (reads filterClass and filterSubject state via useCallback dependencies)
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sets loading to true before calling getAdminStudyMaterialsApi({ className: filterClass, subjectName: filterSubject }).
   *   - Condition 2: Updates materials array only when res?.success is truthy (defaulting to []).
   *   - Condition 3: Captures thrown errors into msg error banner and always resets loading to false in finally.
   * Side Effects  : Calls getAdminStudyMaterialsApi and updates loading, materials, and msg states.
   * ============================================================================
   */
  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminStudyMaterialsApi({ className: filterClass, subjectName: filterSubject });
      if (res?.success) {
        setMaterials(res.materials || []);
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Failed to load study materials' });
    } finally {
      setLoading(false);
    }
  }, [filterClass, filterSubject]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  /**
   * ============================================================================
   * Function      : handleUpload
   * Module / Part : AdminStudyMaterialsManager / PDF Upload Submit Handler
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Validates required metadata and PDF file selection, builds a multipart FormData payload, uploads the study material to the server, resets the form, and refreshes the materials table.
   * Parameters    : e (FormEvent) — form submission event from the upload form
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Aborts early with a validation error message if title, className, subjectName, or pdfFile is missing/blank.
   *   - Condition 2: Clears title, description, pdfFile, and fileInputRef.current.value upon successful uploadAdminStudyMaterialApi completion.
   *   - Condition 3: Displays error feedback in msg on upload failure and always clears uploading in finally.
   * Side Effects  : Calls uploadAdminStudyMaterialApi and fetchMaterials; mutates fileInputRef DOM value and React states (uploading, msg, title, description, pdfFile).
   * ============================================================================
   */
  const handleUpload = async (e) => {
    e.preventDefault();
    if (!title.trim() || !className.trim() || !subjectName.trim() || !pdfFile) {
      setMsg({ type: 'error', text: 'Title, Class, Subject, and a PDF file are required.' });
      return;
    }
    setUploading(true);
    setMsg({ type: '', text: '' });
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('class_name', className.trim());
      fd.append('subject_name', subjectName.trim());
      fd.append('version', version.trim() || 'v1.0');
      fd.append('description', description.trim());
      fd.append('status', status);
      fd.append('file', pdfFile);

      await uploadAdminStudyMaterialApi(fd);
      setTitle('');
      setVersion('v1.0');
      setDescription('');
      setPdfFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setMsg({ type: 'success', text: 'PDF uploaded securely and available to matching school portals.' });
      await fetchMaterials();
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Upload failed' });
    } finally {
      setUploading(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleTogglePublish
   * Module / Part : AdminStudyMaterialsManager / Publish Visibility Toggle Handler
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Toggles a study material's status between 'PUBLISHED' and 'DRAFT' via the admin update API and refreshes the table list.
   * Parameters    : mat ({ id: string | number, status: string, description?: string }) — material row object to toggle
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Computes nextStatus as 'DRAFT' if mat.status === 'PUBLISHED', otherwise 'PUBLISHED'.
   *   - Condition 2: Preserves existing mat.description when calling updateAdminStudyMaterialApi.
   *   - Condition 3: Catches API errors and surfaces err.message in the status alert banner.
   * Side Effects  : Calls updateAdminStudyMaterialApi and fetchMaterials; may update msg state on error.
   * ============================================================================
   */
  const handleTogglePublish = async (mat) => {
    const nextStatus = mat.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    try {
      await updateAdminStudyMaterialApi(mat.id, {
        description: mat.description,
        status: nextStatus
      });
      await fetchMaterials();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const resolvedAdminLabel = adminEmail || getAuthenticatedAdminIdentity() || 'Authorized Admin';

  /**
   * ============================================================================
   * Function      : handleOpenEdit
   * Module / Part : AdminStudyMaterialsManager / Edit Modal Opener
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Populates the study material edit modal state with an existing row's editable fields (title, version, description, status) while preserving locked subject/class info and clearing any prior replacement PDF selection.
   * Parameters    : mat (Object) — existing study material row object from catalog table
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Returns early if mat or mat.id is falsy.
   *   - Condition 2: Pre-fills editTitle, editVersion (falling back to 'v1.0'), editDescription, and editStatus.
   *   - Condition 3: Clears editPdfFile and resets editFileInputRef.current.value so PDF replacement remains strictly optional.
   * Side Effects  : Opens edit modal by setting editingMaterial and updates form states and DOM file input value.
   * ============================================================================
   */
  const handleOpenEdit = (mat) => {
    if (!mat?.id) return;
    setEditingMaterial(mat);
    setEditTitle(mat.title || '');
    setEditVersion(mat.version || 'v1.0');
    setEditDescription(mat.description || '');
    setEditStatus(mat.status || 'PUBLISHED');
    setEditPdfFile(null);
    if (editFileInputRef.current) {
      editFileInputRef.current.value = '';
    }
  };

  /**
   * ============================================================================
   * Function      : handleCloseEdit
   * Module / Part : AdminStudyMaterialsManager / Edit Modal Close Helper
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Closes the study material edit modal cleanly and resets pending replacement PDF state when not currently saving.
   * Parameters    : None
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Prevents closing while savingEdit is true to avoid discarding an in-flight upload.
   *   - Condition 2: Clears editingMaterial and editPdfFile state.
   *   - Condition 3: Resets editFileInputRef.current.value when the input ref is mounted.
   * Side Effects  : Mutates editingMaterial, editPdfFile, and DOM input value.
   * ============================================================================
   */
  const handleCloseEdit = () => {
    if (savingEdit) return;
    setEditingMaterial(null);
    setEditPdfFile(null);
    if (editFileInputRef.current) {
      editFileInputRef.current.value = '';
    }
  };

  /**
   * ============================================================================
   * Function      : handleSaveEdit
   * Module / Part : AdminStudyMaterialsManager / Material Edit Submit Handler
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Validates updated document title and version, builds a multipart FormData payload (including optional replacement .pdf file while intentionally excluding locked subject_name), saves changes via updateAdminStudyMaterialApi, and refreshes the table.
   * Parameters    : e (FormEvent) — submit event from the edit material modal form
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Returns early if editingMaterial is missing or if trimmed editTitle or editVersion is empty (setting error msg).
   *   - Condition 2: Appends 'file' to FormData only when editPdfFile is selected so existing PDF bytes remain intact otherwise.
   *   - Condition 3: Never appends subject_name or class_name so subject stays immutable; resets editingMaterial and refreshes catalog on success.
   * Side Effects  : Calls updateAdminStudyMaterialApi and fetchMaterials; updates msg, savingEdit, editingMaterial, and editPdfFile states.
   * ============================================================================
   */
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingMaterial?.id) return;
    if (!editTitle.trim() || !editVersion.trim()) {
      setMsg({ type: 'error', text: 'Document Title and Version are required when updating.' });
      return;
    }

    setSavingEdit(true);
    setMsg({ type: '', text: '' });
    try {
      const fd = new FormData();
      fd.append('title', editTitle.trim());
      fd.append('version', editVersion.trim());
      fd.append('description', editDescription.trim());
      fd.append('status', editStatus);
      if (editPdfFile) {
        fd.append('file', editPdfFile);
      }

      await updateAdminStudyMaterialApi(editingMaterial.id, fd);
      setEditingMaterial(null);
      setEditPdfFile(null);
      if (editFileInputRef.current) {
        editFileInputRef.current.value = '';
      }
      setMsg({
        type: 'success',
        text: editPdfFile
          ? `Updated "${editTitle.trim()}" (${editVersion.trim()}) with replacement PDF.`
          : `Updated "${editTitle.trim()}" (${editVersion.trim()}).`
      });
      await fetchMaterials();
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Failed to update study material' });
    } finally {
      setSavingEdit(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleDelete
   * Module / Part : AdminStudyMaterialsManager / Material Archive & Delete Handler
   * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx -> AdminStudyMaterialsManager.jsx)
   * Description   : Prompts the administrator for confirmation before archiving/removing a study material PDF from active portals and reloading the list.
   * Parameters    : id (string | number) — identifier of the study material record to remove
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Returns early without API calls if window.confirm returns false.
   *   - Condition 2: Calls deleteAdminStudyMaterialApi(id) and refreshes materials via fetchMaterials() upon confirmation.
   *   - Condition 3: Catches deletion failures and displays err.message in the msg error banner.
   * Side Effects  : Opens a browser confirm dialog, calls deleteAdminStudyMaterialApi and fetchMaterials, and may update msg state.
   * ============================================================================
   */
  const handleDelete = async (id) => {
    if (!window.confirm('Archive and remove this study material PDF from active portals?')) return;
    try {
      await deleteAdminStudyMaterialApi(id);
      await fetchMaterials();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="admin-study-materials-panel" style={{ display: 'flex', flexDirection: 'column', gap: '20px', colorScheme: 'light' }}>
      {msg.text && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            background: msg.type === 'error' ? '#fef2f2' : '#ecfdf5',
            border: `1px solid ${msg.type === 'error' ? '#fecaca' : '#a7f3d0'}`,
            color: msg.type === 'error' ? '#991b1b' : '#065f46',
            fontWeight: 600,
            fontSize: '0.88rem'
          }}
        >
          {msg.text}
        </div>
      )}

      {/* Upload Form Card */}
      <form
        onSubmit={handleUpload}
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '22px',
          boxShadow: '0 4px 18px rgba(15, 23, 42, 0.04)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
          <BookOpen size={18} color="#6366f1" />
          <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0f172a' }}>Upload Class & Subject Study Material (PDF)</h3>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', marginBottom: '12px' }}>
          <div>
            <label style={labelStyle}>Document Title *</label>
            <input style={inputStyle} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Algebra Mastery Guide" required />
          </div>
          <div>
            <label style={labelStyle}>Class *</label>
            <select style={inputStyle} value={className} onChange={(e) => setClassName(e.target.value)}>
              {['All Classes', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Subject *</label>
            <input style={inputStyle} value={subjectName} onChange={(e) => setSubjectName(e.target.value)} placeholder="Mathematics / Science" required />
          </div>
          <div>
            <label style={labelStyle}>Version *</label>
            <input style={inputStyle} value={version} onChange={(e) => setVersion(e.target.value)} placeholder="e.g. v1.0" maxLength={60} required />
          </div>
          <div>
            <label style={labelStyle}>Visibility</label>
            <select style={inputStyle} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="PUBLISHED">Published (Visible in School Portal)</option>
              <option value="DRAFT">Draft (Hidden)</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '12px', marginBottom: '14px' }}>
          <div>
            <label style={labelStyle}>Short Description</label>
            <input style={inputStyle} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Topics covered / reading notes" />
          </div>
          <div>
            <label style={labelStyle}>Protected PDF File (.pdf) *</label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
              style={{ ...inputStyle, backgroundColor: '#ffffff', padding: '6px 10px' }}
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={uploading}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            borderRadius: '10px',
            border: 'none',
            background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            boxShadow: '0 8px 20px -4px rgba(99, 102, 241, 0.45)'
          }}
        >
          {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          {uploading ? 'Uploading PDF...' : 'Upload Watermarked PDF Material'}
        </button>
      </form>

      {/* Catalog Table */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '20px',
          boxShadow: '0 4px 18px rgba(15, 23, 42, 0.04)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', color: '#0f172a' }}>
            Uploaded Curriculum PDFs ({materials.length})
          </h3>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input style={{ ...inputStyle, width: '140px' }} value={filterClass === 'All' ? '' : filterClass} onChange={(e) => setFilterClass(e.target.value || 'All')} placeholder="Filter Class..." />
            <input style={{ ...inputStyle, width: '150px' }} value={filterSubject === 'All' ? '' : filterSubject} onChange={(e) => setFilterSubject(e.target.value || 'All')} placeholder="Filter Subject..." />
            <button type="button" onClick={fetchMaterials} style={btnMiniStyle}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <p style={{ color: '#64748b' }}>Loading materials...</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px' }}>Title</th>
                  <th style={{ padding: '10px' }}>Class</th>
                  <th style={{ padding: '10px' }}>Subject</th>
                  <th style={{ padding: '10px' }}>Version</th>
                  <th style={{ padding: '10px' }}>Views / Alerts</th>
                  <th style={{ padding: '10px' }}>Status</th>
                  <th style={{ padding: '10px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {materials.map((m) => (
                  <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px', fontWeight: 600, color: '#0f172a' }}>{m.title}</td>
                    <td style={{ padding: '10px' }}>{m.class_name}</td>
                    <td style={{ padding: '10px' }}>{m.subject_name}</td>
                    <td style={{ padding: '10px' }}>
                      <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '999px', background: '#eef2ff', color: '#3730a3', fontSize: '0.75rem', fontWeight: 700 }}>
                        {m.version || 'v1.0'}
                      </span>
                    </td>
                    <td style={{ padding: '10px', color: '#475569' }}>
                      {m.view_count || 0} reads
                      {m.alert_count > 0 && (
                        <span style={{ marginLeft: 8, color: '#b91c1c', fontWeight: 700 }}>
                          • <ShieldAlert size={12} style={{ display: 'inline' }} /> {m.alert_count} alerts
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '10px' }}>
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(m)}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '999px',
                          border: 'none',
                          background: m.status === 'PUBLISHED' ? '#dcfce7' : '#fef3c7',
                          color: m.status === 'PUBLISHED' ? '#166534' : '#92400e',
                          fontWeight: 700,
                          fontSize: '0.75rem',
                          cursor: 'pointer'
                        }}
                      >
                        {m.status === 'PUBLISHED' ? <CheckCircle2 size={12} style={{ display: 'inline', marginRight: 4 }} /> : <Clock size={12} style={{ display: 'inline', marginRight: 4 }} />}
                        {m.status}
                      </button>
                    </td>
                    <td style={{ padding: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onMouseEnter={prefetchSecurePdfReader}
                        onFocus={prefetchSecurePdfReader}
                        onClick={() => {
                          prefetchSecurePdfReader();
                          if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
                            document.documentElement.requestFullscreen().catch(() => {});
                          }
                          setPreviewMaterial(m);
                        }}
                        style={btnMiniStyle}
                      >
                        <Eye size={14} /> Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(m)}
                        style={{ ...btnMiniStyle, color: '#4338ca', borderColor: '#c7d2fe', background: '#eef2ff' }}
                      >
                        <Edit3 size={14} /> Edit
                      </button>
                      <button type="button" onClick={() => handleDelete(m.id)} style={{ ...btnMiniStyle, color: '#b91c1c', borderColor: '#fecaca' }}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
                {materials.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                      No study materials uploaded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingMaterial && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Study Material"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9990,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <form
            onSubmit={handleSaveEdit}
            className="admin-study-materials-panel"
            style={{
              width: '100%',
              maxWidth: '580px',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              colorScheme: 'light',
              borderRadius: '18px',
              border: '1px solid #e2e8f0',
              padding: '24px',
              boxShadow: '0 24px 50px rgba(15, 23, 42, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Edit3 size={18} color="#6366f1" />
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#0f172a' }}>Edit Study Material</h3>
              </div>
              <button type="button" onClick={handleCloseEdit} disabled={savingEdit} style={btnMiniStyle} aria-label="Close edit dialog">
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
              <div>
                <label style={labelStyle}>Document Title *</label>
                <input
                  style={inputStyle}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Enter document title"
                  required
                />
              </div>
              <div>
                <label style={labelStyle}>Version *</label>
                <input
                  style={inputStyle}
                  value={editVersion}
                  onChange={(e) => setEditVersion(e.target.value)}
                  placeholder="e.g. v1.1"
                  maxLength={60}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <div>
                <label style={labelStyle}>
                  Class <Lock size={11} style={{ display: 'inline', marginLeft: 3, color: '#64748b' }} />
                </label>
                <input
                  style={{ ...inputStyle, backgroundColor: '#eef2f6', color: '#64748b', cursor: 'not-allowed' }}
                  value={editingMaterial.class_name || ''}
                  disabled
                  readOnly
                />
              </div>
              <div>
                <label style={labelStyle}>
                  Subject (Locked) <Lock size={11} style={{ display: 'inline', marginLeft: 3, color: '#64748b' }} />
                </label>
                <input
                  style={{ ...inputStyle, backgroundColor: '#eef2f6', color: '#64748b', cursor: 'not-allowed' }}
                  value={editingMaterial.subject_name || ''}
                  disabled
                  readOnly
                />
              </div>
              <div>
                <label style={labelStyle}>Visibility</label>
                <select style={inputStyle} value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                  <option value="PUBLISHED">Published (Visible in School Portal)</option>
                  <option value="DRAFT">Draft (Hidden)</option>
                </select>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Short Description</label>
              <input
                style={inputStyle}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Topics covered / revision notes"
              />
            </div>

            <div>
              <label style={labelStyle}>
                Replace Protected PDF File (.pdf) <span style={{ fontWeight: 500, color: '#64748b' }}>(Optional — keep current: {editingMaterial.file_name || 'existing PDF'})</span>
              </label>
              <input
                ref={editFileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setEditPdfFile(e.target.files?.[0] || null)}
                style={{ ...inputStyle, backgroundColor: '#ffffff', padding: '6px 10px' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid #e2e8f0', paddingTop: '12px', marginTop: '4px' }}>
              <button type="button" onClick={handleCloseEdit} disabled={savingEdit} style={btnMiniStyle}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {savingEdit ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {savingEdit ? 'Saving Changes...' : 'Save Updates'}
              </button>
            </div>
          </form>
        </div>
      )}

      {previewMaterial && (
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
            documentId={previewMaterial.id}
            viewerLabel={resolvedAdminLabel}
            title={previewMaterial.title}
            subtitle={[previewMaterial.class_name, previewMaterial.subject_name].filter(Boolean).join(' • ')}
            forAdmin={true}
            onClose={() => setPreviewMaterial(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

const labelStyle = { display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '4px' };
const inputStyle = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: '8px',
  border: '1px solid #cbd5e1',
  backgroundColor: '#f8fafc',
  color: '#0f172a',
  colorScheme: 'light',
  fontSize: '0.86rem'
};
const btnMiniStyle = { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' };
