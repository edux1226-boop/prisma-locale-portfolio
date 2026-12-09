import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { Avvio } from './app/Avvio';

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <Avvio />
  </StrictMode>,
);
