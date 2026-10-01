import { Link, useSearchParams } from 'react-router-dom'

export function AuthErrorPage() {
  const [params] = useSearchParams()
  return <main className="grid min-h-screen place-items-center bg-ink p-6"><section className="w-full max-w-[470px] rounded-2xl bg-white p-8 text-ink shadow-[8px_8px_0_#c7ee62]"><p className="mb-3 text-xs font-black tracking-[.15em] text-coral">AUTHENTICATION ERROR</p><h1 className="text-3xl font-black tracking-[-.05em]">That quest was interrupted.</h1><p className="mb-6 text-ink-soft">{params.get('error_description') ?? 'Please try again.'}</p><Link className="inline-flex rounded-lg bg-lime px-4 py-3 font-black text-ink no-underline" to="/login">Return to sign in →</Link></section></main>
}
