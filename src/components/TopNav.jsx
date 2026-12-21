import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import logoImg from '../assets/logo.png';
import {
  Menu,
  X,
  Mail,
  Phone,
  GraduationCap,
  ChevronDown,
  ShieldCheck,
  Award,
  BookOpen,
  FileCheck2,
  Headset,
  Home as HomeIcon,
  Info,
  ArrowRight,
  Building2,
  Sparkles,
  Monitor,
  School,
  LogIn
} from 'lucide-react';

/**
 * ============================================================================
 * Function      : TopNav
 * Module / Part : Shared Site Header & Navigation Component (TopNav.jsx)
 * Used In Pages : All public routes in AppContent (App.jsx) when !isPortalRoute(location.pathname)
 * Description   : Renders the sticky top utility bar (support contacts, Login, Exam Center, socials),
 *                 main desktop navigation bar with active route highlighting, Register CTA, and mobile drawer.
 * Parameters    : None (uses router location via useLocation and local isOpen drawer toggle state)
 * Returns       : JSX header element with utility bar, desktop nav links, and conditional mobile drawer
 * Conditions    :
 *   - Condition 1: Highlights active navigation items by comparing location.pathname via isActive
 *   - Condition 2: Conditionally renders mobileDrawer only when isOpen state is true
 *   - Condition 3: Closes mobile drawer (setIsOpen(false)) whenever the logo or any mobile drawer link is clicked
 * Side Effects  : Updates local isOpen state on menu interactions; injects responsive/animation CSS in document.head
 * ============================================================================
 */
