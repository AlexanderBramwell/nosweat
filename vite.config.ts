import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '')
  const devLogins = fileEnv.VITE_ENABLE_DEV_LOGINS === 'true'
    || process.env.VITE_ENABLE_DEV_LOGINS === 'true'
  const vercelEnv = process.env.VERCEL_ENV
  const previewBuild = vercelEnv === 'preview' || vercelEnv === 'development'
  // vite build is a production build unless this is a Vercel Preview.
  // The flag is allowed there, and for `vite` in development. It is refused
  // for production so the Sign in as panel cannot ship.
  if (mode === 'production' && devLogins && !previewBuild) {
    throw new Error(
      'VITE_ENABLE_DEV_LOGINS must not be set for a production build. Set it only for a Vercel Preview or for development.',
    )
  }

  return {
    plugins: [react()],
    server: {
      proxy: {
        // In Docker, Vite runs inside the frontend container, so `localhost` is not
        // the backend - docker-compose sets VITE_PROXY_TARGET=http://backend:3001.
        // Defaults to localhost for host-based `npm run dev`.
        '/api': {
          target: process.env.VITE_PROXY_TARGET || 'http://localhost:3001',
          changeOrigin: true,
          // The app imports api/_lib from the browser. Those module URLs start
          // with /api, so the proxy must leave source files for Vite to serve.
          bypass(req) {
            const url = req.url ?? ''
            const path = url.split('?')[0]
            if (/\.(ts|tsx|js|mjs)$/.test(path)) return url
          },
        },
      },
    },
  }
})
