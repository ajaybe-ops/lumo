import React from 'react';
import { createRoot } from 'react-dom/client';
import SettingsApp from './SettingsApp';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('Lumo settings root element is missing.');

createRoot(container).render(
  <React.StrictMode>
    <SettingsApp />
  </React.StrictMode>,
);
