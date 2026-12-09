import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { Router } from 'wouter';
import { Avvio } from './app/Avvio';
import { BASE } from './app/percorso';

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <Router base={BASE}>
      <Avvio />
    </Router>
  </StrictMode>,
);
