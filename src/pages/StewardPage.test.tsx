import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { AuthProvider } from '../hooks/useAuth'
import {
  badBoltReport,
  climberProfile,
  daysAgo,
  pansolSector,
  stewardProfile,
  warmUpRoute,
  wawaCrag,
  wawaSummary,
} from '../test/fixture'
import { resetSupabaseMock, rows, supabaseMock } from '../test/supabaseMock'

vi.mock('../lib/supabase', async () => {
  const { supabaseMock: mock } = await import('../test/supabaseMock')
  return { supabase: mock, isSupabaseConfigured: true }
})

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

function stewardConfig() {
  return {
    session: { user: { id: stewardProfile.id } },
    tables: {
      profiles: rows([stewardProfile, climberProfile]),
      crags: rows([wawaCrag]),
      sectors: rows([pansolSector]),
      routes: rows([warmUpRoute]),
      reports: rows([badBoltReport]),
      audit_log: rows([
        {
          id: 1,
          at: daysAgo(1),
          actor: null,
          action: 'update',
          target_table: 'crags',
          target_id: wawaCrag.id,
          detail: null,
        },
      ]),
      crag_summary: rows([wawaSummary]),
    },
    rpc: {
      resolve_report: { data: null, error: null },
      verify_crag: { data: '2026-11-30T12:00:00.000Z', error: null },
      set_role: { data: null, error: null },
    },
  }
}

beforeEach(() => {
  resetSupabaseMock(stewardConfig())
})

describe('StewardPage', () => {
  it('redirects a non-steward to the public list', async () => {
    resetSupabaseMock({
      session: { user: { id: climberProfile.id } },
      tables: {
        profiles: rows([climberProfile, stewardProfile]),
        crag_summary: rows([wawaSummary]),
      },
    })

    renderAt('/steward')

    expect(await screen.findByText('Philippine climbing beta')).not.toBeNull()
    expect(screen.queryByText('Steward console')).toBeNull()
  })

  it('resolves a report through rpc(resolve_report)', async () => {
    const user = userEvent.setup()
    renderAt('/steward')

    await screen.findByText('Rockfall is blocking the approach trail.')
    await user.click(screen.getByRole('button', { name: 'Resolve' }))

    await waitFor(() => {
      expect(
        supabaseMock.calls.some(
          (call) =>
            call.table === 'rpc:resolve_report' &&
            call.payload !== undefined &&
            (call.payload as { p_report?: string; p_resolved?: boolean })
              .p_report === badBoltReport.id &&
            (call.payload as { p_resolved?: boolean }).p_resolved === true,
        ),
      ).toBe(true)
    })
  })

  it('renders all five console tabs, including the outside-the-app audit signal', async () => {
    const user = userEvent.setup()
    renderAt('/steward')
    await screen.findByText('Rockfall is blocking the approach trail.')

    await user.click(screen.getByRole('tab', { name: 'Crags' }))
    expect(await screen.findByText('All crags (1)')).not.toBeNull()

    await user.click(screen.getByRole('tab', { name: 'Sectors & routes' }))
    expect(await screen.findByText('Sectors in Wawa Dam')).not.toBeNull()
    expect(screen.getByText('Routes in Pansol')).not.toBeNull()

    await user.click(screen.getByRole('tab', { name: 'People' }))
    expect(await screen.findByText('Steward Sam')).not.toBeNull()
    expect(screen.getByText('Ana Climber')).not.toBeNull()

    await user.click(screen.getByRole('tab', { name: 'Audit' }))
    expect(await screen.findByText('outside the app')).not.toBeNull()
  })

  it('creates a crag with the expected payload and no last_verified field', async () => {
    const user = userEvent.setup()
    renderAt('/steward?tab=crags')

    await screen.findByText('All crags (1)')
    expect(screen.queryByLabelText(/last verified/i)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Create crag' }))

    expect(screen.queryByLabelText(/last verified/i)).toBeNull()
    expect(screen.queryByLabelText(/verified by/i)).toBeNull()

    await user.type(screen.getByLabelText('Name'), 'New Crag')
    await user.type(screen.getByLabelText('Region'), 'Luzon')
    await user.type(screen.getByLabelText('Province'), 'Benguet')
    await user.type(screen.getByLabelText('Fees'), 'Free')

    await user.click(screen.getByRole('button', { name: 'Save crag' }))

    await waitFor(() => {
      const insert = supabaseMock.calls.find(
        (call) => call.table === 'crags' && call.action === 'insert',
      )
      expect(insert).toBeDefined()
      expect(insert?.payload).toMatchObject({
        slug: 'new-crag',
        name: 'New Crag',
        region: 'Luzon',
        province: 'Benguet',
        status: 'open',
        fees_info: 'Free',
      })
    })
  })
})
