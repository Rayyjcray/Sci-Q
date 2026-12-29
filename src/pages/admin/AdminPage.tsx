import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { SkyLandscape } from '../../features/landing/Sky'
import books from './art/books.svg'
import keyArt from './art/key.svg'
import hat from './art/hat.svg'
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

function activityIcon(action: string) {
  if (action === 'Test account created') return 'flask'
  if (action === 'Test account deleted') return 'trash'
  if (action.startsWith('Role changed')) return 'shield'
  return 'campaigns'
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
    <ul className="sa-list sa-activity">
      {rows.map((item) => (
        <li key={item.id}>
          <span className="sa-event" data-icon={activityIcon(item.action)}>
            <Icon name={activityIcon(item.action)} />
          </span>
          <div className="sa-event-info">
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
        <Link className="sa-button sa-primary" to="/admin/accounts">
          Manage accounts <Icon name="arrow" />
        </Link>
      </div>
      <QueryState query={query} />
      {data && !query.error && (
        <>
          <div className="sa-stats">
            <section>
              <img src={keyArt} alt="" />
              <div>
                <h3>Accounts</h3>
                <strong>{data.accounts}</strong>
                <Link to="/admin/accounts?tests=1">
                  {data.tests} test {data.tests === 1 ? 'account' : 'accounts'}
                  <Icon name="arrow" />
                </Link>
              </div>
            </section>
            <section>
              <img src={books} alt="" />
              <div>
                <h3>Students</h3>
                <strong>{data.students}</strong>
                <p>School accounts</p>
              </div>
            </section>
            <section>
              <img src={hat} alt="" />
              <div>
                <h3>Quest Masters</h3>
                <strong>{data.teachers}</strong>
                <p>School accounts</p>
              </div>
            </section>
          </div>
          <div className="sa-totals">
            <span>
              <Icon name="shield" />
              {data.admins} Super Admin{data.admins === 1 ? '' : 's'}
            </span>
            <Link to="/admin/campaigns">
              <span>
                <Icon name="campaigns" />
                {data.campaigns} campaign{data.campaigns === 1 ? '' : 's'}
              </span>
              <span>
                <Icon name="book" />
                {data.chapters} chapter{data.chapters === 1 ? '' : 's'}
              </span>
              <span>
                <Icon name="flag" />
                {data.quests} quest{data.quests === 1 ? '' : 's'}
              </span>
            </Link>
          </div>
          <section>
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
      <SkyLandscape />
      <div className="sa-wrap">
        <header className="sa-header">
          <Link className="sa-brand" to="/" aria-label="Sci-Q home">
            <img
              src="/landing/crest.webp"
              alt="Sci-Q"
              width="820"
              height="547"
            />
          </Link>
          <div className="sa-identity">
            <h1>Super Admin</h1>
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
        <div className="sa-paper">
          <nav aria-label="Superadmin">
            {sections.map(([key, label]) => (
              <Link
                key={key}
                aria-current={section === key ? 'page' : undefined}
                to={key === 'overview' ? '/admin' : '/admin/' + key}
              >
                <Icon name={key} />
                {label}
              </Link>
            ))}
            <Link to="/class">
              <Icon name="teacher" />
              Teaching tools <Icon name="outward" />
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
