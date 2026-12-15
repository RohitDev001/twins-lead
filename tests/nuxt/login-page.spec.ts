import { describe, expect, it, vi } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { setResponseStatus } from 'h3'
import LoginPage from '~/pages/login.vue'

describe('Login page', () => {
  it('shows the API validation message next to the email field', async () => {
    registerEndpoint('/sanctum/csrf-cookie', () => '')
    registerEndpoint('/api/v1/auth/login', { method: 'POST', handler: (event) => {
      // Same body shape Laravel returns for a 422.
      setResponseStatus(event, 422)
      return { message: 'These credentials do not match our records.', errors: { email: ['These credentials do not match our records.'] } }
    } })

    const w = await mountSuspended(LoginPage)
    await w.find('input[type="email"]').setValue('admin@twins.test')
    await w.find('input[type="password"]').setValue('wrong')
    await w.find('form').trigger('submit')
    await flushPromises()

    await vi.waitFor(() => expect(w.text()).toContain('These credentials do not match our records.'))
    expect(w.find('input[type="email"]').attributes('aria-invalid')).toBe('true')
  })

  it('links to the password reset page', async () => {
    const w = await mountSuspended(LoginPage)
    expect(w.html()).toContain('/forgot-password')
  })
})
