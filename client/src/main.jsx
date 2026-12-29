import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/schibsted-grotesk/wght.css';
import App from './App';
import { applySavedTheme } from './components/ui/ThemeSelector';
import './index.css';

registerSW({ immediate: true });
applySavedTheme();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