export default function TopNav() {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  /**
   * ============================================================================
   * Function      : isActive
   * Module / Part : Route Active-State Helper (TopNav.jsx -> TopNav)
   * Used In Pages : TopNav desktop and mobile navigation links across public pages
   * Description   : Checks whether a given route path strictly matches the current router pathname
   *                 so active styling and colors can be applied to navigation links.
   * Parameters    : path (string) - Target route path to compare against location.pathname
   * Returns       : boolean - True when location.pathname === path, otherwise false
   * Conditions    :
   *   - Condition 1: Performs strict equality comparison between location.pathname and path
   *   - Condition 2: Used in combination with OR check for '/results' and '/verification' alias routes
   *   - Condition 3: Drives conditional active-link class, orange highlight color, and font weight
   * Side Effects  : None
   * ============================================================================
   */
  const isActive = (path) => {
    return location.pathname === path;
  };

  return (
    <header style={styles.headerWrapper} className="site-header-animated">
      {/* Top Utility Bar */}
      <div style={styles.topUtilityBar} className="top-utility-bar">
        <div style={styles.topUtilityContainer}>
          <div style={styles.topContacts}>
            <a href="mailto:support@technikolympiad.com" style={styles.topContactItem}>
              <Mail size={13} color="#38bdf8" />
              <span>support@technikolympiad.com</span>
            </a>
            <span style={styles.topDivider}>|</span>
            <a href="tel:+919500428800" style={styles.topContactItem}>
              <Phone size={13} color="#38bdf8" />
              <span>+91 95004 28800</span>
            </a>
          </div>

          <div style={styles.topRightActions}>
            <Link to="/login" style={styles.topAuthLink}>
              <LogIn size={13} color="#fbbf24" />
              <span>Login</span>
            </Link>
            <span style={styles.topDivider}>|</span>
            <Link to="/olympiad-exam" style={{ ...styles.topAuthLink, color: '#a78bfa' }}>
              <Monitor size={13} color="#a78bfa" />
              <span>Exam Center</span>
            </Link>
            <span style={styles.topDivider}>|</span>
            <div style={styles.topSocials}>
              <span style={styles.socialLabel}>Follow Us :</span>
              <a href="https://www.facebook.com/profile.php?id=61593609634334" target="_blank" rel="noopener noreferrer" style={styles.socialIcon} aria-label="Facebook">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>
              <a href="https://www.instagram.com/technikolympiadpvtltd/" target="_blank" rel="noopener noreferrer" style={styles.socialIcon} aria-label="Instagram">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
              </a>
              <a href="https://www.youtube.com/channel/UCV4qT0JRn6Rz4Nfi_sWeadw" target="_blank" rel="noopener noreferrer" style={styles.socialIcon} aria-label="YouTube">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
              </a>
              <a href="https://www.linkedin.com/in/technik-olympiad-pvtltd/" target="_blank" rel="noopener noreferrer" style={styles.socialIcon} aria-label="LinkedIn">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.762-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <nav style={styles.nav}>
        <div style={styles.navContainer} className="main-nav-container">
          <Link to="/" style={styles.logo} className="main-logo-link" onClick={() => setIsOpen(false)}>
            <div style={styles.logoGearBox}>
              <img
                src={logoImg}
                alt="Technik Olympiad Logo"
                style={{ width: '42px', height: '42px', objectFit: 'contain' }}
              />
            </div>
            <div style={styles.logoTextGroup}>
              <div style={styles.brandTitle} className="brand-title-text">
                TECHNIK <span style={{ color: '#f97316' }}>OLYMPIAD</span>
              </div>
            </div>
          </Link>

          {/* Desktop Links */}
          <div className="desktop-nav-menu" style={styles.desktopNav}>
            <Link
              to="/"
              className={`nav-item-link ${isActive('/') ? 'active-link' : ''}`}
              style={{
                ...styles.navLink,
                color: isActive('/') ? '#ea580c' : '#334155',
                fontWeight: isActive('/') ? 700 : 600,
              }}
            >
              <HomeIcon size={14} className="nav-link-icon" color={isActive('/') ? '#ea580c' : '#64748b'} />
              <span>Home</span>
            </Link>

            <Link
              to="/about"
              className={`nav-item-link ${isActive('/about') ? 'active-link' : ''}`}
              style={{
                ...styles.navLink,
                color: isActive('/about') ? '#ea580c' : '#334155',
                fontWeight: isActive('/about') ? 700 : 600,
              }}
            >
              <Info size={14} className="nav-link-icon" color={isActive('/about') ? '#ea580c' : '#64748b'} />
              <span>About Us</span>
            </Link>

            <Link
              to="/awards"
              className={`nav-item-link ${isActive('/awards') ? 'active-link' : ''}`}
              style={{
                ...styles.navLink,
                color: isActive('/awards') ? '#ea580c' : '#334155',
                fontWeight: isActive('/awards') ? 700 : 600,
              }}
            >
              <Award size={14} className="nav-link-icon" color={isActive('/awards') ? '#ea580c' : '#64748b'} />
              <span><span className="desktop-word-prefix">Technik </span>Pride Award</span>
            </Link>

            <Link
              to="/catalog"
              className={`nav-item-link ${isActive('/catalog') ? 'active-link' : ''}`}
              style={{
                ...styles.navLink,
                color: isActive('/catalog') ? '#ea580c' : '#334155',
                fontWeight: isActive('/catalog') ? 700 : 600,
              }}
            >
              <BookOpen size={14} className="nav-link-icon" color={isActive('/catalog') ? '#ea580c' : '#64748b'} />
              <span><span className="desktop-word-prefix">Technik </span>Olympiad</span>
            </Link>

            <Link
              to="/academic-assessment"
              className={`nav-item-link ${isActive('/academic-assessment') ? 'active-link' : ''}`}
              style={{
                ...styles.navLink,
                color: isActive('/academic-assessment') ? '#ea580c' : '#334155',
                fontWeight: isActive('/academic-assessment') ? 700 : 600,
              }}
            >
              <GraduationCap size={14} className="nav-link-icon" color={isActive('/academic-assessment') ? '#ea580c' : '#64748b'} />
              <span><span className="desktop-word-prefix">Academic </span>Assessment</span>
            </Link>

            <Link
              to="/for-schools"
              className={`nav-item-link ${isActive('/for-schools') ? 'active-link' : ''}`}
              style={{
                ...styles.navLink,
                color: isActive('/for-schools') ? '#ea580c' : '#334155',
                fontWeight: isActive('/for-schools') ? 700 : 600,
              }}
            >
              <Building2 size={14} className="nav-link-icon" color={isActive('/for-schools') ? '#ea580c' : '#64748b'} />
              <span>For Schools</span>
            </Link>

            <Link
              to="/results"
              className={`nav-item-link ${isActive('/results') || isActive('/verification') ? 'active-link' : ''}`}
              style={{
                ...styles.navLink,
                color: (isActive('/results') || isActive('/verification')) ? '#ea580c' : '#334155',
                fontWeight: (isActive('/results') || isActive('/verification')) ? 700 : 600,
              }}
            >
              <FileCheck2 size={14} className="nav-link-icon" color={(isActive('/results') || isActive('/verification')) ? '#ea580c' : '#64748b'} />
              <span>Result</span>
            </Link>

            <Link
              to="/contact"
              className={`nav-item-link ${isActive('/contact') ? 'active-link' : ''}`}
              style={{
                ...styles.navLink,
                color: isActive('/contact') ? '#ea580c' : '#334155',
                fontWeight: isActive('/contact') ? 700 : 600,
              }}
            >
              <Headset size={14} className="nav-link-icon" color={isActive('/contact') ? '#ea580c' : '#64748b'} />
              <span>Contact Us</span>
            </Link>

            <Link
              to="/register"
              className="pulse-register-btn"
              style={styles.registerBtn}
            >
              <Sparkles size={14} />
              <span>Register Now</span>
            </Link>
          </div>

          {/* Mobile Toggle */}
          <button
            style={styles.mobileMenuButton}
            onClick={() => setIsOpen(!isOpen)}
            id="mobile-nav-toggle"
            aria-label={isOpen ? "Close menu" : "Open menu"}
          >
            {isOpen ? <X size={26} color="#0f172a" /> : <Menu size={26} color="#0f172a" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {isOpen && (
          <div style={styles.mobileDrawer} className="mobile-drawer-animated">
            <div style={styles.mobileAuthRow}>
              <Link to="/login" style={{ ...styles.mobileAuthBtnGold, width: '100%', justifyContent: 'center' }} onClick={() => setIsOpen(false)}>
                <LogIn size={15} style={{ marginRight: '0.4rem' }} /> Login
              </Link>
            </div>

            <div style={styles.mobileLinks}>
              <Link
                to="/"
                style={{
                  ...styles.mobileNavLink,
                  color: isActive('/') ? '#f97316' : '#0f172a',
                  background: isActive('/') ? '#fff7ed' : 'transparent',
                  fontWeight: isActive('/') ? 800 : 600,
                }}
                onClick={() => setIsOpen(false)}
              >
                <HomeIcon size={18} color={isActive('/') ? '#f97316' : '#64748b'} />
                <span>HOME</span>
              </Link>

              <Link
                to="/about"
                style={{
                  ...styles.mobileNavLink,
                  color: isActive('/about') ? '#f97316' : '#0f172a',
                  background: isActive('/about') ? '#fff7ed' : 'transparent',
                  fontWeight: isActive('/about') ? 800 : 600,
                }}
                onClick={() => setIsOpen(false)}
              >
                <Info size={18} color={isActive('/about') ? '#f97316' : '#64748b'} />
                <span>ABOUT US</span>
              </Link>

              <Link
                to="/awards"
                style={{
                  ...styles.mobileNavLink,
                  color: isActive('/awards') ? '#f97316' : '#0f172a',
                  background: isActive('/awards') ? '#fff7ed' : 'transparent',
                  fontWeight: isActive('/awards') ? 800 : 600,
                }}
                onClick={() => setIsOpen(false)}
              >
                <Award size={18} color={isActive('/awards') ? '#f97316' : '#64748b'} />
                <span>TECHNIK PRIDE AWARD</span>
              </Link>

              <Link
                to="/catalog"
                style={{
                  ...styles.mobileNavLink,
                  color: isActive('/catalog') ? '#f97316' : '#0f172a',
                  background: isActive('/catalog') ? '#fff7ed' : 'transparent',
                  fontWeight: isActive('/catalog') ? 800 : 600,
                }}
                onClick={() => setIsOpen(false)}
              >
                <BookOpen size={18} color={isActive('/catalog') ? '#f97316' : '#64748b'} />
                <span>TECHNIK OLYMPIAD</span>
              </Link>

              <Link
                to="/academic-assessment"
                style={{
                  ...styles.mobileNavLink,
                  color: isActive('/academic-assessment') ? '#f97316' : '#0f172a',
                  background: isActive('/academic-assessment') ? '#fff7ed' : 'transparent',
                  fontWeight: isActive('/academic-assessment') ? 800 : 600,
                }}
                onClick={() => setIsOpen(false)}
              >
                <FileCheck2 size={18} color={isActive('/academic-assessment') ? '#f97316' : '#64748b'} />
                <span>ACADEMIC ASSESSMENT</span>
              </Link>

              <Link
                to="/for-schools"
                style={{
                  ...styles.mobileNavLink,
                  color: isActive('/for-schools') ? '#f97316' : '#0f172a',
                  background: isActive('/for-schools') ? '#fff7ed' : 'transparent',
                  fontWeight: isActive('/for-schools') ? 800 : 600,
                }}
                onClick={() => setIsOpen(false)}
              >
                <Building2 size={18} color={isActive('/for-schools') ? '#f97316' : '#64748b'} />
                <span>FOR SCHOOLS</span>
              </Link>

              <Link
                to="/results"
                style={{
                  ...styles.mobileNavLink,
                  color: (isActive('/results') || isActive('/verification')) ? '#f97316' : '#0f172a',
                  background: (isActive('/results') || isActive('/verification')) ? '#fff7ed' : 'transparent',
                  fontWeight: (isActive('/results') || isActive('/verification')) ? 800 : 600,
                }}
                onClick={() => setIsOpen(false)}
              >
                <FileCheck2 size={18} color={(isActive('/results') || isActive('/verification')) ? '#f97316' : '#64748b'} />
                <span>RESULT</span>
              </Link>

              <Link
                to="/contact"
                style={{
                  ...styles.mobileNavLink,
                  color: isActive('/contact') ? '#f97316' : '#0f172a',
                  background: isActive('/contact') ? '#fff7ed' : 'transparent',
                  fontWeight: isActive('/contact') ? 800 : 600,
                }}
                onClick={() => setIsOpen(false)}
              >
                <Headset size={18} color={isActive('/contact') ? '#f97316' : '#64748b'} />
                <span>CONTACT US</span>
              </Link>

              <Link
                to="/register"
                style={styles.mobileRegisterBtn}
                onClick={() => setIsOpen(false)}
              >
                <span>REGISTER NOW</span>
                <ArrowRight size={16} />
              </Link>
            </div>

            {/* Mobile Contact Bar in Drawer */}
            <div style={styles.mobileDrawerFooter}>
              <a href="tel:+919500428800" style={styles.mobileContactChip}>
                <Phone size={13} color="#2563eb" />
                <span>+91 95004 28800</span>
              </a>
              <a href="mailto:support@technikolympiad.com" style={styles.mobileContactChip}>
                <Mail size={13} color="#ea580c" />
                <span>support@technikolympiad.com</span>
              </a>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}

const styles = {
  headerWrapper: {
    width: '100%',
    position: 'sticky',
    top: 0,
    zIndex: 1000,
    boxShadow: '0 4px 15px rgba(0, 0, 0, 0.05)',
  },
  topUtilityBar: {
    background: '#041026',
    color: '#cbd5e1',
    fontSize: '0.75rem',
    padding: '0.4rem 0',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  },
  topUtilityContainer: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    maxWidth: '1400px',
    margin: '0 auto',
    padding: '0 1.5rem',
  },
  topContacts: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  topContactItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    color: '#e2e8f0',
    textDecoration: 'none',
    fontWeight: 500,
  },
  topDivider: {
    color: 'rgba(255,255,255,0.2)',
    margin: '0 0.1rem',
  },
  topRightActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  topAuthLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    color: '#ffffff',
    textDecoration: 'none',
    fontWeight: 600,
  },
  topSocials: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginLeft: '0.25rem',
  },
  socialLabel: {
    color: '#94a3b8',
    fontSize: '0.72rem',
  },
  socialIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '20px',
    height: '20px',
    borderRadius: '4px',
    background: '#2563eb',
    color: '#ffffff',
    textDecoration: 'none',
  },
  nav: {
    background: '#ffffff',
    height: '70px',
    display: 'flex',
    alignItems: 'center',
    borderBottom: '1px solid #e2e8f0',
  },
  navContainer: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    maxWidth: '1480px',
    margin: '0 auto',
    padding: '0 1.25rem',
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.65rem',
    textDecoration: 'none',
    flexShrink: 0,
    marginRight: '0.85rem',
  },
  logoGearBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoTextGroup: {
    display: 'flex',
    flexDirection: 'column',
  },
  brandTitle: {
    fontSize: '1.15rem',
    fontWeight: 900,
    fontFamily: 'var(--font-heading)',
    color: '#0b1d3a',
    letterSpacing: '-0.02em',
    lineHeight: '1',
  },
  brandSubtitle: {
    fontSize: '0.58rem',
    fontWeight: 700,
    color: '#64748b',
    letterSpacing: '0.16em',
    marginTop: '0.15rem',
  },
  desktopNav: {
    display: 'none',
    alignItems: 'center',
    gap: '0.15rem',
    height: '100%',
    flexShrink: 0,
    marginLeft: 'auto',
  },
  dropdownWrapper: {
    position: 'relative',
    display: 'inline-block',
  },
  navLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    fontSize: '0.72rem',
    fontFamily: 'var(--font-sans, "Inter", sans-serif)',
    fontWeight: 600,
    color: '#334155',
    textDecoration: 'none',
    padding: '0.35rem 0.38rem',
    borderRadius: '8px',
    whiteSpace: 'nowrap',
    letterSpacing: '0.01em',
    transition: 'all 0.2s ease',
  },
  dropdownMenu: {
    position: 'absolute',
    top: '100%',
    left: 0,
    width: '180px',
    background: '#041026',
    borderTop: '3px solid #f97316',
    borderRadius: '0 0 8px 8px',
    boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
    padding: '0.5rem 0',
    zIndex: 100,
  },
  dropdownItem: {
    display: 'block',
    padding: '0.6rem 1rem',
    color: '#ffffff',
    fontSize: '0.82rem',
    fontWeight: 500,
    textDecoration: 'none',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
  },
  registerBtn: {
    background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
    color: '#ffffff',
    fontWeight: 700,
    fontSize: '0.72rem',
    fontFamily: 'var(--font-sans, "Inter", sans-serif)',
    padding: '0.42rem 0.85rem',
    borderRadius: '24px',
    textDecoration: 'none',
    boxShadow: '0 4px 14px rgba(234, 88, 12, 0.35)',
    whiteSpace: 'nowrap',
    flexShrink: 0,
    marginLeft: '0.35rem',
    letterSpacing: '0.02em',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
  },
  mobileMenuButton: {
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    padding: '0.5rem',
  },
  mobileDrawer: {
    position: 'absolute',
    top: '70px',
    left: 0,
    right: 0,
    background: '#ffffff',
    borderBottom: '3px solid #f97316',
    padding: '1.15rem 1.25rem 1.4rem',
    zIndex: 999,
    boxShadow: '0 20px 40px rgba(0,0,0,0.18)',
    maxHeight: 'calc(100vh - 70px)',
    overflowY: 'auto',
  },
  mobileAuthRow: {
    display: 'flex',
    gap: '0.65rem',
    marginBottom: '0.85rem',
    paddingBottom: '0.85rem',
    borderBottom: '1px solid #f1f5f9',
  },
  mobileAuthBtnGold: {
    flex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
    color: '#0f172a',
    fontWeight: 800,
    fontSize: '0.8rem',
    padding: '0.65rem 0.5rem',
    borderRadius: '8px',
    textDecoration: 'none',
    boxShadow: '0 2px 8px rgba(245, 158, 11, 0.25)',
  },
  mobileAuthBtnBlue: {
    flex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '0.8rem',
    padding: '0.65rem 0.5rem',
    borderRadius: '8px',
    textDecoration: 'none',
    boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
  },
  mobileLinks: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem',
  },
  mobileNavLink: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    fontSize: '0.88rem',
    fontWeight: 700,
    color: '#0f172a',
    textDecoration: 'none',
    padding: '0.65rem 0.75rem',
    borderRadius: '8px',
    transition: 'all 0.2s ease',
  },
  mobileRegisterBtn: {
    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '0.9rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    padding: '0.8rem',
    borderRadius: '8px',
    textDecoration: 'none',
    marginTop: '0.65rem',
    boxShadow: '0 4px 14px rgba(249, 115, 22, 0.35)',
    letterSpacing: '0.02em',
  },
  mobileDrawerFooter: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    marginTop: '1rem',
    paddingTop: '0.85rem',
    borderTop: '1px solid #f1f5f9',
  },
  mobileContactChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.55rem',
    background: '#f8fafc',
    border: '1px solid #e2e8f0',
    padding: '0.55rem 0.75rem',
    borderRadius: '6px',
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#334155',
    textDecoration: 'none',
  }
};

