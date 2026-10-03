import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <main id="main" className="grid min-h-screen place-items-center bg-paper p-6">
      <section className="card" style={{ width: 'min(470px, 100%)', textAlign: 'center' }}>
        <p className="eyebrow">404 · LOST IN THE LAB</p>
        <h1 style={{ fontSize: '1.8rem', marginBottom: '1.2rem' }}>This page went off the map.</h1>
        <Link className="btn pri" to="/">
          Back to Sci-Q
        </Link>
      </section>
    </main>
  )
}
