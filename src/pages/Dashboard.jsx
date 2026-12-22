import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Award, Calendar, FileDown, Lock, ShieldCheck, Sparkles, BookOpen, Compass, Plus, Zap, LogOut } from 'lucide-react';
import { getStudentAcademicReportsApi, logoutUserApi } from '../services/api';

/**
 * ============================================================================
 * Function      : Dashboard
 * Module / Part : Student Portal Dashboard Page Component
 * Used In Pages : /dashboard (rendered by App.jsx)
 * Description   : Displays the student's registered Olympiad tracks, stage
 *                 progression tracker, real academic evaluation topic metrics,
 *                 unlocked awards/certificates, examination records, and
 *                 AI-generated learning intelligence & study plan reports.
 * Parameters    : { registrations = [] } - Array of student track registration
 *                 objects passed from App.jsx.
 * Returns       : JSX.Element - Empty state CTA view when no registrations exist,
 *                 or full multi-column student dashboard and learning report view.
 * Conditions    :
 *   - Condition 1: Renders empty-state card with links to /skill-compass and
 *     /catalog when registrations.length === 0; shows track tabs when > 1.
 *   - Condition 2: Computes averagePct and topicMetrics from academicReports and
 *     unlocks stage certificates only when stage >= stage.num and certificateUrl exists.
 *   - Condition 3: Displays fallback notices when topicMetrics, academicPerformance,
 *     or academicReports[selectedReportIdx] have no published data.
 * Side Effects  : Fetches reports via getStudentAcademicReportsApi on mount,
 *                 syncs activeRegId when registrations change, and appends
 *                 responsive CSS rules to document.head.
 * ============================================================================
 */
