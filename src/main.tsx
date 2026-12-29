import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel/900.css';
import '@fontsource/crimson-pro/400.css';
import '@fontsource/crimson-pro/400-italic.css';
import '@fontsource/crimson-pro/600.css';
import '@fontsource/crimson-pro/700.css';
import './index.css';
import App from './App';
import { playSfx } from './game/audio';
import { applyTextSize, loadTextSize } from './game/prefs';

applyTextSize(loadTextSize());

// Soft click for buttons. Battle action buttons play their own hit sounds.
document.addEventListener(
  'click',
  (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest?.('button');
    if (!button || (button as HTMLButtonElement).disabled) return;
    if (button.closest('.ability-card, .item-option')) return;
    playSfx('click');
  },
  true,
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((error) => {
      console.warn('Emberfall offline support could not start.', error);
    });
  });
}
