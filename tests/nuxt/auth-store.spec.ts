import { beforeEach, describe, expect, it } from 'vitest'
import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '~/stores/auth'

const admin = {
  id: 1, name: 'Twins Admin', email: 'admin@twins.test', role: 'Admin', is_active: true,
  last_login_at: null, created_at: null, permissions: ['dashboard.view', 'users.manage'],
}

describe('auth store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('signs in and answers permission checks', async () => {
    registerEndpoint('/sanctum/csrf-cookie', () => '')
    registerEndpoint('/api/v1/auth/login', { method: 'POST', handler: () => admin })
    const auth = useAuthStore()

    await auth.login({ email: 'admin@twins.test', password: 'password', remember: true })

    expect(auth.isSignedIn).toBe(true)
    expect(auth.can('users.manage')).toBe(true)
    expect(auth.can('scoring.manage')).toBe(false)
  })

  it('treats 401 from /auth/me as signed out', async () => {
    registerEndpoint('/api/v1/auth/me', () => {
      throw createError({ statusCode: 401, statusMessage: 'Unauthenticated.' })
    })
    const auth = useAuthStore()

    expect(await auth.fetchUser()).toBeNull()
    expect(auth.checked).toBe(true)
    expect(auth.isSignedIn).toBe(false)
  })

  it('clears the user on sign-out even if the request fails', async () => {
    registerEndpoint('/api/v1/auth/logout', { method: 'POST', handler: () => {
      throw createError({ statusCode: 500 })
    } })
    const auth = useAuthStore()
    auth.user = { ...admin, role: 'Admin' }

    await auth.logout().catch(() => {})
    expect(auth.user).toBeNull()
  })
})
