import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { AuthProvider } from '../hooks/useAuth'
import { googleMapsSearchUrl } from '../lib/maps'
import {
  accessAlert,
  badBoltReport,
  boulderRoute,
  caveSector,
  climberProfile,
  dripstoneRoute,
  pansolSector,
  warmUpRoute,
  wawaCrag,
} from '../test/fixture'
import { resetSupabaseMock, rows, supabaseMock } from '../test/supabaseMock'

vi.mock('../lib/supabase', async () => {
  const { supabaseMock } = await import('../test/supabaseMock')
  return { supabase: supabaseMock, isSupabaseConfigured: true }
})

function baseTables() {
  return {
    crags: rows([wawaCrag]),
    sectors: rows([pansolSector, caveSector]),
    routes: rows([warmUpRoute, dripstoneRoute, boulderRoute]),
    crag_alerts: rows([accessAlert]),
    reports: rows([badBoltReport]),
    profiles: rows([climberProfile]),
  }
}

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={['/crags/wawa-dam']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  resetSupabaseMock({ session: null, tables: baseTables() })
})

describe('CragDetailPage', () => {
  it('renders logistics cards and Google Maps links built by lib/maps', async () => {
    renderDetail()
    await screen.findByRole('heading', { name: 'Wawa Dam' })

    expect(screen.getByText('Register at the Wawa Dam gate.')).not.toBeNull()
    expect(screen.getByText('Entry and guide fees at the gate.')).not.toBeNull()
    expect(screen.getByText('A local guide is required.')).not.toBeNull()

    const parking = screen.getByRole('link', { name: /Wawa Dam parking/ })
    expect(parking.getAttribute('href')).toBe(
      googleMapsSearchUrl('Wawa Dam parking, Rodriguez, Rizal'),
    )
  })

  it('backs sector tabs with ?sector= and filters the route table', async () => {
    const user = userEvent.setup()
    renderDetail()
    await screen.findByText('Pansol Warm-up')

    await user.click(screen.getByRole('tab', { name: 'The Cave' }))

    expect(screen.queryByText('Pansol Warm-up')).toBeNull()
    expect(screen.getByText('Dripstone')).not.toBeNull()
    expect(
      screen.getByRole('tab', { name: 'The Cave' }).getAttribute('aria-selected'),
    ).toBe('true')
  })

  it('toggles YDS ↔ French and persists the choice', async () => {
    const user = userEvent.setup()
    renderDetail()
    await screen.findByText('5.8')

    await user.click(screen.getByRole('button', { name: 'French' }))

    expect(screen.getByText('6a+')).not.toBeNull()
    expect(window.localStorage.getItem('cragph.gradeSystem')).toBe('french')
    expect(
      screen.getByRole('button', { name: 'French' }).getAttribute('aria-pressed'),
    ).toBe('true')
  })

  it('filters by route style', async () => {
    const user = userEvent.setup()
    renderDetail()
    await screen.findByText('Pansol Warm-up')

    await user.selectOptions(screen.getByLabelText('Style'), 'boulder')

    expect(screen.queryByText('Pansol Warm-up')).toBeNull()
    expect(screen.getByText('Lowball')).not.toBeNull()
  })

  it('signed out, shows the alert type and age but never the message or reporter', async () => {
    renderDetail()
    const alert = await screen.findByRole('alert')

    expect(alert.textContent).toContain('Access change')
    expect(alert.textContent).toContain('sign in for details')
    expect(alert.textContent).not.toContain('Rockfall is blocking')
    expect(alert.textContent).not.toContain('Ana Climber')
  })

  it('confirms freshness through rpc(verify_crag)', async () => {
    resetSupabaseMock({
      session: { user: { id: climberProfile.id } },
      tables: baseTables(),
      rpc: { verify_crag: { data: '2026-11-30T12:00:00.000Z', error: null } },
    })
    const user = userEvent.setup()
    renderDetail()
    await screen.findByRole('heading', { name: 'Wawa Dam' })
    // Wait for the session/profile fetch, or the click would redirect to /login.
    await screen.findByText('Ana Climber')

    await user.click(
      screen.getByRole('button', { name: 'Confirm info is still accurate' }),
    )

    await waitFor(() => {
      expect(
        supabaseMock.calls.some(
          (call) =>
            call.table === 'rpc:verify_crag' &&
            (call.payload as { p_slug?: string }).p_slug === 'wawa-dam',
        ),
      ).toBe(true)
    })
    expect(
      await screen.findByText('Thanks — the badge now shows your confirmation.'),
    ).not.toBeNull()
  })

  it('signed in, shows the report message and who filed it', async () => {
    resetSupabaseMock({
      session: { user: { id: climberProfile.id } },
      tables: baseTables(),
    })
    renderDetail()

    await screen.findByText(/Rockfall is blocking the approach trail/)
    const alert = screen.getByRole('alert')

    expect(alert.textContent).toContain('reported by Ana Climber')
    expect(alert.textContent).not.toContain('sign in for details')
  })
})
