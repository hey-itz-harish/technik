import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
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
