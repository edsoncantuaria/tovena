import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/hanken-grotesk/wght.css';
import '@fontsource-variable/spline-sans-mono/wght.css';
import './styles/tokens.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/shell.css';
import './styles/extras.css';
import './styles/motion.css';
import './styles/conversations.css';
import './styles/billing.css';
import './styles/landing.css';
import { App } from './App.js';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
