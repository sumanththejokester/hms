import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'

// If a token exists (for example you logged in via curl or the OpenAPI UI),
// but `loggedInUser` is not set, try to populate it from the JWT `sub` claim
// so the SPA behaves as logged-in. This is a convenience for local dev only.
function ensureLoggedInUserFromToken() {
  try {
    const token = localStorage.getItem('token');
    const existing = localStorage.getItem('loggedInUser');
    if (token && !existing) {
      const parts = token.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
        const username = payload.sub || 'user';
        localStorage.setItem('loggedInUser', JSON.stringify({ username, token }));
      }
    }
  } catch (e) {
    // ignore malformed tokens
    console.warn('Could not populate loggedInUser from token', e);
  }
}

ensureLoggedInUserFromToken();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
