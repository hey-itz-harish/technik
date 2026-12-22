import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  UserCheck,
  Plus,
  Edit3,
  Trash2,
  Phone,
  Mail,
  Briefcase,
  RefreshCw,
  Loader2,
  X,
  Save,
  ShieldCheck
} from 'lucide-react';
import {
  getSchoolCoordinatorsApi,
  createSchoolCoordinatorApi,
  updateSchoolCoordinatorApi,
  deleteSchoolCoordinatorApi
} from '../services/api';

/**
 * ============================================================================
 * Function      : ManageCoordinators
 * Module / Part : ManageCoordinators (School Portal Component)
 * Used In Pages : /schools (Schools.jsx -> Manage Coordinators tab)
 * Description   : Light-themed management workspace enabling schools to view, add,
 *                 edit, and remove academic/olympiad coordinators and principal
 *                 points of contact backed by PostgreSQL CoordinatorDetails.
 * Parameters    : { schoolProfile = {}, onCoordinatorUpdated }
 * Returns       : JSX.Element - Vibrant light-themed coordinator header, add/edit modal, and cards
 * Conditions    :
 *   - Condition 1: Automatically fetches coordinator list on mount via loadCoordinators().
 *   - Condition 2: Opens Add/Edit modal when modalOpen is true, disabling submit while saving.
 *   - Condition 3: Invokes optional onCoordinatorUpdated(list) callback after CRUD mutations so parent header stays synced.
 * Side Effects  : Calls Coordinator CRUD APIs and manages local modal, list, and status states.
 * ============================================================================
 */
