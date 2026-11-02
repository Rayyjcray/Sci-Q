import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthScenery } from '../features/auth/AuthScenery'
import { emailError, isSchoolEmail } from '../features/auth/emailPolicy'
import { ThemeControls } from '../components/ui/ThemeControls'
import {
  signInWithGoogle,
  signInWithPassword,
  signUpWithPassword,
} from '../features/auth/services/auth.service'
import { useAuth } from '../features/auth/hooks/useAuth'
import { type Role } from '../features/game/content'
import { loginDestination } from '../features/auth/loginDestination'
import { useGame } from '../features/game/useGame'
import { isSupabaseConfigured } from '../lib/env'
import { cx } from '../lib/cx'
import './LoginPage.css'

const STRENGTH = ['Too weak', 'Weak', 'Okay', 'Strong', 'Very strong']

function strength(value: string) {
  return (
    Number(value.length >= 8) +
    Number(/\d/.test(value)) +
    Number(/[A-Z]/.test(value)) +
    Number(/[^A-Za-z0-9]/.test(value))
  )
}

export function LoginPage() {
  const { session, loading, authError } = useAuth()
  const {
    profile,
    fx,
    remember,
    enter,
    openForgot,
    backendLoading,
    backendError,
    retryBackend,
    logout,
  } = useGame()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [role, setRole] = useState<Role>(
    params.get('role') === 'master' ? 'master' : 'student',
  )
  const [mode, setMode] = useState<'in' | 'up'>(
    params.get('mode') === 'signup' ? 'up' : 'in',
  )
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [show, setShow] = useState(false)
  const [caps, setCaps] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const signup = mode === 'up'
  const student = role === 'student'
  const score = strength(password)

  if (isSupabaseConfigured() && loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">
        Loading...
      </main>
    )
  }
  if (
    (isSupabaseConfigured()
      ? Boolean(session)
      : Boolean(profile.role) && isSchoolEmail(profile.email)) &&
    !notice
  ) {
    if (backendError)
      return (
        <main className="auth gap" id="main">
          <h1>Unable to load your game</h1>
          <p role="alert">{backendError}</p>
          <button className="btn pri" type="button" onClick={retryBackend}>
            Try again
          </button>
          <button className="btn" type="button" onClick={() => void logout()}>
            Log out
          </button>
        </main>
      )
    if (backendLoading || !profile.role)
      return (
        <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">
          Loading your game...
        </main>
      )
    return (
      <Navigate
        to={loginDestination(profile.role, params.get('next'))}
        replace
      />
    )
  }

  function setField(field: string, value: string) {
    if (field === 'n') setName(value)
    if (field === 'e') setEmail(value)
    if (field === 'p') setPassword(value)
    if (field === 'c') setCode(value.toUpperCase())
  }

  function validate() {
    const next: Record<string, string> = {}
    if (signup && name.trim().length < 2) next.n = 'Enter your full name.'
    const emailMessage = emailError(email)
    if (emailMessage) next.e = emailMessage
    if (
      signup
        ? !(password.length >= 8 && /\d/.test(password))
        : password.length < 1
    ) {
      next.p = signup
        ? 'Use 8+ characters and at least one number.'
        : 'Enter your password.'
    }
    if (signup && student && code.trim().length < 4)
      next.c = 'Enter the code from your Quest Master.'
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) document.getElementById(first)?.focus()
    return Object.keys(next).length === 0
  }

  function blurField(field: 'e' | 'p', value: string) {
    if (!value.trim()) return
    let message = ''
    if (field === 'e') message = emailError(value)
    if (field === 'p' && signup && !(value.length >= 8 && /\d/.test(value)))
      message = 'Use 8+ characters and at least one number.'
    setErrors((current) => ({ ...current, [field]: message }))
  }

  async function continueWithGoogle() {
    fx('tap')
    setNotice('')
    if (signup && student && code.trim().length < 4) {
      setErrors({ c: 'Enter the code from your Quest Master.' })
      document.getElementById('c')?.focus()
      return
    }
    if (!isSupabaseConfigured()) {
      setErrors({ form: 'Supabase is not configured.' })
      return
    }
    setBusy(true)
    try {
      remember(role, '')
      if (signup && student)
        sessionStorage.setItem('sciq-enrollment', code.trim())
      const result = await signInWithGoogle()
      if (result.error) throw result.error
    } catch (error) {
      sessionStorage.removeItem('sciq-enrollment')
      setErrors({
        form: error instanceof Error ? error.message : 'Google sign-in failed.',
      })
      setBusy(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    if (!validate()) return
    const learner = signup ? name.trim() : email.trim().split('@')[0]
    setBusy(true)
    try {
      if (!isSupabaseConfigured()) {
        enter(role, learner, email.trim())
        navigate(loginDestination(role, params.get('next')), { replace: true })
        return
      }
      const result = signup
        ? await signUpWithPassword({
            displayName: name.trim(),
            email: email.trim(),
            password,
            role,
            enrollmentCode: student ? code.trim() : undefined,
          })
        : await signInWithPassword(email.trim(), password)
      if (result.error) throw result.error
      if (signup && !result.data.session) {
        remember(role, learner, email.trim())
        setNotice('Account created. Check your email to confirm it.')
        return
      }
      // The authenticated render above waits for the server profile and routes
      // using its role, rather than the role selected on the login form.
    } catch (error) {
      setErrors({
        form: error instanceof Error ? error.message : 'Authentication failed.',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="al login-page">
      <AuthScenery />
      <main id="main" className="fs">
        <div className="in-w" data-auth-mode={mode}>
          <div className="row" style={{ marginBottom: '.8rem' }}>
            <span className="muted auth-eyebrow">SCIENCE QUESTS</span>
            <span className="grow" />
            <ThemeControls />
          </div>
          <div className="auth-home">
            <Link className="btn ghost sm" to="/">
              Back to home
            </Link>
          </div>
          <h1 style={{ fontSize: '1.7rem', marginBottom: '.3rem' }}>
            {signup ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="muted" style={{ marginBottom: '1rem' }}>
            {signup ? 'It takes about a minute.' : 'Log in to continue.'}
          </p>
          <div
            className="seg"
            role="group"
            aria-label="I am a"
            style={{ marginBottom: '1rem' }}
          >
            <button
              type="button"
              aria-pressed={student}
              className={student ? 'on' : undefined}
              onClick={() => {
                fx('tap')
                setRole('student')
              }}
            >
              Student
            </button>
            <button
              type="button"
              aria-pressed={!student}
              className={!student ? 'on' : undefined}
              onClick={() => {
                fx('tap')
                setRole('master')
              }}
            >
              Quest Master
            </button>
          </div>
          {isSupabaseConfigured() && (
            <>
              <button
                className="btn"
                style={{ width: '100%' }}
                type="button"
                disabled={busy}
                onClick={() => void continueWithGoogle()}
              >
                Continue with Google
              </button>
              <div
                className="muted"
                style={{ textAlign: 'center', margin: '1rem 0' }}
              >
                or use email
              </div>
            </>
          )}
          <form id="af" noValidate onSubmit={(event) => void submit(event)}>
            {signup && (
              <div style={{ marginBottom: '.9rem' }}>
                <label htmlFor="n">Full name</label>
                <input
                  className={cx('in', errors.n && 'err')}
                  id="n"
                  name="n"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setField('n', event.target.value)}
                />
                <div className="er">{errors.n}</div>
              </div>
            )}
            <div style={{ marginBottom: '.9rem' }}>
              <label htmlFor="e">School email</label>
              <input
                className={cx('in', errors.e && 'err')}
                id="e"
                name="e"
                type="email"
                autoComplete="email"
                placeholder="name@aup.edu.ph"
                aria-describedby="school-email-hint school-email-error"
                aria-invalid={Boolean(errors.e)}
                value={email}
                onChange={(event) => setField('e', event.target.value)}
                onBlur={(event) => blurField('e', event.target.value)}
              />
              <div
                className="muted"
                id="school-email-hint"
                style={{ fontSize: '.8rem' }}
              >
                Use your @aup.edu.ph school account.
              </div>
              <div className="er" id="school-email-error" role="alert">
                {errors.e}
              </div>
            </div>
            <div style={{ marginBottom: '.9rem' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <label htmlFor="p" style={{ margin: 0 }}>
                  Password
                </label>
                {!signup && (
                  <button
                    className="btn ghost sm"
                    type="button"
                    onClick={openForgot}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input
                  className={cx('in', errors.p && 'err')}
                  id="p"
                  name="p"
                  type={show ? 'text' : 'password'}
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setField('p', event.target.value)}
                  onBlur={(event) => blurField('p', event.target.value)}
                  onKeyDown={(event) =>
                    setCaps(event.getModifierState('CapsLock'))
                  }
                  onKeyUp={(event) =>
                    setCaps(event.getModifierState('CapsLock'))
                  }
                />
                <button
                  className="btn sm"
                  type="button"
                  aria-pressed={show}
                  onClick={() => {
                    fx('tap')
                    setShow((current) => !current)
                  }}
                >
                  {show ? 'Hide' : 'Show'}
                </button>
              </div>
              {signup && (
                <>
                  <div
                    className="bar"
                    style={{ height: 8, margin: '.4rem 0 .2rem' }}
                  >
                    <i style={{ width: `${score * 25}%` }} />
                  </div>
                  <div className="muted" style={{ fontSize: '.8rem' }}>
                    {password
                      ? STRENGTH[score]
                      : 'At least 8 characters with one number.'}
                  </div>
                </>
              )}
              <div className="er">{errors.p}</div>
              <div
                className="er"
                role="status"
                style={{ color: 'var(--ink2)' }}
              >
                {caps ? 'Caps Lock is on.' : ''}
              </div>
            </div>
            {signup && student && (
              <div style={{ marginBottom: '.9rem' }}>
                <label htmlFor="c">Chapter enrollment code</label>
                <input
                  className={cx('in', errors.c && 'err')}
                  id="c"
                  name="c"
                  placeholder="Example: SCI-7A"
                  autoCapitalize="characters"
                  value={code}
                  onChange={(event) => setField('c', event.target.value)}
                />
                <div className="muted" style={{ fontSize: '.8rem' }}>
                  Your Quest Master gives you this code.
                </div>
                <div className="er">{errors.c}</div>
              </div>
            )}
            {(errors.form || authError) && (
              <p className="er" role="alert">
                {errors.form || authError}
              </p>
            )}
            {notice && (
              <p className="muted" role="status">
                {notice}
              </p>
            )}
            <button
              className="btn gold"
              style={{ width: '100%' }}
              type="submit"
              id="sub"
              disabled={busy}
            >
              {busy ? 'Please wait...' : signup ? 'Create account' : 'Log in'}
            </button>
          </form>
          <p
            className="muted"
            style={{ textAlign: 'center', marginTop: '1rem' }}
          >
            {signup ? 'Have an account?' : 'New here?'}{' '}
            <button
              className="btn ghost sm"
              type="button"
              onClick={() => {
                fx('tap')
                setMode(signup ? 'in' : 'up')
                setErrors({})
              }}
            >
              {signup ? 'Log in' : 'Create account'}
            </button>
          </p>
          {!isSupabaseConfigured() && !signup && (
            <p style={{ textAlign: 'center' }}>
              <button
                className="btn sm"
                type="button"
                onClick={() => {
                  fx('tap')
                  setEmail('demo@aup.edu.ph')
                  setPassword('Demo1234')
                  document.getElementById('sub')?.focus()
                }}
              >
                Fill demo account
              </button>
            </p>
          )}
          {!isSupabaseConfigured() && (
            <p
              className="muted"
              style={{ textAlign: 'center', fontSize: '.8rem' }}
            >
              Demo: use an @aup.edu.ph email and password.
            </p>
          )}
        </div>
      </main>
    </div>
  )
}
