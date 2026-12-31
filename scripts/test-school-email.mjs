import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { homeFor } from '../src/features/game/content.ts'
import * as lobbyRoutes from '../src/features/game/lobbyRoutes.ts'
import * as emailPolicy from '../src/features/auth/emailPolicy.ts'
import { emailError, isSchoolEmail, requireSchoolEmail, SCHOOL_EMAIL_REQUIRED } from '../src/features/auth/emailPolicy.ts'

test('accepts school accounts with case and surrounding whitespace normalized', () => {
  for (const email of ['student@aup.edu.ph', 'teacher.name+class@aup.edu.ph', ' Teacher@AUP.EDU.PH ']) {
    assert.equal(isSchoolEmail(email), true, email)
    assert.equal(emailError(email), '')
  }
  assert.equal(requireSchoolEmail(' Teacher@AUP.EDU.PH '), 'teacher@aup.edu.ph')
})

test('public sign-in errors omit internal account details', () => {
  for (const message of [
    'Use your AUP school email or a test account issued by a Super Admin.',
    'Only AUP school accounts and issued test accounts can sign in.',
    'Cannot verify player@SCIQ.TEST',
  ]) {
    assert.equal(emailPolicy.publicAuthMessage(message), emailPolicy.TEST_ACCOUNT_UNVERIFIED)
  }
  assert.equal(emailPolicy.publicAuthMessage('Invalid login credentials'), 'Invalid login credentials')
})

// Execute the real auth modules with an isolated SDK; tests never contact Supabase.
function loadModule(filename, dependencies, globals = {}) {
  const source = readFileSync(new URL(filename, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  })
  const exports = {}
  runInNewContext(outputText, {
    exports,
    require: name => {
      if (!(name in dependencies)) throw new Error(`Unexpected dependency: ${name}`)
      return dependencies[name]
    },
    ...globals,
  })
  return exports
}

function loadDestinations(sessionStorage) {
  return loadModule('../src/features/auth/loginDestination.ts', {
    '../game/content': { homeFor },
    '../game/lobbyRoutes': lobbyRoutes,
  }, { URLSearchParams, sessionStorage })
}

test('login resumes only permitted destinations and dashboard filters', () => {
  const { loginDestination } = loadDestinations()
  for (const path of ['/class', '/class/chapters', '/class/new']) {
    const chapterLink = path + '?chapter=chapter-2'
    assert.equal(loginDestination('master', chapterLink + '&other=1'), chapterLink)
    assert.equal(loginDestination('super_admin', chapterLink), chapterLink)
    assert.equal(loginDestination('student', chapterLink), '/dashboard')
  }
  assert.equal(loginDestination('master', '/class/new?chapter=bad%26value'), '/class/new')
  assert.equal(loginDestination('master', '/admin/accounts?tests=1'), '/class')
  assert.equal(loginDestination('student', '/admin/audit'), '/dashboard')
  assert.equal(loginDestination('super_admin', '/admin/accounts?tests=1&other=1'), '/admin/accounts?tests=1')
  assert.equal(loginDestination('super_admin', '/admin/audit?tests=1'), '/admin/audit')
  assert.equal(loginDestination('student', '/inventory?tests=1'), '/inventory')
  for (const path of [null, '//example.org', 'https://example.org', '/login', '/admin/unknown']) {
    assert.equal(loginDestination('super_admin', path), '/admin')
  }
})

