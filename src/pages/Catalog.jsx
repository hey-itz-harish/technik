import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import heroStudentsImg from '../assets/technik_olympiad_hero_students.jpg';
import studentLookingUpImg from '../assets/student_looking_up_backpack.jpg';
import kalamImg from '../assets/kalam_speech_photo.jpg';
import achieverTrophyImg from '../assets/boy_proud_achiever.jpg';
import { getNewsEventsApi, getPublicOlympiadTestsApi } from '../services/api';

import {
  Bot,
  Code,
  Brain,
  Palette,
  Mic,
  BookOpen,
  Calculator,
  Grid,
  Trophy,
  Users,
  Lightbulb,
  BarChart2,
  Star,
  Globe,
  Building2,
  Award,
  GraduationCap,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Sparkles,
  Monitor,
  Clock,
  ShieldCheck,
  Zap
} from 'lucide-react';

/**
 * ============================================================================
 * Function      : AnimatedNumber
 * Module / Part : Helper UI Component (Catalog.jsx)
 * Used In Pages : /catalog (Catalog.jsx hero metrics strip and stats banner)
 * Description   : Animates a numeric counter from 0 to a target value using
 *                 an easeOutCubic requestAnimationFrame loop triggered when the
 *                 element enters the viewport via IntersectionObserver.
 * Parameters    : target (number), suffix (string), prefix (string), duration (number, default 1400), formatIndian (boolean, default true)
 * Returns       : JSX <span> element displaying the formatted counter value
 * Conditions    :
 *   - Condition 1: Respects prefers-reduced-motion by initializing display directly to target
 *   - Condition 2: Falls back to immediate startAnimation if IntersectionObserver is unavailable
 *   - Condition 3: Formats output using 'en-IN' locale when formatIndian is true, else 'en-US'
 * Side Effects  : Registers IntersectionObserver, schedules requestAnimationFrame callbacks, updates display state
 * ============================================================================
 */
