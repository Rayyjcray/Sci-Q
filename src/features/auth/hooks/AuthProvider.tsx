import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AuthContext, type AuthContextValue } from './AuthContext'
import { supabase } from '../../../lib/supabase'
import {
  isSchoolEmail,
  isTestEmail,
  SCHOOL_EMAIL_REQUIRED,
  TEST_ACCOUNT_UNVERIFIED,
} from '../emailPolicy'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) return

    let mounted = true
    let revision = 0
    const client = supabase
    async function acceptSession(nextSession: Session | null) {
      if (!mounted) return
      const current = ++revision
      const user = nextSession?.user
      const testAddress = isTestEmail(user?.email)
      const marker = user?.app_metadata?.sciq_test
      let issuedTest = testAddress && marker === true
      if (
        testAddress &&
        marker === undefined &&
        user?.id &&
        nextSession?.access_token
      ) {
        // The hook can supply the marker only on the signed token. Never
        // authorize a test address using user-editable profile metadata.
        setLoading(true)
        const result = await client.auth
          .getClaims(nextSession.access_token)
          .catch(() => null)
        if (!mounted || revision !== current) return
        const claims = result?.data?.claims
        issuedTest =
          claims?.sub === user.id &&
          claims.email?.toLowerCase() === user.email?.toLowerCase() &&
          claims.app_metadata?.sciq_test === true
      }
      if (user && !isSchoolEmail(user.email) && !issuedTest) {
        setSession(null)
        setAuthError(
          testAddress ? TEST_ACCOUNT_UNVERIFIED : SCHOOL_EMAIL_REQUIRED,
        )
        setLoading(false)
        // Defer sign-out until the auth event callback has returned.
        window.setTimeout(() => {
          if (!mounted || revision !== current) return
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
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (revision === 0) void acceptSession(data.session)
      })
      .catch(() => {
        if (mounted && revision === 0) setLoading(false)
      })

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void acceptSession(nextSession)
    })

    return () => {
      mounted = false
      data.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      loading,
      authError,
      signOut: async () => {
        if (supabase) await supabase.auth.signOut()
        setSession(null)
      },
    }),
    [authError, loading, session],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
