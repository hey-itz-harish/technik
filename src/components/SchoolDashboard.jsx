import React, { useMemo, useState, useEffect, useCallback } from 'react';
import {
  School,
  Users,
  UserCheck,
  FileCheck,
  Trophy,
  BarChart3,
  GitCompare,
  Award,
  Calendar,
  Loader2,
  RefreshCw,
  ArrowRight
} from 'lucide-react';
import { getSchoolAssessmentAnalyticsApi } from '../services/api';

/**
 * ============================================================================
 * Function      : extractStudentYear
 * Module / Part : SchoolDashboard Year Extractor Helper
 * Used In Pages : /schools (SchoolDashboard.jsx)
 * Description   : Derives the canonical 4-digit calendar/academic year (e.g. "2026"
 *                 from "2026-2027" or createdAt) for a student enrollment row so
 *                 multi-year class additions comparison charts match accurately.
 * Parameters    : student (Object) - Enrolled student record from submittedRoster
 * Returns       : string - 4-digit year string (e.g. "2026")
 * Conditions    :
 *   - Condition 1: Inspects academicYear or year fields first for a 4-digit 20xx pattern.
 *   - Condition 2: Falls back to createdYear or date string regex if academicYear lacks a 4-digit year.
 *   - Condition 3: Defaults cleanly to current year if all date properties are missing.
 * Side Effects  : None
 * ============================================================================
 */
function extractStudentYear(student) {
  const ay = String(student?.academicYear || student?.year || '').trim();
  const matchAy = ay.match(/\b(20\d{2})\b/);
  if (matchAy) return matchAy[1];
  if (student?.createdYear) return String(student.createdYear);
  const dt = String(student?.date || '').trim();
  const matchDt = dt.match(/\b(20\d{2})\b/);
  if (matchDt) return matchDt[1];
  return String(new Date().getFullYear());
}

/**
 * ============================================================================
 * Function      : classSortOrder
 * Module / Part : SchoolDashboard Class Label Sorter
 * Used In Pages : /schools (SchoolDashboard.jsx)
 * Description   : Computes a deterministic numeric sort rank for school class/grade
 *                 labels so early childhood, primary, and senior classes appear in
 *                 natural academic order inside graphs.
 * Parameters    : label (string) - Class or grade label (e.g. "LKG", "Grade 6")
 * Returns       : number - Sort key (smaller renders earlier)
 * Conditions    :
 *   - Condition 1: Maps Play School, LKG, UKG to ranks -3, -2, -1 respectively.
 *   - Condition 2: Extracts numeric grade (1..12) when digits exist in label.
 *   - Condition 3: Falls back to rank 99 for custom labels so they sort after standard grades.
 * Side Effects  : None
 * ============================================================================
 */
function classSortOrder(label = '') {
  const lower = String(label).toLowerCase();
  if (lower.includes('play')) return -3;
  if (lower.includes('lkg')) return -2;
  if (lower.includes('ukg')) return -1;
  const num = lower.match(/\d+/);
  return num ? parseInt(num[0], 10) : 99;
}

/**
 * ============================================================================
 * Function      : SchoolDashboard
 * Module / Part : SchoolDashboard (School Portal Main Overview Component)
 * Used In Pages : /schools (Schools.jsx -> Dashboard tab)
 * Description   : Renders the institutional School Overview & Module Access/Quotas
 *                 banner alongside three live analytical visualizations:
 *                 1) Horizontal students-per-class graph, 2) Dual-year class
 *                 student-addition comparison chart, and 3) Year-filtered
 *                 conducted assessment test marks range & score band graph.
 * Parameters    : { schoolProfile, loadingProfile, coordinator, coordinatorsCount, students, prideNominations, onNavigateTab }
 * Returns       : JSX.Element - Rich light-themed School Portal dashboard screen
 * Conditions    :
 *   - Condition 1: Defaults 2-year comparison filters to previous year vs current year and updates immediately when either selector changes.
 *   - Condition 2: Fetches live assessment test score ranges via getSchoolAssessmentAnalyticsApi(assessmentYear) whenever assessmentYear changes.
 *   - Condition 3: Renders empty states honestly when 0 students or 0 conducted tests exist without injecting fake sample data.
 * Side Effects  : Calls GET /api/school/academic-intel/dashboard-analytics via getSchoolAssessmentAnalyticsApi.
 * ============================================================================
 */
