import { describe, expect, it } from 'vitest'
import { readXsrfToken, toApiError } from '~/composables/useApi'

describe('readXsrfToken', () => {
  it('reads and decodes the XSRF-TOKEN cookie', () => {
    expect(readXsrfToken('a=1; XSRF-TOKEN=abc%3D%3D; b=2')).toBe('abc==')
  })

  it('returns null when the cookie is missing', () => {
    expect(readXsrfToken('a=1; b=2')).toBeNull()
  })
})

describe('toApiError', () => {
  it('maps network failures to status 0 with a friendly message', () => {
    const err = toApiError(new TypeError('fetch failed'))
    expect(err.status).toBe(0)
    expect(err.message).toMatch(/Cannot reach the server/)
  })

  it('keeps Laravel validation errors', () => {
    const err = toApiError({ status: 422, data: { message: 'The email field is required.', errors: { email: ['The email field is required.'] } } })
    expect(err.isValidation).toBe(true)
    expect(err.errors.email).toEqual(['The email field is required.'])
  })

  it('uses a fallback message for 401 and 403', () => {
    expect(toApiError({ status: 401 }).message).toMatch(/session has expired/)
    expect(toApiError({ status: 403 }).isForbidden).toBe(true)
  })

  it('keeps the response body as payload', () => {
    const body = { status: 'degraded', checks: { database: 'down' } }
    expect(toApiError({ status: 503, data: body }).payload).toEqual(body)
  })
})
