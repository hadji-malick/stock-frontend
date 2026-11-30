import React from 'react';
import ReactDOM from 'react-dom/client';
import axios from 'axios';
import './index.css';
import App from './App';
import './App.css';  // Ajoutez cette ligne

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080';
axios.interceptors.request.use((config) => {
  if (config.url && config.url.startsWith('http://localhost:8080')) {
    config.url = config.url.replace('http://localhost:8080', API_URL);
  }
  return config;
});

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
