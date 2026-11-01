import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Brand } from '../components/ui/Brand'
import { ThemeControls } from '../components/ui/ThemeControls'
import { PixelIcon, Avatar } from '../components/pixel/sprites'
import { AdventureLog } from '../features/landing/AdventureLog'
import { BattleDemo } from '../features/landing/BattleDemo'
import type { Eq, GlyphName } from '../features/game/content'
import { homeFor } from '../features/game/content'
import { useGame } from '../features/game/useGame'
import { useAuth } from '../features/auth/hooks/useAuth'
import { isSchoolEmail } from '../features/auth/emailPolicy'
import { isSupabaseConfigured } from '../lib/env'

const EYEBROW: Record<string, string> = {
  'Why Sci-Q exists': 'THE PROBLEM',
  'Everything a chapter needs': 'FEATURES',
  'See the quest map': 'THE TRAIL',
  'Five ways to answer': 'QUEST TYPES',
  'Make it yours': 'REWARDS',
  'For Quest Masters': 'FOR TEACHERS',
  Questions: 'FAQ',
}

const FEATURES: [GlyphName, string, string][] = [
  ['star', 'Quests and a map', 'Each chapter is a trail of 10 quests. You always see what is done, what is next, and what is locked.'],
  ['heart', 'Hearts and attempts', 'Three hearts per quest and a limited number of attempts keep every answer meaningful.'],
  ['bolt', 'Power-Ups', 'Answer two in a row correctly, then choose one of three Power-Ups to use when you need it.'],
  ['check', 'EXP and levels', 'Every chapter is worth 100 EXP. Regular quests give 75 and the Boss gives 25.'],
  ['shield', 'Avatar accessories', 'Level up to unlock caps, goggles and capes. They are cosmetic and never change your score.'],
  ['skull', 'Boss fights', 'The last quest of each chapter is a Boss, created automatically for you.'],
]

const TRAIL: [string, string][] = [
  ['done', 'Meet the Matter'],
  ['done', 'States of Matter'],
  ['now', 'Physical Properties'],
  ['lock', 'Chemical Properties'],
  ['boss', 'The Matter Master'],
]

const LOOKS: [string, Eq][] = [
  ['Red cap', { hat: 1, gl: 0, cape: 0 }],
  ['Lab goggles', { hat: 1, gl: 1, cape: 0 }],
  ['Gold cape', { hat: 1, gl: 1, cape: 1 }],
]

const RULES = [
  ['Prerequisites:', 'a quest stays locked until the one before it is cleared.'],
  ['Attempts:', 'each quest can only be tried a set number of times.'],
  ['Hearts:', 'three wrong answers end the attempt, so students review before retrying.'],
  ['Boss:', 'unlocks only after all ten regular quests are done.'],
]

const TEACHER_POINTS = [
  'Create quests with five activity types',
  'Set difficulty, attempts, time limits and feedback',
  'Choose an NPC sprite for each quest',
  'The chapter Boss is added for you',
]

const SAMPLE = [
  ['Maya K.', 10, 'ok', 'On track'],
  ['Noor S.', 6, 'ok', 'On track'],
  ['Ken T.', 4, 'bad', 'Needs support'],
] as const

const FAQS = [
  ['How do I join my class?', 'Create a student account and enter the chapter enrollment code from your Quest Master.'],
  ['What happens if I run out of hearts?', 'The attempt ends. Review the lesson and try again while you still have attempts left. If none are left, your Quest Master can set a remedial quest.'],
  ['Do accessories change my score?', 'No. Accessories are cosmetic only and never affect your EXP or leaderboard standing.'],
  ['Does Sci-Q replace our school LMS?', 'No. It supplements the official LMS and does not connect to grades, attendance or enrollment records.'],
  ['What do I need to use it?', 'A stable internet connection and a recent version of Chrome, Firefox, Edge or Safari. It works on phones, tablets and computers.'],
]

function Heading({ title, lead }: { title: string; lead?: string }) {
  return (
    <>
      <span className="eyebrow">{EYEBROW[title]}</span>
      <h2>{title}</h2>
      {lead && <p className="lead">{lead}</p>}
    </>
  )
}

function useReveal() {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const root = ref.current
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    const nodes = root.querySelectorAll<HTMLElement>('.sec>h2,.sec>p.lead,.sec .card,.sec .node,.sec details,.cta')
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('in')
          observer.unobserve(entry.target)
        })
      },
      { threshold: 0.12 },
    )
    nodes.forEach((node, index) => {
      node.classList.add('rv')
      node.style.transitionDelay = `${(index % 3) * 70}ms`
      observer.observe(node)
    })
    return () => observer.disconnect()
  }, [])
  return ref
}

