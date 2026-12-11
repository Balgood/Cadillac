import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import ManifestoPage from './ManifestoPage.jsx';
import './styles.css';

const isManifesto = window.location.pathname.replace(/\/+$/, '') === '/manifesto';
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>{isManifesto ? <ManifestoPage /> : <App />}</React.StrictMode>
);
