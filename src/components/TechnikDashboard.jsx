import React, { useMemo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  Trophy,
  UserCheck,
  BellRing,
  Users,
  ArrowRight,
  Unlock,
  CheckCircle2,
  BarChart3,
  TrendingUp,
  School
} from 'lucide-react';

/**
 * ============================================================================
 * Function      : TechnikDashboard
 * Module / Part : Administration Command Dashboard (TechnikPortal -> Dashboard Tab)
 * Used In Pages : /admin, /technik-portal (TechnikPortal.jsx)
 * Description   : Renders the executive Administration Portal dashboard with
 *                 Total Registered Schools, New Registered Schools Joined in
 *                 the Previous Year, the four primary portal KPI cards (Pride
 *                 Nominations, Olympiad Registered Students, News & Event Updates,
 *                 Conducting Professionals), and a responsive year-wise school
 *                 registration trend breakdown.
 * Parameters    : {
 *   schoolsList, totalPrideCount, pendingPrideCount, totalOlympiadCount,
 *   newsEventsCount, totalNewsCount, totalEventsCount, adminUsersCount,
 *   onNavigateTab
 * }
 * Returns       : JSX.Element — Animated, mobile-responsive Technik Olympiad dashboard
 * Conditions    :
 *   - Condition 1: Computes currentYear and previousYear (currentYear - 1) dynamically from Date.
 *   - Condition 2: Parses each school's createdAt timestamp safely, skipping invalid dates.
 *   - Condition 3: Provides interactive card & button navigation into target portal modules.
 * Side Effects  : None (pure derived memoized analytics and navigation callbacks).
 * ============================================================================
 */
