import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './grand.css';
import './redesign.css';
import './workshops.css';
import './home.css';
import './studio.css';
import './theme-purple.css';

// Automatically route relative /api requests to external backend if VITE_BACKEND_URL or VITE_API_URL is configured
const rawBase = import.meta.env.VITE_BACKEND_URL || import.meta.env.VITE_API_URL || '';
if (rawBase && typeof window !== 'undefined' && !rawBase.startsWith('/')) {
  // Normalize base: strip trailing slash and trailing /api so we can cleanly append /api/...
  const normalizedBase = rawBase.replace(/\/+$/, '').replace(/\/api$/, '');
  const rawFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (typeof input === 'string' && input.startsWith('/api')) {
      input = `${normalizedBase}${input}`;
    }
    return rawFetch(input, init);
  };
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
