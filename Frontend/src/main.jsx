import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import KStock from './KStock/KStock.jsx'

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <KStock />
  </React.StrictMode>
);