export default function TechnikDashboard({
  schoolsList = [],
  totalPrideCount = 0,
  pendingPrideCount = 0,
  totalOlympiadCount = 0,
  newsEventsCount = 0,
  totalNewsCount = 0,
  totalEventsCount = 0,
  adminUsersCount = 0,
  onNavigateTab
}) {
  const [nowYear] = useState(() => new Date().getFullYear());

  /**
   * ============================================================================
   * Memo          : schoolMetrics
   * Module / Part : TechnikDashboard / School Onboarding & Access Aggregator
   * Description   : Aggregates total registered schools, previous-year new
   *                 registrations, current-year registrations, module unlock
   *                 counts, and year-wise bar distribution from schoolsList.
   * ============================================================================
   */
  const schoolMetrics = useMemo(() => {
    const prevYear = nowYear - 1;
    const yearMap = new Map();
    yearMap.set(prevYear, 0);
    yearMap.set(nowYear, 0);

    let prevYearCount = 0;
    let currYearCount = 0;
    let verifiedCount = 0;
    let olympiadUnlockedCount = 0;
    let prideUnlockedCount = 0;
    let linkedStudentsSum = 0;

    schoolsList.forEach((s) => {
      if (s.isVerified) verifiedCount += 1;
      if (s.olympiadAccess) olympiadUnlockedCount += 1;
      if (s.prideAwardAccess) prideUnlockedCount += 1;
      linkedStudentsSum += Number(s.studentCount) || 0;

      if (s.createdAt) {
        const dt = new Date(s.createdAt);
        if (!Number.isNaN(dt.getTime())) {
          const yr = dt.getFullYear();
          yearMap.set(yr, (yearMap.get(yr) || 0) + 1);
          if (yr === prevYear) prevYearCount += 1;
          if (yr === nowYear) currYearCount += 1;
        }
      }
    });

    const yearlyBars = Array.from(yearMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([year, count]) => ({
        year,
        count,
        isPrevYear: year === prevYear,
        isCurrYear: year === nowYear
      }));

    const maxYearCount = Math.max(1, ...yearlyBars.map((b) => b.count));

    return {
      nowYear,
      prevYear,
      totalSchools: schoolsList.length,
      prevYearCount,
      currYearCount,
      verifiedCount,
      olympiadUnlockedCount,
      prideUnlockedCount,
      linkedStudentsSum,
      yearlyBars,
      maxYearCount
    };
  }, [schoolsList, nowYear]);

  const recentSchools = useMemo(() => {
    return [...schoolsList]
      .sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      })
      .slice(0, 6);
  }, [schoolsList]);

  const goTab = (tabId) => {
    if (typeof onNavigateTab === 'function') {
      onNavigateTab(tabId);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <style>{`
        @keyframes tDashFadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes tDashBarGrow {
          from { transform: scaleX(0.06); opacity: 0.35; }
          to { transform: scaleX(1); opacity: 1; }
        }
        .tdash-school-hero-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
          gap: 14px;
        }
        .tdash-kpi-four-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }
        .tdash-card-interactive {
          cursor: pointer;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease, border-color 0.25s ease;
          animation: tDashFadeUp 0.45s ease both;
        }
        .tdash-card-interactive:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 32px -12px rgba(79, 70, 229, 0.22);
          border-color: #a5b4fc !important;
        }
        .tdash-bar-fill {
          transform-origin: left center;
          animation: tDashBarGrow 0.72s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .tdash-analytics-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
          gap: 16px;
        }
        .tdash-year-row {
          display: grid;
          grid-template-columns: minmax(76px, 110px) 1fr minmax(84px, 115px);
          align-items: center;
          gap: 12px;
        }
        @media (max-width: 1120px) {
          .tdash-kpi-four-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 640px) {
          .tdash-kpi-four-grid {
            grid-template-columns: 1fr;
          }
          .tdash-panel-pad {
            padding: 16px 14px !important;
          }
          .tdash-year-row {
            grid-template-columns: 1fr auto;
            gap: 6px 10px;
          }
          .tdash-year-track {
            grid-column: 1 / -1;
            order: 3;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .tdash-card-interactive,
          .tdash-bar-fill {
            animation: none !important;
            transition: none !important;
            transform: none !important;
          }
        }
      `}</style>

      {/* SECTION 1: FEATURED SCHOOL REGISTRATION CARDS */}
      <div className="tdash-school-hero-grid" aria-label="School registration summary">
        {/* Card A: Total Number of Registered Schools */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => goTab('school-access')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              goTab('school-access');
            }
          }}
          className="tdash-card-interactive tdash-panel-pad"
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: 'linear-gradient(145deg, #ffffff 0%, #eef2ff 100%)',
            border: '1px solid #c7d2fe',
            borderRadius: '18px',
            padding: '20px 22px',
            boxShadow: '0 12px 28px -16px rgba(79, 70, 229, 0.25)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#4338ca' }}>
                Total Registered Schools
              </div>
              <div style={{ fontSize: '2.1rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.15, marginTop: '6px', letterSpacing: '-0.03em' }}>
                {schoolMetrics.totalSchools}
              </div>
            </div>
            <div style={{ width: 44, height: 44, borderRadius: '14px', background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 8px 18px -4px rgba(79, 70, 229, 0.45)' }}>
              <Building2 size={21} />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingTop: '10px', borderTop: '1px solid rgba(99, 102, 241, 0.14)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: '#ffffff', color: '#3730a3', border: '1px solid #c7d2fe' }}>
                {schoolMetrics.verifiedCount} verified
              </span>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                {schoolMetrics.linkedStudentsSum} students linked
              </span>
            </div>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#4338ca', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              Manage <ArrowRight size={13} />
            </span>
          </div>
        </div>

        {/* Card B: New Registered Schools Joined in Previous Year */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => goTab('school-access')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              goTab('school-access');
            }
          }}
          className="tdash-card-interactive tdash-panel-pad"
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: 'linear-gradient(145deg, #ffffff 0%, #ecfdf5 100%)',
            border: '1px solid #a7f3d0',
            borderRadius: '18px',
            padding: '20px 22px',
            boxShadow: '0 12px 28px -16px rgba(5, 150, 105, 0.22)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '12px',
            animationDelay: '60ms'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#047857' }}>
                New Registered Schools Joined ({schoolMetrics.prevYear})
              </div>
              <div style={{ fontSize: '2.1rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.15, marginTop: '6px', letterSpacing: '-0.03em' }}>
                {schoolMetrics.prevYearCount}
              </div>
            </div>
            <div style={{ width: 44, height: 44, borderRadius: '14px', background: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 8px 18px -4px rgba(5, 150, 105, 0.42)' }}>
              <CalendarDays size={21} />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingTop: '10px', borderTop: '1px solid rgba(5, 150, 105, 0.14)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: '#ffffff', color: '#065f46', border: '1px solid #a7f3d0' }}>
                Previous year ({schoolMetrics.prevYear})
              </span>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd' }}>
                {schoolMetrics.currYearCount} joined in {schoolMetrics.nowYear}
              </span>
            </div>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#047857', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              View registry <ArrowRight size={13} />
            </span>
          </div>
        </div>
      </div>

      {/* SECTION 2: PORTAL OVERVIEW KPI CARDS (BROUGHT TO DASHBOARD) */}
      <section className="tdash-kpi-four-grid" aria-label="Portal KPI statistics">
        <div
          role="button"
          tabIndex={0}
          onClick={() => goTab('pride-nominations')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              goTab('pride-nominations');
            }
          }}
          className="portal-kpi-card tdash-card-interactive"
        >
          <div className="portal-kpi-top">
            <span className="portal-kpi-label">Pride award nominations</span>
            <div className="portal-kpi-icon kpi-icon-indigo"><Trophy size={15} /></div>
          </div>
          <div className="portal-kpi-num">{totalPrideCount}</div>
          <div className={`portal-kpi-badge ${pendingPrideCount > 0 ? 'kpi-badge-amber' : 'kpi-badge-emerald'}`}>
            {pendingPrideCount > 0 ? `${pendingPrideCount} pending review` : 'All reviewed'}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => goTab('olympiad-registrations')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              goTab('olympiad-registrations');
            }
          }}
          className="portal-kpi-card tdash-card-interactive"
        >
          <div className="portal-kpi-top">
            <span className="portal-kpi-label">Olympiad registered students</span>
            <div className="portal-kpi-icon kpi-icon-emerald"><UserCheck size={15} /></div>
          </div>
          <div className="portal-kpi-num">{totalOlympiadCount}</div>
          <div className="portal-kpi-badge kpi-badge-emerald">Active registry</div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => goTab('news-events')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              goTab('news-events');
            }
          }}
          className="portal-kpi-card tdash-card-interactive"
        >
          <div className="portal-kpi-top">
            <span className="portal-kpi-label">News &amp; event updates</span>
            <div className="portal-kpi-icon kpi-icon-blue"><BellRing size={15} /></div>
          </div>
          <div className="portal-kpi-num">{newsEventsCount}</div>
          <div className="portal-kpi-badge kpi-badge-blue">{totalNewsCount} news • {totalEventsCount} events</div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => goTab('admin-users')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              goTab('admin-users');
            }
          }}
          className="portal-kpi-card tdash-card-interactive"
        >
          <div className="portal-kpi-top">
            <span className="portal-kpi-label">Conducting professionals</span>
            <div className="portal-kpi-icon kpi-icon-purple"><Users size={15} /></div>
          </div>
          <div className="portal-kpi-num">{adminUsersCount}</div>
          <div className="portal-kpi-badge kpi-badge-purple">Verified conductors</div>
        </div>
      </section>

      {/* SECTION 3: YEAR-WISE SCHOOL ONBOARDING GRAPH & RECENT INSTITUTIONS */}
      <div className="tdash-analytics-grid">
        {/* Year-Wise School Registration Graph */}
        <div
          className="tdash-panel-pad"
          style={{
            background: '#ffffff',
            borderRadius: '18px',
            border: '1px solid #e2e8f0',
            padding: '20px 22px',
            boxShadow: '0 8px 24px -12px rgba(15, 23, 42, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ width: 38, height: 38, borderRadius: '11px', background: 'linear-gradient(135deg, #4f46e5 0%, #0ea5e9 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <BarChart3 size={18} />
              </span>
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>Schools Registered by Year</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                  Comparing previous year ({schoolMetrics.prevYear}) vs {schoolMetrics.nowYear} onboarding
                </div>
              </div>
            </div>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px', borderRadius: '999px', background: '#eef2ff', color: '#4338ca', fontSize: '0.73rem', fontWeight: 700 }}>
              <TrendingUp size={13} /> {schoolMetrics.totalSchools} total
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '14px 16px' }}>
            {schoolMetrics.yearlyBars.map((bar, idx) => {
              const fillPct = bar.count === 0 ? 4 : Math.max(10, Math.round((bar.count / schoolMetrics.maxYearCount) * 100));
              const gradient = bar.isPrevYear
                ? 'linear-gradient(90deg, #059669 0%, #14b8a6 100%)'
                : bar.isCurrYear
                  ? 'linear-gradient(90deg, #4f46e5 0%, #8b5cf6 100%)'
                  : 'linear-gradient(90deg, #0284c7 0%, #38bdf8 100%)';
              return (
                <div key={bar.year} className="tdash-year-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a' }}>{bar.year}</span>
                    {bar.isPrevYear && (
                      <span style={{ fontSize: '0.66rem', fontWeight: 700, padding: '2px 6px', borderRadius: '999px', background: '#dcfce7', color: '#047857' }}>
                        Prev
                      </span>
                    )}
                    {bar.isCurrYear && (
                      <span style={{ fontSize: '0.66rem', fontWeight: 700, padding: '2px 6px', borderRadius: '999px', background: '#e0e7ff', color: '#4338ca' }}>
                        Now
                      </span>
                    )}
                  </div>
                  <div className="tdash-year-track" style={{ width: '100%', height: '22px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden', padding: '3px' }}>
                    <div
                      className="tdash-bar-fill"
                      style={{
                        width: `${fillPct}%`,
                        height: '100%',
                        borderRadius: '999px',
                        background: gradient,
                        animationDelay: `${idx * 70}ms`
                      }}
                    />
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.8rem', fontWeight: 800, color: '#334155', whiteSpace: 'nowrap' }}>
                    {bar.count} {bar.count === 1 ? 'school' : 'schools'}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '4px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, padding: '5px 11px', borderRadius: '10px', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
              <Unlock size={13} /> Olympiad Access: {schoolMetrics.olympiadUnlockedCount}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, padding: '5px 11px', borderRadius: '10px', background: '#f5f3ff', color: '#6d28d9', border: '1px solid #ddd6fe' }}>
              <Trophy size={13} /> Pride Access: {schoolMetrics.prideUnlockedCount}
            </span>
          </div>
        </div>

        {/* Recent Registered Schools Snapshot */}
        <div
          className="tdash-panel-pad"
          style={{
            background: '#ffffff',
            borderRadius: '18px',
            border: '1px solid #e2e8f0',
            padding: '20px 22px',
            boxShadow: '0 8px 24px -12px rgba(15, 23, 42, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ width: 38, height: 38, borderRadius: '11px', background: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <School size={18} />
              </span>
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>Recently Registered Schools</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Latest institutional sign-ups &amp; portal activation state</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => goTab('school-access')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '9px',
                border: '1px solid #c7d2fe',
                background: '#eef2ff',
                color: '#4338ca',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Open School Access <ArrowRight size={13} />
            </button>
          </div>

          {recentSchools.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', borderRadius: '12px', background: '#f8fafc', border: '1px dashed #cbd5e1', color: '#64748b', fontSize: '0.84rem' }}>
              No schools registered yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {recentSchools.map((s) => {
                const joinedLabel = s.createdAt
                  ? new Date(s.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                  : '—';
                return (
                  <div
                    key={s.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      flexWrap: 'wrap',
                      padding: '10px 12px',
                      borderRadius: '12px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0'
                    }}
                  >
                    <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {s.schoolName}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: '#64748b' }}>
                        {s.schoolCode || 'No Code'} • Joined {joinedLabel}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 8px',
                          borderRadius: '999px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          background: s.olympiadAccess ? '#dcfce7' : '#f1f5f9',
                          color: s.olympiadAccess ? '#166534' : '#475569'
                        }}
                      >
                        <CheckCircle2 size={11} /> {s.olympiadAccess ? 'Olympiad Active' : 'Academic Only'}
                      </span>
                    </div>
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
