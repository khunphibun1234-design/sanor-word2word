import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './design-system/global.css';
import { App } from './app/App';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline shell (spec §15.5). Registration is skipped in dev by the plugin.
if ('serviceWorker' in navigator) registerSW({ immediate: true });
