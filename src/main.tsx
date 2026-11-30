import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './styles/global.css';
import { PLAYTEST, startPlaytestRecorder } from './game/playtest/playtest';

if (PLAYTEST) startPlaytestRecorder();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
