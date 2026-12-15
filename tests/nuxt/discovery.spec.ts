import { describe, expect, it, vi } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import DiscoveryResultsPage from '~/pages/discovery/[uuid].vue'
import { useAuthStore } from '~/stores/auth'

const search = {
  uuid: 'S1', provider: 'osm', industry: 'Dentists', country_code: 'CA', country: 'Canada', city: 'Hamilton',
  website_filter: 'any', max_results: 100, area_name: 'Hamilton, Ontario, Canada', status: 'completed', progress_pct: 100,
  current_step: null, found_count: 2, new_count: 1, existing_count: 1, added_count: 0, error: null,
  attribution: { text: '© OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright' }, created_at: null, finished_at: null,
}

describe('Discovery results', () => {
  it('shows new vs existing results with the OSM attribution', async () => {
    registerEndpoint('/api/v1/discovery/searches/S1', () => search)
    registerEndpoint('/api/v1/discovery/searches/S1/results', () => ({
      data: [
        { id: 1, name: 'Bayfront Dental Care', website_url: 'https://bayfrontdental.example', primary_domain: 'bayfrontdental.example', phone: '+1 905 555 0101', email: null, address: '12 James St N', city: 'Hamilton', postcode: null, status: 'new', match_reason: null, business: null, source_url: 'https://www.openstreetmap.org/node/1001' },
        { id: 2, name: 'Known Dental', website_url: null, primary_domain: null, phone: null, email: null, address: null, city: 'Hamilton', postcode: null, status: 'existing', match_reason: 'Same website', business: { uuid: 'B9', name: 'Known Dental' }, source_url: null },
      ],
      meta: { current_page: 1, last_page: 1, per_page: 50, total: 2, from: 1, to: 2 },
    }))

    const auth = useAuthStore()
    auth.user = { id: 1, name: 'Rep', email: 'rep@twins.test', role: 'Sales Executive', is_active: true, last_login_at: null, created_at: null, permissions: ['discovery.run', 'businesses.create'] }
    auth.checked = true

    const w = await mountSuspended(DiscoveryResultsPage, { route: '/discovery/S1' })
    await flushPromises()
    await vi.waitFor(() => expect(w.text()).toContain('Bayfront Dental Care'))

    expect(w.text()).toContain('Dentists in Hamilton')
    expect(w.text()).toContain('Already in database')
    expect(w.text()).toContain('Same website')
    expect(w.text()).toContain('© OpenStreetMap contributors')
    // Only the new result can be selected.
    expect(w.findAll('tbody input[type="checkbox"]')).toHaveLength(1)
  })
})
