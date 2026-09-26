import { Link } from 'react-router-dom'

export function LandingPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-6 py-20 text-white">
      <section className="mx-auto max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">
          SCI-Q
        </p>

        <h1 className="mt-4 text-5xl font-black tracking-tight">
          Learn Science. Complete Quests. Level Up.
        </h1>

        <p className="mt-6 max-w-2xl text-lg text-slate-300">
          A gamified web-based Science learning platform for Junior High School
          students.
        </p>

        <Link
          to="/login"
          className="mt-8 inline-block rounded-lg bg-cyan-400 px-5 py-3 font-bold text-slate-950"
        >
          Enter Sci-Q
        </Link>
      </section>
    </main>
  )
}
