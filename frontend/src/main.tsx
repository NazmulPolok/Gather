import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { registerServiceWorker } from './pwa/registerServiceWorker'
// Stylesheets are split by area but must stay in this order: later files intentionally override earlier ones.
import './styles/base-chat.css'
import './styles/feed-layout.css'
import './styles/profile-header.css'
import './styles/shop.css'
import './styles/watch.css'
import './styles/feed-pro.css'
import './styles/profile-modern.css'
import './styles/watch-engine.css'
import './styles/user-search.css'
import './styles/settings.css'
import './styles/chat-engine.css'
import './styles/ui.css'
// Imported after styles.css on purpose: Tailwind utilities must win over the legacy rules, as the old CDN build did.
import './tailwind.css'

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)

registerServiceWorker()
