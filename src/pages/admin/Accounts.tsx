import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { isTestEmail } from '../../features/auth/emailPolicy'
import { gameRpc } from '../../features/game/backend'
import {
  createTestAccount,
  roles,
  useAdminQuery,
  useRefreshAdmin,
  type Account,
  type Page,
} from './adminApi'
import { Icon, Pager, QueryState } from './Controls'

const TEST_EMAIL_SUFFIX = '@sciq.test'

function CreateTestAccount({ created }: { created: () => void }) {
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [issued, setIssued] = useState('')
  function generate() {
    const bytes = crypto.getRandomValues(new Uint8Array(18))
    setPassword(btoa(String.fromCharCode(...bytes)) + 'aB3!')
    setVisible(true)
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const username = String(data.get('username')).trim().toLowerCase()
    const email = username + TEST_EMAIL_SUFFIX
    if (!isTestEmail(email))
      return setError(
        'Enter only the username (1–40 characters). Start with a letter or number. Dots, underscores and hyphens are allowed.',
      )
    setBusy(true)
    setError('')
    try {
      const address = await createTestAccount({
        name: String(data.get('name')).trim(),
        email,
        role: String(data.get('role')),
        password,
      })
      setIssued(address)
      setVisible(false)
      created()
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Unable to create account.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <details
      className="sa-create"
      onToggle={(e) => {
        if (!e.currentTarget.open && !busy) {
          setIssued('')
          setPassword('')
          setVisible(false)
          setError('')
        }
      }}
    >
      <summary>
        <Icon name="flask" /> Create test account
      </summary>
      {issued ? (
        <div className="sa-form">
          <p role="status">
            <strong>{issued}</strong> is ready. Sign in with this email and
            password on the regular login page. Save the password before closing
            this panel.
          </p>
          <div className="sa-actions">
            <input
              aria-label="Issued password"
              readOnly
              type={visible ? 'text' : 'password'}
              value={password}
              onFocus={(e) => e.target.select()}
            />
            <button onClick={() => setVisible(!visible)}>
              {visible ? 'Hide' : 'Show'} password
            </button>
            <button
              className="sa-primary"
              onClick={() => {
                setIssued('')
                setPassword('')
                setVisible(false)
              }}
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} autoComplete="off">
          <fieldset className="sa-form" disabled={busy}>
            <p>
              Enter a username. We add <strong>{TEST_EMAIL_SUFFIX}</strong>{' '}
              automatically. Testers can sign in immediately without an email
              inbox.
            </p>
            <div className="sa-fields">
              <label>
                Display name
                <input
                  required
                  name="name"
                  minLength={2}
                  maxLength={80}
                  placeholder="Alex Rivera"
                />
              </label>
              <div className="sa-test-email">
                <label htmlFor="test-username">Test email</label>
                <div className="sa-address">
                  <input
                    id="test-username"
                    required
                    name="username"
                    placeholder="alex"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-describedby="test-email-suffix"
                    onChange={(event) => {
                      const input = event.currentTarget
                      if (isTestEmail(input.value)) {
                        input.value = input.value
                          .trim()
                          .slice(0, -TEST_EMAIL_SUFFIX.length)
                      }
                    }}
                  />
                  <span id="test-email-suffix">{TEST_EMAIL_SUFFIX}</span>
                </div>
              </div>
              <label>
                Test role
                <select name="role">
                  <option value="student">Student</option>
                  <option value="quest_master">Quest Master</option>
                </select>
              </label>
            </div>
            <div className="sa-actions">
              <label>
                Test password
                <input
                  required
                  type={visible ? 'text' : 'password'}
                  minLength={12}
                  maxLength={72}
                  placeholder="At least 12 characters"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button type="button" onClick={generate}>
                Generate password
              </button>
              <button type="button" onClick={() => setVisible(!visible)}>
                {visible ? 'Hide' : 'Show'} password
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="sa-primary" type="submit">
              <Icon name="plus" />
              {busy ? 'Creating…' : 'Create account'}
            </button>
          </fieldset>
        </form>
      )}
    </details>
  )
}

export function Accounts() {
  const { session } = useAuth()
  const [params, setParams] = useSearchParams()
  const tests = params.get('tests') === '1'
  const [offset, setOffset] = useState(0)
  const [term, setTerm] = useState('')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const refresh = useRefreshAdmin()
  const query = useAdminQuery<Page<Account>>('admin_accounts', {
    p_search: search,
    p_tests: tests,
    p_offset: offset,
  })

  function created() {
    setOffset(0)
    setTerm('')
    setSearch('')
    setNotice('')
    setError('')
    void refresh('admin_accounts')
  }

  async function change(account: Account, role?: string) {
    const message = role
      ? 'Change ' +
        account.email +
        ' to ' +
        roles[role as Account['role']] +
        '?' +
        (role === 'super_admin'
          ? ' This grants full administrative access.'
          : '')
      : 'Permanently delete ' + account.email + ' and all its game progress?'
    if (busy || !window.confirm(message)) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (role)
        await gameRpc('admin_set_user_role', {
          p_user_id: account.id,
          p_role: role,
        })
      else {
        await gameRpc('admin_delete_test_account', { p_user_id: account.id })
        if (offset && query.data?.rows.length === 1) setOffset(offset - 20)
      }
      await refresh('admin_accounts')
      setNotice(account.email + (role ? ' role updated.' : ' deleted.'))
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Could not update account.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="sa-stack">
      <h2>Accounts</h2>
      <CreateTestAccount created={created} />
      <form
        className="sa-actions"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          setOffset(0)
          setSearch(term.trim())
        }}
      >
        <label>
          Search accounts
          <input
            type="search"
            placeholder="Name, email, or ID"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
        <button type="submit" className="sa-primary">
          <Icon name="search" />
          Search
        </button>
        <label className="sa-check">
          <input
            type="checkbox"
            checked={tests}
            onChange={(e) => {
              setOffset(0)
              setParams(e.target.checked ? { tests: '1' } : {}, {
                replace: true,
              })
            }}
          />
          Test accounts only
        </label>
      </form>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <QueryState query={query} />
      {query.data && !query.error && (
        <div>
          <h3>
            {query.data.total} {query.data.total === 1 ? 'account' : 'accounts'}
          </h3>
          {!query.data.rows.length && (
            <p className="sa-empty">No accounts match this filter.</p>
          )}
          <ul className="sa-list">
            {query.data.rows.map((account) => (
              <li key={account.id}>
                <div>
                  <strong>{account.name}</strong>{' '}
                  {account.test && (
                    <span className="sa-tag">
                      <Icon name="flask" /> Test
                    </span>
                  )}
                  <p>{account.email}</p>
                  <small>
                    ID <code>{account.id}</code>
                  </small>
                </div>
                <div className="sa-actions">
                  {account.id === session?.user.id ? (
                    <span>Super Admin · You</span>
                  ) : (
                    <select
                      aria-label={'Role for ' + account.email}
                      disabled={busy}
                      value={account.role}
                      onChange={(e) => void change(account, e.target.value)}
                    >
                      {Object.entries(roles)
                        .filter(
                          ([key]) => !account.test || key !== 'super_admin',
                        )
                        .map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                    </select>
                  )}
                  {account.test && (
                    <button
                      className="sa-delete"
                      disabled={busy}
                      onClick={() => void change(account)}
                    >
                      <Icon name="trash" /> Delete test
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <Pager offset={offset} total={query.data.total} change={setOffset} />
        </div>
      )}
    </section>
  )
}
