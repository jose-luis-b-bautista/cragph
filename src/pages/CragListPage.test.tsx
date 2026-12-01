import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { AuthProvider } from '../hooks/useAuth'
import {
  cantabacoSummary,
  wawaSummary,
  type CragSummaryRow,
} from '../test/fixture'
import { resetSupabaseMock, rows } from '../test/supabaseMock'

vi.mock('../lib/supabase', async () => {
  const { supabaseMock } = await import('../test/supabaseMock')
  return { supabase: supabaseMock, isSupabaseConfigured: true }
})

const bataanSummary: CragSummaryRow = {
  ...wawaSummary,
  id: 'crag-bataan',
  slug: 'bataan-wall',
  name: 'Bataan Wall',
  region: 'Central Luzon',
  province: 'Bataan',
  status: 'open',
}

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  resetSupabaseMock({
    session: null,
    tables: {
      crag_summary: rows([wawaSummary, cantabacoSummary, bataanSummary]),
    },
  })
})

describe('CragListPage', () => {
  it('renders one card per row from the summary view', async () => {
    renderApp()

    expect(await screen.findByText('Wawa Dam')).not.toBeNull()
    expect(screen.getByText('Cantabaco')).not.toBeNull()
    expect(screen.getByText('Bataan Wall')).not.toBeNull()
    expect(screen.getAllByText('2 sectors').length).toBeGreaterThanOrEqual(1)
  })

  it('narrows by search over name and province', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByText('Wawa Dam')

    await user.type(screen.getByLabelText('Search'), 'cebu')

    expect(screen.queryByText('Wawa Dam')).toBeNull()
    expect(screen.getByText('Cantabaco')).not.toBeNull()
  })

  it('narrows by region and status', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByText('Wawa Dam')

    await user.selectOptions(screen.getByLabelText('Region'), 'Central Visayas')
    expect(screen.queryByText('Wawa Dam')).toBeNull()
    expect(screen.getByText('Cantabaco')).not.toBeNull()

    await user.selectOptions(screen.getByLabelText('Region'), 'all')
    await user.selectOptions(screen.getByLabelText('Status'), 'open')
    expect(screen.queryByText('Wawa Dam')).toBeNull()
    expect(screen.getByText('Cantabaco')).not.toBeNull()
    expect(screen.getByText('Bataan Wall')).not.toBeNull()
  })

  it('shows a clear-filters empty state, never a blank screen', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByText('Wawa Dam')

    await user.type(screen.getByLabelText('Search'), 'nowhere at all')

    expect(screen.getByText('No crags match — clear filters')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByText('Wawa Dam')).not.toBeNull()
  })
})