test('password services reject personal accounts before any SDK request', async () => {
  const requests = []
  const auth = {
    signInWithPassword: input => { requests.push(input); return Promise.resolve({ error: null }) },
    signUp: input => { requests.push(input); return Promise.resolve({ error: null }) },
    signInWithOAuth: input => { requests.push(input); return Promise.resolve({ error: null }) },
  }
  const service = loadModule('../src/features/auth/services/auth.service.ts', {
    '../../../lib/supabase': { supabase: { auth } },
    '../emailPolicy': emailPolicy,
  }, { window: { location: { origin: 'https://sciq.example' } } })
  assert.throws(() => service.signInWithPassword('personal@gmail.com', 'secret'), /Only AUP school accounts/)
  assert.throws(() => service.signUpWithPassword({ displayName: 'Test', email: 'personal@gmail.com', password: 'secret' }), /Only AUP school accounts/)
  assert.throws(() => service.signUpWithPassword({ displayName: 'Test', email: 'qa@sciq.test', password: 'secret' }), /Only AUP school accounts/)
  assert.equal(requests.length, 0)
  await service.signInWithPassword(' Student@AUP.EDU.PH ', 'secret')
  await service.signUpWithPassword({ displayName: 'Test', email: ' Teacher@AUP.EDU.PH ', password: 'secret' })
  assert.equal(requests[0].email, 'student@aup.edu.ph')
  assert.equal(requests[1].email, 'teacher@aup.edu.ph')
  await service.signInWithGoogle()
  assert.equal(requests[2].options.queryParams.hd, 'aup.edu.ph')
  assert.equal(requests[2].options.queryParams.prompt, 'select_account')
  await service.signInWithPassword(' QA@SCIQ.TEST ', 'secret')
  assert.equal(requests[3].email, 'qa@sciq.test')
})

test('rejects a restored personal session and keeps its error visible after sign-out', async () => {
  const states = []
  const effects = []
  const timers = []
  let listener
  let signedOut = 0
  const claims = { sub: 'tester', email: 'qa@sciq.test', app_metadata: { sciq_test: true } }
  const auth = {
    getClaims: async token => {
      if (token === 'invalid') throw new Error('Token verification failed')
      return { data: { claims } }
    },
    getSession: async () => ({ data: { session: { user: { email: 'personal@gmail.com' } } } }),
    onAuthStateChange: callback => { listener = callback; return { data: { subscription: { unsubscribe() {} } } } },
    signOut: async () => { signedOut++; return { error: null } },
  }
  const { AuthProvider } = loadModule('../src/features/auth/hooks/AuthProvider.tsx', {
    react: {
      useState: initial => {
        const index = states.push(initial) - 1
        return [initial, value => { states[index] = value }]
      },
      useEffect: effect => effects.push(effect),
      useMemo: factory => factory(),
    },
    'react/jsx-runtime': { jsx: () => null },
    './AuthContext': { AuthContext: { Provider: null } },
    '../../../lib/supabase': { supabase: { auth } },
    '../emailPolicy': emailPolicy,
  }, { window: { setTimeout: callback => timers.push(callback) } })
  AuthProvider({ children: null })
  const cleanup = effects[0]()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(states[0], null)
  assert.equal(states[1], false)
  assert.equal(states[2], SCHOOL_EMAIL_REQUIRED)
  assert.equal(signedOut, 0, 'sign-out must be deferred outside the auth callback')
  timers[0]()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(signedOut, 1)
  listener('SIGNED_OUT', null)
  assert.equal(states[2], SCHOOL_EMAIL_REQUIRED)
  listener('SIGNED_IN', { user: { email: 'qa@sciq.test', user_metadata: { sciq_test: true } } })
  assert.equal(states[0], null)
  const testSession = { user: { email: 'qa@sciq.test', app_metadata: { sciq_test: true } } }
  listener('SIGNED_IN', testSession)
  assert.equal(states[0], testSession)
  const partial = { access_token: 'valid', user: { id: 'tester', email: 'qa@sciq.test' } }
  listener('SIGNED_IN', partial)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(states[0], partial)
  for (const invalid of [
    { ...partial, user: { id: 'other', email: 'qa@sciq.test' } },
    { ...partial, user: { id: 'tester', email: 'other@sciq.test' } },
    { ...partial, access_token: 'invalid' },
  ]) {
    listener('SIGNED_IN', invalid)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(states[0], null)
    assert.equal(states[2], emailPolicy.TEST_ACCOUNT_UNVERIFIED)
  }
  listener('TOKEN_REFRESHED', partial)
  const schoolSession = { user: { email: 'student@aup.edu.ph' } }
  listener('SIGNED_IN', schoolSession)
  for (const timer of timers.slice(1)) timer()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(signedOut, 1, 'A stale rejection cannot sign out the next account')
  assert.equal(states[0], schoolSession)
  assert.equal(states[2], null)
  cleanup()
})

