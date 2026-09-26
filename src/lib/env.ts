const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl) {
  throw new Error('Missing VITE_SUPABASE_URL environment variable.')
}

if (!supabasePublishableKey) {
  throw new Error('Missing VITE_SUPABASE_PUBLISHABLE_KEY environment variable.')
}

export const env = {
  supabaseUrl,
  supabasePublishableKey,
} as const

console.log('Supabase URL:', import.meta.env.VITE_SUPABASE_URL)
console.log(
  'Supabase key prefix:',
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.slice(0, 20),
)