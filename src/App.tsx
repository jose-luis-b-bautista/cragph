import { Navigate, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { RequireAdmin, RequireAuth } from './components/ProtectedRoute'
import { Card } from './components/ui'
import { isSupabaseConfigured } from './lib/supabase'
import CragDetailPage from './pages/CragDetailPage'
import CragListPage from './pages/CragListPage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import AdminPage from './pages/AdminPage'
import ProfilePage from './pages/ProfilePage'
import SectorPage from './pages/SectorPage'
import SharedProfilePage from './pages/SharedProfilePage'

function SetupScreen() {
  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-2xl font-black">CragPH needs Supabase</h1>
      <p className="mt-2 text-sm text-zinc-600">
        The app is not configured yet. Add these two variables to{' '}
        <code className="rounded bg-zinc-100 px-1">.env.local</code> (or the
        Cloudflare Workers environment) and restart the dev server:
      </p>
      <Card className="mt-4 space-y-2 text-sm">
        <p>
          <code>VITE_SUPABASE_URL</code> — your project URL
        </p>
        <p>
          <code>VITE_SUPABASE_ANON_KEY</code> — the publishable key
          (<code>sb_publishable_…</code>) or legacy anon key
        </p>
        <p className="text-zinc-500">
          Copy both from Supabase → Settings → API. A secret / service_role key
          must never be used here (SPEC §3.1).
        </p>
      </Card>
    </main>
  )
}

export default function App() {
  if (!isSupabaseConfigured) return <SetupScreen />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<CragListPage />} />
        <Route path="crags/:slug" element={<CragDetailPage />} />
        <Route
          path="crags/:slug/sectors/:sectorId"
          element={<SectorPage />}
        />
        <Route path="login" element={<LoginPage />} />
        {/* Public, shareable log. Unknown and private handles both 404 here. */}
        <Route path="u/:username" element={<SharedProfilePage />} />
        <Route element={<RequireAuth />}>
          <Route path="profile" element={<ProfilePage />} />
        </Route>
        <Route element={<RequireAdmin />}>
          <Route path="admin" element={<AdminPage />} />
        </Route>
        {/* Old bookmarks from the steward-named MVP. */}
        <Route path="steward" element={<Navigate to="/admin" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
