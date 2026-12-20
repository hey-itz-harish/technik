import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import { BookOpen, Upload, Trash2, Eye, CheckCircle2, Clock, RefreshCw, ShieldAlert, Loader2 } from 'lucide-react';
import {
  uploadAdminStudyMaterialApi,
  getAdminStudyMaterialsApi,
  updateAdminStudyMaterialApi,
  deleteAdminStudyMaterialApi,
  getAuthenticatedAdminIdentity
} from '../services/api';

const loadSecurePdfReader = () => import('./SecurePdfViewer');
const SecurePdfViewer = lazy(loadSecurePdfReader);

function prefetchSecurePdfReader() {
  loadSecurePdfReader().catch(() => {});
}

export default function AdminStudyMaterialsManager({ adminEmail = '' }) {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [previewMaterial, setPreviewMaterial] = useState(null);

  const [title, setTitle] = useState('');
  const [className, setClassName] = useState('Class 6');
  const [subjectName, setSubjectName] = useState('Mathematics');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('PUBLISHED');
  const [pdfFile, setPdfFile] = useState(null);
  const fileInputRef = useRef(null);

  const [filterClass, setFilterClass] = useState('All');
  const [filterSubject, setFilterSubject] = useState('All');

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
      fd.append('description', description.trim());
      fd.append('status', status);
      fd.append('file', pdfFile);

      await uploadAdminStudyMaterialApi(fd);
      setTitle('');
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
                    <td style={{ padding: '10px', display: 'flex', gap: '8px' }}>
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
                      <button type="button" onClick={() => handleDelete(m.id)} style={{ ...btnMiniStyle, color: '#b91c1c', borderColor: '#fecaca' }}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
                {materials.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                      No study materials uploaded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
