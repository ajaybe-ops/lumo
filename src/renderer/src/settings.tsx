import React from 'react';
import { createRoot } from 'react-dom/client';
import SettingsApp from './SettingsApp';
import './styles/tokens.css';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('Lumomamto settings root element is missing.');

createRoot(container).render(
  <React.StrictMode>
    <SettingsApp />
  </React.StrictMode>,
);
