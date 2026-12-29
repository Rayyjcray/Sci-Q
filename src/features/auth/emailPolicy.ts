export const SCHOOL_DOMAIN = 'aup.edu.ph'
export const SCHOOL_EMAIL_REQUIRED =
  'Only AUP school accounts (@aup.edu.ph) can access Sci-Q. Please use your school email.'
export const TEST_ACCOUNT_UNVERIFIED =
  'This test account could not be verified. Ask a Super Admin to check the account and the Supabase access token hook.'

export function isSchoolEmail(email: string | null | undefined): boolean {
  return /^[^\s@]+@aup\.edu\.ph$/i.test(email?.trim() ?? '')
}

export function emailError(email: string): string {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
    return 'Enter a valid school email, like name@aup.edu.ph.'
  }
  return isSchoolEmail(email) ? '' : SCHOOL_EMAIL_REQUIRED
}

export function requireSchoolEmail(email: string): string {
  const error = emailError(email)
  if (error) throw new Error(error)
  return email.trim().toLowerCase()
}

export function isTestEmail(email: string | null | undefined): boolean {
  return /^[a-z0-9][a-z0-9._-]{0,39}@sciq\.test$/i.test(email?.trim() ?? '')
}

export function signInEmailError(email: string) {
  return isTestEmail(email) || isSchoolEmail(email)
    ? ''
    : 'Use your @aup.edu.ph school email or an issued @sciq.test address.'
}
