import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import TopNav from './components/TopNav';
import Footer from './components/Footer';
import CreativeLoader from './components/CreativeLoader';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import SkillCompass from './pages/SkillCompass';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Awards from './pages/Awards';
import Verification from './pages/Verification';
import About from './pages/About';
import Schools from './pages/Schools';
import ForSchools from './pages/ForSchools';
import MfaSetup from './pages/MfaSetup';
import ActivationPending from './pages/ActivationPending';
import CodeVerification from './pages/CodeVerification';
import Login from './pages/Login';
import TechnikPortal from './pages/TechnikPortal';
import Contact from './pages/Contact';
import FAQ from './pages/FAQ';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsConditions from './pages/TermsConditions';
import RefundPolicy from './pages/RefundPolicy';
import AcademicAssessment from './pages/AcademicAssessment';
import OlympiadExamPortal from './pages/OlympiadExamPortal';
import NotFound from './pages/NotFound';

/**
 * ============================================================================
 * Function      : ScrollToTop
 * Module / Part : Root Routing Utility Component (App.jsx)
 * Used In Pages : All routes rendered inside AppContent (App.jsx)
 * Description   : Resets browser window and document scroll positions to (0, 0)
 *                 whenever the router pathname or query string changes.
 * Parameters    : None (reads pathname and search from react-router-dom useLocation)
 * Returns       : null (renders no visible DOM elements)
 * Conditions    :
 *   - Condition 1: Triggers whenever location.pathname or location.search changes
 *   - Condition 2: Uses instant scroll behavior to prevent visible scroll animation lag
 *   - Condition 3: Updates window, documentElement, and body scrollTop for browser compatibility
 * Side Effects  : Mutates window scroll position and DOM scrollTop properties via useEffect
 * ============================================================================
 */
function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'instant',
    });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, search]);

  return null;
}

/**
 * ============================================================================
 * Function      : AppContent
 * Module / Part : Main Application Layout & Router Content (App.jsx)
 * Used In Pages : All application routes (/, /about, /for-schools, /catalog, /skill-compass, /register, /dashboard, /schools, /admin, /technik-portal, /login, /academic-assessment, /olympiad-exam, /awards, /verification, /results, /contact, /faq, /privacy, /terms, /refund-policy, *)
 * Description   : Manages global route transition loading state, enforces fresh-tab Home redirection
 *                 unless entering via direct action routes/tokens, conditionally hides TopNav/Footer
 *                 on portal routes, and declares the full BrowserRouter route table.
 * Parameters    : registrations (Array), selectedTrack (Object|null), setSelectedTrack (Function), handleRegisterSuccess (Function)
 * Returns       : JSX element wrapping ScrollToTop, CreativeLoader, TopNav, Routes, and Footer
 * Conditions    :
 *   - Condition 1: Redirects fresh tab sessions without direct action routes or token/code params to '/'
 *   - Condition 2: Shows CreativeLoader for 650ms on pathname or search parameter changes
 *   - Condition 3: Hides TopNav and Footer when isPortalRoute(location.pathname) evaluates true
 * Side Effects  : Reads/writes sessionStorage ('technik_tab_session_started'), sets timers, calls navigate and window.scrollTo
 * ============================================================================
 */
