const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? ''
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

export const env = { supabaseUrl, supabaseKey, appUrl: import.meta.env.VITE_APP_URL ?? window.location.origin }

export function isSupabaseConfigured() {
  return Boolean(supabaseUrl && supabaseKey)
}
