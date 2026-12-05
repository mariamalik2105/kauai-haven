import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/comfortaa/400.css';
import '@fontsource/comfortaa/700.css';
import '@fontsource-variable/fraunces/index.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import './styles/global.css';
import App from './App.tsx';

// Backdrop art path must respect the deployment base URL (e.g. a GitHub Pages sub-path).
document.documentElement.style.setProperty('--backdrop', `url("${import.meta.env.BASE_URL}assets/terrain/board_full.jpg")`);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
