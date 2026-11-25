import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './AppAfterSignIn/App.jsx'
import KStock from './KStock/KStock.jsx'
import Signin from './signin/signin.jsx'

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);