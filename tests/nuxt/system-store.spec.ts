import { beforeEach, describe, expect, it } from 'vitest'
import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { useSystemStore } from '~/stores/system'

describe('system store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('loads a healthy report', async () => {
    registerEndpoint('/api/v1/health', () => ({ status: 'ok', version: '0.1.0', checks: { database: 'up', cache: 'up' }, time: '2026-11-28T10:00:00Z' }))
    const store = useSystemStore()
    await store.fetchHealth()
    expect(store.state).toBe('success')
    expect(store.health?.checks.database).toBe('up')
  })
})
