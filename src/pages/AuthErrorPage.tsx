import { Link, useSearchParams } from 'react-router-dom'

export function AuthErrorPage() {
  const [params] = useSearchParams()
  return <main className="center-page"><section className="auth-card"><p className="eyebrow">AUTHENTICATION ERROR</p><h1>That quest was interrupted.</h1><p className="muted">{params.get('error_description') ?? 'Please try again.'}</p><Link className="button primary" to="/login">Return to sign in →</Link></section></main>
}
