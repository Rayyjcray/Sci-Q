import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return <main className="center-page"><section className="auth-card"><p className="eyebrow">404 · LOST IN THE LAB</p><h1>This page went off the map.</h1><Link className="button primary" to="/">Back to Sci-Q →</Link></section></main>
}
