import { useState } from 'react'
import { Link, NavLink, Navigate, useParams } from 'react-router-dom'
import { useGame } from '../../features/game/useGame'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { useAdminQuery, type Page } from './adminApi'
import { Accounts } from './Accounts'
import { Campaigns } from './Campaigns'
import { Icon, Pager, QueryState } from './Controls'
import './admin.css'

type Event = {
  id: number
  at: string
  actor: string
  action: string
  reference: string
  name: string
}
type OverviewData = {
  accounts: number
  tests: number
  students: number
  teachers: number
  admins: number
  campaigns: number
  chapters: number
  quests: number
  recent: Event[]
}

function Activity({
  rows,
  detailed = false,
}: {
  rows: Event[]
  detailed?: boolean
}) {
  if (!rows.length) return <p className="sa-empty">No admin activity yet.</p>
  return (
    <ul className="sa-list">
      {rows.map((item) => (
        <li key={item.id}>
          <div>
            <strong>{item.name}</strong>
            <p>{item.action}</p>
            {detailed && (
              <small>
                Reference <code>{item.reference}</code>
              </small>
            )}
          </div>
          <div className="sa-when">
            <time dateTime={item.at}>
              {new Date(item.at).toLocaleString(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </time>
            {detailed && <p>{item.actor}</p>}
          </div>
        </li>
      ))}
    </ul>
  )
}

function Audit() {
  const [offset, setOffset] = useState(0)
  const query = useAdminQuery<Page<Event>>('admin_activity', {
    p_offset: offset,
  })
  return (
    <section className="sa-panel">
      <div className="sa-line">
        <h2>Audit</h2>
        <button
          disabled={query.isFetching}
          onClick={() => (offset ? setOffset(0) : void query.refetch())}
        >
          <Icon name="refresh" />
          Refresh audit
        </button>
      </div>
      <QueryState query={query} />
      {query.data && !query.error && (
        <>
          <Activity detailed rows={query.data.rows} />
          <Pager offset={offset} total={query.data.total} change={setOffset} />
        </>
      )}
    </section>
  )
}

function Overview() {
  const query = useAdminQuery<OverviewData>('admin_overview')
  const data = query.data
  return (
    <>
      <div className="sa-line">
        <h2>Overview</h2>
        <Link className="sa-link" to="/admin/accounts">
          Manage accounts <Icon name="arrow" />
        </Link>
      </div>
      <QueryState query={query} />
      {data && !query.error && (
        <>
          <div className="sa-stats">
            <section className="sa-panel">
              <h3>
                <Icon name="accounts" />
                Accounts
              </h3>
              <strong>{data.accounts}</strong>
              <Link to="/admin/accounts?tests=1">
                {data.tests} test {data.tests === 1 ? 'account' : 'accounts'}{' '}
                <Icon name="arrow" />
              </Link>
            </section>
            <section className="sa-panel">
              <h3>
                <Icon name="student" />
                Students
              </h3>
              <strong>{data.students}</strong>
              <p>School accounts</p>
            </section>
            <section className="sa-panel">
              <h3>
                <Icon name="teacher" />
                Quest Masters
              </h3>
              <strong>{data.teachers}</strong>
              <p>School accounts</p>
            </section>
          </div>
          <div className="sa-panel sa-totals">
            <span>
              <Icon name="shield" />
              {data.admins} Super Admin{data.admins === 1 ? '' : 's'}
            </span>
            <Link to="/admin/campaigns">
              {data.campaigns} campaigns · {data.chapters} chapters ·{' '}
              {data.quests} quests <Icon name="arrow" />
            </Link>
          </div>
          <section className="sa-panel">
            <div className="sa-line">
              <h3>Recent admin activity</h3>
              <Link className="sa-link" to="/admin/audit">
                View audit <Icon name="arrow" />
              </Link>
            </div>
            <Activity rows={data.recent} />
          </section>
        </>
      )}
    </>
  )
}

const sections = [
  ['overview', 'Overview', Overview],
  ['accounts', 'Accounts', Accounts],
  ['campaigns', 'Campaigns', Campaigns],
  ['audit', 'Audit', Audit],
] as const

export function AdminPage() {
  const { session } = useAuth()
  const { theme, toggleTheme, logout } = useGame()
  const { section = 'overview' } = useParams()
  const Panel = sections.find(([key]) => key === section)?.[2]
  if (!Panel) return <Navigate to="/admin" replace />
  if (!session) return <Navigate to="/login" replace />
  return (
    <div className="sa">
      <div className="sa-wrap">
        <header className="sa-header">
          <div>
            <Link className="sa-brand" to="/">
              <img src="/landing/crest.webp" alt="" />
              Sci-Q
            </Link>
            <h1>Superadmin dashboard</h1>
            <p>{session.user.email}</p>
          </div>
          <div className="sa-actions">
            <div className="sa-theme" role="group" aria-label="Appearance">
              {(['light', 'dark'] as const).map((value) => (
                <button
                  key={value}
                  aria-label={value === 'light' ? 'Light mode' : 'Dark mode'}
                  aria-pressed={theme === value}
                  onClick={() => {
                    if (theme !== value) toggleTheme()
                  }}
                >
                  <Icon name={value === 'light' ? 'sun' : 'moon'} />
                </button>
              ))}
            </div>
            <button onClick={() => void logout()}>
              <Icon name="logout" />
              Log out
            </button>
          </div>
        </header>
        <div className="sa-layout">
          <nav aria-label="Superadmin">
            {sections.map(([key, label]) => (
              <NavLink
                key={key}
                end
                to={key === 'overview' ? '/admin' : '/admin/' + key}
              >
                <Icon name={key} />
                {label}
              </NavLink>
            ))}
            <Link to="/class">
              <Icon name="teacher" />
              Teaching tools
            </Link>
          </nav>
          <main id="main" key={session.user.id}>
            <Panel />
          </main>
        </div>
      </div>
    </div>
  )
}
