import React, { useMemo } from 'react';
import { BarChart3, Users } from 'lucide-react';

/**
 * ============================================================================
 * Function      : SchoolAnalyticsGraphs
 * Module / Part : SchoolAnalyticsGraphs (All Students Horizontal Graph)
 * Used In Pages : /schools (Schools.jsx -> All Students tab only)
 * Description   : Renders a full-width, vibrant light-themed horizontal animated
 *                 bar graph illustrating grade-wise student distribution across
 *                 the school's enrolled student roster, accompanied by division
 *                 tier summary badges.
 * Parameters    : { students = [] } - Active enrolled students array for this school
 * Returns       : JSX.Element - Full-width horizontal animated grade distribution graph card
 * Conditions    :
 *   - Condition 1: Groups students by grade/className cleanly when students exist, or displays balanced placeholder grade bands (`Gr 3-5` to `Gr 11-12`) when 0 students are enrolled.
 *   - Condition 2: Computes relative bar widths against the highest grade count so the leading grade bar always scales clearly.
 *   - Condition 3: Aggregates Foundation, Preparatory, Aspire, and Aspire Plus tier counts via useMemo for compact header chips.
 * Side Effects  : None (pure derived visualization using useMemo)
 * ============================================================================
 */
export default function SchoolAnalyticsGraphs({ students = [] }) {
  const analytics = useMemo(() => {
    const gradeCounts = {};
    const tierBuckets = {
      Foundation: 0,
      Preparatory: 0,
      Aspire: 0,
      'Aspire Plus': 0
    };

    students.forEach((s) => {
      const g = (s.grade || s.className || 'Other').trim();
      gradeCounts[g] = (gradeCounts[g] || 0) + 1;

      const lower = g.toLowerCase();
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

    const sortedGrades = Object.entries(gradeCounts).slice(0, 8);
    const barItems = sortedGrades.length > 0
      ? sortedGrades.map(([label, count]) => ({ label, count }))
      : [
          { label: 'Gr 3-5', count: 0 },
          { label: 'Gr 6-8', count: 0 },
          { label: 'Gr 9-10', count: 0 },
          { label: 'Gr 11-12', count: 0 }
        ];

    const maxBar = Math.max(1, ...barItems.map((b) => b.count));

    const tierChips = [
      { key: 'Foundation', color: '#0284c7', bg: '#e0f2fe', value: tierBuckets.Foundation },
      { key: 'Preparatory', color: '#7c3aed', bg: '#ede9fe', value: tierBuckets.Preparatory },
      { key: 'Aspire', color: '#d97706', bg: '#fef3c7', value: tierBuckets.Aspire },
      { key: 'Aspire Plus', color: '#059669', bg: '#d1fae5', value: tierBuckets['Aspire Plus'] }
    ];

    return {
      barItems,
      maxBar,
      tierChips
    };
  }, [students]);

  const barColors = [
    ['#38bdf8', '#2563eb'],
    ['#818cf8', '#4f46e5'],
    ['#f472b6', '#db2777'],
    ['#34d399', '#059669'],
    ['#fbbf24', '#d97706'],
    ['#a78bfa', '#7c3aed']
  ];

  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <style>{`
        @keyframes schoolHBarGrow {
          from { transform: scaleX(0.06); opacity: 0.35; }
          to { transform: scaleX(1); opacity: 1; }
        }
        .school-hgraph-card {
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease;
        }
        .school-hgraph-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 20px 36px -14px rgba(14, 165, 233, 0.22) !important;
        }
        .school-anim-hbar {
          transform-origin: left center;
          animation: schoolHBarGrow 0.75s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .school-anim-hbar {
            animation: none !important;
          }
        }
        .school-hgraph-row {
          display: grid;
          grid-template-columns: minmax(80px, 140px) 1fr minmax(88px, 125px);
          align-items: center;
          gap: 12px;
        }
        @media (max-width: 560px) {
          .school-hgraph-card {
            padding: 16px 14px !important;
            border-radius: 16px !important;
          }
          .school-hgraph-row {
            grid-template-columns: 1fr auto;
            gap: 6px 10px;
          }
          .school-hgraph-track {
            grid-column: 1 / -1;
            order: 3;
          }
        }
      `}</style>

      <div
        className="school-hgraph-card"
        style={{
          width: '100%',
          background: 'linear-gradient(155deg, #ffffff 0%, #f0f9ff 100%)',
          borderRadius: '20px',
          border: '1px solid #bae6fd',
          padding: '22px 24px',
          boxShadow: '0 12px 30px -14px rgba(14, 165, 233, 0.2)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ width: 40, height: 40, borderRadius: '12px', background: 'linear-gradient(135deg, #0ea5e9 0%, #4f46e5 100%)', color: '#ffffff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 18px -6px rgba(37, 99, 235, 0.45)' }}>
              <BarChart3 size={20} />
            </span>
            <div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>Grade Enrollment Pulse</div>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Horizontal live student roster distribution across grades</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            {analytics.tierChips.map((chip) => (
              <span
                key={chip.key}
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  background: chip.bg,
                  color: chip.color,
                  fontSize: '0.73rem',
                  fontWeight: 700
                }}
              >
                {chip.key}: {chip.value}
              </span>
            ))}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '5px 12px', borderRadius: '999px', background: '#0284c7', color: '#ffffff', fontSize: '0.76rem', fontWeight: 800 }}>
              <Users size={13} /> {students.length} Total Students
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: '#ffffff', borderRadius: '14px', border: '1px solid #e0f2fe', padding: '16px 18px' }}>
          {analytics.barItems.map((item, idx) => {
            const fillPct = item.count === 0 ? 4 : Math.max(8, Math.round((item.count / analytics.maxBar) * 100));
            const sharePct = students.length > 0 ? Math.round((item.count / students.length) * 100) : 0;
            const [c1, c2] = barColors[idx % barColors.length];
            return (
              <div
                key={item.label}
                className="school-hgraph-row"
              >
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {item.label}
                </span>

                <div className="school-hgraph-track" style={{ width: '100%', height: '24px', borderRadius: '999px', background: '#f1f5f9', overflow: 'hidden', padding: '3px', border: '1px solid #e2e8f0' }}>
                  <div
                    className="school-anim-hbar"
                    style={{
                      width: `${fillPct}%`,
                      height: '100%',
                      borderRadius: '999px',
                      background: `linear-gradient(90deg, ${c1} 0%, ${c2} 100%)`,
                      boxShadow: `0 4px 12px -3px ${c2}66`,
                      animationDelay: `${idx * 70}ms`
                    }}
                  />
                </div>

                <div style={{ textAlign: 'right', fontSize: '0.8rem', fontWeight: 800, color: '#334155', whiteSpace: 'nowrap' }}>
                  {item.count} {item.count === 1 ? 'student' : 'students'}
                  {students.length > 0 && (
                    <span style={{ color: '#64748b', fontWeight: 600 }}> ({sharePct}%)</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
