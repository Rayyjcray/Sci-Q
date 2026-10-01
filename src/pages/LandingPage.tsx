import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/hooks/useAuth'
import { isSupabaseConfigured } from '../lib/env'

const quests = [
  ['Biology', 'The Cell: Life\'s Tiny City', '+120 XP'],
  ['Physics', 'Build a Simple Circuit', '+180 XP'],
  ['Earth Science', 'Why Do Volcanoes Erupt?', '+140 XP'],
]

export function LandingPage() {
  const { session } = useAuth()
  return (
    <main className="lms-page">
      <header className="lms-header"><Link className="brand" to="/">Sci<span>-</span>Q</Link><nav><a href="#quests">Quests</a><a href="#subjects">Subjects</a><a href="#challenge">Challenge</a></nav><Link className="button dark" to={session ? '/dashboard' : '/login'}>{session ? 'Open lab' : 'Start learning'}</Link></header>
      {!isSupabaseConfigured() && <div className="notice">Add Supabase environment variables to enable saved learner progress.</div>}
      <section className="hero"><div><p className="eyebrow">SCI-Q LEARNING LAB</p><h1>Science is a <em>quest.</em><br />Make it yours.</h1><p className="lede">Short missions, real understanding, and a little XP along the way. Build your streak and level up your science skills.</p><Link className="button primary" to={session ? '/dashboard' : '/login?mode=signup'}>{session ? 'Continue quest' : 'Create free account'} <span>→</span></Link></div><aside className="profile-card"><small>YOUR FIELD NOTES</small><div className="avatar">🧪</div><h2>Alex's lab</h2><strong>LEVEL 07 · EXPLORER</strong><div className="meter"><i /></div><div className="stat-row"><b>2,040<small>XP earned</small></b><b>07<small>day streak</small></b><b>86%<small>accuracy</small></b></div></aside></section>
      <section className="content-section" id="quests"><div className="section-title"><div><p className="eyebrow">KEEP EXPLORING</p><h2>Pick your next quest</h2></div><Link to="/login">View all →</Link></div><div className="quest-grid">{quests.map(([subject, title, xp], index) => <article className={`quest quest-${index}`} key={title}><div className="quest-art">0{index + 1}</div><p>{subject}</p><h3>{title}</h3><footer><span>◷ 10 min</span><strong>{xp}</strong></footer></article>)}</div></section>
      <section className="content-section" id="subjects"><p className="eyebrow">YOUR UNIVERSE</p><h2>Explore every subject</h2><div className="subject-grid">{['Biology', 'Chemistry', 'Physics', 'Earth Science'].map((subject, index) => <div className="subject" key={subject}><b>{subject}</b><span>{[72, 48, 31, 64][index]}% complete</span><i style={{ width: `${[72, 48, 31, 64][index]}%` }} /></div>)}</div></section>
      <section className="challenge" id="challenge"><div><p className="eyebrow">WEEKLY CHALLENGE</p><h2>Beat the <em>gravity gauntlet.</em></h2><p>Complete three physics quests and earn a limited-edition badge.</p><Link className="button light" to="/login?mode=signup">Join challenge →</Link></div><strong>+500<small>bonus XP</small></strong></section>
    </main>
  )
}
