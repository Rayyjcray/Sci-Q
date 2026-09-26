import { useAuth } from '../features/auth/hooks/auth-context.ts'

export function DashboardPage() {
  const { user, signOut } = useAuth()

  const displayName =
    user?.user_metadata.display_name ??
    user?.user_metadata.full_name ??
    user?.email ??
    'Sci-Q User'

  return (
    <main className="min-h-screen bg-slate-100 p-6">
      <section className="mx-auto max-w-5xl">
        <div className="rounded-2xl bg-white p-8 shadow">
          <p className="text-sm font-semibold uppercase tracking-widest text-cyan-700">
            Sci-Q Dashboard
          </p>

          <h1 className="mt-3 text-3xl font-bold text-slate-900">
            Welcome, {displayName}
          </h1>

          <p className="mt-2 text-slate-600">
            Your role-aware dashboard will be implemented next.
          </p>

          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-6 rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white"
          >
            Sign out
          </button>
        </div>
      </section>
    </main>
  )
}