export function LandingPage() {
  const { fx, profile, logout } = useGame()
  const { session, loading } = useAuth()
  const mainRef = useReveal()
  const configured = isSupabaseConfigured()
  const authPending = configured && loading
  const authenticated = configured ? Boolean(session) : Boolean(profile.role) && isSchoolEmail(profile.email)
  const dashboardPath = homeFor(profile.role)
  const dashboardLink = <Link className="btn pri" to={dashboardPath}>Go to dashboard</Link>

  const guestActions = (
    <>
      <Link className="btn pri" to="/login?role=student&mode=signup">Start as a student</Link>
      <Link className="btn" to="/login?role=master">I'm a Quest Master</Link>
    </>
  )

  function jump(id: string) {
    fx('tap')
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }

  return (
    <>
      <header className="top">
        <div className="wrap">
          <Brand />
          <nav className="nv" aria-label="Page sections">
            {[
              ['why', 'Why Sci-Q'],
              ['feat', 'Features'],
              ['tea', 'For teachers'],
              ['faq', 'FAQ'],
            ].map(([id, label]) => (
              <button key={id} type="button" data-v={id} onClick={() => jump(id)}>
                {label}
              </button>
            ))}
          </nav>
          <span className="grow" />
          <ThemeControls />
          {authenticated ? (
            <>
              <button className="btn sm" type="button" onClick={() => void logout()}>Log out</button>
              <Link className="btn pri sm" to={dashboardPath}>Dashboard</Link>
            </>
          ) : !authPending && (
            <>
              <Link className="btn sm" to="/login">Log in</Link>
              <Link className="btn pri sm" to="/login?role=student&mode=signup">Sign up</Link>
            </>
          )}
        </div>
      </header>
      <main id="main" className="landing-main" ref={mainRef}>
        <div className="wrap">
          <section className="hero">
            <div>
              <h1>Learn Science by clearing quests.</h1>
              <p>Sci-Q turns Junior High Science lessons into a trail of quests. Answer questions, protect your hearts, unlock the next quest, and beat the Boss at the end of every chapter.</p>
              <div className="row">
                {authenticated ? dashboardLink : !authPending && guestActions}
              </div>
              <p className="muted" style={{ marginTop: '1rem', marginBottom: 0 }}>
                Made for Grades 7 to 10 at AUP High School Academy.
              </p>
            </div>
            <AdventureLog />
          </section>
        </div>
        <div className="wrap">
          <section className="sec" id="try">
            <div className="two" style={{ alignItems: 'center' }}>
              <BattleDemo dashboardPath={authenticated ? dashboardPath : undefined} authPending={authPending} />
            </div>
          </section>
        </div>
        <section className="band sec" id="why">
          <div className="wrap" style={{ maxWidth: 1040, margin: '0 auto', padding: '0 20px' }}>
            <div className="two" style={{ alignItems: 'center' }}>
              <div>
                <Heading title="Why Sci-Q exists" />
                <p className="muted">Many students find Science hard to stay interested in. Games can help, but most gamified tools give every student the same path, whether they have mastered a topic or not. Sci-Q lets students move forward only after they show they are ready.</p>
              </div>
              <div className="card gap">
                <div>
                  <div className="big">356 vs 485</div>
                  <div className="muted">Average science score of Filipino 15-year-olds compared with the OECD average in PISA 2022 (OECD, 2023).</div>
                </div>
                <div>
                  <div className="big">373</div>
                  <div className="muted">Philippine science score in PISA 2025, an improvement that is still below the OECD average of 482 (OECD, 2026).</div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <div className="wrap">
          <section className="sec" id="feat">
            <Heading title="Everything a chapter needs" lead="Six systems work together so progress feels like play and still reflects real understanding." />
            <div className="three">
              {FEATURES.map(([icon, title, text]) => (
                <div className="card" key={title}>
                  <span className="chip g" style={{ padding: '.4rem' }}>
                    <PixelIcon name={icon} size={20} />
                  </span>
                  <h3 style={{ fontSize: '1.15rem', margin: '.6rem 0 .3rem' }}>{title}</h3>
                  <p className="muted">{text}</p>
                </div>
              ))}
            </div>
          </section>
          <section className="sec">
            <Heading title="See the quest map" lead="Quests unlock in order. Finish one and the next opens." />
            <div className="two" style={{ alignItems: 'center' }}>
              <div className="trail">
                {TRAIL.map(([kind, title], index) => (
                  <div key={title} className={`node ${kind === 'boss' ? 'boss lock' : kind}`}>
                    <span className="dot">
                      {kind === 'done' ? <PixelIcon name="check" size={24} /> : kind === 'now' ? index + 1 : kind === 'boss' ? <PixelIcon name="skull" size={26} /> : <PixelIcon name="lock" size={22} />}
                    </span>
                    <span className="grow">
                      <b>{title}</b>
                      <div className="muted">{kind === 'done' ? 'Cleared' : kind === 'now' ? 'Ready to play' : 'Locked'}</div>
                    </span>
                  </div>
                ))}
              </div>
              <div className="card">
                <h3 style={{ fontSize: '1.2rem', marginBottom: '.6rem' }}>Progress that has rules</h3>
                <ul style={{ paddingLeft: '1.1rem' }}>
                  {RULES.map(([title, text]) => (
                    <li key={title} style={{ marginBottom: '.4rem' }}>
                      <b>{title}</b> {text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
          <section className="sec">
            <Heading title="Five ways to answer" lead="Students show what they know in more than one way, not only with multiple choice." />
            <div className="row">
              {['Multiple choice', 'True or false', 'Short answer', 'Image identification', 'Drawing activity'].map((label) => (
                <span key={label} className="chip g" style={{ fontSize: '.66rem', padding: '.55rem .7rem' }}>
                  {label}
                </span>
              ))}
            </div>
          </section>
          <section className="sec">
            <Heading title="Make it yours" lead="Level up to unlock accessories for your avatar." />
            <div className="three">
              {LOOKS.map(([title, eq], index) => (
                <div className="card" key={title} style={{ textAlign: 'center' }}>
                  <Avatar size={96} eq={eq} label={title} />
                  <h3 style={{ fontSize: '1.05rem', marginTop: '.4rem' }}>{title}</h3>
                  <div className="muted">Unlocks at Level {index + 1}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
        <section className="band sec" id="tea">
          <div className="wrap" style={{ maxWidth: 1040, margin: '0 auto', padding: '0 20px' }}>
            <div className="two" style={{ alignItems: 'center' }}>
              <div>
                <Heading title="For Quest Masters" lead="Teachers organize lessons into campaigns, chapters and quests, then watch progress in one place." />
                <ul style={{ paddingLeft: '1.1rem', marginBottom: '1rem' }}>
                  {TEACHER_POINTS.map((point) => (
                    <li key={point} style={{ marginBottom: '.4rem' }}>
                      {point}
                    </li>
                  ))}
                </ul>
                {authenticated ? dashboardLink : !authPending && (
                  <Link className="btn pri" to="/login?role=master&mode=signup">Create teacher account</Link>
                )}
              </div>
              <div className="card tw">
                <table style={{ minWidth: 340 }}>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Cleared</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SAMPLE.map(([name, cleared, tone, status]) => (
                      <tr key={name}>
                        <td>
                          <b>{name}</b>
                        </td>
                        <td style={{ minWidth: 110 }}>
                          <div className="bar b">
                            <i style={{ width: `${(cleared / 11) * 100}%` }} />
                          </div>
                        </td>
                        <td>
                          <span className={`chip ${tone}`}>{status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="muted" style={{ marginTop: '.6rem', fontSize: '.8rem' }}>
                  Sample data for illustration.
                </p>
              </div>
            </div>
          </div>
        </section>
        <div className="wrap">
          <section className="sec" id="faq">
            <Heading title="Questions" />
            {FAQS.map(([summary, text]) => (
              <details key={summary}>
                <summary>{summary}</summary>
                <p>{text}</p>
              </details>
            ))}
          </section>
          <section className="sec">
            <div className="gp gold">
              <div className="gp-in">
                <div className="cta gap">
                  <h2 style={{ fontSize: '1.8rem' }}>{authenticated ? 'Your dashboard is ready.' : 'Your first quest is ready.'}</h2>
                  <p className="muted" style={{ margin: '0 auto', maxWidth: '30rem' }}>
                    {authenticated ? 'Return to your dashboard to continue where you left off.' : 'Create a free account, join your chapter, and clear Quest 1 today.'}
                  </p>
                  <div className="row" style={{ justifyContent: 'center' }}>
                    {authenticated ? dashboardLink : !authPending && (
                      <>
                        <Link className="btn pri" to="/login?role=student&mode=signup">Start as a student</Link>
                        <Link className="btn" to="/login">Log in</Link>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
          <footer className="foot">
            <div className="two">
              <div>
                <Brand />
                <p className="muted" style={{ marginTop: '.5rem' }}>
                  A capstone project for the AUP High School Academy Science department in Silang, Cavite.
                </p>
              </div>
              <div className="muted">
                {authenticated ? <Link to={dashboardPath}>Dashboard</Link> : !authPending && (
                  <><Link to="/login">Log in</Link> · <Link to="/login?role=student&mode=signup">Student sign up</Link> · <Link to="/login?role=master&mode=signup">Teacher sign up</Link></>
                )}
                <p style={{ marginTop: '.5rem' }}>Sci-Q supplements the school's official LMS and does not replace it.</p>
              </div>
            </div>
          </footer>
        </div>
      </main>
    </>
  )
}
