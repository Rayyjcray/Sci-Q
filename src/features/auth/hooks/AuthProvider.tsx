import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AuthContext, type AuthContextValue } from './AuthContext'
import { supabase } from '../../../lib/supabase'
import { isSchoolEmail, isTestEmail, SCHOOL_EMAIL_REQUIRED } from '../emailPolicy'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) return

    let mounted = true
    const client = supabase
    function acceptSession(nextSession: Session | null) {
      if (!mounted) return
      const user = nextSession?.user
      const issuedTest = isTestEmail(user?.email) && user?.app_metadata?.sciq_test === true
      if (user && !isSchoolEmail(user.email) && !issuedTest) {
        setSession(null)
        setAuthError(SCHOOL_EMAIL_REQUIRED)
        setLoading(false)
        // Defer sign-out until the auth event callback has returned.
        window.setTimeout(() => {
          void client.auth.signOut({ scope: 'local' }).catch(() => {
            // Access remains denied even if the network sign-out fails.
          })
        }, 0)
        return
      }
      setSession(nextSession)
      if (nextSession) setAuthError(null)
      setLoading(false)
    }
    void supabase.auth.getSession().then(({ data }) => {
      acceptSession(data.session)
    }).catch(() => {
      if (mounted) setLoading(false)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      acceptSession(nextSession)
    })

    return () => {
      mounted = false
      data.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    session,
    loading,
    authError,
    signOut: async () => {
      if (supabase) await supabase.auth.signOut()
      setSession(null)
    },
  }), [authError, loading, session])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
