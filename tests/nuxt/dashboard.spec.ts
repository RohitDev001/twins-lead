import { describe, expect, it } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import BarList from '~/components/ui/BarList.vue'
import DashboardPage from '~/pages/index.vue'

describe('BarList', () => {
  it('shows counts and shares', async () => {
    const w = await mountSuspended(BarList, { props: { items: [{ label: 'Hot', count: 3 }, { label: 'Cold', count: 1 }] } })
    expect(w.text()).toContain('Hot')
    expect(w.text()).toContain('3 · 75%')
    expect(w.text()).toContain('1 · 25%')
  })

  it('shows the empty text when everything is zero', async () => {
    const w = await mountSuspended(BarList, { props: { items: [{ label: 'Hot', count: 0 }], emptyText: 'No leads yet.' } })
    expect(w.text()).toBe('No leads yet.')
  })
})

describe('Dashboard page', () => {
  it('renders the numbers from the API, nothing made up', async () => {
    registerEndpoint('/api/v1/dashboard', () => ({
      scope: 'all', period_days: 30, generated_at: '2026-11-30T10:00:00Z',
      totals: { businesses: 66, with_website: 50, audited: 3, scored: 18, hot: 15, contacted: 1, won: 0, do_not_contact: 2, added_in_period: 66, unassigned: 4 },
      by_status: [{ value: 'new', label: 'New', count: 60 }, { value: 'contacted', label: 'Contacted', count: 1 }],
      by_tier: [{ value: 'hot', label: 'Hot', count: 15 }], by_country: [], by_source: [],
      audits: { in_period: 5, average_health: 87, running: 0, health_bands: { poor: 0, average: 2, good: 1, down: 0 }, per_day: [{ date: '2026-11-30', audits: 5, failed: 1 }] },
      tasks: { open: 1, overdue: 0, due_today: 1 }, recent_activity: [],
    }))
    const w = await mountSuspended(DashboardPage)
    await flushPromises()
    const text = w.text()
    expect(text).toContain('66')
    expect(text).toContain('Hot leads')
    expect(text).toContain('of 50 with a website')
    expect(text).toContain('average health 87')
    expect(text).toContain('4 unassigned leads')
    expect(text).toContain('2 leads are marked "do not contact"')
  })
})
