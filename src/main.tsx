import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { FeedbackProvider } from './components/Feedback'
import './index.css'
import { startAuth } from './lib/auth'
import { syncDocumentLanguage } from './lib/i18n'

syncDocumentLanguage()
startAuth()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <FeedbackProvider>
      <App />
    </FeedbackProvider>
  </React.StrictMode>,
)