export default function Dashboard({ registrations = [] }) {
  const navigate = useNavigate();
  const [activeRegId, setActiveRegId] = useState(registrations.length > 0 ? registrations[0].id : null);
  const [academicReports, setAcademicReports] = useState([]);
  const [academicPerformance, setAcademicPerformance] = useState([]);
  const [selectedReportIdx, setSelectedReportIdx] = useState(0);

  React.useEffect(() => {
    getStudentAcademicReportsApi()
      .then((res) => {
        if (res?.success) {
          setAcademicReports(res.reports || []);
          setAcademicPerformance(res.academic_performance || []);
        }
      })
      .catch(() => {});
  }, []);
  
  React.useEffect(() => {
    if (registrations.length > 0 && !activeRegId) {
      setActiveRegId(registrations[0].id);
    }
  }, [registrations, activeRegId]);

  const activeReg = registrations.find(r => r.id === activeRegId) || registrations[0];

  const stages = [
    { num: 1, label: "School Qualifier", reward: "Participation Certificate" },
    { num: 2, label: "District Honors", reward: "Bronze/Silver Medal & Merit Certificate" },
    { num: 3, label: "State Finalist", reward: "₹5,000 Cash Prize & Gold Medal" },
    { num: 4, label: "National Champion", reward: "₹50,000 Grand Prize & Champion Trophy" }
  ];

  // Derived real metrics from published academic reports (no hardcoded mock metrics)
  const latestReport = academicReports[selectedReportIdx] || academicReports[0] || null;
  const averagePct = academicReports.length > 0
    ? Math.round(academicReports.reduce((acc, r) => acc + (Number(r.percentage) || 0), 0) / academicReports.length)
    : null;
  const topicMetrics = (latestReport?.report?.layer4_topic_understanding || []).slice(0, 4).map((t) => ({
    skill: t.topic || 'Topic',
    score: t.allocated_marks > 0 ? Math.round((t.awarded_marks / t.allocated_marks) * 100) : 0,
    color: t.understanding_level === 'STRONG' ? 'var(--success)' : t.understanding_level === 'DEVELOPING' ? 'var(--accent)' : 'var(--gold)'
  }));

  /**
   * ============================================================================
   * Function      : handleLogout
   * Module / Part : Student Portal Sign Out Handler (Dashboard.jsx)
   * Used In Pages : /dashboard (Dashboard.jsx)
   * Description   : Signs the student out of the Student Portal by invalidating
   *                 backend cookies, clearing student sessionStorage keys, and
   *                 redirecting cleanly to the Student tab on the Login page.
   * Parameters    : None
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Calls logoutUserApi asynchronously without blocking redirect.
   *   - Condition 2: Removes technik_student_authenticated, technik_student_id, technik_student_details, technik_access_token, and technik_csrf_token.
   *   - Condition 3: Redirects directly to `/login` with student role state and replace=true.
   * Side Effects  : Calls POST /api/auth/logout, clears sessionStorage keys, navigates to `/login`.
   * ============================================================================
   */
  const handleLogout = () => {
    logoutUserApi().catch(() => {});
    sessionStorage.removeItem('technik_student_authenticated');
    sessionStorage.removeItem('technik_student_id');
    sessionStorage.removeItem('technik_student_details');
    sessionStorage.removeItem('technik_access_token');
    sessionStorage.removeItem('technik_csrf_token');
    navigate('/login', { replace: true, state: { role: 'student' } });
  };

  return (
    <div style={styles.page}>
      <style>{`
        @keyframes studentTabEnter {
          from {
            opacity: 0;
            transform: translate3d(0, 8px, 0);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
        .student-tab-panel-enter {
          animation: studentTabEnter 0.34s cubic-bezier(0.22, 1, 0.36, 1);
          display: flex;
          flex-direction: column;
          gap: 2rem;
        }
        @media (prefers-reduced-motion: reduce) {
          .student-tab-panel-enter {
            animation: none !important;
          }
        }
      `}</style>
      <header className="container" style={{ ...styles.header, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={styles.title}>Student <span className="text-gradient">Dashboard</span></h1>
          <p style={styles.subtitle}>Track your qualifiers, monitor skill growth graphs, view exam schedules, and download unlocked awards.</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '0.55rem 1.05rem',
            borderRadius: '10px',
            border: '1px solid #fecaca',
            background: '#fef2f2',
            color: '#b91c1c',
            fontWeight: 700,
            fontSize: '0.84rem',
            cursor: 'pointer'
          }}
        >
          <LogOut size={15} /> Sign Out
        </button>
      </header>

      <main className="container">
        {registrations.length === 0 ? (
          /* Empty State */
          <div className="glass-card" style={styles.emptyCard}>
            <div style={styles.emptyIconContainer}>
              <Award size={48} color="var(--text-muted)" />
            </div>
            
            <h2 style={styles.emptyTitle}>No Registered Tracks Yet</h2>
            <p style={styles.emptyDesc}>
              You have not registered for any Olympiad tracks. Take the Skill Compass quiz to find your recommended matches, or browse all options in our Catalog.
            </p>

            <div style={styles.emptyActions}>
              <Link to="/skill-compass" className="btn btn-primary">
                <Compass size={16} />
                Find My Track
              </Link>
              <Link to="/catalog" className="btn btn-ghost">
                <BookOpen size={16} />
                Browse Catalog
              </Link>
            </div>
          </div>
        ) : (
          /* Dashboard Main Layout */
          <div style={styles.dashGrid} className="dashboard-grid">
            
            {/* Left Column */}
            <div style={styles.mainCol}>
              {/* Tab Selector if multiple tracks */}
              {registrations.length > 1 && (
                <div style={styles.tabsContainer}>
                  {registrations.map((reg) => (
                    <button
                      key={reg.id}
                      onClick={() => setActiveRegId(reg.id)}
                      style={{
                        ...styles.tabBtn,
                        borderColor: activeReg.id === reg.id ? 'var(--primary)' : 'var(--border-subtle)',
                        background: activeReg.id === reg.id ? 'rgba(15, 23, 42, 0.05)' : '#ffffff',
                        color: activeReg.id === reg.id ? 'var(--text-primary)' : 'var(--text-secondary)'
                      }}
                    >
                      {reg.track}
                    </button>
                  ))}
                </div>
              )}

              <div key={activeReg.id} className="student-tab-panel-enter">
              {/* Progress Stage Tracker Card */}
              <div className="glass-card" style={styles.progressCard}>
                <div style={styles.cardHeader}>
                  <div>
                    <span className="badge badge-purple" style={{ marginBottom: '0.5rem' }}>Active Track</span>
                    <h2 style={styles.trackTitle}>{activeReg.track}</h2>
                    <p style={styles.studentInfo}>Student: <strong>{activeReg.studentName}</strong> | Class: {activeReg.grade}</p>
                  </div>
                  <span style={styles.regIdBadge}>{activeReg.id}</span>
                </div>

                <div style={styles.stagesInstruction}>
                  <Sparkles size={14} color="var(--accent)" />
                  <span>Qualification progression updates as official evaluation results are published.</span>
                </div>

                {/* Horizontal Progress Node Bar */}
                <div className="stage-tracker" style={{ margin: '3rem 0' }}>
                  <div 
                    className="stage-tracker-progress" 
                    style={{ width: `${((Math.max(activeReg.stage || 1, 1) - 1) / (stages.length - 1)) * 100}%` }}
                  />
                  {stages.map((stage) => {
                    const isActive = (activeReg.stage || 1) === stage.num;
                    const isCompleted = (activeReg.stage || 1) > stage.num;
                    
                    return (
                      <div 
                        key={stage.num}
                        className={`stage-node ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}
                      >
                        <div className="stage-dot">
                          {stage.num}
                        </div>
                        <span className="stage-label">{stage.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* REAL ACADEMIC ANALYTICS FROM PUBLISHED REPORTS */}
              <div className="glass-card" style={styles.analyticsCard}>
                <div style={styles.analyticsHeader}>
                  <div>
                    <span className="badge badge-indigo" style={{ marginBottom: '0.35rem' }}>ACADEMIC PERFORMANCE</span>
                    <h3 style={styles.analyticsTitle}>Topic Mastery &amp; Evaluation Metrics</h3>
                  </div>
                  {averagePct !== null && (
                    <div style={styles.prepReadinessBadge}>
                      <Zap size={16} color="var(--secondary)" />
                      <span>{averagePct}% Average Score</span>
                    </div>
                  )}
                </div>

                {topicMetrics.length > 0 ? (
                  <div style={styles.skillsList}>
                    {topicMetrics.map((m, idx) => (
                      <div key={idx} style={styles.skillItem}>
                        <div style={styles.skillRowHeader}>
                          <span style={styles.skillName}>{m.skill}</span>
                          <span style={{ ...styles.skillScore, color: m.color }}>{m.score}%</span>
                        </div>
                        <div style={styles.barBg}>
                          <div style={{ ...styles.barFill, width: `${m.score}%`, background: m.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    No published Skill Compass or assessment topic metrics yet. Metrics populate automatically once your evaluations are published.
                  </p>
                )}
              </div>

              {/* Awards and Certificates Grid */}
              <div style={styles.awardsSection}>
                <h3 style={styles.sectionHeading}>Unlocked Awards & Achievements</h3>
                
                <div style={styles.awardsGrid} className="dashboard-awards-grid">
                  {stages.map((stage) => {
                    const isUnlocked = (activeReg.stage || 1) >= stage.num && activeReg.certificateUrl;
                    
                    return (
                      <div 
                        key={stage.num}
                        className="glass-card"
                        style={{
                          ...styles.awardCard,
                          borderColor: isUnlocked ? 'var(--border-glow)' : 'var(--border-subtle)',
                          background: '#ffffff',
                          opacity: isUnlocked ? 1 : 0.65
                        }}
                      >
                        <div style={styles.awardCardTop}>
                          <div style={{
                            ...styles.awardIconWrapper,
                            background: isUnlocked ? 'rgba(217, 119, 6, 0.08)' : 'rgba(15,23,42,0.03)',
                            borderColor: isUnlocked ? 'var(--gold)' : 'var(--border-subtle)'
                          }}>
                            {isUnlocked ? <Award size={20} color="var(--gold)" /> : <Lock size={20} color="var(--text-muted)" />}
                          </div>
                          
                          {isUnlocked ? (
                            <span className="badge badge-indigo">Issued</span>
                          ) : (
                            <span className="badge" style={{ background: '#f1f5f9', color: 'var(--text-muted)' }}>Pending</span>
                          )}
                        </div>

                        <h4 style={styles.awardCardTitle}>{stage.reward}</h4>
                        <p style={styles.awardCardDesc}>Awarded once verified at the {stage.label} level.</p>
                        
                        {isUnlocked ? (
                          <a
                            href={activeReg.certificateUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-ghost btn-mini"
                            style={{ ...styles.downloadBtn, textDecoration: 'none' }}
                          >
                            <FileDown size={14} />
                            Download Certificate
                          </a>
                        ) : (
                          <button className="btn btn-disabled btn-mini" style={styles.downloadBtn} disabled>
                            <Lock size={12} />
                            Not Yet Issued
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              </div>
            </div>

            {/* Right Column */}
            <div style={styles.sideCol}>
              {/* Real Academic & Exam Updates Card */}
              <div className="glass-card" style={styles.statsCard}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                  <Calendar size={18} color="var(--accent)" />
                  <h3 style={styles.sideCardHeader}>Examination Records</h3>
                </div>

                {academicPerformance.length > 0 ? (
                  <div style={styles.scheduleList}>
                    {academicPerformance.map((item, idx) => (
                      <div key={idx} style={styles.scheduleItem}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={styles.scheduleTitle}>{item.exam_name}</span>
                          <span className="badge badge-indigo" style={{ fontSize: '0.65rem' }}>Evaluated</span>
                        </div>
                        <span style={styles.scheduleDate}>Grid ID: {item.grid_id}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    <p style={{ margin: '0 0 0.75rem 0' }}>No examination schedules or evaluation records published yet.</p>
                    <Link to="/olympiad-exam" className="btn btn-ghost btn-mini" style={{ textDecoration: 'none' }}>
                      Go to Proctored Exam Portal
                    </Link>
                  </div>
                )}
              </div>

              {/* Status Details Card */}
              <div className="glass-card" style={styles.statsCard}>
                <h3 style={styles.sideCardHeader}>Registration Summary</h3>

                <div style={styles.statBox}>
                  <div style={styles.statHeader}>
                    <BookOpen size={16} color="var(--primary)" />
                    <span style={styles.statTitle}>Published Assessment Reports</span>
                  </div>
                  <span style={styles.statVal}>{academicReports.length}</span>
                  <span style={styles.statSub}>Verified school evaluation reports</span>
                </div>

                <div style={styles.statDivider} />

                <div style={styles.statBox}>
                  <div style={styles.statHeader}>
                    <ShieldCheck size={16} color="var(--success)" />
                    <span style={styles.statTitle}>Registration Details</span>
                  </div>
                  
                  <div style={styles.regDetailsList}>
                    <div style={styles.detailRow}>
                      <span style={styles.detailLabel}>Format</span>
                      <span style={styles.detailValText}>{activeReg.regType || 'Standard'}</span>
                    </div>
                    <div style={styles.detailRow}>
                      <span style={styles.detailLabel}>School</span>
                      <span style={styles.detailValText} title={activeReg.school || ''}>
                        {activeReg.school ? (activeReg.school.length > 20 ? `${activeReg.school.substring(0, 20)}...` : activeReg.school) : '—'}
                      </span>
                    </div>
                    <div style={styles.detailRow}>
                      <span style={styles.detailLabel}>Registered on</span>
                      <span style={styles.detailValText}>{activeReg.date || '—'}</span>
                    </div>
                  </div>
                </div>
              </div>

              <Link to="/catalog" className="btn btn-ghost" style={styles.registerMoreBtn}>
                <Plus size={16} />
                Register for Another Track
              </Link>
            </div>
            
          </div>
        )}

        {/* School Academic Learning Intelligence Reports */}
        <section style={{ marginTop: '2.5rem' }}>
          <div className="glass-card" style={{ padding: '1.75rem', borderRadius: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BookOpen size={20} color="var(--accent)" />
                <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Academic Learning Intelligence & Study Plan</h2>
              </div>
              {academicReports.length > 0 && (
                <select
                  value={selectedReportIdx}
                  onChange={(e) => setSelectedReportIdx(Number(e.target.value))}
                  style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(148,163,184,0.35)' }}
                >
                  {academicReports.map((r, i) => (
                    <option key={r.examination_id} value={i}>
                      {r.examination_name} — {r.subject_name} ({r.marks_obtained}/{r.maximum_marks})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {academicPerformance.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '1rem' }}>
                {academicPerformance.map((p, idx) => (
                  <span key={idx} className="badge badge-cyan" style={{ fontSize: '0.75rem' }}>
                    {p.exam_name} (Grid: {p.grid_id})
                  </span>
                ))}
              </div>
            )}

            {academicReports[selectedReportIdx] ? (() => {
              const cur = academicReports[selectedReportIdx];
              const rep = cur.report || {};
              const mentor = rep.layer6_student_mentor || {};
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', padding: '0.9rem 1.1rem', background: 'rgba(14,165,233,0.08)', borderRadius: '10px' }}>
                    <div>
                      <strong>{cur.examination_name}</strong> ({cur.subject_name} • {cur.class_name})
                      <div style={{ fontSize: '0.82rem', opacity: 0.8 }}>Grid Sheet ID: {cur.grid_sheet_id}</div>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                      Score: {cur.marks_obtained} / {cur.maximum_marks} ({cur.percentage}%)
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                    <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid rgba(16,185,129,0.35)' }}>
                      <h4 style={{ margin: '0 0 6px', color: '#059669' }}>What You Understand</h4>
                      <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>{(mentor.what_student_understands || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
                    </div>
                    <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid rgba(245,158,11,0.35)' }}>
                      <h4 style={{ margin: '0 0 6px', color: '#d97706' }}>Partially Understood</h4>
                      <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>{(mentor.what_student_partially_understands || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
                    </div>
                    <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid rgba(239,68,68,0.35)' }}>
                      <h4 style={{ margin: '0 0 6px', color: '#dc2626' }}>Needs Revision</h4>
                      <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>{(mentor.what_student_does_not_understand || []).map((x, i) => <li key={i}>{x}</li>)}</ul>
                    </div>
                    <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid rgba(56,189,248,0.35)' }}>
                      <h4 style={{ margin: '0 0 6px', color: '#0284c7' }}>What to Study Next</h4>
                      <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                        {(mentor.what_student_should_study || []).map((x, i) => (
                          <li key={i}><strong>{x.topic}:</strong> {x.concept_explanation || x.learning_objective}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })() : (
              <p style={{ margin: 0, opacity: 0.75, fontSize: '0.9rem' }}>
                No school academic AI analysis reports have been published for your student profile yet.
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

const styles = {
  page: {
    padding: '3rem 0',
  },
  header: {
    textAlign: 'center',
    marginBottom: '3.5rem',
  },
  title: {
    fontSize: '2.75rem',
    marginBottom: '0.75rem',
  },
  subtitle: {
    color: 'var(--text-secondary)',
    maxWidth: '620px',
    margin: '0 auto',
    fontSize: '1.05rem',
  },
  emptyCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    padding: '4rem 2rem',
    maxWidth: '650px',
    margin: '0 auto',
    background: '#ffffff',
  },
  emptyIconContainer: {
    width: '80px',
    height: '80px',
    borderRadius: '50%',
    background: '#f1f5f9',
    border: '1px solid var(--border-subtle)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '1.5rem',
  },
  emptyTitle: {
    fontSize: '1.75rem',
    marginBottom: '0.75rem',
  },
  emptyDesc: {
    fontSize: '0.95rem',
    color: 'var(--text-secondary)',
    maxWidth: '460px',
    lineHeight: '1.6',
    marginBottom: '2.5rem',
  },
  emptyActions: {
    display: 'flex',
    gap: '1rem',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  dashGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(1, 1fr)',
    gap: '2rem',
    alignItems: 'start',
  },
  mainCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2rem',
  },
  sideCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  tabsContainer: {
    display: 'flex',
    gap: '0.5rem',
    overflowX: 'auto',
    paddingBottom: '0.25rem',
  },
  tabBtn: {
    padding: '0.5rem 1.25rem',
    borderRadius: '8px',
    border: '1px solid',
    cursor: 'pointer',
    fontFamily: 'var(--font-heading)',
    fontWeight: 600,
    fontSize: '0.85rem',
    whiteSpace: 'nowrap',
    transition: 'all 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
  },
  progressCard: {
    padding: '2.5rem',
    border: '1px solid var(--border-subtle)',
    background: '#ffffff',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottom: '1px solid var(--border-subtle)',
    paddingBottom: '1.5rem',
    marginBottom: '1.5rem',
  },
  trackTitle: {
    fontSize: '1.75rem',
    lineHeight: '1.2',
  },
  studentInfo: {
    fontSize: '0.9rem',
    color: 'var(--text-secondary)',
    marginTop: '0.25rem',
  },
  regIdBadge: {
    fontSize: '0.75rem',
    fontFamily: 'var(--font-heading)',
    fontWeight: 700,
    color: 'var(--text-muted)',
    border: '1px solid var(--border-subtle)',
    padding: '0.25rem 0.5rem',
    borderRadius: '6px',
    background: '#f1f5f9',
  },
  stagesInstruction: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.75rem',
    color: 'var(--text-secondary)',
    background: 'rgba(37, 99, 235, 0.04)',
    border: '1px solid rgba(37, 99, 235, 0.15)',
    borderRadius: '6px',
    padding: '0.5rem 0.75rem',
  },

  /* Analytics Section Styles */
  analyticsCard: {
    padding: '2rem',
    background: '#ffffff',
    border: '1px solid var(--border-subtle)',
    textAlign: 'left',
  },
  analyticsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1.5rem',
    flexWrap: 'wrap',
    gap: '1rem',
  },
  analyticsTitle: {
    fontSize: '1.25rem',
    fontWeight: 700,
  },
  prepReadinessBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.35rem 0.85rem',
    borderRadius: '50px',
    background: 'rgba(249, 115, 22, 0.08)',
    border: '1px solid rgba(249, 115, 22, 0.3)',
    color: 'var(--secondary)',
    fontWeight: 700,
    fontSize: '0.8rem',
    fontFamily: 'var(--font-heading)',
  },
  analyticsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(1, 1fr)',
    gap: '1.5rem',
  },
  metricsBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  boxTitle: {
    fontSize: '0.95rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
  },
  skillsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  skillItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  skillRowHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.8rem',
  },
  skillName: {
    color: 'var(--text-secondary)',
    fontWeight: 500,
  },
  skillScore: {
    fontWeight: 700,
  },
  barBg: {
    height: '6px',
    background: '#f1f5f9',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: '4px',
    transition: 'width var(--transition-slow)',
  },
  graphBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  svgWrapper: {
    width: '100%',
    padding: '0.5rem',
    background: '#f8fafc',
    borderRadius: '10px',
    border: '1px solid var(--border-subtle)',
  },
  svgChart: {
    width: '100%',
    height: '120px',
  },
  scheduleList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.85rem',
  },
  scheduleItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.2rem',
    padding: '0.75rem 0.85rem',
    borderRadius: '8px',
    background: '#f8fafc',
    border: '1px solid var(--border-subtle)',
    textAlign: 'left',
  },
  scheduleTitle: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
  },
  scheduleDate: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
  },

  awardsSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    textAlign: 'left',
  },
  sectionHeading: {
    fontSize: '1.4rem',
    fontWeight: 600,
    fontFamily: 'var(--font-heading)',
  },
  awardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(1, 1fr)',
    gap: '1rem',
  },
  awardCard: {
    padding: '1.5rem',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minHeight: '190px',
  },
  awardCardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  awardIconWrapper: {
    width: '38px',
    height: '38px',
    borderRadius: '8px',
    border: '1px solid',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  awardCardTitle: {
    fontSize: '1.1rem',
    fontWeight: 700,
    marginBottom: '0.35rem',
  },
  awardCardDesc: {
    fontSize: '0.8rem',
    color: 'var(--text-secondary)',
    lineHeight: '1.4',
    marginBottom: '1.25rem',
  },
  downloadBtn: {
    marginTop: 'auto',
    width: '100%',
  },
  statsCard: {
    padding: '2rem',
    border: '1px solid var(--border-subtle)',
    background: '#ffffff',
  },
  sideCardHeader: {
    fontSize: '1.2rem',
    fontFamily: 'var(--font-heading)',
    fontWeight: 600,
  },
  statBox: {
    display: 'flex',
    flexDirection: 'column',
    textAlign: 'left',
  },
  statHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    fontWeight: 600,
    marginBottom: '0.75rem',
  },
  statTitle: {
    fontFamily: 'var(--font-heading)',
  },
  statVal: {
    fontSize: '1.35rem',
    fontWeight: 800,
    color: 'var(--text-primary)',
    fontFamily: 'var(--font-heading)',
  },
  statSub: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    marginTop: '0.2rem',
  },
  statDivider: {
    height: '1px',
    background: 'var(--border-subtle)',
    margin: '1.5rem 0',
  },
  progressTrackerWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  progressBarBg: {
    height: '6px',
    background: '#f1f5f9',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    background: 'linear-gradient(90deg, var(--accent), var(--secondary))',
    borderRadius: '4px',
  },
  progressPercent: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: 'var(--text-secondary)',
  },
  regDetailsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.6rem',
  },
  detailRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.8rem',
  },
  detailLabel: {
    color: 'var(--text-muted)',
  },
  detailValText: {
    fontWeight: 600,
    color: 'var(--text-secondary)',
  },
  registerMoreBtn: {
    width: '100%',
    padding: '0.8rem',
  }
};

// Add responsive styling for analytics grid
const styleSheet = document.createElement("style");
styleSheet.innerText += `
  @media (min-width: 1024px) {
    .dashboard-grid {
      grid-template-columns: 2.2fr 1fr !important;
    }
  }
  @media (min-width: 640px) {
    .dashboard-awards-grid {
      grid-template-columns: repeat(2, 1fr) !important;
    }
    .dashboard-analytics-grid {
      grid-template-columns: 1fr 1fr !important;
    }
  }
`;
document.head.appendChild(styleSheet);