export default function ManageCoordinators({ schoolProfile = {}, onCoordinatorUpdated }) {
  const [coordinators, setCoordinators] = useState([]);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const currentSchoolRole = (schoolProfile?.schoolRole || 'SCHOOL_ADMIN').toUpperCase();
  const isSchoolAdmin = currentSchoolRole === 'SCHOOL_ADMIN';

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    principalName: schoolProfile?.principalName || '',
    coordinatorName: '',
    role: 'TECHNIK_COORDINATOR',
    coordinatorDesignation: 'Technik Coordinator',
    coordinatorMobile: '',
    coordinatorEmail: '',
    password: ''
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
   * Description   : Loads active coordinators for the current school from
   *                 GET /api/school/coordinators and updates local + parent state.
   * Parameters    : None
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sets loading true before requesting getSchoolCoordinatorsApi().
   *   - Condition 2: Updates coordinators state when res?.success is true.
   *   - Condition 3: Notifies onCoordinatorUpdatedRef via stable ref so inline parent handlers never trigger fetch loops.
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
      setBanner({ type: 'error', text: err.message || 'Failed to load coordinators' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoordinators();
  }, [loadCoordinators]);

  /**
   * ============================================================================
   * Function      : handleOpenAdd
   * Module / Part : ManageCoordinators / Open Add Modal Handler
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Resets the coordinator modal form with sensible defaults
   *                 from schoolProfile and opens it in Add mode.
   * Parameters    : None
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Sets editingId to '' so handleSubmit invokes POST create.
   *   - Condition 2: Pre-fills principalName from schoolProfile when available.
   *   - Condition 3: Opens modal by setting modalOpen to true.
   * Side Effects  : Updates editingId, form, and modalOpen states.
   * ============================================================================
   */
  const handleOpenAdd = () => {
    if (!isSchoolAdmin) {
      setBanner({ type: 'error', text: 'Only the primary School Admin can add coordinators for this school.' });
      return;
    }
    setEditingId('');
    setForm({
      principalName: schoolProfile?.principalName || coordinators[0]?.principalName || '',
      coordinatorName: '',
      role: 'TECHNIK_COORDINATOR',
      coordinatorDesignation: 'Technik Coordinator',
      coordinatorMobile: '',
      coordinatorEmail: '',
      password: ''
    });
    setModalOpen(true);
  };

  /**
   * ============================================================================
   * Function      : handleOpenEdit
   * Module / Part : ManageCoordinators / Open Edit Modal Handler
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Populates the modal form with an existing coordinator row's
   *                 details and opens the modal in Edit mode.
   * Parameters    : coord (Object) - Selected coordinator record
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Returns early if coord or coord.id is missing.
   *   - Condition 2: Stores coord.id in editingId so handleSubmit sends PUT update.
   *   - Condition 3: Falls back designation to 'STEM & Olympiad Coordinator' if blank.
   * Side Effects  : Updates editingId, form, and modalOpen states.
   * ============================================================================
   */
  const handleOpenEdit = (coord) => {
    if (!coord?.id || !isSchoolAdmin) return;
    setEditingId(coord.id);
    const normalizedRole = coord.role === 'TEACHER' ? 'TEACHER' : 'TECHNIK_COORDINATOR';
    setForm({
      principalName: coord.principalName || schoolProfile?.principalName || '',
      coordinatorName: coord.coordinatorName || '',
      role: coord.role === 'SCHOOL_ADMIN' ? 'SCHOOL_ADMIN' : normalizedRole,
      coordinatorDesignation: coord.coordinatorDesignation || (normalizedRole === 'TEACHER' ? 'Teacher' : 'Technik Coordinator'),
      coordinatorMobile: coord.coordinatorMobile || '',
      coordinatorEmail: coord.coordinatorEmail || '',
      password: ''
    });
    setModalOpen(true);
  };

  /**
   * ============================================================================
   * Function      : handleSubmit
   * Module / Part : ManageCoordinators / Add or Update Submit Handler
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Validates coordinatorName and creates or updates a coordinator
   *                 record via backend APIs, then reloads the coordinator list.
   * Parameters    : e (FormEvent) - Form submission event
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Rejects empty trimmed coordinatorName and sets error banner.
   *   - Condition 2: Calls updateSchoolCoordinatorApi(editingId, payload) when editingId is set, else createSchoolCoordinatorApi(payload).
   *   - Condition 3: Closes modal, shows confirmation banner, and calls loadCoordinators() on success.
   * Side Effects  : Network POST/PUT request and state refresh.
   * ============================================================================
   */
  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanName = form.coordinatorName.trim();
    const cleanMobile = form.coordinatorMobile.trim();
    const mobileDigits = cleanMobile.replace(/\D/g, '');
    const cleanEmail = form.coordinatorEmail.trim();

    if (!cleanName) {
      setBanner({ type: 'error', text: 'Coordinator Name is required.' });
      return;
    }
    if (!cleanMobile || mobileDigits.length < 10 || mobileDigits.length > 15) {
      setBanner({ type: 'error', text: 'Valid Coordinator Mobile Number (10–15 digits) is mandatory.' });
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setBanner({ type: 'error', text: 'Valid Coordinator Email Address is mandatory for login & OTP.' });
      return;
    }
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      const roleVal = form.role === 'TEACHER' ? 'TEACHER' : 'TECHNIK_COORDINATOR';
      const payload = {
        principalName: form.principalName.trim(),
        coordinatorName: cleanName,
        role: editingId && form.role === 'SCHOOL_ADMIN' ? undefined : roleVal,
        coordinatorDesignation: form.coordinatorDesignation.trim() || (roleVal === 'TEACHER' ? 'Teacher' : 'Technik Coordinator'),
        coordinatorMobile: cleanMobile,
        coordinatorEmail: cleanEmail
      };
      if (form.password.trim()) {
        payload.password = form.password.trim();
      }
      if (editingId) {
        await updateSchoolCoordinatorApi(editingId, payload);
        setBanner({ type: 'success', text: `Updated "${payload.coordinatorName}" successfully.` });
      } else {
        await createSchoolCoordinatorApi(payload);
        setBanner({ type: 'success', text: `Added ${roleVal === 'TEACHER' ? 'Teacher' : 'Technik Coordinator'} "${payload.coordinatorName}".` });
      }
      setModalOpen(false);
      await loadCoordinators();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed saving coordinator' });
    } finally {
      setSaving(false);
    }
  };

  /**
   * ============================================================================
   * Function      : handleDelete
   * Module / Part : ManageCoordinators / Soft Delete Handler
   * Used In Pages : /schools (ManageCoordinators.jsx)
   * Description   : Confirms and soft-deletes a school coordinator contact from
   *                 the school's active roster.
   * Parameters    : coord (Object) - Coordinator record containing id and coordinatorName
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Returns early if coord?.id is missing or user cancels confirm dialog.
   *   - Condition 2: Calls deleteSchoolCoordinatorApi(coord.id) and refreshes via loadCoordinators().
   *   - Condition 3: Surfaces error messages cleanly inside banner state on API failure.
   * Side Effects  : Opens confirm prompt and sends DELETE /api/school/coordinators/:id.
   * ============================================================================
   */
  const handleDelete = async (coord) => {
    if (!coord?.id) return;
    if (!window.confirm(`Remove coordinator "${coord.coordinatorName || 'this entry'}"?`)) return;
    try {
      await deleteSchoolCoordinatorApi(coord.id);
      setBanner({ type: 'success', text: 'Coordinator removed from active roster.' });
      await loadCoordinators();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to remove coordinator' });
    }
  };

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
              background: 'linear-gradient(135deg, #0d9488 0%, #0ea5e9 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              boxShadow: '0 8px 20px -4px rgba(13, 148, 136, 0.4)'
            }}
          >
            <UserCheck size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
              Manage Coordinators &amp; Teachers
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '0.86rem', color: '#475569' }}>
              {isSchoolAdmin
                ? 'As School Portal Admin, you can add and manage Technik Coordinators and Teachers exclusively for your school.'
                : 'Viewing registered School Admin, Technik Coordinators, and Teachers for this school (only School Admin can add or edit).'}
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
            Your Role: {currentSchoolRole === 'TEACHER' ? 'Teacher' : currentSchoolRole === 'TECHNIK_COORDINATOR' ? 'Technik Coordinator' : 'School Admin'}
          </span>
          <button
            type="button"
            onClick={loadCoordinators}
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
          {isSchoolAdmin && (
            <button
              type="button"
              onClick={handleOpenAdd}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 18px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #0d9488 0%, #4f46e5 100%)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
                boxShadow: '0 8px 20px -4px rgba(79, 70, 229, 0.4)'
              }}
            >
              <Plus size={16} /> Add Coordinator / Teacher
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

      {loading ? (
        <div style={{ padding: '48px', textAlign: 'center', background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', color: '#64748b' }}>
          <Loader2 size={28} className="animate-spin" style={{ margin: '0 auto 10px', color: '#0d9488' }} />
          Loading school coordinators...
        </div>
      ) : coordinators.length === 0 ? (
        <div style={{ padding: '48px 24px', textAlign: 'center', background: '#ffffff', borderRadius: '18px', border: '1px dashed #cbd5e1', color: '#475569' }}>
          <ShieldCheck size={34} color="#0d9488" style={{ margin: '0 auto 10px' }} />
          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a', marginBottom: '4px' }}>
            No extra coordinators added yet
          </div>
          <p style={{ margin: '0 0 14px', fontSize: '0.85rem', color: '#64748b' }}>
            Add subject teachers, Olympiad conductors, or department heads to coordinate assessments.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 18px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #0d9488 0%, #4f46e5 100%)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            <Plus size={15} /> Add First Coordinator
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: '16px' }}>
          {coordinators.map((coord, idx) => {
            const accents = ['#4f46e5', '#0d9488', '#ea580c', '#db2777', '#0284c7'];
            const accent = accents[idx % accents.length];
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
                            background: coord.role === 'SCHOOL_ADMIN' ? '#e0e7ff' : coord.role === 'TEACHER' ? '#fef3c7' : '#ccfbf1',
                            color: coord.role === 'SCHOOL_ADMIN' ? '#3730a3' : coord.role === 'TEACHER' ? '#b45309' : '#0f766e',
                            fontSize: '0.73rem',
                            fontWeight: 800
                          }}
                        >
                          <ShieldCheck size={11} />
                          {coord.role === 'SCHOOL_ADMIN'
                            ? 'School Portal Admin'
                            : coord.role === 'TEACHER'
                              ? 'Teacher'
                              : 'Technik Coordinator'}
                        </span>
                        {coord.coordinatorDesignation && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '3px 9px',
                              borderRadius: '999px',
                              background: '#f1f5f9',
                              color: '#475569',
                              fontSize: '0.72rem',
                              fontWeight: 600
                            }}
                          >
                            <Briefcase size={11} /> {coord.coordinatorDesignation}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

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
                      <div style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 700 }}>
                        Portal Login: {coord.twoFactorEnable ? 'Email + Authenticator App' : 'Email OTP'}
                      </div>
                    )}
                  </div>
                </div>

                {isSchoolAdmin && (
                  <div style={{ display: 'flex', gap: '8px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
                    {coord.role === 'SCHOOL_ADMIN' ? (
                      <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, padding: '6px 0' }}>
                        Primary School Portal Administrator (Locked)
                      </span>
                    ) : (
                      <>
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
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Coordinator Details"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9990,
            background: 'rgba(15, 23, 42, 0.45)',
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
              maxWidth: '520px',
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: '18px',
              border: '1px solid #e2e8f0',
              padding: '24px',
              boxShadow: '0 24px 48px rgba(15, 23, 42, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#0f172a' }}>
                {editingId ? 'Edit Coordinator' : 'Add School Coordinator'}
              </h3>
              <button
                type="button"
                onClick={() => !saving && setModalOpen(false)}
                style={{ padding: '6px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label style={labelStyle}>Coordinator Name *</label>
              <input
                style={inputStyle}
                value={form.coordinatorName}
                onChange={(e) => setForm({ ...form, coordinatorName: e.target.value })}
                placeholder="e.g. Dr. Kavitha Sundar"
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '12px' }}>
              <div>
                <label style={labelStyle}>Assigned Role (This School Only) *</label>
                <select
                  style={inputStyle}
                  value={form.role}
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    setForm({
                      ...form,
                      role: nextRole,
                      coordinatorDesignation:
                        form.coordinatorDesignation === 'Technik Coordinator' || form.coordinatorDesignation === 'Teacher' || !form.coordinatorDesignation
                          ? (nextRole === 'TEACHER' ? 'Teacher' : 'Technik Coordinator')
                          : form.coordinatorDesignation
                    });
                  }}
                >
                  <option value="TECHNIK_COORDINATOR">Technik Coordinator</option>
                  <option value="TEACHER">Teacher</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Designation / Subject Title</label>
                <input
                  style={inputStyle}
                  value={form.coordinatorDesignation}
                  onChange={(e) => setForm({ ...form, coordinatorDesignation: e.target.value })}
                  placeholder={form.role === 'TEACHER' ? 'e.g. Mathematics Teacher' : 'e.g. Technik Coordinator'}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '12px' }}>
              <div>
                <label style={labelStyle}>Mobile Number *</label>
                <input
                  type="tel"
                  style={inputStyle}
                  value={form.coordinatorMobile}
                  onChange={(e) => setForm({ ...form, coordinatorMobile: e.target.value })}
                  placeholder="+91 98XXXXXXXX"
                  required
                />
              </div>
              <div>
                <label style={labelStyle}>Email Address *</label>
                <input
                  type="email"
                  style={inputStyle}
                  value={form.coordinatorEmail}
                  onChange={(e) => setForm({ ...form, coordinatorEmail: e.target.value })}
                  placeholder="coordinator@school.edu"
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '12px' }}>
              <div>
                <label style={labelStyle}>Portal Login Password {editingId ? '(Leave blank to keep)' : '(Optional, min 6 chars)'}</label>
                <input
                  type="password"
                  minLength={6}
                  style={inputStyle}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Set password for School Portal login"
                />
              </div>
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
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Coordinator'}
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
