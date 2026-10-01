import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  signInWithGoogle,
  signInWithPassword,
  signUpWithPassword,
} from '../features/auth/services/auth.service'
import { isSupabaseConfigured } from '../lib/env'

type Mode = 'signin' | 'signup'

export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<Mode>(
    params.get('mode') === 'signup' ? 'signup' : 'signin',
  )
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const result =
        mode === 'signup'
          ? await signUpWithPassword({ displayName, email, password })
          : await signInWithPassword(email, password)
      if (result.error) throw result.error
      if (mode === 'signup' && !result.data.session)
        setMessage('Account created. Check your email to confirm it.')
      else navigate('/dashboard', { replace: true })
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Authentication failed.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-auth bg-cover bg-center p-6">
      <section className="w-full max-w-[470px] rounded-2xl border border-white/45 bg-white/45 p-8 shadow-[8px_8px_0_rgba(199,238,98,.72)] backdrop-blur-xl">
        <Link
          className="text-[1.35rem] font-black tracking-[-.06em] text-ink no-underline"
          to="/"
        >
          Sci<span className="text-coral">-</span>Q
        </Link>
        <p className="mb-3 mt-8 text-xs font-black tracking-[.15em] text-coral">
          LEARNER ACCESS
        </p>
        <h1 className="m-0 text-3xl font-black tracking-[-.05em]">
          {mode === 'signup'
            ? 'Create your learner account'
            : 'Welcome back, explorer'}
        </h1>
        <p className="text-ink-soft">
          {mode === 'signup'
            ? 'Start collecting knowledge, quests, and XP.'
            : 'Continue your science quests.'}
        </p>
        {!isSupabaseConfigured() && (
          <div className="my-4 rounded-lg border border-[#f1c3a7] bg-warm px-3 py-2 text-xs font-bold text-[#8d543f]">
            Supabase is not configured.
          </div>
        )}
        <div className="my-6 grid grid-cols-2 gap-1 rounded-lg bg-[#eef2ee] p-1">
          <button
            className={`rounded-md border-0 px-3 py-2 text-sm font-extrabold ${mode === 'signin' ? 'bg-white text-ink shadow-sm' : 'bg-transparent text-ink-soft'}`}
            onClick={() => setMode('signin')}
          >
            Sign in
          </button>
          <button
            className={`rounded-md border-0 px-3 py-2 text-sm font-extrabold ${mode === 'signup' ? 'bg-white text-ink shadow-sm' : 'bg-transparent text-ink-soft'}`}
            onClick={() => setMode('signup')}
          >
            Sign up
          </button>
        </div>
        <button
          className="w-full rounded-lg border border-line bg-white px-3 py-3 font-extrabold text-ink"
          onClick={() => void signInWithGoogle()}
        >
          Continue with Google
        </button>
        <div className="my-5 text-center text-xs text-[#9aa6b4]">
          or use email
        </div>
        <form className="grid gap-3" onSubmit={(event) => void submit(event)}>
          {mode === 'signup' && (
            <input
              className="w-full rounded-lg border border-line bg-white px-3 py-3 outline-none focus:border-coral"
              required
              minLength={2}
              placeholder="Display name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          )}
          <input
            className="w-full rounded-lg border border-line bg-white px-3 py-3 outline-none focus:border-coral"
            required
            type="email"
            placeholder="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <input
            className="w-full rounded-lg border border-line bg-white px-3 py-3 outline-none focus:border-coral"
            required
            minLength={8}
            type="password"
            placeholder="Password (8+ characters)"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {message && <p className="text-sm text-[#b64b3d]">{message}</p>}
          <button
            className="w-full rounded-lg bg-lime px-4 py-3 font-black text-ink shadow-[4px_4px_0_#14243b] disabled:opacity-50"
            disabled={busy}
          >
            {busy
              ? 'Working...'
              : mode === 'signup'
                ? 'Create account'
                : 'Sign in'}{' '}
            →
          </button>
        </form>
      </section>
    </main>
  )
}
