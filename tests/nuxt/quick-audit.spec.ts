import { describe, expect, it } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import QuickAuditPage from '~/pages/audits/index.vue'

describe('Quick audit page', () => {
  it('lists earlier quick audits with health, issues and the business they were added as', async () => {
    registerEndpoint('/api/v1/audits/quick', () => ({
      data: [
        {
          uuid: 'j1', url: 'https://ifixscreens.com/', status: 'completed', attempts: 1, progress_pct: 100, current_step: 'Finished', error: null,
          queued_at: '2026-11-30T10:00:00Z', started_at: null, finished_at: '2026-11-30T10:02:00Z', requested_by: { id: 1, name: 'Twins Dev' },
          audit: { uuid: 'a1', is_quick: true, url: 'https://ifixscreens.com/', final_url: null, reachable: true, http_status: 200, health_score: 74, scores: {}, issues: { high: 2, medium: 3, low: 1 }, platforms: [], has_screenshot: true, audited_at: '2026-11-30T10:02:00Z' },
          business: null,
        },
        {
          uuid: 'j2', url: 'https://other.example/', status: 'completed', attempts: 1, progress_pct: 100, current_step: 'Finished', error: null,
          queued_at: '2026-11-30T09:00:00Z', started_at: null, finished_at: '2026-11-30T09:01:00Z',
          audit: { uuid: 'a2', is_quick: false, url: 'https://other.example/', final_url: null, reachable: false, http_status: null, health_score: 0, scores: {}, issues: { high: 1, medium: 0, low: 0 }, platforms: [], has_screenshot: false, audited_at: '2026-11-30T09:01:00Z' },
          business: { uuid: 'b2', name: 'Other Co' },
        },
      ],
    }))
    const w = await mountSuspended(QuickAuditPage)
    await flushPromises()
    const text = w.text()
    expect(text).toContain('ifixscreens.com')
    expect(text).toContain('74')
    expect(text).toContain('2 critical · 3 medium')
    expect(text).toContain('Down')
    expect(text).toContain('Added as Other Co')
    expect(w.find('a[href="/audits/a1"]').exists()).toBe(true)
  })
})
