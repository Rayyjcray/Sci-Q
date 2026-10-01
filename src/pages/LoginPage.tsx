import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { signInWithGoogle, signInWithPassword, signUpWithPassword } from '../features/auth/services/auth.service'
import { isSupabaseConfigured } from '../lib/env'

type Mode = 'signin' | 'signup'

export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : 'signin')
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
      const result = mode === 'signup'
        ? await signUpWithPassword({ displayName, email, password })
        : await signInWithPassword(email, password)
      if (result.error) throw result.error
      if (mode === 'signup' && !result.data.session) setMessage('Account created. Check your email to confirm it.')
      else navigate('/dashboard', { replace: true })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Authentication failed.')
    } finally { setBusy(false) }
  }

  return <main className="auth-page"><section className="auth-card"><Link className="brand" to="/">Sci<span>-</span>Q</Link><p className="eyebrow">LEARNER ACCESS</p><h1>{mode === 'signup' ? 'Create your learner account' : 'Welcome back, explorer'}</h1><p className="muted">{mode === 'signup' ? 'Start collecting knowledge, quests, and XP.' : 'Continue your science quests.'}</p>{!isSupabaseConfigured() && <div className="notice">Supabase is not configured.</div>}<div className="tabs"><button className={mode === 'signin' ? 'active' : ''} onClick={() => setMode('signin')}>Sign in</button><button className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Sign up</button></div><button className="oauth" onClick={() => void signInWithGoogle()}>Continue with Google</button><div className="or">or use email</div><form onSubmit={(event) => void submit(event)}>{mode === 'signup' && <input required minLength={2} placeholder="Display name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />}<input required type="email" placeholder="Email" value={email} onChange={(event) => setEmail(event.target.value)} /><input required minLength={8} type="password" placeholder="Password (8+ characters)" value={password} onChange={(event) => setPassword(event.target.value)} />{message && <p className="form-message">{message}</p>}<button className="button primary full" disabled={busy}>{busy ? 'Working...' : mode === 'signup' ? 'Create account' : 'Sign in'} →</button></form></section></main>
}
