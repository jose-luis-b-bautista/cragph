import { LogOut, Mountain, Shield } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../hooks/useAuth'

function navClass({ isActive }: { isActive: boolean }): string {
  return [
    'inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold',
    isActive
      ? 'bg-zinc-100 text-zinc-900'
      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900',
  ].join(' ')
}

export function Layout() {
  const { session, profile, isSteward, signOut } = useAuth()

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-zinc-50">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-2 px-4 py-2">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg pr-2 text-lg font-black tracking-tight text-zinc-900"
          >
            <Mountain aria-hidden="true" className="size-6 text-emerald-700" />
            CragPH
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1">
            <NavLink to="/" end className={navClass}>
              Crags
            </NavLink>
            {isSteward && (
              <NavLink to="/steward" className={navClass}>
                <Shield aria-hidden="true" className="mr-1 size-4" />
                Steward
              </NavLink>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-1">
            {session ? (
              <>
                <span className="hidden text-sm text-zinc-600 sm:inline">
                  {profile?.display_name ?? 'Climber'}
                </span>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
                >
                  <LogOut aria-hidden="true" className="size-4" />
                  Sign out
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-zinc-200 px-4 py-4 text-center text-xs text-zinc-500">
        CragPH — community beta for Philippine climbing. Confirm what you know;
        flag what changed.
      </footer>
    </div>
  )
}
