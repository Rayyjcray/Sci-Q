import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="text-center">
        <h1 className="text-4xl font-bold text-slate-900">Page not found</h1>
        <p className="mt-3 text-slate-600">
          The Sci-Q page you requested does not exist.
        </p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-lg bg-cyan-600 px-4 py-2 font-semibold text-white"
        >
          Return home
        </Link>
      </section>
    </main>
  )
}
