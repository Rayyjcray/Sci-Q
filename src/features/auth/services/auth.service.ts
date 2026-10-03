import { supabase } from '../../../lib/supabase'

function getSupabase() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

export interface SignUpInput {
  displayName: string
  email: string
  password: string
  role?: 'student' | 'master'
  enrollmentCode?: string
}

export function signUpWithPassword({ displayName, email, password, role, enrollmentCode }: SignUpInput) {
  return getSupabase().auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName, role, enrollment_code: enrollmentCode },
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  })
}

export function signInWithPassword(email: string, password: string) {
  return getSupabase().auth.signInWithPassword({ email, password })
}

export function signInWithGoogle() {
  return getSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  })
}
