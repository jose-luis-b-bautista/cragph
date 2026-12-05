import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { normaliseUsername } from '../lib/username'
import type { Database } from '../types/database'

export type Profile = Pick<
  Database['public']['Tables']['profiles']['Row'],
  'id' | 'display_name' | 'role' | 'is_admin' | 'username' | 'visibility'
>

export type ProfileVisibility = Database['public']['Enums']['visibility']

export type ProfileIdentityInput = {
  display_name: string
  username: string
  visibility: ProfileVisibility
}

type AuthContextValue = {
  session: Session | null
  profile: Profile | null
  isAdmin: boolean
  loading: boolean
  signInWithEmail: (email: string, password: string) => Promise<void>
  signUpWithEmail: (
    email: string,
    password: string,
  ) => Promise<{ needsConfirmation: boolean }>
  signOut: () => Promise<void>
  updateIdentity: (input: ProfileIdentityInput) => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, role, is_admin, username, visibility')
    .eq('id', userId)
    .maybeSingle()

  if (error) return null
  return data
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const profileRef = useRef<Profile | null>(null)

  const applyProfile = useCallback((nextProfile: Profile | null) => {
    profileRef.current = nextProfile
    setProfile(nextProfile)
  }, [])

  useEffect(() => {
    let active = true

    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      const nextSession = data.session
      setSession(nextSession)
      if (nextSession?.user) {
        const nextProfile = await fetchProfile(nextSession.user.id)
        if (active) applyProfile(nextProfile)
      } else {
        applyProfile(null)
      }
      if (active) setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession)
        if (nextSession?.user) {
          // INITIAL_SESSION and TOKEN_REFRESHED should not flash a skeleton.
          if (profileRef.current?.id === nextSession.user.id) return
          // A real sign-in: keep guards loading until the role is known.
          setLoading(true)
          void fetchProfile(nextSession.user.id).then((nextProfile) => {
            if (!active) return
            applyProfile(nextProfile)
            setLoading(false)
          })
        } else {
          applyProfile(null)
          setLoading(false)
        }
      },
    )

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession()
    if (data.session?.user) {
      applyProfile(await fetchProfile(data.session.user.id))
    }
  }, [applyProfile])

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) throw new Error(error.message)
    },
    [],
  )

  const signUpWithEmail = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}/login` },
      })
      if (error) throw new Error(error.message)
      return { needsConfirmation: data.session === null }
    },
    [],
  )

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw new Error(error.message)
    setSession(null)
    applyProfile(null)
  }, [applyProfile])

  /**
   * The three columns a climber may write on their own row (RLS + the column
   * grant allow exactly these): display_name, username, visibility. `role` and
   * the generated `is_admin` never travel through here — set_role() is the only
   * promotion path (R15).
   *
   * The username is normalised before the write so the form can show a readable
   * message, while `profiles_username_format` and `profiles_username_key`
   * remain the database's own guarantee. A duplicate arrives as 23505.
   */
  const updateIdentity = useCallback(
    async ({ display_name, username, visibility }: ProfileIdentityInput) => {
      const trimmed = display_name.trim()
      if (trimmed.length < 1 || trimmed.length > 60) {
        throw new Error('Display name must be 1–60 characters.')
      }

      let normalizedUsername: string | null = null
      if (username.trim().length > 0) {
        const result = normaliseUsername(username)
        if ('error' in result) throw new Error(result.error)
        normalizedUsername = result.value
      }

      const { data } = await supabase.auth.getSession()
      const userId = data.session?.user.id
      if (!userId) throw new Error('Sign in to change your profile.')

      const { error } = await supabase
        .from('profiles')
        .update({
          display_name: trimmed,
          username: normalizedUsername,
          visibility,
        })
        .eq('id', userId)

      if (error) {
        if (error.code === '23505') {
          throw new Error('That username is already taken — try another one.')
        }
        throw new Error(error.message)
      }

      await refreshProfile()
    },
    [refreshProfile],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      profile,
      isAdmin: profile?.is_admin ?? false,
      loading,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      updateIdentity,
      refreshProfile,
    }),
    [
      session,
      profile,
      loading,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      updateIdentity,
      refreshProfile,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}
