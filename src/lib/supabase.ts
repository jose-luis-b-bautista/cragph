import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/**
 * Everything prefixed `VITE_` ships to the browser. The publishable
 * (`sb_publishable_…`) or legacy anon key is safe here; a service_role /
 * `sb_secret_…` key never is (SPEC §3.1).
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

// A placeholder keeps createClient() from throwing at import time so App can
// render the setup screen instead of an opaque network error (§6.6).
const FALLBACK_URL = 'https://placeholder.supabase.co'
const FALLBACK_KEY = 'placeholder-anon-key'

export const supabase = createClient<Database>(
  supabaseUrl || FALLBACK_URL,
  supabaseAnonKey || FALLBACK_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // Handles the email-confirmation / redirect URL configured in Supabase.
      detectSessionInUrl: true,
    },
  },
)
