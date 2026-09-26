import { Link, useSearchParams } from 'react-router-dom'

export function AuthErrorPage() {
  const [searchParams] = useSearchParams()

  const errorDescription =
    searchParams.get('error_description') ??
    searchParams.get('error') ??
    'Authentication could not be completed.'

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
        <p className="text-sm font-bold uppercase tracking-widest text-red-600">
          SCI-Q AUTHENTICATION
        </p>

        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          Authentication failed
        </h1>

        <p className="mt-4 text-slate-600">{errorDescription}</p>

        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/login"
            className="rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white hover:bg-cyan-700"
          >
            Return to login
          </Link>

          <Link
            to="/"
            className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Home
          </Link>
        </div>
      </section>
    </main>
  )
}