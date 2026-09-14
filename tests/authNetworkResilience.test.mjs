import assert from 'node:assert/strict'
import fs from 'node:fs'
import { isTransientAuthNetworkError, PROFILE_NETWORK_RETRY_DELAYS_MS } from '../src/utils/authNetworkResilience.js'

assert.equal(isTransientAuthNetworkError(new TypeError('Failed to fetch')), true)
assert.equal(isTransientAuthNetworkError(new Error('NetworkError when attempting to fetch resource.')), true)
assert.equal(isTransientAuthNetworkError({ status: 503, message: 'Service unavailable' }), true)
assert.equal(isTransientAuthNetworkError({ code: 'PGRST003', message: 'Pool timeout' }), true)
assert.equal(isTransientAuthNetworkError({ status: 403, code: '42501', message: 'permission denied' }), false)
assert.equal(isTransientAuthNetworkError({ status: 401, code: 'PGRST301', message: 'invalid JWT' }), false)
assert.deepEqual(PROFILE_NETWORK_RETRY_DELAYS_MS, [300, 900])

const authContext = fs.readFileSync(new URL('../src/contexts/AuthContext.jsx', import.meta.url), 'utf8')

assert.match(authContext, /fetchProfileWithNetworkRetry/)
assert.match(authContext, /isTransientAuthNetworkError/)
assert.match(authContext, /cachedProfile && isTransientAuthNetworkError\(error\)/)
assert.match(authContext, /mantendo o último perfil validado/i)
assert.match(authContext, /PROFILE_NETWORK_RETRY_DELAYS_MS/)
assert.doesNotMatch(authContext, /mode:\s*['"]no-cors['"]/)

console.log('authNetworkResilience tests passed')
