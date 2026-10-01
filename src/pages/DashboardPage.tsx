import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/hooks/useAuth'

export function DashboardPage() {
  const { session, signOut } = useAuth()
  const name = session?.user.user_metadata.display_name ?? session?.user.email ?? 'Explorer'
  return <main className="dashboard"><header className="lms-header"><Link className="brand" to="/">Sci<span>-</span>Q</Link><button className="button dark" onClick={() => void signOut()}>Sign out</button></header><section className="dashboard-head"><p className="eyebrow">LEARNER DASHBOARD</p><h1>Welcome back, {name}</h1><p>Ready to continue your science journey?</p></section><section className="dashboard-grid"><article className="dashboard-card dark-card"><small>YOUR LEVEL</small><strong>07</strong><h2>Explorer</h2><div className="meter"><i /></div><p>2,040 / 3,000 XP to level 08</p></article><article className="dashboard-card"><p className="eyebrow">NEXT UP</p><h2>The Cell: Life's Tiny City</h2><p>Biology · 8 minutes · +120 XP</p><Link className="button primary" to="/dashboard">Start quest →</Link></article></section></main>
}
