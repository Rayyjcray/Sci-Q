import { Link, useSearchParams } from 'react-router-dom'
import { publicAuthMessage } from '../features/auth/emailPolicy'

export function AuthErrorPage() {
  const [params] = useSearchParams()
  return (
    <main id="main" className="grid min-h-screen place-items-center bg-paper p-6">
      <section className="card" style={{ width: 'min(470px, 100%)', textAlign: 'center' }}>
        <p className="eyebrow">AUTHENTICATION ERROR</p>
        <h1 style={{ fontSize: '1.8rem' }}>That quest was interrupted.</h1>
        <p className="muted" style={{ marginBottom: '1.2rem' }}>
          {publicAuthMessage(
            params.get('error_description') ?? 'Please try again.',
          )}
        </p>
        <Link className="btn pri" to="/login">
          Return to sign in
        </Link>
      </section>
    </main>
  )
}
