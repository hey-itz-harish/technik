import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

/**
 * ============================================================================
 * Function      : normalizeUrlForCleanRouting
 * Module / Part : Clean URL Bootstrap Normalizer IIFE (main.jsx)
 * Used In Pages : Application bootstrap before React mounts (all entry URLs)
 * Description   : Normalizes legacy hash URLs (such as /#/schools or /#/activation-pending?token=...)
 *                 into clean BrowserRouter pathnames before React mounts.
 * Parameters    : None (reads window.location.pathname, search, and hash)
 * Returns       : void (exits early in non-browser environments or replaces browser history URL)
 * Conditions    :
 *   - Condition 1: Returns early if typeof window === 'undefined' (SSR/non-DOM guard)
 *   - Condition 2: Triggers when window.location.hash starts with '#/' so legacy bookmarked or emailed hash links resolve under BrowserRouter
 *   - Condition 3: Replaces browser URL via history.replaceState without reloading the page
 * Side Effects  : Mutates browser URL bar state via window.history.replaceState without reloading
 * ============================================================================
 */
(function normalizeUrlForCleanRouting() {
  if (typeof window === 'undefined') return;
  const hash = window.location.hash || '';
  if (hash.startsWith('#/')) {
    const cleanTarget = hash.slice(1);
    window.history.replaceState(null, '', window.location.origin + cleanTarget);
  }
})();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
