import { describe, expect, it, vi } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import DuplicatesPage from '~/pages/duplicates.vue'
import DuplicateSide from '~/components/domain/DuplicateSide.vue'

const side = (over: Record<string, unknown> = {}) => ({
  uuid: 'A', name: 'Bright Smile Dental', website_url: null, primary_domain: null, phone: '0113 496 0001', phone_e164: '+441134960001',
  address: null, city: 'Leeds', country_code: 'GB', industry: 'Dentists', status: 'new', owner: null, source: 'Added manually',
  contacts_count: 1, deleted: false, created_at: '2026-11-30T05:00:00Z', ...over,
})

describe('Duplicates page', () => {
  it('shows each pair with both records and the reason', async () => {
    registerEndpoint('/api/v1/duplicates/summary', () => ({ pending: 1, by_type: { phone: 1 } }))
    registerEndpoint('/api/v1/duplicates', () => ({
      data: [{
        id: 7, match_type: 'phone', match_label: 'Same phone number', confidence: 98, details: { phone: '+441134960001' },
        resolution: 'pending', resolved_at: null, created_at: null,
        business: side({ uuid: 'B', name: 'Bright Smile Dental Ltd' }), duplicate_of: side(),
      }],
      meta: { current_page: 1, last_page: 1, per_page: 20, total: 1, from: 1, to: 1 },
    }))

    const w = await mountSuspended(DuplicatesPage)
    await flushPromises()
    await vi.waitFor(() => expect(w.text()).toContain('Bright Smile Dental Ltd'))

    expect(w.text()).toContain('Same phone number · 98%')
    expect(w.text()).toContain('Both use +441134960001')
    expect(w.findAll('button').filter(b => b.text() === 'Keep this one')).toHaveLength(2)
    expect(w.text()).toContain('Not the same business')
  })
})

describe('DuplicateSide', () => {
  it('highlights values both records share', async () => {
    const w = await mountSuspended(DuplicateSide, { props: { business: side(), other: side({ uuid: 'B', city: 'York' }), label: 'Older record' } })
    const shared = w.findAll('dd.text-warning-600').map(d => d.text())
    expect(shared.some(t => t.includes('0113 496 0001'))).toBe(true)
    expect(shared.some(t => t.includes('Leeds'))).toBe(false)
  })
})