// Add responsive CSS styling and animations
if (typeof document !== 'undefined') {
  const topNavStyleId = 'topnav-responsive-styles';
  let styleSheet = document.getElementById(topNavStyleId);
  if (!styleSheet) {
    styleSheet = document.createElement("style");
    styleSheet.id = topNavStyleId;
    document.head.appendChild(styleSheet);
  }
  styleSheet.innerText = `
      @keyframes drawerSlideDown {
        from {
          opacity: 0;
          transform: translateY(-8px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .mobile-drawer-animated {
        animation: drawerSlideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }

      @keyframes navSlideDown {
        from {
          transform: translateY(-100%);
          opacity: 0;
        }
        to {
          transform: translateY(0);
          opacity: 1;
        }
      }

      .site-header-animated {
        animation: navSlideDown 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }

      .nav-item-link {
        position: relative;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        border: 1px solid transparent;
      }

      .nav-item-link:hover {
        color: #ea580c !important;
        background-color: #ffffff;
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.07);
        border: 1px solid rgba(0, 0, 0, 0.04);
      }

      .nav-item-link:hover .nav-link-icon {
        color: #ea580c !important;
        transform: translateY(-1px);
      }

      .nav-item-link.active-link {
        color: #ea580c !important;
        background-color: #ffffff !important;
        box-shadow: 0 4px 14px rgba(234, 88, 12, 0.2), 0 1px 4px rgba(0, 0, 0, 0.06) !important;
        border: 1px solid rgba(234, 88, 12, 0.22) !important;
      }

      .nav-item-link.active-link .nav-link-icon {
        color: #ea580c !important;
      }

      .nav-item-link:active {
        transform: scale(0.97);
        box-shadow: 0 2px 6px rgba(234, 88, 12, 0.25) !important;
      }

      .nav-link-icon {
        transition: transform 0.2s ease, color 0.2s ease;
        flex-shrink: 0;
      }

      .dropdown-wrapper .chevron-icon {
        transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), color 0.3s ease;
      }

      .dropdown-wrapper:hover .chevron-icon {
        transform: rotate(180deg);
        color: #f97316;
      }

      .dropdown-menu {
        display: none;
        opacity: 0;
        transform: translateY(-6px);
        transition: opacity 0.2s ease, transform 0.2s ease;
      }

      .dropdown-wrapper:hover .dropdown-menu {
        display: block;
        opacity: 1;
        transform: translateY(0);
      }

      .dropdown-menu a:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #fbbf24 !important;
      }

      @keyframes registerPulseGlow {
        0%, 100% {
          box-shadow: 0 4px 14px rgba(245, 158, 11, 0.4), 0 0 0px rgba(245, 158, 11, 0);
          transform: scale(1);
        }
        50% {
          box-shadow: 0 6px 22px rgba(245, 158, 11, 0.75), 0 0 12px rgba(245, 158, 11, 0.5);
          transform: scale(1.02);
        }
      }

      .pulse-register-btn {
        animation: registerPulseGlow 3.5s ease-in-out infinite;
        transition: all 0.3s ease !important;
      }

      .pulse-register-btn:hover {
        transform: translateY(-2px) scale(1.05) !important;
        box-shadow: 0 8px 25px rgba(245, 158, 11, 0.85) !important;
      }

      @media (max-width: 1379px) {
        .desktop-word-prefix {
          display: none !important;
        }
      }
      @media (min-width: 1380px) {
        .desktop-word-prefix {
          display: inline !important;
        }
      }

      @media (min-width: 1024px) {
        #mobile-nav-toggle {
          display: none !important;
        }
        .desktop-nav-menu {
          display: flex !important;
        }
      }
      @media (min-width: 1024px) and (max-width: 1379px) {
        .main-logo-link {
          margin-right: 0.5rem !important;
          gap: 0.45rem !important;
        }
        .main-logo-link img {
          width: 38px !important;
          height: 38px !important;
        }
        .brand-title-text {
          font-size: 0.98rem !important;
          white-space: nowrap !important;
        }
        .main-nav-container {
          padding: 0 0.85rem !important;
          max-width: 100% !important;
        }
        .desktop-nav-menu {
          gap: 0.15rem !important;
        }
        .desktop-nav-menu .nav-item-link {
          font-size: 0.72rem !important;
          padding: 0.35rem 0.35rem !important;
          gap: 0.2rem !important;
          letter-spacing: 0 !important;
        }
        .desktop-nav-menu .nav-link-icon {
          width: 12px !important;
          height: 12px !important;
        }
        .pulse-register-btn {
          font-size: 0.72rem !important;
          padding: 0.4rem 0.8rem !important;
          margin-left: 0.25rem !important;
        }
      }
      @media (min-width: 1380px) {
        .desktop-nav-menu {
          gap: 0.25rem !important;
        }
        .desktop-nav-menu .nav-item-link {
          font-size: 0.78rem !important;
          padding: 0.38rem 0.5rem !important;
          gap: 0.25rem !important;
        }
        .pulse-register-btn {
          font-size: 0.78rem !important;
          padding: 0.45rem 0.95rem !important;
        }
      }
      @media (max-width: 1023px) {
        .desktop-nav-menu {
          display: none !important;
        }
        #mobile-nav-toggle {
          display: flex !important;
        }
        .top-utility-bar {
          display: none !important;
        }
        .main-nav-container {
          padding: 0 1rem !important;
        }
        .brand-title-text {
          font-size: 1.05rem !important;
        }
        .brand-sub-text {
          font-size: 0.52rem !important;
        }
      }
    `;
}
