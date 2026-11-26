import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import AuthProvider from './Auth/AuthProvider.jsx'
import App from './AppAfterSignIn/App.jsx'

// Adjust the two import paths above to wherever your Auth and AppAfterSignIn folders sit.
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);
