import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

/**
 * ============================================================================
 * Function      : normalizeUrlForHashRouter
 * Module / Part : HashRouter URL Normalizer IIFE (main.jsx)
 * Used In Pages : Application bootstrap before React mounts (all direct external entry URLs)
 * Description   : Converts direct server pathnames and query strings (such as /activation-pending?token=...)
 *                 into HashRouter-compatible hash URLs (#/activation-pending?token=...) on startup.
 * Parameters    : None (reads window.location.pathname, search, and hash)
 * Returns       : void (exits early in non-browser environments or replaces browser history URL)
 * Conditions    :
 *   - Condition 1: Returns early if typeof window === 'undefined' (SSR/non-DOM guard)
 *   - Condition 2: Triggers when pathname is non-root/non-index.html or search exists outside hash
 *   - Condition 3: Updates history only when computed targetHash differs from existing window.location.hash
 * Side Effects  : Mutates browser URL bar state via window.history.replaceState without reloading
 * ============================================================================
 */
(function normalizeUrlForHashRouter() {
  if (typeof window === 'undefined') return;
  const pathname = window.location.pathname;
  const search = window.location.search;
  const hash = window.location.hash;

  if ((pathname && pathname !== '/' && pathname !== '/index.html') || (search && !hash.includes('?'))) {
    const cleanPath = pathname.replace(/^\//, '');
    let targetHash = hash;
    
    if (cleanPath && (!hash || hash === '#' || hash === '#/')) {
      targetHash = '#/' + cleanPath + search;
    } else if (search && !hash.includes('?')) {
      targetHash = (hash || '#/') + search;
    }

    if (targetHash && targetHash !== hash) {
      window.history.replaceState(null, '', window.location.origin + '/' + targetHash);
    }
  }
})();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
