import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Building2,
  Search,
  RefreshCw,
  Lock,
  Unlock,
  CheckCircle2,
  Loader2,
  Trophy,
  Award,
  Users
} from 'lucide-react';
import {
  getAdminSchoolsApi,
  updateAdminSchoolAccessApi
} from '../services/api';

/**
 * ============================================================================
 * Function      : AdminSchoolAccessManager
 * Module / Part : AdminSchoolAccessManager (Technik Portal Admin Component)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx -> School Access tab)
 * Description   : Manages registered institutional schools and controls per-school
 *                 feature permissions so newly registered schools default to
 *                 Academic & All Students access and only receive Olympiad
 *                 Registration and Pride Award access once unlocked by Admin.
 * Parameters    : { onShowToast, onSchoolsLoaded }
 * Returns       : JSX.Element - School Access Management search bar, counters, and toggle table
 * Conditions    :
 *   - Condition 1: Loads live school list via fetchSchools() on mount and manual refresh.
 *   - Condition 2: Filters rows by search term and access filter ('all' | 'olympiad' | 'pride' | 'locked').
 *   - Condition 3: Updates local state immediately after PATCH /api/admin/schools/:id/access succeeds.
 * Side Effects  : Calls getAdminSchoolsApi and updateAdminSchoolAccessApi; triggers toast callbacks.
 * ============================================================================
 */
