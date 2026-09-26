import { createClient } from '@supabase/supabase-js'
import { env } from './env'

export const supabase = createClient(
  env.supabaseUrl,
  env.supabasePublishableKey,
  {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,

      // Important:
      // AuthCallbackPage will manually exchange the code.
      detectSessionInUrl: false,
    },
  },
)