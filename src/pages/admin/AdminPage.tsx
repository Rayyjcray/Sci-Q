import { Activity, memo, useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { SkyLandscape } from '../../features/landing/Sky'
import books from './art/books.svg'
import keyArt from './art/key.svg'
import hat from './art/hat.svg'
import { useGame } from '../../features/game/useGame'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { useAdminQuery, useRefreshAdmin, type Page } from './adminApi'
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

function ActivityList({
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
  const refresh = useRefreshAdmin()
  async function refreshAudit() {
    if (offset) {
      await refresh('admin_activity')
      setOffset(0)
    } else await query.refetch()
  }
  return (
    <section className="sa-panel">
      <div className="sa-line">
        <h2>Audit</h2>
        <button disabled={query.isFetching} onClick={() => void refreshAudit()}>
          <Icon name="refresh" />
          Refresh audit
        </button>
      </div>
      <QueryState query={query} />
      {query.data && !query.error && (
        <>
          <ActivityList detailed rows={query.data.rows} />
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
            <ActivityList rows={data.recent} />
          </section>
        </>
      )}
    </>
  )
}

const sections = [
  ['overview', 'Overview', <Overview />],
  ['accounts', 'Accounts', <Accounts />],
  ['campaigns', 'Campaigns', <Campaigns />],
  ['audit', 'Audit', <Audit />],
] as const

function AdminTabs() {
  const { section = 'overview' } = useParams()
  const { search } = useLocation()
  const [visited, setVisited] = useState<Record<string, string>>({})
  if (!sections.some(([key]) => key === section))
    return <Navigate to="/admin" replace />

  // Remember the last URL for visited panels, including the accounts filter.
  // Activity keeps form and pagination state but suspends hidden query observers.
  const filter =
    section === 'accounts' && new URLSearchParams(search).get('tests') === '1'
      ? '?tests=1'
      : ''
  if (visited[section] !== filter) setVisited({ ...visited, [section]: filter })
  return (
    <div className="sa-paper">
      <nav aria-label="Superadmin">
        {sections.map(([key, label]) => (
          <Link
            key={key}
            aria-current={section === key ? 'page' : undefined}
            to={
              key === 'overview'
                ? '/admin'
                : '/admin/' + key + (visited[key] ?? '')
            }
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
      <main id="main">
        {sections.map(([key, , panel]) =>
          visited[key] !== undefined ? (
            <Activity key={key} mode={key === section ? 'visible' : 'hidden'}>
              <div className="sa-stack sa-tab">{panel}</div>
            </Activity>
          ) : null,
        )}
      </main>
    </div>
  )
}

export const AdminPage = memo(function AdminPage() {
  const { session } = useAuth()
  const { theme, toggleTheme, logout } = useGame()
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
        <AdminTabs key={session.user.id} />
      </div>
    </div>
  )
})