function AppContent({ registrations, selectedTrack, setSelectedTrack, handleRegisterSuccess }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  // Force fresh tabs to start on Home, UNLESS the tab was opened via a direct
  // external action link (such as the email activation link containing a token).
  useEffect(() => {
    const hasSessionStarted = sessionStorage.getItem('technik_tab_session_started');
    if (!hasSessionStarted) {
      sessionStorage.setItem('technik_tab_session_started', 'true');
      
      const isDirectActionRoute = 
        location.pathname.startsWith('/activation-pending') ||
        location.pathname.startsWith('/activate') ||
        location.pathname.startsWith('/mfa-setup') ||
        location.pathname.startsWith('/academic-assessment') ||
        location.pathname.startsWith('/assessment') ||
        location.pathname.startsWith('/olympiad-exam') ||
        location.pathname.startsWith('/olympiad-test') ||
        location.pathname.startsWith('/exam-portal') ||
        location.pathname.startsWith('/admin') ||
        location.pathname.startsWith('/technik-portal') ||
        location.search.includes('token=') ||
        location.search.includes('code=') ||
        window.location.href.includes('token=') ||
        window.location.href.includes('code=');

      if (!isDirectActionRoute && location.pathname !== '/') {
        navigate('/', { replace: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setIsLoading(true);
    window.scrollTo(0, 0);
    const timer = setTimeout(() => {
      setIsLoading(false);
      window.scrollTo(0, 0);
    }, 650);
    return () => clearTimeout(timer);
  }, [location.pathname, location.search]);

  /**
   * ============================================================================
   * Function      : isPortalRoute
   * Module / Part : Route Classification Helper (App.jsx -> AppContent)
   * Used In Pages : AppContent layout wrapper (controls TopNav and Footer visibility)
   * Description   : Determines whether the current URL path corresponds to an authenticated
   *                 portal, exam, or auth flow route where public chrome should be hidden.
   * Parameters    : path (string) - Current router pathname from location.pathname
   * Returns       : boolean - True if path matches or starts with any portalPrefixes entry
   * Conditions    :
   *   - Condition 1: Normalizes null/undefined path via fallback to '' and lowercases it
   *   - Condition 2: Matches exact prefix equality (current === prefix)
   *   - Condition 3: Matches nested sub-routes (current.startsWith(prefix + '/'))
   * Side Effects  : None
   * ============================================================================
   */
  const isPortalRoute = (path) => {
    const current = (path || '').toLowerCase();
    const portalPrefixes = [
      '/admin',
      '/technik-portal',
      '/admin-login',
      '/schools',
      '/school-login',
      '/olympiad-exam',
      '/olympiad-test',
      '/exam-portal',
      '/student-login',
      '/dashboard',
      '/login',
      '/portal-login',
      '/mfa-setup',
      '/activation-pending',
      '/verify-code'
    ];
    return portalPrefixes.some(prefix => current === prefix || current.startsWith(prefix + '/'));
  };

  return (
    <div className="app-container">
      <ScrollToTop />
      {isLoading && <CreativeLoader />}
      {!isPortalRoute(location.pathname) && <TopNav />}
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/schools" element={<Schools />} />
          <Route path="/for-schools" element={<ForSchools />} />
          <Route path="/admin" element={<TechnikPortal />} />
          <Route path="/technik-portal" element={<TechnikPortal />} />
          <Route path="/academic-assessment" element={<AcademicAssessment />} />
          <Route path="/assessment" element={<AcademicAssessment />} />
          <Route path="/olympiad-exam" element={<OlympiadExamPortal />} />
          <Route path="/olympiad-test" element={<OlympiadExamPortal />} />
          <Route path="/exam-portal" element={<OlympiadExamPortal />} />
          <Route path="/catalog" element={<Catalog onSelectTrack={setSelectedTrack} />} />
          <Route path="/skill-compass" element={<SkillCompass />} />
          <Route 
            path="/register" 
            element={
              <Register 
                selectedTrack={selectedTrack} 
                onRegisterSuccess={handleRegisterSuccess} 
                clearSelectedTrack={() => setSelectedTrack(null)} 
              />
            } 
          />
          <Route path="/dashboard" element={<Dashboard registrations={registrations} />} />
          <Route path="/activation-pending" element={<ActivationPending />} />
          <Route path="/mfa-setup" element={<MfaSetup />} />
          <Route path="/login" element={<Login />} />
          <Route path="/school-login" element={<Login defaultCategory="school" />} />
          <Route path="/student-login" element={<Login defaultCategory="student" />} />
          <Route path="/admin-login" element={<Login defaultCategory="technik" />} />
          <Route path="/portal-login" element={<Login />} />
          <Route path="/verify-code" element={<CodeVerification />} />
          <Route path="/awards" element={<Awards />} />
          <Route path="/verification" element={<Verification registrations={registrations} />} />
          <Route path="/results" element={<Verification registrations={registrations} />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/faqs" element={<FAQ />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsConditions />} />
          <Route path="/terms-and-conditions" element={<TermsConditions />} />
          <Route path="/refund-policy" element={<RefundPolicy />} />
          <Route path="/refund" element={<RefundPolicy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!isPortalRoute(location.pathname) && <Footer />}
    </div>
  );
}

/**
 * ============================================================================
 * Function      : App
 * Module / Part : Root Application Component (App.jsx)
 * Used In Pages : Application entry point mounted in main.jsx (wraps all routes)
 * Description   : Initializes top-level registrations and selectedTrack state, hydrates saved
 *                 registrations from localStorage, and renders Router around AppContent.
 * Parameters    : None
 * Returns       : JSX element containing BrowserRouter and AppContent with state props
 * Conditions    :
 *   - Condition 1: Checks localStorage for 'technik_registrations' on initial mount
 *   - Condition 2: Safely parses stored JSON inside try/catch with silent fallback on parse error
 *   - Condition 3: Passes registration state and handlers down to Register, Dashboard, and Verification routes
 * Side Effects  : Reads localStorage ('technik_registrations') on mount via useEffect
 * ============================================================================
 */
function App() {
  const [registrations, setRegistrations] = useState([]);
  const [selectedTrack, setSelectedTrack] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem('technik_registrations');
    if (saved) {
      try {
        setRegistrations(JSON.parse(saved));
      } catch (e) {
        // Fallback
      }
    }
  }, []);

  /**
   * ============================================================================
   * Function      : handleRegisterSuccess
   * Module / Part : Registration State Callback (App.jsx -> App)
   * Used In Pages : /register (passed as onRegisterSuccess prop to Register.jsx)
   * Description   : Prepends a newly completed registration record to the in-memory registrations
   *                 list and persists the updated array to localStorage.
   * Parameters    : newReg (Object) - Newly submitted registration entry; reads registrations state
   * Returns       : void (updates React registrations state and localStorage)
   * Conditions    :
   *   - Condition 1: Prepends newReg ahead of existing registrations array items
   *   - Condition 2: Serializes updated array to JSON string before storing
   *   - Condition 3: Relies on current registrations closure state from App component
   * Side Effects  : Updates React state (setRegistrations) and writes to localStorage ('technik_registrations')
   * ============================================================================
 */
  const handleRegisterSuccess = (newReg) => {
    const updated = [newReg, ...registrations];
    setRegistrations(updated);
    localStorage.setItem('technik_registrations', JSON.stringify(updated));
  };

  return (
    <Router>
      <AppContent 
        registrations={registrations}
        selectedTrack={selectedTrack}
        setSelectedTrack={setSelectedTrack}
        handleRegisterSuccess={handleRegisterSuccess}
      />
    </Router>
  );
}

export default App;
