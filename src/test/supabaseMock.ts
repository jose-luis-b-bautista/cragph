/**
 * Chainable Supabase client mock.
 *
 * CI needs no secrets and no database: tests configure table/rpc responses and
 * the real hooks run unchanged against this object. `vi.mock('../lib/supabase')`
 * returns `supabaseMock` (see any page test), then `resetSupabaseMock({...})`
 * configures it for that test.
 */
export type MockError = { message: string; code?: string }

export type MockResult = {
  data?: unknown
  error?: MockError | null
  count?: number | null
}

export type QueryAction = 'select' | 'insert' | 'update' | 'delete' | 'upsert'

export type Filter = {
  op: 'eq' | 'neq' | 'in' | 'is' | 'ilike'
  column: string
  value: unknown
}

export type QueryContext = {
  table: string
  action: QueryAction
  payload?: unknown
  columns?: string
  filters: Filter[]
  limit?: number
  single: boolean
  maybeSingle: boolean
  rpcName?: string
}

type TableHandler =
  | MockResult
  | ((ctx: QueryContext) => MockResult | Promise<MockResult>)

export type MockConfig = {
  tables?: Record<string, TableHandler>
  rpc?: Record<string, TableHandler>
  session?: { user: { id: string; email?: string } } | null
  signInError?: MockError | null
}

function rowValue(row: unknown, column: string): unknown {
  if (typeof row !== 'object' || row === null) return undefined
  return (row as Record<string, unknown>)[column]
}

function applyFilters(rows: unknown[], filters: Filter[]): unknown[] {
  return rows.filter((row) =>
    filters.every((filter) => {
      const value = rowValue(row, filter.column)
      switch (filter.op) {
        case 'eq':
          return value === filter.value
        case 'neq':
          return value !== filter.value
        case 'in':
          return Array.isArray(filter.value) && filter.value.includes(value)
        case 'is':
          return value === filter.value
        case 'ilike':
          return String(value ?? '')
            .toLowerCase()
            .includes(String(filter.value).replaceAll('%', '').toLowerCase())
      }
    }),
  )
}

export class QueryBuilder implements PromiseLike<MockResult> {
  readonly ctx: QueryContext
  private readonly client: SupabaseMock

  constructor(client: SupabaseMock, table: string) {
    this.client = client
    this.ctx = {
      table,
      action: 'select',
      filters: [],
      single: false,
      maybeSingle: false,
    }
  }

  select(columns?: string): this {
    this.ctx.columns = columns
    return this
  }

  insert(payload: unknown): this {
    this.ctx.action = 'insert'
    this.ctx.payload = payload
    return this
  }

  update(payload: unknown): this {
    this.ctx.action = 'update'
    this.ctx.payload = payload
    return this
  }

  delete(): this {
    this.ctx.action = 'delete'
    return this
  }

  eq(column: string, value: unknown): this {
    this.ctx.filters.push({ op: 'eq', column, value })
    return this
  }

  neq(column: string, value: unknown): this {
    this.ctx.filters.push({ op: 'neq', column, value })
    return this
  }

  in(column: string, value: unknown[]): this {
    this.ctx.filters.push({ op: 'in', column, value })
    return this
  }

  is(column: string, value: unknown): this {
    this.ctx.filters.push({ op: 'is', column, value })
    return this
  }

  ilike(column: string, value: unknown): this {
    this.ctx.filters.push({ op: 'ilike', column, value })
    return this
  }

  order(): this {
    return this
  }

  limit(count: number): this {
    this.ctx.limit = count
    return this
  }

  single(): this {
    this.ctx.single = true
    return this
  }

  maybeSingle(): this {
    this.ctx.maybeSingle = true
    return this
  }

  // oxlint-disable-next-line unicorn/no-thenable -- a query builder must be awaitable
  then<TResult1 = MockResult, TResult2 = never>(
    onfulfilled?:
      | ((value: MockResult) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.client.execute(this.ctx).then(onfulfilled, onrejected)
  }
}

export class SupabaseMock {
  config: MockConfig = {}
  calls: QueryContext[] = []

  reset(config: MockConfig = {}): void {
    this.config = config
    this.calls = []
  }

  from(table: string): QueryBuilder {
    return new QueryBuilder(this, table)
  }

  async execute(ctx: QueryContext): Promise<MockResult> {
    this.calls.push(ctx)
    const handler = this.config.tables?.[ctx.table]
    return this.resolve(handler, ctx)
  }

  rpc(name: string, args: Record<string, unknown> = {}): Promise<MockResult> {
    const ctx: QueryContext = {
      table: `rpc:${name}`,
      action: 'select',
      payload: args,
      filters: [],
      single: false,
      maybeSingle: false,
      rpcName: name,
    }
    this.calls.push(ctx)
    return Promise.resolve(this.resolve(this.config.rpc?.[name], ctx))
  }

  private async resolve(
    handler: TableHandler | undefined,
    ctx: QueryContext,
  ): Promise<MockResult> {
    const result =
      typeof handler === 'function' ? await handler(ctx) : handler

    if (result !== undefined) return result

    // No handler configured: an empty read, never a crash.
    if (ctx.action !== 'select') return { data: null, error: null }
    if (ctx.maybeSingle || ctx.single) return { data: null, error: null }
    return { data: [], error: null }
  }

  auth = {
    getSession: async () => ({
      data: { session: this.config.session ?? null },
      error: null,
    }),
    onAuthStateChange: () => ({
      data: { subscription: { unsubscribe: () => {} } },
    }),
    signInWithOAuth: async () => ({
      data: { provider: 'google', url: 'https://accounts.google.test/oauth' },
      error: this.config.signInError ?? null,
    }),
    signOut: async () => ({ error: null }),
  }
}

export const supabaseMock = new SupabaseMock()

export function resetSupabaseMock(config: MockConfig = {}): void {
  supabaseMock.reset(config)
}

/** Default read semantics for a plain array of rows (eq/in filters applied). */
export function rows(rowsValue: unknown[]): (ctx: QueryContext) => MockResult {
  return (ctx) => {
    const filtered = applyFilters(rowsValue, ctx.filters)
    if (ctx.maybeSingle || ctx.single) {
      return { data: filtered[0] ?? null, error: null }
    }
    return { data: filtered, error: null }
  }
}
