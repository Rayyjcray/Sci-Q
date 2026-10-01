import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/hooks/useAuth'
import { isSupabaseConfigured } from '../lib/env'

const quests = [
  { subject: 'Biology', title: "The Cell: Life's Tiny City", xp: '+120 XP', color: 'bg-lime' },
  { subject: 'Physics', title: 'Build a Simple Circuit', xp: '+180 XP', color: 'bg-sky' },
  { subject: 'Earth Science', title: 'Why Do Volcanoes Erupt?', xp: '+140 XP', color: 'bg-violet' },
]

const subjects = [
  ['Biology', 72],
  ['Chemistry', 48],
  ['Physics', 31],
  ['Earth Science', 64],
]

function Brand() {
  return <span className="text-[1.35rem] font-black tracking-[-.06em] text-ink">Sci<span className="text-coral">-</span>Q</span>
}

function ActionButton({ children, variant = 'primary', to }: { children: React.ReactNode; variant?: 'primary' | 'dark' | 'light'; to: string }) {
  const styles = {
    primary: 'bg-lime text-ink shadow-[4px_4px_0_#14243b]',
    dark: 'bg-ink text-white',
    light: 'bg-white text-ink',
  }
  return <Link className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-black no-underline transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0_#14243b] ${styles[variant]}`} to={to}>{children}</Link>
}

export function LandingPage() {
  const { session } = useAuth()
  return (
    <main className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-10 flex h-[70px] items-center gap-7 border-b border-line bg-paper/95 px-5 backdrop-blur md:px-[max(20px,calc((100%_-_1160px)_/_2))]">
        <Link className="no-underline" to="/"><Brand /></Link>
        <nav className="ml-auto hidden gap-6 md:flex"><a className="text-xs font-extrabold text-ink-soft no-underline hover:text-coral" href="#quests">Quests</a><a className="text-xs font-extrabold text-ink-soft no-underline hover:text-coral" href="#subjects">Subjects</a><a className="text-xs font-extrabold text-ink-soft no-underline hover:text-coral" href="#challenge">Challenge</a></nav>
        <ActionButton variant="dark" to={session ? '/dashboard' : '/login'}>{session ? 'Open lab' : 'Start learning'}</ActionButton>
      </header>
      {!isSupabaseConfigured() && <div className="mx-auto mt-4 w-[calc(100%_-_40px)] rounded-lg border border-[#f1c3a7] bg-warm px-3 py-2.5 text-xs font-extrabold text-[#8d543f] md:max-w-6xl">Add Supabase environment variables to enable saved learner progress.</div>}

      <section className="mx-auto grid min-h-[500px] w-[calc(100%_-_40px)] max-w-6xl items-center gap-16 py-16 md:grid-cols-[1.1fr_.9fr] md:py-[70px]">
        <div><p className="mb-3 text-xs font-black tracking-[.15em] text-coral">SCI-Q LEARNING LAB</p><h1 className="mb-5 text-[clamp(3.2rem,7vw,5.7rem)] font-black leading-[.92] tracking-[-.08em]">Science is a <em className="text-coral not-italic">quest.</em><br />Make it yours.</h1><p className="mb-7 max-w-lg text-base leading-relaxed text-ink-soft">Short missions, real understanding, and a little XP along the way. Build your streak and level up your science skills.</p><ActionButton to={session ? '/dashboard' : '/login?mode=signup'}>{session ? 'Continue quest' : 'Create free account'} <span>→</span></ActionButton></div>
        <aside className="max-w-sm rotate-2 rounded-2xl bg-ink p-6 text-white shadow-[12px_12px_0_#ff6b55] md:justify-self-end"><small className="text-[.68rem] font-bold tracking-[.12em] text-[#a5b3c4]">YOUR FIELD NOTES</small><div className="mx-auto my-7 grid size-[78px] place-items-center rounded-full border-[3px] border-white bg-lime text-3xl">🧪</div><h2 className="mb-2 text-center text-xl font-black">Alex's lab</h2><strong className="block text-center text-[.68rem] tracking-[.12em] text-lime">LEVEL 07 · EXPLORER</strong><div className="my-5 h-2 overflow-hidden rounded-full bg-[#35485f]"><i className="block h-full w-[68%] rounded-full bg-lime" /></div><div className="grid grid-cols-3 gap-3 border-t border-[#35485f] pt-5 text-sm"><b>2,040<small className="block text-[.6rem] font-normal text-[#a5b3c4]">XP earned</small></b><b>07<small className="block text-[.6rem] font-normal text-[#a5b3c4]">day streak</small></b><b>86%<small className="block text-[.6rem] font-normal text-[#a5b3c4]">accuracy</small></b></div></aside>
      </section>

      <section className="mx-auto w-[calc(100%_-_40px)] max-w-6xl py-14" id="quests"><div className="mb-6 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end"><div><p className="mb-3 text-xs font-black tracking-[.15em] text-coral">KEEP EXPLORING</p><h2 className="m-0 text-3xl font-black tracking-[-.06em]">Pick your next quest</h2></div><Link className="text-sm font-black text-coral no-underline" to="/login">View all →</Link></div><div className="grid gap-4 md:grid-cols-3">{quests.map((quest, index) => <article className="rounded-xl border border-line bg-white p-[18px] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#14243b]" key={quest.title}><div className={`-mx-[18px] mb-[18px] flex h-[120px] items-start justify-end rounded-t-xl p-3 font-black ${quest.color}`}>0{index + 1}</div><p className="m-0 text-[.7rem] font-black uppercase tracking-[.1em] text-coral">{quest.subject}</p><h3 className="my-2 min-h-[46px] text-lg font-black">{quest.title}</h3><footer className="flex justify-between text-xs font-extrabold text-ink-soft"><span>◷ 10 min</span><strong className="text-coral">{quest.xp}</strong></footer></article>)}</div></section>

      <section className="mx-auto w-[calc(100%_-_40px)] max-w-6xl py-14" id="subjects"><p className="mb-3 text-xs font-black tracking-[.15em] text-coral">YOUR UNIVERSE</p><h2 className="m-0 text-3xl font-black tracking-[-.06em]">Explore every subject</h2><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{subjects.map(([subject, progress]) => <div className="rounded-xl border border-line bg-white p-4" key={subject as string}><b>{subject}</b><span className="my-2 block text-xs text-ink-soft">{progress}% complete</span><i className="block h-1.5 rounded-full bg-coral" style={{ width: `${progress}%` }} /></div>)}</div></section>

      <section className="mx-auto mb-16 flex w-[calc(100%_-_40px)] max-w-6xl flex-col justify-between gap-7 rounded-2xl bg-coral px-6 py-9 text-white sm:flex-row sm:items-center sm:px-14" id="challenge"><div><p className="mb-3 text-xs font-black tracking-[.15em] text-white/80">WEEKLY CHALLENGE</p><h2 className="m-0 text-4xl font-black leading-none tracking-[-.06em]">Beat the <em className="not-italic text-white">gravity gauntlet.</em></h2><p className="text-white/80">Complete three physics quests and earn a limited-edition badge.</p><ActionButton variant="light" to="/login?mode=signup">Join challenge →</ActionButton></div><strong className="grid size-36 shrink-0 place-items-center rounded-full border-2 border-dashed text-3xl">+500<small className="text-xs">bonus XP</small></strong></section>
    </main>
  )
}
