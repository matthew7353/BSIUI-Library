import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { SafeModeProvider } from './context/SafeModeContext.jsx'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SafeModeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </SafeModeProvider>
    </BrowserRouter>
  </StrictMode>,
)
