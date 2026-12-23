import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import * as Sentry from '@sentry/react'
import './styles/globals.scss'
import ConfigError from './components/common/ConfigError/ConfigError'
import { missingSupabaseConfig } from './lib/supabaseConfig'

// Error tracking. No-op unless VITE_SENTRY_DSN is set, so local dev is unaffected.
const dsn = import.meta.env.VITE_SENTRY_DSN
if (dsn) {
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
  })
}

const root = createRoot(document.getElementById('root')!)
const missing = missingSupabaseConfig({
  url: import.meta.env.VITE_SUPABASE_URL,
  publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
})

if (missing.length > 0) {
  // supabase.ts throws at import time when these are missing, which used to
  // leave a blank page. Render the configuration screen before App loads.
  root.render(
    <StrictMode>
      <ConfigError missing={missing} />
    </StrictMode>,
  )
} else {
  void import('./App.tsx').then(({ default: App }) => {
    root.render(
      <StrictMode>
        <Sentry.ErrorBoundary fallback={<p>Something went wrong. Please refresh the page.</p>}>
          <App />
        </Sentry.ErrorBoundary>
      </StrictMode>,
    )
  })
}
