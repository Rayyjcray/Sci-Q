const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i

function fail(status: number, error: string) {
  return Response.json({ error }, { status, headers })
}

export async function handleCreateTestAccount(
  request: Request,
  {
    url,
    anonKey,
    serviceKey,
  }: { url: string; anonKey: string; serviceKey: string },
  send = fetch,
) {
  if (request.method === 'OPTIONS') return new Response(null, { headers })
  if (request.method !== 'POST') return fail(405, 'Use POST.')
  const authorization = request.headers.get('Authorization')
  if (!authorization?.match(/^Bearer \S+$/i)) return fail(401, 'Sign in first.')
  if (!url || !anonKey || !serviceKey)
    return fail(503, 'Test account setup is incomplete.')

  try {
    // Let PostgREST validate the caller's JWT and check the live database role.
    // The service key is never used to authorize the caller.
    const check = await send(url + '/rest/v1/rpc/admin_actor', {
      method: 'POST',
      headers: {
        apikey: anonKey,
        authorization,
        'Content-Type': 'application/json',
      },
      body: '{}',
    })
    if (!check.ok)
      return fail(
        check.status === 401 ? 401 : 403,
        'Super Admin access required.',
      )
    const actor = await check.json()
    if (typeof actor !== 'string' || !uuid.test(actor))
      return fail(403, 'Super Admin access required.')

    const input = await request.json().catch(() => null)
    const name = typeof input?.name === 'string' ? input.name.trim() : ''
    const email =
      typeof input?.email === 'string' ? input.email.trim().toLowerCase() : ''
    const { role, password } = input ?? {}
    if (name.length < 2 || name.length > 80)
      return fail(400, 'Enter a display name with 2–80 characters.')
    if (!/^[a-z0-9][a-z0-9._-]{0,39}@sciq\.test$/.test(email))
      return fail(400, 'Use a reserved @sciq.test address.')
    if (!['student', 'quest_master'].includes(role))
      return fail(400, 'Choose Student or Quest Master.')
    if (
      typeof password !== 'string' ||
      password.trim().length < 12 ||
      new TextEncoder().encode(password).length > 72
    )
      return fail(
        400,
        'Use a password of at least 12 characters and at most 72 bytes.',
      )

    // GoTrue creates the identity and the registry trigger provisions its profile
    // and audit record in the same transaction. Never return Auth metadata.
    const result = await send(url + '/auth/v1/admin/users', {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        authorization: 'Bearer ' + serviceKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: { display_name: name },
        app_metadata: { sciq_test: true, sciq_creator: actor, sciq_role: role },
      }),
    })
    if (!result.ok) {
      const code = (await result.json().catch(() => null))?.code
      if (
        code === 'email_exists' ||
        code === 'user_already_exists' ||
        result.status === 409
      )
        return fail(409, 'That test email is already in use.')
      if (result.status === 422)
        return fail(
          422,
          'Check the email and password. Use a unique email and a strong password.',
        )
      return fail(
        502,
        'Could not create the account. Check the Supabase setup.',
      )
    }
    const user = await result.json()
    if (
      !uuid.test(user.id) ||
      user.email !== email ||
      user.app_metadata?.sciq_test !== true
    )
      return fail(502, 'Check the account list before retrying.')
    return Response.json({ id: user.id, email }, { status: 201, headers })
  } catch {
    return fail(
      502,
      'Could not reach Supabase. Check the account list before retrying.',
    )
  }
}
