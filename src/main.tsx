import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import { AuthProvider } from './hooks/useAuth'
import { applyTheme, preferredTheme } from './lib/theme'
import './index.css'

// The palette is swapped by one class; components never use `dark:` variants.
// The inline script in index.html already painted the first frame, so this is
// a no-op read of the same preference (stored value, else the OS setting).
applyTheme(preferredTheme(), false)

const rootElement = document.getElementById('root')
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>,
  )
}