export default function SchoolDashboard({
  schoolProfile = {},
  loadingProfile = false,
  coordinator = {},
  coordinatorsCount = 0,
  students = [],
  prideNominations = [],
  onNavigateTab
}) {
  const currentYearNum = new Date().getFullYear();
  const currentYearStr = String(currentYearNum);
  const prevYearStr = String(currentYearNum - 1);

  const [compareYearA, setCompareYearA] = useState(prevYearStr);
  const [compareYearB, setCompareYearB] = useState(currentYearStr);

  const [assessmentYear, setAssessmentYear] = useState(currentYearStr);
  const [assessmentLoading, setAssessmentLoading] = useState(false);
  const [assessmentError, setAssessmentError] = useState('');
  const [assessmentData, setAssessmentData] = useState({
    available_years: [currentYearStr, prevYearStr],
    tests: []
  });

  /**
   * ============================================================================
   * Function      : loadAssessmentAnalytics
   * Module / Part : SchoolDashboard / Assessment Analytics Fetcher
   * Used In Pages : /schools (SchoolDashboard.jsx)
   * Description   : Queries GET /api/school/academic-intel/dashboard-analytics
   *                 for the active year filter, automatically retrying once after a
   *                 short delay if a downstream microservice is waking from cold start.
   * Parameters    : yr (string) - Selected 4-digit year or "All"
   * Returns       : Promise<void>
   * Conditions    :
   *   - Condition 1: Sets assessmentLoading true and clears previous errors before fetching.
   *   - Condition 2: Retries once after 2500ms if upstream returns 502/503/504 or transient network failure.
   *   - Condition 3: Displays a calm wakeup notice instead of raw 502 text when upstream remains unavailable.
   * Side Effects  : Network GET request(s) and React state updates.
   * ============================================================================
   */
  const loadAssessmentAnalytics = useCallback(async (yr) => {
    setAssessmentLoading(true);
    setAssessmentError('');
    try {
      let res;
      try {
        res = await getSchoolAssessmentAnalyticsApi(yr);
      } catch (firstErr) {
        const msg = String(firstErr?.message || '');
        const isTransientWakeup = /502|503|504|unavailable|failed to fetch/i.test(msg);
        if (!isTransientWakeup) {
          throw firstErr;
        }
        await new Promise((resolve) => setTimeout(resolve, 2500));
        res = await getSchoolAssessmentAnalyticsApi(yr);
      }
      if (res?.success) {
        const mergedYears = Array.from(
          new Set([
            ...(Array.isArray(res.available_years) ? res.available_years : []),
            currentYearStr,
            prevYearStr
          ])
        ).sort((a, b) => Number(b) - Number(a));
        setAssessmentData({
          available_years: mergedYears,
          tests: Array.isArray(res.tests) ? res.tests : []
        });
      }
    } catch (err) {
      const errMsg = String(err?.message || '');
      if (/502|503|504|unavailable/i.test(errMsg)) {
        setAssessmentError('Assessment analytics service is waking up. Please click refresh in a few seconds.');
      } else {
        setAssessmentError(errMsg || 'Unable to load assessment marks analytics right now.');
      }
    } finally {
      setAssessmentLoading(false);
    }
  }, [currentYearStr, prevYearStr]);

  useEffect(() => {
    loadAssessmentAnalytics(assessmentYear);
  }, [assessmentYear, loadAssessmentAnalytics]);

  // Derived student analytics: per-class counts + 2-year class addition comparison
  const studentAnalytics = useMemo(() => {
    const classCounts = {};
    const yearSet = new Set([currentYearStr, prevYearStr, String(currentYearNum - 2)]);
    const byClassAndYear = {};
    const tierBuckets = {
      Foundation: 0,
      Preparatory: 0,
      Aspire: 0,
      'Aspire Plus': 0
    };

    students.forEach((st) => {
      const cls = (st.grade || st.className || 'Unassigned').trim();
      const yr = extractStudentYear(st);
      yearSet.add(yr);

      classCounts[cls] = (classCounts[cls] || 0) + 1;
      if (!byClassAndYear[cls]) byClassAndYear[cls] = {};
      byClassAndYear[cls][yr] = (byClassAndYear[cls][yr] || 0) + 1;

      const lower = cls.toLowerCase();
      const numMatch = lower.match(/\d+/);
      const num = numMatch ? parseInt(numMatch[0], 10) : 0;
      if (lower.includes('play') || lower.includes('lkg') || lower.includes('ukg') || (num >= 1 && num <= 2)) {
        tierBuckets.Foundation += 1;
      } else if (num >= 3 && num <= 5) {
        tierBuckets.Preparatory += 1;
      } else if (num >= 6 && num <= 8) {
        tierBuckets.Aspire += 1;
      } else {
        tierBuckets['Aspire Plus'] += 1;
      }
    });

    const sortedClassKeys = Object.keys(classCounts).sort((a, b) => {
      const diff = classSortOrder(a) - classSortOrder(b);
      return diff !== 0 ? diff : a.localeCompare(b);
    });

    const classBars = sortedClassKeys.length > 0
      ? sortedClassKeys.map((label) => ({ label, count: classCounts[label] }))
      : [
          { label: 'Gr 3-5', count: 0 },
          { label: 'Gr 6-8', count: 0 },
          { label: 'Gr 9-10', count: 0 },
          { label: 'Gr 11-12', count: 0 }
        ];

    const maxClassBar = Math.max(1, ...classBars.map((b) => b.count));

    const compareRows = (sortedClassKeys.length > 0 ? sortedClassKeys : ['Gr 3-5', 'Gr 6-8', 'Gr 9-10', 'Gr 11-12']).map((cls) => {
      const countA = byClassAndYear[cls]?.[compareYearA] || 0;
      const countB = byClassAndYear[cls]?.[compareYearB] || 0;
      return {
        label: cls,
        countA,
        countB,
        delta: countB - countA
      };
    });

    const maxCompare = Math.max(1, ...compareRows.map((r) => Math.max(r.countA, r.countB)));
    const totalA = compareRows.reduce((s, r) => s + r.countA, 0);
    const totalB = compareRows.reduce((s, r) => s + r.countB, 0);

    const studentYears = Array.from(yearSet).sort((a, b) => Number(b) - Number(a));
    const tierChips = [
      { key: 'Foundation', color: '#0284c7', bg: '#e0f2fe', value: tierBuckets.Foundation },
      { key: 'Preparatory', color: '#7c3aed', bg: '#ede9fe', value: tierBuckets.Preparatory },
      { key: 'Aspire', color: '#d97706', bg: '#fef3c7', value: tierBuckets.Aspire },
      { key: 'Aspire Plus', color: '#059669', bg: '#d1fae5', value: tierBuckets['Aspire Plus'] }
    ];

    return {
      classBars,
      maxClassBar,
      compareRows,
      maxCompare,
      totalA,
      totalB,
      studentYears,
      tierChips
    };
  }, [students, compareYearA, compareYearB, currentYearNum, currentYearStr, prevYearStr]);

  const barPalette = [
    ['#38bdf8', '#2563eb'],
    ['#818cf8', '#4f46e5'],
    ['#f472b6', '#db2777'],
    ['#34d399', '#059669'],
    ['#fbbf24', '#d97706'],
    ['#a78bfa', '#7c3aed']
  ];

  const verifiedCertCount = students.filter((r) => (r.status || '').includes('Verified')).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <style>{`
        @keyframes dashBarExpand {
          from { transform: scaleX(0.06); opacity: 0.35; }
          to { transform: scaleX(1); opacity: 1; }
        }
        .dash-anim-bar {
          transform-origin: left center;
          animation: dashBarExpand 0.72s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .dash-card-hover {
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease;
        }
        .dash-card-hover:hover {
          transform: translateY(-2px);
          box-shadow: 0 20px 38px -16px rgba(61, 19, 163, 0.18) !important;
        }
        @media (prefers-reduced-motion: reduce) {
          .dash-anim-bar { animation: none !important; }
        }
        .dash-class-bar-row {
          display: grid;
          grid-template-columns: minmax(80px, 145px) 1fr minmax(92px, 130px);
          align-items: center;
          gap: 12px;
        }
        @media (max-width: 560px) {
          .dash-card-pad {
            padding: 16px 14px !important;
            border-radius: 16px !important;
          }
          .dash-class-bar-row {
            grid-template-columns: 1fr auto;
            gap: 6px 10px;
          }
          .dash-class-bar-track {
            grid-column: 1 / -1;
            order: 3;
          }
        }
      `}</style>

      {/* CARD 1: INSTITUTIONAL PARTNER HEADER + MODULE ACCESS & QUOTAS (FROM IMAGE) */}
      <div
        className="dash-card-hover dash-card-pad"
        style={{
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(145deg, #ffffff 0%, #f8faff 100%)',
          border: '1px solid #dbeafe',
          borderRadius: '22px',
          padding: '1.5rem 1.75rem',
          boxShadow: '0 20px 44px -18px rgba(79, 70, 229, 0.16), 0 4px 12px rgba(15, 23, 42, 0.04)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.1rem'
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '5px',
            background: 'linear-gradient(90deg, #0ea5e9 0%, #6366f1 35%, #ec4899 70%, #f59e0b 100%)'
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem', flexWrap: 'wrap' }}>
          <div
            style={{
              width: '58px',
              height: '58px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 10px 24px -4px rgba(79, 70, 229, 0.35)',
              flexShrink: 0
            }}
          >
            <School size={28} color="#ffffff" />
          </div>
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
              <span className="badge badge-gold">VERIFIED INSTITUTIONAL PARTNER</span>
              {schoolProfile.schoolCode && (
                <span style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.03em', background: '#e0f2fe', border: '1px solid #bae6fd', color: '#0369a1', padding: '0.18rem 0.65rem', borderRadius: '999px' }}>
                  CODE: {schoolProfile.schoolCode}
                </span>
              )}
              <span
                style={{
                  background: schoolProfile.schoolRole === 'TEACHER' ? '#fef3c7' : schoolProfile.schoolRole === 'TECHNIK_COORDINATOR' ? '#ccfbf1' : '#e0e7ff',
                  color: schoolProfile.schoolRole === 'TEACHER' ? '#b45309' : schoolProfile.schoolRole === 'TECHNIK_COORDINATOR' ? '#0f766e' : '#3730a3',
                  border: `1px solid ${schoolProfile.schoolRole === 'TEACHER' ? '#fde68a' : schoolProfile.schoolRole === 'TECHNIK_COORDINATOR' ? '#99f6e4' : '#c7d2fe'}`,
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 800
                }}
              >
                {schoolProfile.schoolRole === 'TEACHER'
                  ? 'ROLE: TEACHER'
                  : schoolProfile.schoolRole === 'TECHNIK_COORDINATOR'
                    ? 'ROLE: TECHNIK COORDINATOR'
                    : 'ROLE: SCHOOL ADMIN'}
              </span>
            </div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', textTransform: 'capitalize', lineHeight: 1.18, margin: '0 0 0.2rem' }}>
              {loadingProfile && !schoolProfile.schoolName ? 'Loading School Details...' : (schoolProfile.schoolName || 'School Dashboard')}
            </h1>
            <p style={{ margin: 0, fontSize: '0.84rem', color: '#475569', fontWeight: 500 }}>
              {[
                schoolProfile.city && schoolProfile.state ? `${schoolProfile.city}, ${schoolProfile.state}` : (schoolProfile.city || schoolProfile.state),
                schoolProfile.principalName ? `Principal: ${schoolProfile.principalName}` : null,
                coordinator.name ? `Coordinator: ${coordinator.name}` : null
              ].filter(Boolean).join(' | ')}
            </p>
          </div>
        </div>

        {/* KPI Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', paddingTop: '0.85rem', borderTop: '1px solid #e2e8f0' }}>
          <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', color: '#0369a1', borderRadius: '12px', padding: '0.48rem 0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem' }}>
            <Users size={16} color="#0284c7" />
            <span>Total Enrolled: <strong>{students.length} Students</strong></span>
          </div>
          <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', color: '#0f766e', borderRadius: '12px', padding: '0.48rem 0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem' }}>
            <UserCheck size={16} color="#0d9488" />
            <span>
              {schoolProfile.olympiadAccess || schoolProfile.prideAwardAccess ? 'Coordinators & Teachers:' : 'Handling Teachers:'}{' '}
              <strong>{coordinatorsCount || (coordinator.name ? 1 : 0)}</strong>
            </span>
          </div>
          <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#047857', borderRadius: '12px', padding: '0.48rem 0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem' }}>
            <FileCheck size={16} color="#059669" />
            <span>Verified Certificates: <strong>{verifiedCertCount}</strong></span>
          </div>
          {schoolProfile.prideAwardAccess && (
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', borderRadius: '12px', padding: '0.48rem 0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem' }}>
              <Trophy size={16} color="#d97706" />
              <span>Pride Award Quota: <strong>{prideNominations.length}/8</strong></span>
            </div>
          )}
        </div>
      </div>

      {/* GRAPH 1: NUMBER OF STUDENTS IN EACH CLASS (HORIZONTAL GRAPH) */}
      <div
        className="dash-card-hover dash-card-pad"
        style={{
          background: 'linear-gradient(155deg, #ffffff 0%, #f0f9ff 100%)',
          borderRadius: '20px',
          border: '1px solid #bae6fd',
          padding: '22px 24px',
          boxShadow: '0 12px 30px -14px rgba(14, 165, 233, 0.2)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ width: 42, height: 42, borderRadius: '12px', background: 'linear-gradient(135deg, #0ea5e9 0%, #4f46e5 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 18px -6px rgba(37, 99, 235, 0.45)' }}>
              <BarChart3 size={20} />
            </span>
            <div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>Students in Each Class</div>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Live horizontal student enrollment distribution across all classes</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            {studentAnalytics.tierChips.map((chip) => (
              <span key={chip.key} style={{ padding: '4px 10px', borderRadius: '999px', background: chip.bg, color: chip.color, fontSize: '0.73rem', fontWeight: 700 }}>
                {chip.key}: {chip.value}
              </span>
            ))}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '5px 12px', borderRadius: '999px', background: '#0284c7', color: '#ffffff', fontSize: '0.76rem', fontWeight: 800 }}>
              <Users size={13} /> {students.length} Total Students
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '11px', background: '#ffffff', borderRadius: '14px', border: '1px solid #e0f2fe', padding: '16px 18px' }}>
          {studentAnalytics.classBars.map((item, idx) => {
            const fillPct = item.count === 0 ? 4 : Math.max(8, Math.round((item.count / studentAnalytics.maxClassBar) * 100));
            const sharePct = students.length > 0 ? Math.round((item.count / students.length) * 100) : 0;
            const [c1, c2] = barPalette[idx % barPalette.length];
            return (
              <div
                key={item.label}
                className="dash-class-bar-row"
              >
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {item.label}
                </span>
                <div className="dash-class-bar-track" style={{ width: '100%', height: '24px', borderRadius: '999px', background: '#f1f5f9', overflow: 'hidden', padding: '3px', border: '1px solid #e2e8f0' }}>
                  <div
                    className="dash-anim-bar"
                    style={{
                      width: `${fillPct}%`,
                      height: '100%',
                      borderRadius: '999px',
                      background: `linear-gradient(90deg, ${c1} 0%, ${c2} 100%)`,
                      boxShadow: `0 4px 12px -3px ${c2}66`,
                      animationDelay: `${idx * 60}ms`
                    }}
                  />
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.8rem', fontWeight: 800, color: '#334155', whiteSpace: 'nowrap' }}>
                  {item.count} {item.count === 1 ? 'student' : 'students'}
                  {students.length > 0 && <span style={{ color: '#64748b', fontWeight: 600 }}> ({sharePct}%)</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* GRAPH 2 & GRAPH 3 TWO-COLUMN GRID */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '20px' }}>
        {/* GRAPH 2: 2-YEAR CLASS STUDENT ADDITION COMPARISON */}
        <div
          className="dash-card-hover"
          style={{
            background: 'linear-gradient(155deg, #ffffff 0%, #f5f3ff 100%)',
            borderRadius: '20px',
            border: '1px solid #ddd6fe',
            padding: '22px',
            boxShadow: '0 12px 30px -14px rgba(124, 58, 237, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ width: 38, height: 38, borderRadius: '11px', background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <GitCompare size={18} />
              </span>
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>2-Year Class Enrollment Comparison</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Students added per class between selected years</div>
              </div>
            </div>

            {/* Dual Year Filters */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <select
                aria-label="Comparison Year A"
                value={compareYearA}
                onChange={(e) => setCompareYearA(e.target.value)}
                style={selectStyle}
              >
                {studentAnalytics.studentYears.map((yr) => (
                  <option key={`a-${yr}`} value={yr}>{yr}</option>
                ))}
              </select>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>vs</span>
              <select
                aria-label="Comparison Year B"
                value={compareYearB}
                onChange={(e) => setCompareYearB(e.target.value)}
                style={selectStyle}
              >
                {studentAnalytics.studentYears.map((yr) => (
                  <option key={`b-${yr}`} value={yr}>{yr}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Legend & Year Totals */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '10px 14px', borderRadius: '12px', background: '#ffffff', border: '1px solid #ede9fe' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.78rem', fontWeight: 700 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#6d28d9' }}>
                <span style={{ width: 10, height: 10, borderRadius: '3px', background: '#a78bfa' }} />
                {compareYearA}: {studentAnalytics.totalA} added
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#0369a1' }}>
                <span style={{ width: 10, height: 10, borderRadius: '3px', background: '#0ea5e9' }} />
                {compareYearB}: {studentAnalytics.totalB} added
              </span>
            </div>
            <span style={{ padding: '3px 10px', borderRadius: '999px', fontSize: '0.73rem', fontWeight: 800, background: studentAnalytics.totalB >= studentAnalytics.totalA ? '#d1fae5' : '#fef3c7', color: studentAnalytics.totalB >= studentAnalytics.totalA ? '#065f46' : '#92400e' }}>
              Net Change: {studentAnalytics.totalB - studentAnalytics.totalA >= 0 ? `+${studentAnalytics.totalB - studentAnalytics.totalA}` : studentAnalytics.totalB - studentAnalytics.totalA}
            </span>
          </div>

          {/* Paired Comparison Bars */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: '#ffffff', borderRadius: '14px', border: '1px solid #ede9fe', padding: '14px 16px' }}>
            {studentAnalytics.compareRows.map((row, idx) => {
              const wA = row.countA === 0 ? 4 : Math.max(8, Math.round((row.countA / studentAnalytics.maxCompare) * 100));
              const wB = row.countB === 0 ? 4 : Math.max(8, Math.round((row.countB / studentAnalytics.maxCompare) * 100));
              return (
                <div key={row.label} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
                    <strong style={{ color: '#0f172a' }}>{row.label}</strong>
                    <span style={{ fontWeight: 700, color: row.delta > 0 ? '#059669' : row.delta < 0 ? '#d97706' : '#64748b', fontSize: '0.75rem' }}>
                      {compareYearA}: {row.countA} • {compareYearB}: {row.countB} ({row.delta >= 0 ? `+${row.delta}` : row.delta})
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ height: '10px', borderRadius: '999px', background: '#f1f5f9', overflow: 'hidden' }}>
                      <div className="dash-anim-bar" style={{ width: `${wA}%`, height: '100%', borderRadius: '999px', background: 'linear-gradient(90deg, #c4b5fd, #8b5cf6)', animationDelay: `${idx * 50}ms` }} />
                    </div>
                    <div style={{ height: '10px', borderRadius: '999px', background: '#f1f5f9', overflow: 'hidden' }}>
                      <div className="dash-anim-bar" style={{ width: `${wB}%`, height: '100%', borderRadius: '999px', background: 'linear-gradient(90deg, #38bdf8, #2563eb)', animationDelay: `${idx * 50 + 40}ms` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* GRAPH 3: CONDUCTED ASSESSMENT TESTS & STUDENT MARKS RANGE BY YEAR */}
        <div
          className="dash-card-hover"
          style={{
            background: 'linear-gradient(155deg, #ffffff 0%, #ecfdf5 100%)',
            borderRadius: '20px',
            border: '1px solid #a7f3d0',
            padding: '22px',
            boxShadow: '0 12px 30px -14px rgba(16, 185, 129, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ width: 38, height: 38, borderRadius: '11px', background: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <Award size={18} />
              </span>
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>Assessment Marks Range by Test</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Min, average, max marks &amp; student score bands per test</div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Calendar size={14} color="#059669" />
              <select
                aria-label="Assessment Year Filter"
                value={assessmentYear}
                onChange={(e) => setAssessmentYear(e.target.value)}
                style={selectStyle}
              >
                {assessmentData.available_years.map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
                <option value="All">All Years</option>
              </select>
              <button
                type="button"
                onClick={() => loadAssessmentAnalytics(assessmentYear)}
                title="Refresh Assessment Analytics"
                style={{
                  padding: '6px 9px',
                  borderRadius: '9px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center'
                }}
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          {assessmentError && (
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '0.8rem', fontWeight: 600 }}>
              {assessmentError}
            </div>
          )}

          {assessmentLoading ? (
            <div style={{ padding: '40px 20px', textAlign: 'center', background: '#ffffff', borderRadius: '14px', border: '1px solid #d1fae5', color: '#64748b' }}>
              <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 8px', color: '#059669' }} />
              Loading assessment marks analytics for {assessmentYear}...
            </div>
          ) : assessmentData.tests.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', background: '#ffffff', borderRadius: '14px', border: '1px dashed #a7f3d0', color: '#475569' }}>
              <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
                No Assessments Conducted in {assessmentYear}
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: '#64748b' }}>
                Conduct or evaluate an assessment under the Academic module to visualize per-test marks ranges here.
              </p>
              {typeof onNavigateTab === 'function' && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('academic-assessment')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 14px',
                    borderRadius: '999px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
                    color: '#ffffff',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Open Academic Module <ArrowRight size={13} />
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: '#ffffff', borderRadius: '14px', border: '1px solid #d1fae5', padding: '14px 16px' }}>
              {assessmentData.tests.map((test, idx) => {
                const maxM = Number(test.max_marks) || 100;
                const low = Number(test.min_marks) || 0;
                const avg = Number(test.avg_marks) || 0;
                const high = Number(test.max_marks_scored) || 0;
                const leftPct = Math.max(0, Math.min(100, Math.round((low / maxM) * 100)));
                const rightPct = Math.max(leftPct, Math.min(100, Math.round((high / maxM) * 100)));
                const spanPct = test.evaluated_count > 0 ? Math.max(4, rightPct - leftPct) : 0;
                const avgPct = Math.max(0, Math.min(100, Math.round((avg / maxM) * 100)));
                const buckets = test.range_buckets || {};

                return (
                  <div key={test.id || idx} style={{ padding: '12px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '6px' }}>
                      <div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>{test.test_name}</div>
                        <div style={{ fontSize: '0.73rem', color: '#64748b', fontWeight: 600 }}>
                          {[test.class_name, test.subject, test.conducted_date].filter(Boolean).join(' • ') || `Year ${test.year}`}
                        </div>
                      </div>
                      <span style={{ padding: '3px 9px', borderRadius: '999px', background: '#dcfce7', color: '#166534', fontSize: '0.72rem', fontWeight: 800 }}>
                        {test.evaluated_count} Evaluated • Max {maxM}m
                      </span>
                    </div>

                    {/* Marks Range Bar (Min -> Max with Avg Marker) */}
                    {test.evaluated_count > 0 ? (
                      <>
                        <div style={{ position: 'relative', height: '16px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
                          <div
                            className="dash-anim-bar"
                            style={{
                              position: 'absolute',
                              left: `${leftPct}%`,
                              width: `${spanPct}%`,
                              height: '100%',
                              borderRadius: '999px',
                              background: 'linear-gradient(90deg, #f59e0b 0%, #10b981 55%, #0284c7 100%)'
                            }}
                          />
                          <div
                            title={`Average: ${avg} / ${maxM}`}
                            style={{
                              position: 'absolute',
                              left: `calc(${avgPct}% - 4px)`,
                              top: '2px',
                              width: '8px',
                              height: '12px',
                              borderRadius: '4px',
                              background: '#0f172a',
                              border: '2px solid #ffffff'
                            }}
                          />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '0.74rem', fontWeight: 700, color: '#334155' }}>
                          <span>Min Marks: <strong style={{ color: '#d97706' }}>{low}</strong></span>
                          <span>Avg Marks: <strong style={{ color: '#059669' }}>{avg}</strong></span>
                          <span>Max Marks Scored: <strong style={{ color: '#0284c7' }}>{high}</strong> / {maxM}</span>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#fee2e2', color: '#991b1b', fontSize: '0.7rem', fontWeight: 700 }}>0–40%: {buckets['0_40'] || 0}</span>
                          <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#fef3c7', color: '#92400e', fontSize: '0.7rem', fontWeight: 700 }}>41–60%: {buckets['41_60'] || 0}</span>
                          <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#dbeafe', color: '#1e40af', fontSize: '0.7rem', fontWeight: 700 }}>61–80%: {buckets['61_80'] || 0}</span>
                          <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#d1fae5', color: '#065f46', fontSize: '0.7rem', fontWeight: 700 }}>81–100%: {buckets['81_100'] || 0}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: '0.76rem', color: '#64748b', fontStyle: 'italic' }}>
                        Test created; waiting for student evaluations to compute marks range.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const selectStyle = {
  padding: '6px 10px',
  borderRadius: '9px',
  border: '1px solid #cbd5e1',
  backgroundColor: '#ffffff',
  color: '#0f172a',
  colorScheme: 'light',
  fontSize: '0.8rem',
  fontWeight: 700,
  cursor: 'pointer'
};
