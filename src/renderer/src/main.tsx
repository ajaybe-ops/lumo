import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/tokens.css';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('Lumomamto root element is missing.');

createRoot(container).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