for (const email of ['personal@gmail.com', 'student@aup.edu.ph']) {
  test(`Google callback checks ${email} and exchanges its code only once`, async () => {
    const effects = []
    const redirects = []
    const storage = new Map([['sciq-enrollment', 'SCI-7A'], ['sciq-next', '/quests']])
    const sessionStorage = { getItem: key => storage.get(key), removeItem: key => storage.delete(key) }
    const user = { id: 'test-user', email }
    const dashboard = { role: 'student', chapterId: 'chapter-1' }
    const calls = { exchange: 0, signOut: 0, update: [], enrollment: [], dashboard: 0, canceled: [], cached: [] }
    const auth = {
      exchangeCodeForSession: async () => {
        calls.exchange++
        return { data: { session: { user }, user }, error: null }
      },
      signOut: async () => { calls.signOut++; return { error: null } },
      updateUser: async ({ data }) => {
        calls.update.push(data.enrollment_code)
        return { error: null }
      },
    }
    const queryClient = {
      cancelQueries: async ({ queryKey }) => { calls.canceled.push(Array.from(queryKey)) },
      setQueryData: (queryKey, data) => { calls.cached.push([Array.from(queryKey), data]) },
    }
    const { AuthCallbackPage } = loadModule('../src/pages/AuthCallbackPage.tsx', {
      react: { useEffect: effect => effects.push(effect), useRef: () => ({ current: null }) },
      'react/jsx-runtime': { jsx: () => null },
      'react-router-dom': { useNavigate: () => url => redirects.push(url), useSearchParams: () => [new URLSearchParams('code=test-code')] },
      '@tanstack/react-query': { useQueryClient: () => queryClient },
      '../features/auth/loginDestination': loadDestinations(sessionStorage),
      '../features/game/backend': {
        fetchDashboard: async () => {
          calls.dashboard++
          return { role: 'student', chapterId: null }
        },
        gameRpc: async (name, { p_code }) => {
          calls.enrollment.push([name, p_code])
          return dashboard
        },
      },
      '../lib/supabase': { supabase: { auth } },
      '../features/auth/emailPolicy': emailPolicy,
    }, {
      URLSearchParams,
      window: { location: { hash: '' } },
      sessionStorage,
    })
    AuthCallbackPage()
    const cleanup = effects[0]()
    cleanup()
    const finalCleanup = effects[0]()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(calls.exchange, 1)
    assert.equal(storage.size, 0)
    if (isSchoolEmail(email)) {
      assert.equal(calls.signOut, 0)
      assert.equal(calls.dashboard, 1)
      assert.deepEqual(calls.enrollment, [['game_join_chapter', 'SCI-7A']])
      assert.deepEqual(calls.update, [null])
      assert.deepEqual(calls.canceled, [['game', user.id]])
      assert.deepEqual(calls.cached, [[['game', user.id], dashboard]])
      assert.deepEqual(redirects, ['/quests'])
    } else {
      assert.equal(calls.signOut, 1)
      assert.equal(calls.dashboard, 0)
      assert.deepEqual(calls.enrollment, [])
      assert.deepEqual(calls.update, [])
      assert.deepEqual(calls.canceled, [])
      assert.deepEqual(calls.cached, [])
      assert.equal(redirects.length, 1)
      assert.match(decodeURIComponent(redirects[0]), /Only AUP school accounts/)
    }
    finalCleanup()
  })
}

test('rejects personal emails, subdomains, lookalikes, malformed and missing addresses', () => {
  for (const email of [
    'student@gmail.com', 'teacher@yahoo.com', 'student@sub.aup.edu.ph',
    'student@aup.edu.ph.evil.com', 'student@evilaup.edu.ph', 'student@aup.edu.ph@gmail.com',
    'student@gmail.com@aup.edu.ph', '@aup.edu.ph', 'student @aup.edu.ph',
    'student@aup.edu.ph\nextra', '', null, undefined,
  ]) {
    assert.equal(isSchoolEmail(email), false, String(email))
  }
  assert.equal(emailError('student@gmail.com'), SCHOOL_EMAIL_REQUIRED)
  assert.throws(() => requireSchoolEmail('student@gmail.com'), { message: SCHOOL_EMAIL_REQUIRED })
  assert.match(emailError(''), /valid school email/)
})
