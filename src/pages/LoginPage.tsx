import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { CanopyBreeze } from '../features/landing/CanopyBreeze'
import { SkyClouds, SkyControls } from '../features/landing/Sky'
import {
  emailError,
  isSchoolEmail,
  isTestEmail,
  SCHOOL_EMAIL_REQUIRED,
  signInEmailError,
  TEST_ACCOUNT_UNVERIFIED,
} from '../features/auth/emailPolicy'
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
  const [params, setParams] = useSearchParams()
  const role = params.get('role') === 'master' ? 'master' : 'student'
  const signup = params.get('mode') === 'signup'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [show, setShow] = useState(false)
  const [caps, setCaps] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const student = role === 'student'
  const passwordLogin = !signup && isSupabaseConfigured()
  const validateEmail = passwordLogin ? signInEmailError : emailError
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

  function chooseForm(nextRole: Role, create: boolean) {
    fx('tap')
    const next = new URLSearchParams(params)
    next.set('role', nextRole)
    if (create) next.set('mode', 'signup')
    else next.delete('mode')
    setParams(next, { replace: true })
    setErrors({})
    setNotice('')
    setShow(false)
    setCaps(false)
  }

  function validate() {
    const next: Record<string, string> = {}
    if (signup && name.trim().length < 2) next.n = 'Enter your full name.'
    if (signup && student && code.trim().length < 4)
      next.c = 'Enter the code from your Quest Master.'
    const emailMessage = validateEmail(email)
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
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) document.getElementById(first)?.focus()
    return Object.keys(next).length === 0
  }

  function blurField(field: 'e' | 'p', value: string) {
    if (!value.trim()) return
    let message = ''
    if (field === 'e') message = validateEmail(value)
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
    if (busy) return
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
      const message =
        error instanceof Error ? error.message : 'Authentication failed.'
      setErrors({
        form:
          passwordLogin &&
          isTestEmail(email) &&
          message.includes(SCHOOL_EMAIL_REQUIRED)
            ? TEST_ACCOUNT_UNVERIFIED
            : message,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main id="main" className="login-page" data-signup={signup}>
      <div className="authLandscape" aria-hidden="true">
        <SkyClouds />
        <CanopyBreeze />
      </div>
      <SkyControls />
      <section className="authPaper" aria-labelledby="auth-title">
        <Link
          className="authCrest"
          to="/"
          aria-label="Back to home"
          title="Back to home"
        >
          <img src="/landing/crest.webp" alt="Sci-Q" width="820" height="547" />
        </Link>
        <header>
          <h1 id="auth-title">
            {signup ? 'Create your account' : 'Welcome Back, Adventurer!'}
          </h1>
          <p>
            {signup
              ? 'It takes about a minute.'
              : 'Log in to continue your quest.'}
          </p>
        </header>
        <div className="authRoles" role="group" aria-label="I am a">
          <button
            type="button"
            aria-pressed={student}
            disabled={busy}
            onClick={() => chooseForm('student', signup)}
          >
            Student
          </button>
          <button
            type="button"
            aria-pressed={!student}
            disabled={busy}
            onClick={() => chooseForm('master', signup)}
          >
            Quest Master
          </button>
        </div>
        {isSupabaseConfigured() && (
          <>
            <button
              className="btn authGoogle"
              type="button"
              disabled={busy}
              onClick={() => void continueWithGoogle()}
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
              >
                <path
                  fill="#4285f4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.08-1.92 3.27-4.75 3.27-8.09Z"
                />
                <path
                  fill="#34a853"
                  d="M12 23c2.97 0 5.46-.98 7.29-2.66l-3.57-2.76c-.99.66-2.25 1.05-3.72 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"
                />
                <path
                  fill="#fbbc05"
                  d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88z"
                />
                <path
                  fill="#ea4335"
                  d="M12 5.37c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.85 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"
                />
              </svg>
              Continue with Google
            </button>
            <p className="authDivider">or use email</p>
          </>
        )}
        <form noValidate onSubmit={submit}>
          {signup && (
            <div className="authIdentity">
              <div>
                <label htmlFor="n">Full name</label>
                <input
                  id="n"
                  name="n"
                  autoComplete="name"
                  placeholder="Full name"
                  value={name}
                  aria-invalid={Boolean(errors.n)}
                  aria-describedby="name-error"
                  onChange={(event) => setName(event.target.value)}
                />
                <p className="er" id="name-error" role="alert">
                  {errors.n}
                </p>
              </div>
              {student && (
                <div>
                  <label htmlFor="c">Enrollment code</label>
                  <input
                    id="c"
                    name="c"
                    placeholder="e.g. SCI-7A"
                    autoCapitalize="characters"
                    value={code}
                    aria-invalid={Boolean(errors.c)}
                    aria-describedby="enrollment-error"
                    onChange={(event) =>
                      setCode(event.target.value.toUpperCase())
                    }
                  />
                  <p className="er" id="enrollment-error" role="alert">
                    {errors.c}
                  </p>
                </div>
              )}
            </div>
          )}
          <div>
            <label htmlFor="e">
              {passwordLogin ? 'School email or test email' : 'School email'}
            </label>
            <input
              id="e"
              name="e"
              type="email"
              autoComplete="email"
              placeholder={
                passwordLogin
                  ? 'name@aup.edu.ph or name@sciq.test'
                  : 'name@aup.edu.ph'
              }
              aria-describedby="school-email-hint school-email-error"
              aria-invalid={Boolean(errors.e)}
              value={email}
              onChange={(event) => {
                const value = event.target.value
                setEmail(value)
                // Clear a corrected error before blur can move the submit button
                // between pointer down and click.
                if (errors.e || errors.form)
                  setErrors({ ...errors, e: validateEmail(value), form: '' })
              }}
              onBlur={(event) => blurField('e', event.target.value)}
            />
            <span className="sr-only" id="school-email-hint">
              {passwordLogin
                ? 'Use your school email or an issued @sciq.test account.'
                : 'Use your @aup.edu.ph school account.'}
            </span>
            <p className="er" id="school-email-error" role="alert">
              {errors.e}
            </p>
          </div>
          <div>
            <div className="passwordLabel">
              <label htmlFor="p">Password</label>
              {signup ? (
                password && (
                  <span className="authStrength">
                    <meter
                      min="0"
                      max="4"
                      value={score}
                      aria-label="Password strength"
                    />
                    {STRENGTH[score]}
                  </span>
                )
              ) : (
                <button type="button" onClick={openForgot}>
                  Forgot password?
                </button>
              )}
            </div>
            <div className="passwordInput">
              <input
                id="p"
                name="p"
                type={show ? 'text' : 'password'}
                autoComplete={signup ? 'new-password' : 'current-password'}
                placeholder={
                  signup ? '8+ characters with a number' : '••••••••••'
                }
                aria-invalid={Boolean(errors.p)}
                aria-describedby="password-error"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                onBlur={(event) => {
                  setCaps(false)
                  blurField('p', event.target.value)
                }}
                onKeyDown={(event) =>
                  setCaps(event.getModifierState('CapsLock'))
                }
                onKeyUp={(event) => setCaps(event.getModifierState('CapsLock'))}
              />
              <button
                type="button"
                aria-label={show ? 'Hide password' : 'Show password'}
                onClick={() => {
                  fx('tap')
                  setShow((current) => !current)
                }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  fill="none"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {show && <path d="M3 3l18 18" />}
                </svg>
              </button>
            </div>
            <p className="er" id="password-error" role="alert">
              {errors.p}
            </p>
            {caps && <p role="status">Caps Lock is on.</p>}
          </div>
          {(errors.form || authError) && (
            <p className="er" role="alert">
              {errors.form || authError}
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
          <button
            className="btn authSubmit"
            type="submit"
            id="sub"
            disabled={busy}
          >
            {busy
              ? 'Please wait...'
              : !signup
                ? 'Log in'
                : student
                  ? 'Join Class'
                  : 'Create account'}
          </button>
        </form>
        <p className="authSwitch">
          {signup ? 'Have an account?' : 'New here?'}{' '}
          <button
            type="button"
            disabled={busy}
            onClick={() => chooseForm(role, !signup)}
          >
            {signup ? 'Log in' : 'Create account'}
          </button>
        </p>
        {!isSupabaseConfigured() && (
          <p className="authDemo">
            Demo mode · Use an @aup.edu.ph email and password.{' '}
            {!signup && (
              <button
                type="button"
                onClick={() => {
                  fx('tap')
                  setEmail('demo@aup.edu.ph')
                  setPassword('Demo1234')
                  setErrors({})
                  document.getElementById('sub')?.focus()
                }}
              >
                Fill demo account
              </button>
            )}
          </p>
        )}
      </section>
    </main>
  )
}
