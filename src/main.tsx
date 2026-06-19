// Patch window.fetch to support setters before other code executes
try {
  let originalFetch = window.fetch;
  Object.defineProperty(window, 'fetch', {
    get() {
      return originalFetch;
    },
    set(val) {
      originalFetch = val;
    },
    configurable: true,
    enumerable: true
  });
} catch (e) {
  console.warn("Could not patch window.fetch setter:", e);
}

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
