const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
export const cloud = Boolean(base)
export const serverEnabled =
  cloud ||
  (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) &&
    !import.meta.env.VITE_DOWNLOAD_PAGE)
const region = import.meta.env.VITE_COGNITO_REGION
const ClientId = import.meta.env.VITE_COGNITO_CLIENT_ID
let access = ''
export function clearAccess() {
  access = ''
}
async function cognito(action, params) {
  if (!region || !ClientId || !/^https:\/\//.test(base))
    throw Error('Check the Cognito region, app client and HTTPS API URL.')
  const r = await fetch('https://cognito-idp.' + region + '.amazonaws.com/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': 'AWSCognitoIdentityProviderService.' + action,
    },
    body: JSON.stringify({ ClientId, ...params }),
    signal: AbortSignal.timeout(15000),
  })
  const data = await r.json()
  if (!r.ok) throw Error(data.message || 'Cognito could not complete the request.')
  return data
}
export async function signUpCloud(form) {
  if (form.password !== form.confirm) throw Error('Passwords must match.')
  await cognito('SignUp', {
    Username: form.email.trim(),
    Password: form.password,
    UserAttributes: [
      { Name: 'email', Value: form.email.trim() },
      { Name: 'name', Value: form.name.trim() },
    ],
  })
}
export async function confirmCloud(form, code) {
  await cognito('ConfirmSignUp', { Username: form.email.trim(), ConfirmationCode: code.trim() })
}
export async function loginCloud(form, role) {
  const data = await cognito('InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    AuthParameters: { USERNAME: form.email.trim(), PASSWORD: form.password },
  })
  const token = data.AuthenticationResult?.AccessToken
  if (!token) throw Error('Complete account verification before signing in.')
  const payload = JSON.parse(atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')))
  if (role === 'admin' && !payload['cognito:groups']?.includes('Admin'))
    throw Error('This user has no admin role.')
  access = token
  return { id: payload.sub, name: form.email.split('@')[0] }
}
export async function backend(path, method = 'GET', body) {
  const key = cloud ? access : deviceKey()
  if (!key) throw Error('Sign in again to access monitoring.')
  const response = await fetch((base || '/api/v1') + path, {
    method,
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(27000),
  })
  if (response.status === 401) throw Error('Session expired. Sign out and sign in again.')
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw Error('Start the full project with npm run full to enable server monitoring.')
  const result = await response.json()
  if (!response.ok) throw Error(result.error || result.message || 'Monitor request failed.')
  return result
}
let localId = ''
export function localProfile(id) {
  localId = id || 'demo'
}
function deviceKey() {
  const name = 'rb-local-watch-' + localId
  if (!localStorage.getItem(name)) localStorage.setItem(name, crypto.randomUUID())
  return localStorage.getItem(name)
}

// Scope browser-only activity to the signed-in passenger, without storing access tokens.
export function journeyHistoryKey(trip) {
  return JSON.stringify(['rb-history-v1', base, localId, trip.date, trip.incoming,
    trip.origin, trip.from, trip.to, trip.walkMinutes])
}
