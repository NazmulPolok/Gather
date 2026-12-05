import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
// Imported after styles.css on purpose: Tailwind utilities must win over the legacy rules, as the old CDN build did.
import './tailwind.css'

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