function AnimatedNumber({ target, suffix = '', prefix = '', duration = 1400, formatIndian = true }) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [display, setDisplay] = useState(() => (prefersReduced ? target : 0));
  const elRef = useRef(null);
  const startedRef = useRef(false);

  useEffect(() => {
    const node = elRef.current;
    if (!node || prefersReduced) return;

    /**
     * ============================================================================
     * Function      : startAnimation
     * Module / Part : Animation Trigger Helper (Catalog.jsx -> AnimatedNumber)
     * Used In Pages : /catalog (inside AnimatedNumber useEffect)
     * Description   : Guards against duplicate runs using startedRef and initiates
     *                 the requestAnimationFrame easing loop from the current timestamp.
     * Parameters    : None (reads startedRef, duration, target; calls step)
     * Returns       : void
     * Conditions    :
     *   - Condition 1: Returns early if startedRef.current is already true
     *   - Condition 2: Marks startedRef.current = true before starting animation frames
     *   - Condition 3: Captures baseline timestamp via performance.now() for progress math
     * Side Effects  : Mutates startedRef.current and schedules requestAnimationFrame(step)
     * ============================================================================
     */
    const startAnimation = () => {
      if (startedRef.current) return;
      startedRef.current = true;
      const startTime = performance.now();

      /**
       * ============================================================================
       * Function      : step
       * Module / Part : Frame Step Callback (Catalog.jsx -> AnimatedNumber -> startAnimation)
       * Used In Pages : /catalog (inside AnimatedNumber animation loop)
       * Description   : Computes elapsed animation progress, applies cubic ease-out,
       *                 updates displayed integer state, and requests the next frame
       *                 until progress reaches 1.
       * Parameters    : now (DOMHighResTimeStamp) - Current frame time from requestAnimationFrame
       * Returns       : void (updates display state and conditionally schedules next frame)
       * Conditions    :
       *   - Condition 1: Clamps progress ratio between 0 and 1 via Math.min(1, elapsed / duration)
       *   - Condition 2: Applies easeOutCubic formula (1 - (1 - progress)^3) before rounding
       *   - Condition 3: Continues scheduling requestAnimationFrame(step) while progress < 1
       * Side Effects  : Updates React state via setDisplay and schedules requestAnimationFrame
       * ============================================================================
       */
      const step = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        // Smooth easeOutCubic curve
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(eased * target);
        setDisplay(current);
        if (progress < 1) {
          requestAnimationFrame(step);
        }
      };

      requestAnimationFrame(step);
    };

    if (typeof IntersectionObserver === 'undefined') {
      startAnimation();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          startAnimation();
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [target, duration, prefersReduced]);

  const formatted = formatIndian
    ? display.toLocaleString('en-IN')
    : display.toLocaleString('en-US');

  return (
    <span ref={elRef} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * ============================================================================
 * Function      : Catalog
 * Module / Part : Page Component (Catalog.jsx)
 * Used In Pages : /catalog (rendered inside AppContent in App.jsx)
 * Description   : Renders the Technik Olympiad Catalog & Portal overview page,
 *                 displaying the interactive 3D-tilt hero, animated metrics,
 *                 8 selectable Olympiad category cards with spotlight bar,
 *                 institutional stats, benefits, 5-step timeline, and live updates.
 * Parameters    : onSelectTrack (Function|undefined) - Optional callback invoked when a user selects an Olympiad track
 * Returns       : JSX element representing the complete Olympiad Catalog page
 * Conditions    :
 *   - Condition 1: Filters fetched news items to published entries (isPublished !== false) capped at 4
 *   - Condition 2: Conditionally renders active exam windows chip only when liveExamsCount > 0
 *   - Condition 3: Falls back to categories[0] if activeCategoryIdx is out of bounds
 * Side Effects  : Fetches getNewsEventsApi and getPublicOlympiadTestsApi on mount; starts 3000ms interval timer
 * ============================================================================
 */
export default function Catalog({ onSelectTrack }) {
  const navigate = useNavigate();
  const [activeCategoryIdx, setActiveCategoryIdx] = useState(0);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [liveNews, setLiveNews] = useState([]);
  const [liveExamsCount, setLiveExamsCount] = useState(0);

  // Fetch live published Olympiad updates and active test windows
  useEffect(() => {
    let mounted = true;
    Promise.allSettled([getNewsEventsApi('', true), getPublicOlympiadTestsApi()]).then(
      ([newsRes, examsRes]) => {
        if (!mounted) return;
        if (newsRes.status === 'fulfilled' && Array.isArray(newsRes.value?.items)) {
          const items = newsRes.value.items
            .filter((item) => item.isPublished !== false)
            .slice(0, 4);
          setLiveNews(items);
        }
        if (examsRes.status === 'fulfilled' && Array.isArray(examsRes.value?.tests)) {
          setLiveExamsCount(examsRes.value.tests.length);
        }
      }
    );
    return () => {
      mounted = false;
    };
  }, []);

  // Gentle auto-cycle for the 5-step process highlight
  useEffect(() => {
    const id = setInterval(() => {
      setActiveStepIdx((prev) => (prev + 1) % 5);
    }, 3000);
    return () => clearInterval(id);
  }, []);

  /**
   * ============================================================================
   * Function      : handleTrackClick
   * Module / Part : Event Handler (Catalog.jsx -> Catalog)
   * Used In Pages : /catalog (category cards and spotlight registration CTA)
   * Description   : Notifies the parent App state of the chosen Olympiad track
   *                 if onSelectTrack is provided, then navigates to /register.
   * Parameters    : trackName (string) - Display name of the selected Olympiad track
   * Returns       : void
   * Conditions    :
   *   - Condition 1: Invokes onSelectTrack(trackName) only when the callback prop is truthy
   *   - Condition 2: Unconditionally navigates the user to '/register' via useNavigate
   *   - Condition 3: Safe to call with any category card or spotlight button click
   * Side Effects  : Updates parent selectedTrack state and triggers router navigation to '/register'
   * ============================================================================
   */
  const handleTrackClick = (trackName) => {
    if (onSelectTrack) onSelectTrack(trackName);
    navigate('/register');
  };

  // 8 Olympiad Categories with structured numeric metadata
  const categories = [
    {
      num: '01',
      id: 'robotics',
      name: 'Robotics Olympiad',
      tagline: 'Design • Build • Innovate',
      classes: 'Grades 3 – 12',
      durationMins: 60,
      questionsCount: 40,
      highlight: 'Sensors, automation logic, mechanical reasoning & bot problem-solving.',
      icon: Bot,
      iconBg: '#eff6ff',
      iconColor: '#2563eb',
      accentGlow: 'rgba(37, 99, 235, 0.22)'
    },
    {
      num: '02',
      id: 'coding',
      name: 'Coding Olympiad',
      tagline: 'Think • Code • Create',
      classes: 'Grades 4 – 12',
      durationMins: 60,
      questionsCount: 45,
      highlight: 'Algorithms, debugging puzzles, flowcharts, and computational thinking.',
      icon: Code,
      iconBg: '#ccfbf1',
      iconColor: '#0d9488',
      accentGlow: 'rgba(13, 148, 136, 0.22)'
    },
    {
      num: '03',
      id: 'ai',
      name: 'AI Olympiad',
      tagline: 'Explore • Apply • Solve',
      classes: 'Grades 5 – 12',
      durationMins: 60,
      questionsCount: 40,
      highlight: 'Machine intelligence concepts, pattern reasoning & ethical AI thinking.',
      icon: Brain,
      iconBg: '#f3e8ff',
      iconColor: '#9333ea',
      accentGlow: 'rgba(147, 51, 234, 0.22)'
    },
    {
      num: '04',
      id: 'art',
      name: 'Art Olympiad',
      tagline: 'Imagine • Express • Inspire',
      classes: 'Grades 1 – 10',
      durationMins: 75,
      questionsCount: 30,
      highlight: 'Visual storytelling, design sense, perspective & creative expression.',
      icon: Palette,
      iconBg: '#fce7f3',
      iconColor: '#db2777',
      accentGlow: 'rgba(219, 39, 119, 0.22)'
    },
    {
      num: '05',
      id: 'speaking',
      name: 'Speaking Olympiad',
      tagline: 'Speak • Lead • Influence',
      classes: 'Grades 3 – 12',
      durationMins: 45,
      questionsCount: 35,
      highlight: 'Communication clarity, structured persuasion & confident expression.',
      icon: Mic,
      iconBg: '#e0f2fe',
      iconColor: '#0284c7',
      accentGlow: 'rgba(2, 132, 199, 0.22)'
    },
    {
      num: '06',
      id: 'english',
      name: 'English Olympiad',
      tagline: 'Read • Write • Excel',
      classes: 'Grades 1 – 12',
      durationMins: 60,
      questionsCount: 50,
      highlight: 'Comprehension mastery, vocabulary depth, grammar & inference.',
      icon: BookOpen,
      iconBg: '#e0e7ff',
      iconColor: '#4338ca',
      accentGlow: 'rgba(67, 56, 202, 0.22)'
    },
    {
      num: '07',
      id: 'abacus',
      name: 'Abacus Olympiad',
      tagline: 'Practice • Improve • Excel',
      classes: 'Grades 1 – 8',
      durationMins: 45,
      questionsCount: 60,
      highlight: 'Speed arithmetic accuracy, visualization speed & focus stamina.',
      icon: Grid,
      iconBg: '#fef3c7',
      iconColor: '#d97706',
      accentGlow: 'rgba(217, 119, 6, 0.22)'
    },
    {
      num: '08',
      id: 'mental-math',
      name: 'Mental Maths Olympiad',
      tagline: 'Calculate • Sharpen • Succeed',
      classes: 'Grades 2 – 12',
      durationMins: 60,
      questionsCount: 50,
      highlight: 'Number sense, logical shortcuts, quantitative agility & accuracy.',
      icon: Calculator,
      iconBg: '#ede9fe',
      iconColor: '#7c3aed',
      accentGlow: 'rgba(124, 58, 237, 0.22)'
    }
  ];

  const activeCategory = categories[activeCategoryIdx] || categories[0];

  // Why Technik Olympiad Benefits
  const benefits = [
    { num: '01', title: 'Nationally Recognised', icon: Trophy },
    { num: '02', title: 'Open to All School Boards', icon: Users },
    { num: '03', title: 'Builds Real-World Skills', icon: Lightbulb },
    { num: '04', title: 'Enhances Academic Growth', icon: BarChart2 },
    { num: '05', title: 'Certificates, Medals & Honours', icon: Star },
    { num: '06', title: 'Live Proctored Exam Portal', icon: ShieldCheck }
  ];

  // 5 Step Process
  const steps = [
    {
      num: 1,
      title: 'Register',
      desc: 'Schools or students enroll online in under 2 minutes',
      color: '#ef4444',
      bg: '#fee2e2',
      icon: BookOpen
    },
    {
      num: 2,
      title: 'Prepare',
      desc: 'Access watermarked curriculum guides & sample concepts',
      color: '#3b82f6',
      bg: '#dbeafe',
      icon: Lightbulb
    },
    {
      num: 3,
      title: 'Compete',
      desc: 'Appear in the proctored Olympiad test window',
      color: '#10b981',
      bg: '#d1fae5',
      icon: Monitor
    },
    {
      num: 4,
      title: 'Results',
      desc: 'Get instant verified scores & analytical insights',
      color: '#a855f7',
      bg: '#f3e8ff',
      icon: BarChart2
    },
    {
      num: 5,
      title: 'Be Recognised',
      desc: 'Earn medals, certificates & Technik Pride Honours',
      color: '#f59e0b',
      bg: '#fef3c7',
      icon: Trophy
    }
  ];

  /**
   * ============================================================================
   * Function      : handleHeroMouseMove
   * Module / Part : Pointer Move Handler (Catalog.jsx -> Catalog)
   * Used In Pages : /catalog (hero right image container onMouseMove)
   * Description   : Calculates normalized cursor offsets relative to the hero image
   *                 bounding box and updates tilt X/Y angles for subtle 3D perspective.
   * Parameters    : e (React.MouseEvent<HTMLDivElement>) - Mouse move event on hero right column
   * Returns       : void (updates tilt state)
   * Conditions    :
   *   - Condition 1: Computes pointer ratios normalized around center (-0.5 to 0.5)
   *   - Condition 2: Scales rotation to +/- 5 degrees on X and inverted Y axes
   *   - Condition 3: Paired with onMouseLeave reset to { x: 0, y: 0 } in JSX
   * Side Effects  : Updates component tilt state via setTilt
   * ============================================================================
   */
  const handleHeroMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -10;
    setTilt({ x, y });
  };

  return (
    <div style={styles.page}>
      <style>{portalAnimationsCss}</style>

      {/* 1. HERO BANNER SECTION */}
      <section style={styles.heroSection}>
        <div style={styles.heroGridBg} />
        <div style={styles.heroOrbLeft} className="olympiad-orb-pulse" />
        <div style={styles.heroOrbRight} className="olympiad-orb-float" />

        <div className="container" style={styles.heroContainer}>
          <div style={styles.heroGrid} className="catalog-hero-grid">
            {/* Left Hero Content */}
            <div style={styles.heroLeftCol} className="olympiad-fade-up">
              <div style={styles.heroLiveBadge}>
                <span style={styles.livePulseDot} className="olympiad-dot-pulse" />
                <span>INDIA&apos;S OLYMPIAD PORTAL • 2026 SEASON</span>
              </div>

              <h1 style={styles.heroMainTitle} className="catalog-hero-title">
                TECHNIK <br />
                <span style={styles.heroGoldGradient}>OLYMPIAD</span>
              </h1>
              <h2 style={styles.heroSubTitle}>
                Explore &bull; Learn &bull; Compete &bull; Grow
              </h2>
              <p style={styles.heroDesc}>
                A national-level multi-domain Olympiad discovering and mentoring the next generation of innovators, coders, thinkers, and leaders across Classes 1 to 12.
              </p>

              <div style={styles.heroCtaRow}>
                <Link to="/register" style={styles.primaryYellowBtn} className="olympiad-shimmer-btn">
                  <span>REGISTER NOW</span>
                  <ArrowRight size={16} />
                </Link>
                <Link to="/olympiad-exam" style={styles.glassSecondaryBtn} className="olympiad-glass-btn">
                  <Monitor size={15} />
                  <span>LIVE EXAM PORTAL</span>
                </Link>
              </div>

              {/* Animated Quick Number Strip */}
              <div style={styles.heroMetricsStrip} className="olympiad-hero-metrics">
                <div style={styles.heroMetricChip}>
                  <div style={styles.heroMetricVal}>
                    <AnimatedNumber target={8} suffix=" Tracks" duration={1000} />
                  </div>
                  <div style={styles.heroMetricLabel}>Skill Domains</div>
                </div>
                <div style={styles.heroMetricChip}>
                  <div style={styles.heroMetricVal}>
                    <AnimatedNumber target={1000} suffix="+" duration={1400} />
                  </div>
                  <div style={styles.heroMetricLabel}>Partner Schools</div>
                </div>
                <div style={styles.heroMetricChip}>
                  <div style={styles.heroMetricVal}>
                    <AnimatedNumber target={100000} suffix="+" duration={1600} />
                  </div>
                  <div style={styles.heroMetricLabel}>Student Reach</div>
                </div>
                {liveExamsCount > 0 && (
                  <div style={{ ...styles.heroMetricChip, borderColor: 'rgba(16, 185, 129, 0.45)' }}>
                    <div style={{ ...styles.heroMetricVal, color: '#34d399' }}>
                      <AnimatedNumber target={liveExamsCount} suffix=" Live" duration={900} />
                    </div>
                    <div style={styles.heroMetricLabel}>Active Exam Windows</div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Hero Image Column with 3D Tilt & Floating Badges */}
            <div
              style={styles.heroRightCol}
              onMouseMove={handleHeroMouseMove}
              onMouseLeave={() => setTilt({ x: 0, y: 0 })}
            >
              <div
                style={{
                  ...styles.heroImgWrapper,
                  transform: `perspective(900px) rotateX(${tilt.y}deg) rotateY(${tilt.x}deg)`
                }}
                className="catalog-hero-img-wrapper olympiad-hero-frame"
              >
                <img
                  src={heroStudentsImg}
                  alt="School children working on robotics lab"
                  style={styles.heroImg}
                />
                <div style={styles.heroImgVignette} />

                {/* Floating Top-Left Live Counter Pill */}
                <div style={styles.heroTopLeftPill} className="olympiad-float-slow">
                  <Sparkles size={14} color="#fbbf24" />
                  <span>Classes 1 – 12 • All Boards</span>
                </div>

                {/* Floating Top-Right Feature Badges */}
                <div style={styles.floatingBadgesCol} className="catalog-floating-badges">
                  <div style={styles.floatingBadgePill} className="olympiad-float-delay-1">
                    <div style={styles.badgeIconCircle}>
                      <Lightbulb size={14} color="#38bdf8" />
                    </div>
                    <div>
                      <div style={styles.badgeTitle}>Learn</div>
                      <div style={styles.badgeSub}>Beyond Books</div>
                    </div>
                  </div>

                  <div style={styles.floatingBadgePill} className="olympiad-float-delay-2">
                    <div style={styles.badgeIconCircle}>
                      <Users size={14} color="#38bdf8" />
                    </div>
                    <div>
                      <div style={styles.badgeTitle}>Compete</div>
                      <div style={styles.badgeSub}>With Confidence</div>
                    </div>
                  </div>

                  <div style={styles.floatingBadgePill} className="olympiad-float-delay-3">
                    <div style={styles.badgeIconCircle}>
                      <BarChart2 size={14} color="#38bdf8" />
                    </div>
                    <div>
                      <div style={styles.badgeTitle}>Build</div>
                      <div style={styles.badgeSub}>A Brighter Future</div>
                    </div>
                  </div>
                </div>

                {/* Bottom Overlay Script Tagline */}
                <div style={styles.heroQuoteBox} className="catalog-hero-quote">
                  <div style={styles.heroQuoteScript}>
                    &ldquo;Today&apos;s Young Learners <br /> Tomorrow&apos;s Changemakers&rdquo;
                  </div>
                  <div style={styles.heroQuoteTag}>
                    &ldquo;Innovation begins with curious minds.&rdquo;
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. DISCOVER YOUR PASSION (8 NUMBERED INTERACTIVE CATEGORIES) */}
      <section style={styles.sectionPadding}>
        <div className="container">
          <div style={styles.categoryHeaderRow} className="catalog-category-header">
            <div>
              <div style={styles.eyebrowRow}>
                <div style={styles.eyebrowLine} />
                <span style={styles.eyebrowText}>08 SPECIALIZED OLYMPIAD TRACKS</span>
              </div>
              <h2 style={styles.sectionTitleWithUnderline}>
                Discover Your Passion
              </h2>
            </div>

            <div style={styles.categoryHeaderRight} className="catalog-category-right">
              <span style={styles.categoryHeaderSub}>
                Multiple Domains. One Mission. A Brighter Tomorrow.
              </span>
              <Link to="/olympiad-exam" style={styles.viewAllLink}>
                <span>Go to Exam Center</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          {/* 8 Interactive Numbered Category Cards */}
          <div style={styles.categoriesGrid} className="catalog-categories-grid">
            {categories.map((cat, idx) => {
              const IconComp = cat.icon;
              const isSelected = idx === activeCategoryIdx;
              return (
                <div
                  key={cat.id}
                  style={{
                    ...styles.categoryCard,
                    borderColor: isSelected ? cat.iconColor : '#e2e8f0',
                    boxShadow: isSelected
                      ? `0 14px 30px ${cat.accentGlow}`
                      : '0 4px 14px rgba(15, 23, 42, 0.04)',
                    transform: isSelected ? 'translateY(-4px)' : undefined
                  }}
                  className="catalog-category-card olympiad-card-lift"
                  onMouseEnter={() => setActiveCategoryIdx(idx)}
                  onClick={() => handleTrackClick(cat.name)}
                >
                  <div style={styles.catTopMeta}>
                    <span
                      style={{
                        ...styles.catNumBadge,
                        color: cat.iconColor,
                        background: cat.iconBg
                      }}
                    >
                      #{cat.num}
                    </span>
                    <span style={styles.catGradePill}>{cat.classes}</span>
                  </div>

                  <div
                    style={{
                      ...styles.catIconBox,
                      background: cat.iconBg
                    }}
                    className="olympiad-icon-pop"
                  >
                    <IconComp size={24} color={cat.iconColor} />
                  </div>
                  <h3 style={styles.catName}>{cat.name}</h3>
                  <p style={styles.catTagline}>{cat.tagline}</p>

                  <div style={styles.catStatsRow}>
                    <span>
                      <Clock size={11} /> {cat.durationMins}m
                    </span>
                    <span>•</span>
                    <span>{cat.questionsCount} Qs</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Track Spotlight Banner */}
          <div style={styles.spotlightBar} className="olympiad-spotlight-bar">
            <div style={styles.spotlightLeft}>
              <div
                style={{
                  ...styles.spotlightIconBox,
                  background: activeCategory.iconBg
                }}
              >
                <activeCategory.icon size={22} color={activeCategory.iconColor} />
              </div>
              <div>
                <div style={styles.spotlightEyebrow}>
                  TRACK #{activeCategory.num} • {activeCategory.classes} •{' '}
                  {activeCategory.questionsCount} QUESTIONS ({activeCategory.durationMins} MIN)
                </div>
                <div style={styles.spotlightTitle}>{activeCategory.name}</div>
                <div style={styles.spotlightDesc}>{activeCategory.highlight}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleTrackClick(activeCategory.name)}
              style={styles.spotlightBtn}
              className="olympiad-shimmer-btn"
            >
              <span>Register {activeCategory.name}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* 3. STATS BAR (ANIMATED NUMBERS) & SCHOOL PARTNER BANNER */}
      <section style={styles.statsSection}>
        <div className="container">
          <div style={styles.statsBannerGrid} className="catalog-stats-banner-grid">
            <div style={styles.statsRowGrid} className="catalog-stats-row-grid">
              <div style={styles.statCard} className="olympiad-stat-card">
                <div style={{ ...styles.statIconWrap, background: '#eff6ff' }}>
                  <Globe size={22} color="#2563eb" />
                </div>
                <div>
                  <div style={styles.statNumber}>
                    <AnimatedNumber target={5} suffix=" States + 1 UT" />
                  </div>
                  <div style={styles.statLabel}>Expanding Regional Reach</div>
                </div>
              </div>

              <div style={styles.statCard} className="olympiad-stat-card">
                <div style={{ ...styles.statIconWrap, background: '#ecfdf5' }}>
                  <Building2 size={22} color="#059669" />
                </div>
                <div>
                  <div style={styles.statNumber}>
                    <AnimatedNumber target={1000} suffix="+ Schools" />
                  </div>
                  <div style={styles.statLabel}>Institutional Network</div>
                </div>
              </div>

              <div style={styles.statCard} className="olympiad-stat-card">
                <div style={{ ...styles.statIconWrap, background: '#f5f3ff' }}>
                  <Users size={22} color="#7c3aed" />
                </div>
                <div>
                  <div style={styles.statNumber}>
                    <AnimatedNumber target={100000} suffix="+" />
                  </div>
                  <div style={styles.statLabel}>Student Aspirants</div>
                </div>
              </div>

              <div style={styles.statCard} className="olympiad-stat-card">
                <div style={{ ...styles.statIconWrap, background: '#fff7ed' }}>
                  <Award size={22} color="#ea580c" />
                </div>
                <div>
                  <div style={styles.statNumber}>
                    <AnimatedNumber target={8} suffix=" Olympiad Tracks" />
                  </div>
                  <div style={styles.statLabel}>One Unified Portal</div>
                </div>
              </div>
            </div>

            {/* Right Yellow Partner Card */}
            <Link
              to="/register"
              state={{ level: 'school' }}
              style={styles.yellowPartnerCard}
              className="catalog-partner-card olympiad-shimmer-btn"
            >
              <div style={styles.partnerCardLeft}>
                <div style={styles.partnerIconCircle}>
                  <GraduationCap size={24} color="#fbbf24" />
                </div>
                <div>
                  <div style={styles.partnerSub}>Are you a School Principal or Coordinator?</div>
                  <div style={styles.partnerTitle}>Partner With Technik</div>
                </div>
              </div>
              <ArrowRight size={20} color="#0c1e45" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. WHY TECHNIK OLYMPIAD? SECTION */}
      <section style={{ ...styles.sectionPadding, background: '#ffffff', borderBottom: '1px solid #f1f5f9' }}>
        <div className="container">
          <div style={styles.whyGrid} className="catalog-why-grid">
            {/* Left Image Card */}
            <div style={styles.whyImgCard} className="catalog-why-img-card olympiad-card-lift">
              <img
                src={studentLookingUpImg}
                alt="Smiling student looking up with backpack"
                style={styles.whyImg}
              />
              <div style={styles.whyGradientOverlay} />
              <div style={styles.whyScriptOverlay}>
                <span style={styles.whyScriptText}>Every Child Has A Brighter Tomorrow</span>
              </div>
            </div>

            {/* Right Content & 6 Numbered Benefits Grid */}
            <div style={styles.whyContentCol}>
              <span style={styles.whyEyebrow}>
                WHY <span style={{ color: '#d97706' }}>TECHNIK OLYMPIAD?</span>
              </span>
              <h2 style={styles.whyMainTitle}>
                More than an exam &ndash; a measurable talent acceleration portal.
              </h2>

              <div style={styles.benefitsGrid} className="catalog-benefits-grid">
                {benefits.map((b) => {
                  const BIcon = b.icon;
                  return (
                    <div key={b.num} style={styles.benefitCard} className="olympiad-card-lift">
                      <div style={styles.benefitIconBadge}>
                        <BIcon size={18} color="#1d4ed8" />
                      </div>
                      <div>
                        <div style={styles.benefitNum}>{b.num}</div>
                        <span style={styles.benefitTitle}>{b.title}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. HOW IT WORKS (INTERACTIVE 5-STEP ANIMATED TIMELINE) */}
      <section style={styles.sectionPadding}>
        <div className="container">
          <div style={styles.eyebrowRow}>
            <div style={styles.eyebrowLine} />
            <span style={styles.eyebrowText}>05-STEP OLYMPIAD WORKFLOW</span>
          </div>
          <h2 style={styles.sectionMainTitle}>From Registration to National Recognition</h2>

          <div style={styles.howWorksGrid} className="catalog-how-works-grid">
            {/* Left 5-Step Animated Flow */}
            <div style={styles.stepperContainer} className="catalog-stepper-container">
              <div style={styles.progressRailTrack}>
                <div
                  style={{
                    ...styles.progressRailFill,
                    width: `${((activeStepIdx + 1) / steps.length) * 100}%`
                  }}
                />
              </div>

              <div style={styles.stepsRow} className="catalog-steps-row">
                {steps.map((step, idx) => {
                  const isCurrent = idx === activeStepIdx;
                  const StepIcon = step.icon;
                  return (
                    <div
                      key={step.num}
                      style={{
                        ...styles.stepCard,
                        transform: isCurrent ? 'translateY(-4px)' : 'none'
                      }}
                      className="catalog-step-card"
                      onMouseEnter={() => setActiveStepIdx(idx)}
                    >
                      <div style={styles.stepHeaderRow} className="catalog-step-header">
                        <div
                          style={{
                            ...styles.stepNumCircle,
                            background: step.color,
                            boxShadow: isCurrent ? `0 0 0 5px ${step.bg}` : 'none'
                          }}
                          className="catalog-step-num"
                        >
                          0{step.num}
                        </div>
                        {idx < steps.length - 1 && (
                          <span style={styles.stepArrowRight} className="catalog-step-arrow">
                            &rarr;
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          ...styles.stepIconBox,
                          background: step.bg,
                          borderColor: step.color,
                          transform: isCurrent ? 'scale(1.08)' : 'scale(1)'
                        }}
                        className="catalog-step-icon"
                      >
                        <StepIcon size={18} color={step.color} />
                      </div>
                      <div className="catalog-step-text">
                        <h4 style={styles.stepTitle}>{step.title}</h4>
                        <p style={styles.stepDesc}>{step.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right APJ Abdul Kalam Quote Card */}
            <div style={styles.kalamQuoteCard} className="catalog-kalam-card olympiad-card-lift">
              <div style={styles.kalamOverlay} />
              <img
                src={kalamImg}
                alt="Dr. A.P.J. Abdul Kalam"
                style={styles.kalamImg}
              />
              <div style={styles.kalamContent}>
                <blockquote style={styles.kalamQuoteText}>
                  &ldquo;Dream, dream, dream. Dreams transform into thoughts and thoughts result in action.&rdquo;
                </blockquote>
                <div style={styles.kalamAuthor}>&mdash; Dr. A.P.J. Abdul Kalam</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. LATEST NEWS & CELEBRATING ACHIEVERS BANNER */}
      <section style={{ ...styles.sectionPadding, paddingTop: '0' }}>
        <div className="container">
          <div style={styles.newsAndAchieversGrid} className="catalog-news-achievers-grid">
            {/* Left: Live News & Announcements */}
            <div style={styles.newsCardWrapper} className="catalog-news-card">
              <div style={styles.newsHeaderRow}>
                <div style={styles.eyebrowRow}>
                  <div style={styles.eyebrowLine} />
                  <span style={styles.eyebrowText}>LIVE UPDATES &amp; ANNOUNCEMENTS</span>
                </div>
                <Link to="/results" style={styles.newsViewAll}>
                  <span>Verify Results</span>
                  <ArrowRight size={12} />
                </Link>
              </div>

              {liveNews.length > 0 ? (
                <div style={styles.newsList}>
                  {liveNews.map((item) => (
                    <div key={item.id} style={styles.newsItemRow} className="catalog-news-item">
                      <div style={styles.newsItemTitleGroup}>
                        <ChevronRight size={14} color="#2563eb" />
                        <span style={styles.newsItemTitle}>{item.title}</span>
                      </div>
                      <span style={styles.newsItemDate}>{item.date || 'Announcement'}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={styles.newsEmptyBox}>
                  <Zap size={18} color="#2563eb" />
                  <div>
                    <div style={{ fontWeight: 800, color: '#0c1e45', fontSize: '0.84rem' }}>
                      Technik Olympiad Portal Is Live
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '2px' }}>
                      Schools can register students or enter the Exam Portal using issued access codes.
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Celebrating Young Achievers Banner */}
            <div style={styles.achieverBannerCard} className="catalog-achiever-card olympiad-card-lift">
              <img
                src={achieverTrophyImg}
                alt="Young student holding gold trophy"
                style={styles.achieverBannerImg}
              />
              <div style={styles.achieverBannerOverlay} />

              <div style={styles.achieverBannerContent}>
                <div style={styles.achieverScriptTop}>
                  Small Steps <br /> Big Achievements
                </div>
                <div style={styles.achieverMainTitle}>
                  Celebrating <br /> Young Achievers <br /> Across India
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <Link to="/register" style={styles.achieverYellowBtn} className="olympiad-shimmer-btn">
                    <span>REGISTER NOW</span>
                    <ArrowRight size={14} />
                  </Link>
                  <Link to="/awards" style={styles.achieverOutlineBtn}>
                    <CheckCircle2 size={14} />
                    <span>Pride Award</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

const portalAnimationsCss = `
  @keyframes olympiadFadeUp {
    from { opacity: 0; transform: translateY(18px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes olympiadFloat {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-7px); }
  }
  @keyframes olympiadPulseDot {
    0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.7); }
    50% { transform: scale(1.15); box-shadow: 0 0 0 7px rgba(52, 211, 153, 0); }
  }
  @keyframes olympiadOrbPulse {
    0%, 100% { opacity: 0.55; transform: scale(1); }
    50% { opacity: 0.85; transform: scale(1.12); }
  }
  @keyframes olympiadShimmer {
    0% { background-position: -200% center; }
    100% { background-position: 200% center; }
  }

  .olympiad-fade-up {
    animation: olympiadFadeUp 0.65s cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .olympiad-dot-pulse {
    animation: olympiadPulseDot 2s infinite;
  }
  .olympiad-orb-pulse {
    animation: olympiadOrbPulse 6s ease-in-out infinite;
  }
  .olympiad-orb-float {
    animation: olympiadFloat 7s ease-in-out infinite;
  }
  .olympiad-float-slow {
    animation: olympiadFloat 4.2s ease-in-out infinite;
  }
  .olympiad-float-delay-1 {
    animation: olympiadFloat 4s ease-in-out infinite;
  }
  .olympiad-float-delay-2 {
    animation: olympiadFloat 4s ease-in-out 0.6s infinite;
  }
  .olympiad-float-delay-3 {
    animation: olympiadFloat 4s ease-in-out 1.2s infinite;
  }
  .olympiad-hero-frame {
    transition: transform 0.18s ease-out, box-shadow 0.25s ease;
  }
  .olympiad-card-lift {
    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.24s ease, border-color 0.24s ease;
  }
  .olympiad-card-lift:hover {
    transform: translateY(-5px) !important;
  }
  .olympiad-card-lift:hover .olympiad-icon-pop {
    transform: scale(1.1) rotate(-4deg);
  }
  .olympiad-icon-pop {
    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .olympiad-stat-card {
    transition: transform 0.22s ease, box-shadow 0.22s ease;
  }
  .olympiad-stat-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08);
  }
  .olympiad-shimmer-btn {
    background-size: 200% auto !important;
    transition: transform 0.2s ease, box-shadow 0.2s ease !important;
  }
  .olympiad-shimmer-btn:hover {
    transform: translateY(-2px);
    animation: olympiadShimmer 1.6s linear infinite;
  }
  .olympiad-glass-btn {
    transition: transform 0.2s ease, background 0.2s ease;
  }
  .olympiad-glass-btn:hover {
    transform: translateY(-2px);
    background: rgba(255, 255, 255, 0.18) !important;
  }

  @media (prefers-reduced-motion: reduce) {
    .olympiad-fade-up,
    .olympiad-dot-pulse,
    .olympiad-orb-pulse,
    .olympiad-orb-float,
    .olympiad-float-slow,
    .olympiad-float-delay-1,
    .olympiad-float-delay-2,
    .olympiad-float-delay-3,
    .olympiad-shimmer-btn:hover {
      animation: none !important;
      transition: none !important;
    }
  }

  @media (max-width: 991px) {
    .catalog-hero-grid { grid-template-columns: 1fr !important; gap: 1.75rem !important; }
    .catalog-hero-title { font-size: clamp(2.2rem, 7vw, 2.8rem) !important; }
    .catalog-how-works-grid,
    .catalog-news-achievers-grid,
    .catalog-why-grid,
    .catalog-stats-banner-grid { grid-template-columns: 1fr !important; gap: 1.5rem !important; }
    .olympiad-spotlight-bar { flex-direction: column !important; align-items: flex-start !important; }
  }
  @media (max-width: 768px) {
    .catalog-hero-img-wrapper { height: 270px !important; }
    .catalog-floating-badges { top: 0.5rem !important; right: 0.5rem !important; gap: 0.3rem !important; transform: scale(0.88); transform-origin: top right; }
    .catalog-hero-quote { bottom: 0.5rem !important; right: 0.5rem !important; padding: 0.4rem 0.65rem !important; max-width: 210px !important; }
    .catalog-category-header { flex-direction: column !important; align-items: flex-start !important; gap: 0.5rem !important; }
    .catalog-category-right { align-items: flex-start !important; width: 100% !important; }
    .catalog-categories-grid { grid-template-columns: repeat(2, 1fr) !important; gap: 0.75rem !important; }
    .catalog-stats-row-grid { grid-template-columns: repeat(2, 1fr) !important; gap: 0.75rem !important; }
    .catalog-steps-row { display: flex !important; flex-direction: column !important; gap: 0.75rem !important; width: 100% !important; }
    .catalog-step-card { display: flex !important; flex-direction: row !important; align-items: center !important; text-align: left !important; gap: 0.85rem !important; padding: 0.75rem !important; background: #f8fafc !important; border: 1px solid #e2e8f0 !important; border-radius: 10px !important; width: 100% !important; }
    .catalog-step-header { margin-bottom: 0 !important; width: auto !important; flex-shrink: 0 !important; }
    .catalog-step-arrow { display: none !important; }
    .catalog-step-icon { margin-bottom: 0 !important; flex-shrink: 0 !important; width: 36px !important; height: 36px !important; }
    .catalog-step-text { flex: 1 !important; }
    .catalog-news-item { flex-direction: column !important; align-items: flex-start !important; gap: 0.25rem !important; }
  }
  @media (max-width: 480px) {
    .catalog-hero-title { font-size: clamp(1.85rem, 8vw, 2.2rem) !important; }
    .catalog-floating-badges { display: none !important; }
    .catalog-benefits-grid { grid-template-columns: 1fr !important; }
  }
`;

const styles = {
  page: {
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    paddingBottom: '2.5rem',
  },
  sectionPadding: {
    padding: '2.75rem 0',
  },
  eyebrowRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
    marginBottom: '0.35rem',
  },
  eyebrowLine: {
    width: '20px',
    height: '3px',
    backgroundColor: '#f97316',
    borderRadius: '2px',
  },
  eyebrowText: {
    fontSize: '0.76rem',
    fontWeight: 900,
    color: '#f97316',
    letterSpacing: '0.06em',
    fontFamily: 'var(--font-heading)',
  },
  sectionMainTitle: {
    fontSize: '1.65rem',
    fontWeight: 900,
    color: '#0c1e45',
    fontFamily: 'var(--font-heading)',
    marginBottom: '1.35rem',
  },

  /* 1. HERO */
  heroSection: {
    position: 'relative',
    background: 'linear-gradient(135deg, #030b1c 0%, #0b1e44 55%, #162e5e 100%)',
    color: '#ffffff',
    padding: '2.75rem 0 3rem 0',
    overflow: 'hidden',
  },
  heroGridBg: {
    position: 'absolute',
    inset: 0,
    backgroundImage:
      'linear-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.08) 1px, transparent 1px)',
    backgroundSize: '38px 38px',
    pointerEvents: 'none',
  },
  heroOrbLeft: {
    position: 'absolute',
    top: '-110px',
    left: '-90px',
    width: '320px',
    height: '320px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(59, 130, 246, 0.35) 0%, transparent 70%)',
    pointerEvents: 'none',
  },
  heroOrbRight: {
    position: 'absolute',
    bottom: '-120px',
    right: '-80px',
    width: '380px',
    height: '380px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(251, 191, 36, 0.22) 0%, transparent 70%)',
    pointerEvents: 'none',
  },
  heroContainer: {
    position: 'relative',
    zIndex: 2,
  },
  heroGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
    gap: '2rem',
    alignItems: 'center',
  },
  heroLeftCol: {
    maxWidth: '540px',
  },
  heroLiveBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '5px 12px',
    borderRadius: '999px',
    background: 'rgba(56, 189, 248, 0.14)',
    border: '1px solid rgba(56, 189, 248, 0.35)',
    color: '#bae6fd',
    fontSize: '0.72rem',
    fontWeight: 800,
    letterSpacing: '0.06em',
    marginBottom: '0.85rem',
  },
  livePulseDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    background: '#34d399',
  },
  heroMainTitle: {
    fontSize: '3.35rem',
    fontWeight: 900,
    lineHeight: '1.03',
    color: '#ffffff',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.45rem',
  },
  heroGoldGradient: {
    background: 'linear-gradient(90deg, #fbbf24 0%, #fde68a 50%, #f59e0b 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  heroSubTitle: {
    fontSize: '1.28rem',
    fontWeight: 800,
    color: '#e2e8f0',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.65rem',
  },
  heroDesc: {
    fontSize: '0.9rem',
    color: '#cbd5e1',
    lineHeight: '1.55',
    marginBottom: '1.35rem',
  },
  heroCtaRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.8rem',
    flexWrap: 'wrap',
    marginBottom: '1.4rem',
  },
  primaryYellowBtn: {
    background: 'linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24)',
    color: '#0c1e45',
    textDecoration: 'none',
    padding: '0.72rem 1.35rem',
    borderRadius: '10px',
    fontWeight: 900,
    fontSize: '0.85rem',
    fontFamily: 'var(--font-heading)',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
    boxShadow: '0 8px 22px rgba(251, 191, 36, 0.35)',
  },
  glassSecondaryBtn: {
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.25)',
    backdropFilter: 'blur(8px)',
    color: '#ffffff',
    textDecoration: 'none',
    padding: '0.72rem 1.15rem',
    borderRadius: '10px',
    fontWeight: 700,
    fontSize: '0.82rem',
    fontFamily: 'var(--font-heading)',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45rem',
  },
  heroMetricsStrip: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
    gap: '0.65rem',
  },
  heroMetricChip: {
    background: 'rgba(15, 23, 42, 0.55)',
    border: '1px solid rgba(148, 163, 184, 0.25)',
    borderRadius: '10px',
    padding: '0.55rem 0.75rem',
    backdropFilter: 'blur(6px)',
  },
  heroMetricVal: {
    fontSize: '1.05rem',
    fontWeight: 900,
    color: '#fbbf24',
    fontFamily: 'var(--font-heading)',
    lineHeight: '1.2',
  },
  heroMetricLabel: {
    fontSize: '0.68rem',
    color: '#94a3b8',
    fontWeight: 600,
  },

  heroRightCol: {
    position: 'relative',
  },
  heroImgWrapper: {
    position: 'relative',
    borderRadius: '18px',
    overflow: 'hidden',
    height: '365px',
    border: '1px solid rgba(255, 255, 255, 0.16)',
    boxShadow: '0 22px 45px rgba(0, 0, 0, 0.45)',
  },
  heroImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center center',
  },
  heroImgVignette: {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(180deg, rgba(3, 11, 28, 0.15) 0%, rgba(3, 11, 28, 0.55) 100%)',
  },
  heroTopLeftPill: {
    position: 'absolute',
    top: '1rem',
    left: '1rem',
    zIndex: 3,
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    background: 'rgba(4, 16, 38, 0.84)',
    backdropFilter: 'blur(8px)',
    border: '1px solid rgba(251, 191, 36, 0.35)',
    color: '#fef3c7',
    fontSize: '0.72rem',
    fontWeight: 700,
    padding: '5px 11px',
    borderRadius: '999px',
  },
  floatingBadgesCol: {
    position: 'absolute',
    top: '1rem',
    right: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.45rem',
    zIndex: 3,
  },
  floatingBadgePill: {
    background: 'rgba(4, 16, 38, 0.86)',
    backdropFilter: 'blur(8px)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: '30px',
    padding: '0.32rem 0.78rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
  },
  badgeIconCircle: {
    width: '24px',
    height: '24px',
    borderRadius: '50%',
    background: 'rgba(56, 189, 248, 0.16)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeTitle: {
    fontSize: '0.72rem',
    fontWeight: 800,
    color: '#ffffff',
    lineHeight: '1.1',
  },
  badgeSub: {
    fontSize: '0.65rem',
    color: '#94a3b8',
  },
  heroQuoteBox: {
    position: 'absolute',
    bottom: '0.9rem',
    right: '0.9rem',
    textAlign: 'right',
    zIndex: 3,
    background: 'rgba(4, 16, 38, 0.78)',
    backdropFilter: 'blur(8px)',
    padding: '0.55rem 0.9rem',
    borderRadius: '10px',
    border: '1px solid rgba(255, 255, 255, 0.16)',
  },
  heroQuoteScript: {
    fontSize: '1.12rem',
    fontStyle: 'italic',
    color: '#38bdf8',
    fontFamily: 'var(--font-cursive)',
    fontWeight: 700,
    lineHeight: '1.2',
  },
  heroQuoteTag: {
    fontSize: '0.74rem',
    color: '#fbbf24',
    fontStyle: 'italic',
    marginTop: '0.2rem',
  },

  /* 2. CATEGORIES */
  categoryHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: '1rem',
    marginBottom: '1.35rem',
  },
  sectionTitleWithUnderline: {
    fontSize: '1.8rem',
    fontWeight: 900,
    color: '#0c1e45',
    fontFamily: 'var(--font-heading)',
    display: 'inline-block',
  },
  categoryHeaderRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '0.25rem',
  },
  categoryHeaderSub: {
    fontSize: '0.84rem',
    color: '#64748b',
  },
  viewAllLink: {
    fontSize: '0.82rem',
    fontWeight: 800,
    color: '#2563eb',
    textDecoration: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    fontFamily: 'var(--font-heading)',
  },
  categoriesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '0.95rem',
  },
  categoryCard: {
    background: '#ffffff',
    borderRadius: '14px',
    padding: '1.05rem 0.9rem',
    textAlign: 'center',
    border: '1.5px solid #e2e8f0',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  catTopMeta: {
    width: '100%',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '0.65rem',
  },
  catNumBadge: {
    fontSize: '0.7rem',
    fontWeight: 900,
    padding: '2px 8px',
    borderRadius: '999px',
    fontFamily: 'var(--font-heading)',
  },
  catGradePill: {
    fontSize: '0.68rem',
    fontWeight: 700,
    color: '#64748b',
  },
  catIconBox: {
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '0.65rem',
  },
  catName: {
    fontSize: '0.92rem',
    fontWeight: 900,
    color: '#0c1e45',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.25rem',
    lineHeight: '1.25',
  },
  catTagline: {
    fontSize: '0.72rem',
    color: '#64748b',
    fontWeight: 600,
    lineHeight: '1.3',
    marginBottom: '0.6rem',
  },
  catStatsRow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.7rem',
    fontWeight: 700,
    color: '#475569',
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    padding: '3px 9px',
    borderRadius: '999px',
  },

  spotlightBar: {
    marginTop: '1.15rem',
    background: 'linear-gradient(135deg, #0c1e45 0%, #1e3a8a 100%)',
    borderRadius: '14px',
    padding: '1rem 1.25rem',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    flexWrap: 'wrap',
    boxShadow: '0 10px 28px rgba(12, 30, 69, 0.16)',
  },
  spotlightLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.9rem',
    flex: 1,
    minWidth: '240px',
  },
  spotlightIconBox: {
    width: '46px',
    height: '46px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  spotlightEyebrow: {
    fontSize: '0.68rem',
    fontWeight: 800,
    color: '#fbbf24',
    letterSpacing: '0.05em',
    marginBottom: '2px',
  },
  spotlightTitle: {
    fontSize: '1.05rem',
    fontWeight: 900,
    fontFamily: 'var(--font-heading)',
  },
  spotlightDesc: {
    fontSize: '0.78rem',
    color: '#cbd5e1',
  },
  spotlightBtn: {
    background: 'linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24)',
    color: '#0c1e45',
    border: 'none',
    padding: '0.65rem 1.1rem',
    borderRadius: '9px',
    fontWeight: 900,
    fontSize: '0.8rem',
    fontFamily: 'var(--font-heading)',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
  },

  /* 3. STATS SECTION */
  statsSection: {
    background: '#ffffff',
    padding: '1.65rem 0',
    borderTop: '1px solid #e2e8f0',
    borderBottom: '1px solid #e2e8f0',
  },
  statsBannerGrid: {
    display: 'grid',
    gridTemplateColumns: '2fr 1fr',
    gap: '1.1rem',
    alignItems: 'center',
  },
  statsRowGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
    gap: '0.85rem',
  },
  statCard: {
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '0.85rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  statIconWrap: {
    width: '42px',
    height: '42px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statNumber: {
    fontSize: '1.05rem',
    fontWeight: 900,
    color: '#0c1e45',
    fontFamily: 'var(--font-heading)',
    lineHeight: '1.2',
  },
  statLabel: {
    fontSize: '0.72rem',
    color: '#64748b',
    fontWeight: 600,
  },
  yellowPartnerCard: {
    background: 'linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24)',
    borderRadius: '12px',
    padding: '1rem 1.15rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    textDecoration: 'none',
    boxShadow: '0 8px 22px rgba(251, 191, 36, 0.32)',
  },
  partnerCardLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  partnerIconCircle: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    background: '#0c1e45',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  partnerSub: {
    fontSize: '0.71rem',
    fontWeight: 700,
    color: '#0c1e45',
  },
  partnerTitle: {
    fontSize: '0.98rem',
    fontWeight: 900,
    color: '#0c1e45',
    fontFamily: 'var(--font-heading)',
  },

  /* 4. WHY */
  whyGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
    gap: '1.75rem',
    alignItems: 'center',
  },
  whyImgCard: {
    position: 'relative',
    borderRadius: '16px',
    overflow: 'hidden',
    height: '330px',
    boxShadow: '0 12px 30px rgba(0, 0, 0, 0.1)',
  },
  whyImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center top',
  },
  whyGradientOverlay: {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(180deg, transparent 45%, rgba(4, 16, 38, 0.78) 100%)',
  },
  whyScriptOverlay: {
    position: 'absolute',
    bottom: '1.25rem',
    right: '1.1rem',
    textAlign: 'right',
    maxWidth: '200px',
    zIndex: 2,
  },
  whyScriptText: {
    fontSize: '1.45rem',
    fontStyle: 'italic',
    fontWeight: 700,
    color: '#fbbf24',
    fontFamily: 'var(--font-cursive)',
    textShadow: '0 2px 8px rgba(0, 0, 0, 0.85)',
    lineHeight: '1.2',
  },
  whyContentCol: {
    display: 'flex',
    flexDirection: 'column',
  },
  whyEyebrow: {
    fontSize: '0.78rem',
    fontWeight: 900,
    color: '#2563eb',
    letterSpacing: '0.05em',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.35rem',
  },
  whyMainTitle: {
    fontSize: '1.48rem',
    fontWeight: 900,
    color: '#0c1e45',
    fontFamily: 'var(--font-heading)',
    marginBottom: '1.25rem',
    lineHeight: '1.3',
  },
  benefitsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
    gap: '0.8rem',
  },
  benefitCard: {
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '0.8rem 0.9rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
  },
  benefitIconBadge: {
    width: '36px',
    height: '36px',
    borderRadius: '9px',
    background: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.05)',
  },
  benefitNum: {
    fontSize: '0.65rem',
    fontWeight: 900,
    color: '#2563eb',
  },
  benefitTitle: {
    fontSize: '0.79rem',
    fontWeight: 800,
    color: '#0c1e45',
    fontFamily: 'var(--font-heading)',
    lineHeight: '1.25',
  },

  /* 5. HOW IT WORKS */
  howWorksGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
    gap: '1.25rem',
    alignItems: 'stretch',
  },
  stepperContainer: {
    background: '#ffffff',
    borderRadius: '16px',
    padding: '1.35rem 1rem',
    border: '1px solid #e2e8f0',
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.03)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: '1rem',
  },
  progressRailTrack: {
    width: '100%',
    height: '5px',
    borderRadius: '999px',
    background: '#e2e8f0',
    overflow: 'hidden',
  },
  progressRailFill: {
    height: '100%',
    borderRadius: '999px',
    background: 'linear-gradient(90deg, #ef4444, #3b82f6, #10b981, #a855f7, #f59e0b)',
    transition: 'width 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
  },
  stepsRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, 1fr)',
    gap: '0.4rem',
    alignItems: 'flex-start',
    width: '100%',
  },
  stepCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    width: '100%',
    cursor: 'pointer',
    transition: 'transform 0.25s ease',
  },
  stepHeaderRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    width: '100%',
    marginBottom: '0.45rem',
  },
  stepNumCircle: {
    width: '26px',
    height: '26px',
    borderRadius: '50%',
    color: '#ffffff',
    fontSize: '0.7rem',
    fontWeight: 900,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    transition: 'box-shadow 0.3s ease',
  },
  stepArrowRight: {
    position: 'absolute',
    right: '-0.3rem',
    top: '50%',
    transform: 'translateY(-50%)',
    fontSize: '0.85rem',
    color: '#cbd5e1',
    fontWeight: 'bold',
    zIndex: 1,
  },
  stepIconBox: {
    width: '42px',
    height: '42px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid',
    marginBottom: '0.45rem',
    transition: 'transform 0.25s ease',
  },
  stepTitle: {
    fontSize: '0.8rem',
    fontWeight: 900,
    color: '#0c1e45',
    fontFamily: 'var(--font-heading)',
    marginBottom: '0.2rem',
    lineHeight: '1.2',
  },
  stepDesc: {
    fontSize: '0.68rem',
    color: '#64748b',
    lineHeight: '1.3',
  },

  kalamQuoteCard: {
    position: 'relative',
    borderRadius: '16px',
    overflow: 'hidden',
    background: '#041026',
    display: 'flex',
    alignItems: 'center',
    padding: '1.35rem',
    minHeight: '215px',
    boxShadow: '0 10px 26px rgba(0, 0, 0, 0.16)',
  },
  kalamOverlay: {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(90deg, #041026 0%, #041026 52%, rgba(4, 16, 38, 0.38) 100%)',
    zIndex: 2,
  },
  kalamImg: {
    position: 'absolute',
    right: 0,
    top: 0,
    height: '100%',
    width: '50%',
    objectFit: 'cover',
    objectPosition: 'center top',
    zIndex: 1,
  },
  kalamContent: {
    position: 'relative',
    zIndex: 3,
    maxWidth: '250px',
  },
  kalamQuoteText: {
    fontSize: '0.9rem',
    fontStyle: 'italic',
    color: '#ffffff',
    lineHeight: '1.48',
    marginBottom: '0.65rem',
  },
  kalamAuthor: {
    fontSize: '0.76rem',
    fontWeight: 700,
    color: '#fbbf24',
    fontFamily: 'var(--font-heading)',
  },

  /* 6. NEWS & ACHIEVERS */
  newsAndAchieversGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
    gap: '1.25rem',
    alignItems: 'stretch',
  },
  newsCardWrapper: {
    background: '#ffffff',
    borderRadius: '16px',
    padding: '1.35rem',
    border: '1px solid #e2e8f0',
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.03)',
  },
  newsHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '0.85rem',
  },
  newsViewAll: {
    fontSize: '0.78rem',
    fontWeight: 800,
    color: '#2563eb',
    textDecoration: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
  newsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.55rem',
  },
  newsItemRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.55rem 0',
    borderBottom: '1px dashed #e2e8f0',
  },
  newsItemTitleGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.35rem',
  },
  newsItemTitle: {
    fontSize: '0.82rem',
    fontWeight: 700,
    color: '#0c1e45',
  },
  newsItemDate: {
    fontSize: '0.72rem',
    color: '#94a3b8',
    fontWeight: 600,
  },
  newsEmptyBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '1rem',
    borderRadius: '12px',
    background: '#f8fafc',
    border: '1px dashed #cbd5e1',
  },
  achieverBannerCard: {
    position: 'relative',
    borderRadius: '16px',
    overflow: 'hidden',
    background: '#041026',
    padding: '1.35rem',
    minHeight: '225px',
    display: 'flex',
    alignItems: 'center',
    boxShadow: '0 10px 26px rgba(0, 0, 0, 0.16)',
  },
  achieverBannerImg: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center center',
  },
  achieverBannerOverlay: {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(90deg, rgba(4, 16, 38, 0.94) 0%, rgba(4, 16, 38, 0.68) 52%, rgba(4, 16, 38, 0.2) 100%)',
  },
  achieverBannerContent: {
    position: 'relative',
    zIndex: 2,
    maxWidth: '260px',
  },
  achieverScriptTop: {
    fontSize: '1.18rem',
    fontStyle: 'italic',
    fontWeight: 700,
    color: '#38bdf8',
    fontFamily: 'var(--font-cursive)',
    lineHeight: '1.2',
    marginBottom: '0.35rem',
  },
  achieverMainTitle: {
    fontSize: '1.2rem',
    fontWeight: 900,
    color: '#ffffff',
    fontFamily: 'var(--font-heading)',
    lineHeight: '1.22',
    marginBottom: '0.95rem',
  },
  achieverYellowBtn: {
    background: 'linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24)',
    color: '#0c1e45',
    textDecoration: 'none',
    padding: '0.52rem 0.95rem',
    borderRadius: '8px',
    fontWeight: 900,
    fontSize: '0.78rem',
    fontFamily: 'var(--font-heading)',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
  },
  achieverOutlineBtn: {
    background: 'rgba(255, 255, 255, 0.12)',
    border: '1px solid rgba(255, 255, 255, 0.3)',
    color: '#ffffff',
    textDecoration: 'none',
    padding: '0.52rem 0.85rem',
    borderRadius: '8px',
    fontWeight: 700,
    fontSize: '0.76rem',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
  },
};
