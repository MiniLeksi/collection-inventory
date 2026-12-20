// Entry point: loads fonts and styles, asks to keep the data safe, and puts the app on the page.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { requestPersistentStorage } from './data/persist';
// Fonts are bundled with the app, so they also work offline (slice 2).
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
// Theme and font-picker fonts (F9, F11, decision 53). A browser only downloads a font when a page uses it.
import '@fontsource/unifrakturmaguntia/400.css';
import '@fontsource-variable/eb-garamond/wght.css';
import '@fontsource/bungee/400.css';
import '@fontsource-variable/rubik/wght.css';
import '@fontsource-variable/nunito/wght.css';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource/comic-neue/400.css';
import '@fontsource/comic-neue/700.css';
// The phone templates' fonts (decision 103).
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/alegreya-sans/800.css';
import '@fontsource/literata/400.css';
import '@fontsource/literata/700.css';
import '@fontsource/grenze/600.css';
import '@fontsource/grenze/700.css';
import '@fontsource/im-fell-english/400.css';
import '@fontsource/cinzel/700.css';
import './styles/tokens.css';
import './styles/app.css';
import { keepUpToDate } from './data/appUpdate';
import { applyLooks, loadLooks } from './looks/looks';

// The device's looks go on before the first paint, so the app never flashes the wrong theme (decision 50).
applyLooks(loadLooks());

const root = document.getElementById('root');
if (!root) throw new Error('index.html is missing the #root element');

// Offline copy and updates: only in the published build (the development server has no offline helper).
if (import.meta.env.PROD) {
  keepUpToDate({
    serviceWorker: navigator.serviceWorker,
    document,
    reload: () => window.location.reload(),
    every: (fn, ms) => window.setInterval(fn, ms),
  });
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

void requestPersistentStorage();
// The offline helper (service worker) is registered by the build itself; see vite.config.ts.