export default function AdminSchoolAccessManager({ onShowToast, onSchoolsLoaded, initialSchools = [] }) {
  const [schools, setSchools] = useState(() => (Array.isArray(initialSchools) ? initialSchools : []));
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState('');
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const onShowToastRef = useRef(onShowToast);
  const onSchoolsLoadedRef = useRef(onSchoolsLoaded);
  const schoolsCountRef = useRef(schools.length);

  useEffect(() => {
    onShowToastRef.current = onShowToast;
    onSchoolsLoadedRef.current = onSchoolsLoaded;
  }, [onShowToast, onSchoolsLoaded]);

  useEffect(() => {
    schoolsCountRef.current = schools.length;
  }, [schools.length]);

  /**
   * ============================================================================
   * Function      : fetchSchools
   * Module / Part : AdminSchoolAccessManager / School List Loader
   * Used In Pages : /admin, /technik-portal (AdminSchoolAccessManager.jsx)
   * Description   : Queries GET /api/admin/schools to populate all registered
   *                 schools along with their module unlock flags and student counts.
   * Parameters    : None
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sets loading true prior to API call and clears in finally.
   *   - Condition 2: Stores res.schools (defaulting to []) when res?.success is truthy.
   *   - Condition 3: Notifies parent via onSchoolsLoadedRef and surfaces errors via onShowToastRef
   *                  using stable refs so unstable parent callbacks never re-trigger fetches.
   * Side Effects  : Network GET /api/admin/schools and React state updates.
   * ============================================================================
 */
  const fetchSchools = useCallback(async () => {
    if (schoolsCountRef.current === 0) {
      setLoading(true);
    }
    try {
      const res = await getAdminSchoolsApi();
      if (res?.success) {
        const list = res.schools || [];
        setSchools(list);
        if (typeof onSchoolsLoadedRef.current === 'function') {
          onSchoolsLoadedRef.current(list);
        }
      }
    } catch (err) {
      onShowToastRef.current?.('error', 'Load Error', err.message || 'Failed to load registered schools');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchools();
  }, [fetchSchools]);

  /**
   * ============================================================================
   * Function      : handleUpdateAccess
   * Module / Part : AdminSchoolAccessManager / Access Toggle Handler
   * Used In Pages : /admin, /technik-portal (AdminSchoolAccessManager.jsx)
   * Description   : Grants or revokes olympiadAccess and/or prideAwardAccess for
   *                 a target school row and syncs the UI state with the response.
   * Parameters    : school (Object), nextFlags ({ olympiadAccess?: boolean, prideAwardAccess?: boolean })
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Guards against duplicate concurrent updates using updatingId.
   *   - Condition 2: Sends PATCH /api/admin/schools/:id/access with requested flags.
   *   - Condition 3: Updates matching row in schools state and emits success/error toast.
   * Side Effects  : Calls updateAdminSchoolAccessApi and updates schools + updatingId state.
   * ============================================================================
   */
  const handleUpdateAccess = async (school, nextFlags) => {
    if (!school?.id || updatingId) return;
    setUpdatingId(school.id);
    try {
      const res = await updateAdminSchoolAccessApi(school.id, nextFlags);
      const updatedOly = typeof res?.olympiadAccess === 'boolean' ? res.olympiadAccess : school.olympiadAccess;
      const updatedPride = typeof res?.prideAwardAccess === 'boolean' ? res.prideAwardAccess : school.prideAwardAccess;
      setSchools((prev) => {
        const nextList = prev.map((s) =>
          s.id === school.id ? { ...s, olympiadAccess: updatedOly, prideAwardAccess: updatedPride } : s
        );
        if (typeof onSchoolsLoadedRef.current === 'function') {
          onSchoolsLoadedRef.current(nextList);
        }
        return nextList;
      });
      onShowToastRef.current?.('success', 'Access Updated', `Updated portal permissions for ${school.schoolName}.`);
    } catch (err) {
      onShowToastRef.current?.('error', 'Update Failed', err.message || 'Could not update school access');
    } finally {
      setUpdatingId('');
    }
  };

  const filteredSchools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schools.filter((s) => {
      const matchesQ =
        !q ||
        (s.schoolName || '').toLowerCase().includes(q) ||
        (s.schoolCode || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q);
      if (!matchesQ) return false;
      if (filterMode === 'olympiad') return !!s.olympiadAccess;
      if (filterMode === 'pride') return !!s.prideAwardAccess;
      if (filterMode === 'locked') return !s.olympiadAccess && !s.prideAwardAccess;
      return true;
    });
  }, [schools, search, filterMode]);

  const olympiadCount = schools.filter((s) => s.olympiadAccess).length;
  const prideCount = schools.filter((s) => s.prideAwardAccess).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', colorScheme: 'light' }}>
      {/* Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '12px' }}>
        <div style={statCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: 36, height: 36, borderRadius: '10px', background: '#eef2ff', color: '#4338ca', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Building2 size={18} />
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Registered Schools</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>{schools.length}</div>
            </div>
          </div>
        </div>
        <div style={statCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: 36, height: 36, borderRadius: '10px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Award size={18} />
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Olympiad Unlocked</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#059669' }}>{olympiadCount}</div>
            </div>
          </div>
        </div>
        <div style={statCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: 36, height: 36, borderRadius: '10px', background: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Trophy size={18} />
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Pride Award Unlocked</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#d97706' }}>{prideCount}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '14px',
          padding: '14px 16px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 0 }}>
          <Search size={15} color="#64748b" style={{ position: 'absolute', left: 11, top: 10 }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search school name, school code, city, or email..."
            style={{
              width: '100%',
              padding: '8px 12px 8px 34px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              background: '#f8fafc',
              color: '#0f172a',
              fontSize: '0.84rem'
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              background: '#f8fafc',
              color: '#0f172a',
              fontSize: '0.84rem',
              fontWeight: 600
            }}
          >
            <option value="all">All Schools</option>
            <option value="olympiad">Olympiad Unlocked</option>
            <option value="pride">Pride Award Unlocked</option>
            <option value="locked">Default Restricted Only</option>
          </select>

          <button
            type="button"
            onClick={fetchSchools}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#0f172a',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* Schools Access Table */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          overflowX: 'auto',
          boxShadow: '0 4px 18px rgba(15, 23, 42, 0.04)'
        }}
      >
        {loading ? (
          <div style={{ padding: '42px', textAlign: 'center', color: '#64748b' }}>
            <Loader2 size={26} className="animate-spin" style={{ margin: '0 auto 8px', color: '#6366f1' }} />
            Loading registered schools...
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569', fontSize: '0.73rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '12px 14px' }}>School</th>
                <th style={{ padding: '12px 14px' }}>Roster / Board</th>
                <th style={{ padding: '12px 14px' }}>Default Modules</th>
                <th style={{ padding: '12px 14px' }}>Olympiad Registration</th>
                <th style={{ padding: '12px 14px' }}>Pride Award Nomination</th>
                <th style={{ padding: '12px 14px' }}>Quick Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredSchools.map((s) => {
                const isBusy = updatingId === s.id;
                return (
                  <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{s.schoolName}</div>
                      <div style={{ fontSize: '0.75rem', color: '#6366f1', fontWeight: 700 }}>{s.schoolCode}</div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        {[s.city, s.state, s.email].filter(Boolean).join(' • ')}
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#334155' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                        <Users size={13} color="#0284c7" /> {s.studentCount || 0} students
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        {s.board || 'Board N/A'} • {s.coordinatorCount || 0} coord(s)
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', background: '#eef2ff', color: '#4338ca', fontSize: '0.72rem', fontWeight: 700 }}>
                        <CheckCircle2 size={11} /> Students &amp; Academic
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateAccess(s, { olympiadAccess: !s.olympiadAccess })}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '5px 12px',
                          borderRadius: '999px',
                          border: `1px solid ${s.olympiadAccess ? '#86efac' : '#fde68a'}`,
                          background: s.olympiadAccess ? '#dcfce7' : '#fef3c7',
                          color: s.olympiadAccess ? '#166534' : '#92400e',
                          fontWeight: 700,
                          fontSize: '0.74rem',
                          cursor: isBusy ? 'wait' : 'pointer'
                        }}
                      >
                        {s.olympiadAccess ? <Unlock size={12} /> : <Lock size={12} />}
                        {s.olympiadAccess ? 'Unlocked' : 'Locked'}
                      </button>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateAccess(s, { prideAwardAccess: !s.prideAwardAccess })}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '5px 12px',
                          borderRadius: '999px',
                          border: `1px solid ${s.prideAwardAccess ? '#c4b5fd' : '#fde68a'}`,
                          background: s.prideAwardAccess ? '#f3e8ff' : '#fef3c7',
                          color: s.prideAwardAccess ? '#6b21a8' : '#92400e',
                          fontWeight: 700,
                          fontSize: '0.74rem',
                          cursor: isBusy ? 'wait' : 'pointer'
                        }}
                      >
                        {s.prideAwardAccess ? <Unlock size={12} /> : <Lock size={12} />}
                        {s.prideAwardAccess ? 'Unlocked' : 'Locked'}
                      </button>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      {s.olympiadAccess && s.prideAwardAccess ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateAccess(s, { olympiadAccess: false, prideAwardAccess: false })}
                          style={{
                            padding: '5px 10px',
                            borderRadius: '8px',
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#b91c1c',
                            fontWeight: 700,
                            fontSize: '0.74rem',
                            cursor: 'pointer'
                          }}
                        >
                          Revoke Both
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateAccess(s, { olympiadAccess: true, prideAwardAccess: true })}
                          style={{
                            padding: '5px 10px',
                            borderRadius: '8px',
                            border: 'none',
                            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                            color: '#ffffff',
                            fontWeight: 700,
                            fontSize: '0.74rem',
                            cursor: 'pointer'
                          }}
                        >
                          Grant Both
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredSchools.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                    No registered schools matched the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const statCardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '14px',
  padding: '14px 16px',
  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)'
};
