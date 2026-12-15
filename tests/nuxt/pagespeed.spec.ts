import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PageSpeedPanel from '~/components/domain/PageSpeedPanel.vue'
import type { PageSpeedResult } from '~/types/api'

const psi: PageSpeedResult = {
  strategy: 'mobile',
  scores: { performance: 80, accessibility: 100, best_practices: 100, seo: 92 },
  metrics: { fcp_ms: 2702, lcp_ms: 3152, tbt_ms: 0, cls: 0.07, si_ms: 7401 },
  opportunities: [
    { id: 'render-blocking', title: 'Eliminate render-blocking resources', description: '', display: 'Est savings of 280 ms', savings_ms: 280, savings_kb: 0, category: 'performance' },
    { id: 'label', title: 'Form elements do not have associated labels', description: '', display: '', savings_ms: 0, savings_kb: 0, category: 'accessibility' },
  ],
  field: {
    source: 'origin', overall: 'SLOW', assessment: 'failed',
    metrics: { lcp_ms: { value: 4000, category: 'AVERAGE' }, inp_ms: { value: 113, category: 'FAST' }, cls: { value: 0.06, category: 'FAST' }, ttfb_ms: { value: 2900, category: 'SLOW' } },
  },
  fetched_at: '2026-11-30T10:57:00Z',
}

describe('PageSpeedPanel', () => {
  it('shows real-user Core Web Vitals, the lab scores and Google\'s issues per category', async () => {
    const w = await mountSuspended(PageSpeedPanel, { props: { psi, device: 'mobile', screenshotUrl: null } })
    const text = w.text()
    expect(text).toContain('Core Web Vitals Failed')
    expect(text).toContain('whole site')
    expect(text).toContain('4.0 s')
    expect(text).toContain('113 ms')
    expect(text).toContain('0.06')
    expect(text).toContain('Eliminate render-blocking resources')
    expect(text).toContain('Accessibility (1)')
    expect(text).toContain('Issues found on mobile')
    expect(text).not.toMatch(/Google|PageSpeed|Lighthouse/)
  })

  it('explains when there is no real-user data, and when the speed test failed', async () => {
    const none = await mountSuspended(PageSpeedPanel, { props: { psi: { ...psi, field: null }, device: 'desktop', screenshotUrl: null } })
    expect(none.text()).toContain('Not enough real-user data')
    const failed = await mountSuspended(PageSpeedPanel, { props: { psi: null, device: 'desktop', screenshotUrl: null, error: 'Quota exceeded' } })
    expect(failed.text()).toContain('Quota exceeded')
  })
})
