import { Link, useSearchParams } from 'react-router-dom'

export function AuthErrorPage() {
  const [params] = useSearchParams()
  return (
    <main id="main" className="grid min-h-screen place-items-center bg-paper p-6">
      <section className="card" style={{ width: 'min(470px, 100%)', textAlign: 'center' }}>
        <p className="eyebrow">AUTHENTICATION ERROR</p>
        <h1 style={{ fontSize: '1.8rem' }}>That quest was interrupted.</h1>
        <p className="muted" style={{ marginBottom: '1.2rem' }}>
          {params.get('error_description') ?? 'Please try again.'}
        </p>
        <Link className="btn pri" to="/login">
          Return to sign in
        </Link>
      </section>
    </main>
  )
}
