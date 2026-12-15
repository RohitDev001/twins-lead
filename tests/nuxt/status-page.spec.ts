import { describe, expect, it } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import IndexPage from '~/pages/settings/system.vue'

describe('System status page', () => {
  it('shows each component returned by the API', async () => {
    registerEndpoint('/api/v1/health', () => ({ status: 'ok', version: '0.1.0', checks: { database: 'up', cache: 'up' }, time: '2026-11-28T10:00:00Z' }))
    const w = await mountSuspended(IndexPage)
    await flushPromises()
    expect(w.text()).toContain('All systems operational')
    expect(w.text()).toContain('Database (MySQL)')
  })
})
