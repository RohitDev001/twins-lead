import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { getQuery } from 'h3'
import { createPinia, setActivePinia } from 'pinia'
import { emptyFilters, useBusinessesStore } from '~/stores/businesses'
import BusinessStatusBadge from '~/components/domain/BusinessStatusBadge.vue'
import LeadTierBadge from '~/components/domain/LeadTierBadge.vue'

const business = {
  uuid: '01JDEMO0000000000000000000', name: 'Bright Smile Dental', industry: 'Dentists', country_code: 'CA', country: 'Canada',
  region: 'Ontario', city: 'Hamilton', postcode: null, address: null, lat: null, lng: null, phone: '(905) 555-0142', phone_e164: '+19055550142',
  website_url: 'https://brightsmile.example', primary_domain: 'brightsmile.example', status: 'new', lead_tier: null, current_score: null,
  do_not_contact: false, owner: null, source_ref: null, source_collected_at: null, tags: [], primary_contact: null, contacts_count: 0,
  created_at: '2026-11-30T05:00:00Z', updated_at: null, can: { update: true, delete: false, assign: false },
}

describe('businesses store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('sends only the filters that are set, in filter[...] form', async () => {
    let seen: Record<string, unknown> = {}
    registerEndpoint('/api/v1/businesses', (event) => {
      seen = getQuery(event)
      return { data: [business], meta: { current_page: 1, last_page: 1, per_page: 25, total: 1, from: 1, to: 1 } }
    })
    const store = useBusinessesStore()

    await store.fetch({ ...emptyFilters(), country: 'CA', has_website: 'yes', search: 'smile' })

    expect(seen['filter[country]']).toBe('CA')
    expect(seen['filter[has_website]']).toBe('yes')
    expect(seen.search).toBe('smile')
    expect(seen).not.toHaveProperty('filter[city]')
    expect(store.items[0]?.name).toBe('Bright Smile Dental')
    expect(store.state).toBe('success')
  })

  it('keeps the error message when loading fails', async () => {
    registerEndpoint('/api/v1/businesses', () => {
      throw createError({ statusCode: 500 })
    })
    const store = useBusinessesStore()
    await store.fetch(emptyFilters())
    await vi.waitFor(() => expect(store.state).toBe('error'))
    expect(store.error).toBeTruthy()
  })
})

describe('lead badges', () => {
  it('says "Not scored" until a score exists', async () => {
    const w = await mountSuspended(LeadTierBadge, { props: { tier: null, score: null } })
    expect(w.text()).toBe('Not scored')
  })

  it('shows tier and score', async () => {
    const w = await mountSuspended(LeadTierBadge, { props: { tier: 'hot', score: 82 } })
    expect(w.text()).toContain('hot')
    expect(w.text()).toContain('82')
  })

  it('maps status to a coloured badge', async () => {
    const w = await mountSuspended(BusinessStatusBadge, { props: { status: 'won' } })
    expect(w.html()).toContain('text-success-600')
  })
})
