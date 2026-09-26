import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  signInWithGoogle,
  signInWithPassword,
  signUpWithPassword,
} from '../features/auth/services/auth.service'

const authSchema = z.object({
  displayName: z.string().trim().min(2, 'Display name is required.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must contain at least 8 characters.'),
})

type AuthFormData = z.infer<typeof authSchema>

type AuthMode = 'signin' | 'signup'

export function LoginPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<AuthMode>('signin')
  const [message, setMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormData>({
    resolver: zodResolver(authSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
    },
  })

  async function onSubmit(values: AuthFormData) {
    setMessage(null)
    setErrorMessage(null)

    if (mode === 'signup') {
      const { data, error } = await signUpWithPassword(values)

      if (error) {
        setErrorMessage(error.message)
        return
      }

      if (!data.session) {
        setMessage(
          'Account created. Check your email to confirm your account before signing in.',
        )
        return
      }

      navigate('/dashboard')
      return
    }

    const { error } = await signInWithPassword(values.email, values.password)

    if (error) {
      setErrorMessage(error.message)
      return
    }

    navigate('/dashboard')
  }

  async function handleGoogleSignIn() {
    setErrorMessage(null)

    const { error } = await signInWithGoogle()

    if (error) {
      setErrorMessage(error.message)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        <p className="text-sm font-bold uppercase tracking-widest text-cyan-700">
          SCI-Q
        </p>

        <h1 className="mt-3 text-3xl font-black text-slate-900">
          {mode === 'signin' ? 'Welcome back' : 'Create your account'}
        </h1>

        <p className="mt-2 text-slate-600">
          {mode === 'signin'
            ? 'Sign in to continue your Science quests.'
            : 'Create your learner account to begin.'}
        </p>

        <div className="mt-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={`rounded-md px-3 py-2 text-sm font-semibold ${
              mode === 'signin'
                ? 'bg-white text-slate-900 shadow'
                : 'text-slate-500'
            }`}
          >
            Sign in
          </button>

          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`rounded-md px-3 py-2 text-sm font-semibold ${
              mode === 'signup'
                ? 'bg-white text-slate-900 shadow'
                : 'text-slate-500'
            }`}
          >
            Sign up
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          className="mt-6 w-full rounded-lg border border-slate-300 px-4 py-3 font-semibold text-slate-800 hover:bg-slate-50"
        >
          Continue with Google
        </button>

        <div className="my-6 flex items-center gap-3 text-sm text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>or</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="displayName"
                className="mb-1 block text-sm font-semibold text-slate-700"
              >
                Display name
              </label>

              <input
                id="displayName"
                type="text"
                {...register('displayName')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-cyan-600"
              />

              {errors.displayName && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.displayName.message}
                </p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-sm font-semibold text-slate-700"
            >
              Email
            </label>

            <input
              id="email"
              type="email"
              autoComplete="email"
              {...register('email')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-cyan-600"
            />

            {errors.email && (
              <p className="mt-1 text-sm text-red-600">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-sm font-semibold text-slate-700"
            >
              Password
            </label>

            <input
              id="password"
              type="password"
              autoComplete={
                mode === 'signin' ? 'current-password' : 'new-password'
              }
              {...register('password')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-cyan-600"
            />

            {errors.password && (
              <p className="mt-1 text-sm text-red-600">
                {errors.password.message}
              </p>
            )}
          </div>

          {errorMessage && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {errorMessage}
            </p>
          )}

          {message && (
            <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-cyan-600 px-4 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>
      </section>
    </main>
  )
}
