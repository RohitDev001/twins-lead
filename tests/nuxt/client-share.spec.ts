import { describe, expect, it, vi } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import ReportPage from '~/pages/r/[token].vue'
import PreviewPage from '~/pages/p/[token].vue'
import ShareLinksCard from '~/components/domain/ShareLinksCard.vue'

const TOKEN = 'a'.repeat(40)
const agency = { name: 'Twins Technolabs', website: 'https://madebytwins.com', email: 'hello@madebytwins.com', color: '#4f46e5' }

describe('Client report page (public)', () => {
  it('shows the top findings with proof, speed, the local comparison and how to reach us', async () => {
    registerEndpoint(`/api/v1/public/report/${TOKEN}`, () => ({
      business: { name: 'Smiling Dental', industry: 'Dentists', city: 'Hamilton', country: 'Canada', website: 'https://smilingdental.ca' },
      agency,
      audit: {
        audited_at: '2026-12-07T08:00:00Z', url: 'https://smilingdental.ca/', reachable: true, down_reason: null, blocked: false, health_score: 82,
        findings: [
          { key: 'psi_performance', severity: 'high', title: 'Slow on mobile — speed score 35/100', why: 'Most visitors are on phones.', fix: 'Compress images.', proof: ['Performance score: 35'], source: 'Speed test (mobile)' },
          { key: 'broken_links', severity: 'medium', title: '2 broken links on the homepage', why: 'Visitors hit error pages.', fix: 'Fix or remove the links.', proof: ['https://smileagaindental.ca/sedation/ → error 404'], source: 'https://smilingdental.ca/' },
        ],
        more_findings: 3, all_issues: 9, passed: 30, strengths: ['Site is secure (HTTPS)'],
        speed: { mobile: { score: 35, lcp_s: 9, real_users: { assessment: 'failed', source: 'origin', lcp_s: 4.1 } }, desktop: { score: 68, lcp_s: 2.1, real_users: null } },
        has_mobile_screenshot: true, has_desktop_screenshot: false,
      },
      competitors: { area: 'Hamilton', industry: 'Dentists', count: 14, avg_mobile_speed: 61, best_mobile_speed: 94, avg_health: 80 },
    }))

    const w = await mountSuspended(ReportPage, { route: `/r/${TOKEN}` })
    await flushPromises()
    const text = w.text()

    expect(text).toContain('Smiling Dental')
    expect(text).toContain('The 2 things costing you customers')
    expect(text).toContain('smileagaindental.ca/sedation/ → error 404')
    expect(text).toContain('+ 3 more points')
    expect(text).toContain('appears after 9 s')
    expect(text).toContain('pages load too slowly for many of them')
    expect(text).toContain('compared with 14 other dentists in Hamilton')
    expect(text).toContain('Average nearby')
    expect(text).toContain('Email hello@madebytwins.com')
    expect(text).not.toMatch(/PageSpeed|Lighthouse|Chrome UX/)
    expect(w.find(`a[href="/p/${TOKEN}"]`).exists()).toBe(true)
    expect(w.find(`img[src="/api/v1/public/shots/${TOKEN}/mobile"]`).exists()).toBe(true)
  })

  it('explains a link that was turned off', async () => {
    registerEndpoint(`/api/v1/public/report/${'b'.repeat(40)}`, () => { throw createError({ statusCode: 404 }) })
    const w = await mountSuspended(ReportPage, { route: `/r/${'b'.repeat(40)}` })
    await flushPromises()
    expect(w.text()).toContain('This report is no longer available')
  })
})

describe('Redesign preview (public)', () => {
  it('builds the concept from their own content and marks it as a concept', async () => {
    registerEndpoint(`/api/v1/public/preview/${TOKEN}`, () => ({
      business: { name: 'Smiling Dental', industry: 'Dentists', city: 'Ancaster', address: '1 Main St, Ancaster', phone: '289-768-9905', website: 'https://smilingdental.ca' },
      content: {
        headline: 'Family, General & Emergency Dentistry', description: 'No judgment, no lectures.', nav: ['About Us', 'Dental Implants', 'New Patients'],
        services: ['Dental Implants', 'Emergency Dentistry'], paragraphs: ['A long paragraph from their own site about the practice and its friendly team of dentists.'],
        logo: 'https://smilingdental.ca/logo.png', logo_light: false, color: '#0e7490', hero_image: null, emails: ['info@smilingdental.ca'], socials: { facebook: 'https://facebook.com/smiling' },
      },
      has_site_content: true,
      agency,
    }))

    const w = await mountSuspended(PreviewPage, { route: `/p/${TOKEN}` })
    await flushPromises()
    const text = w.text()

    expect(text).toContain('Redesign concept by Twins Technolabs')
    expect(text).toContain('not your live site')
    expect(text).toContain('Family, General & Emergency Dentistry')
    expect(text).toContain('Dental Implants')
    expect(text).toContain('Emergency Dentistry')
    expect(text).toContain('Call 289-768-9905')
    expect(text).toContain('info@smilingdental.ca')
    expect(w.find('img[alt="Smiling Dental logo"]').attributes('src')).toBe('https://smilingdental.ca/logo.png')
    expect(w.find('a[href="tel:2897689905"]').exists()).toBe(true)
    expect((w.find('.site').attributes('style') ?? '')).toContain('--b: #0e7490')
  })
})

describe('Share links card', () => {
  it('creates the links and shows them with open and copy buttons', async () => {
    let created = false
    const links = () => ({ enabled: created, blocked_reason: null, report_url: created ? `http://localhost:3000/r/${TOKEN}` : null, preview_url: created ? `http://localhost:3000/p/${TOKEN}` : null, created_at: null })
    registerEndpoint('/api/v1/businesses/b1/share', { method: 'GET', handler: links })
    registerEndpoint('/api/v1/businesses/b1/share', { method: 'POST', handler: () => {
      created = true
      return links()
    } })
    registerEndpoint('/sanctum/csrf-cookie', () => '')

    const w = await mountSuspended(ShareLinksCard, { props: { businessUuid: 'b1', canTurnOff: true } })
    await flushPromises()
    const button = w.findAll('button').find(b => b.text().includes('Create share links'))!
    await button.trigger('click')
    await vi.waitFor(() => expect(w.text()).toContain('Redesign preview'))

    expect(w.text()).toContain('Website report')
    expect(w.text()).toContain('Redesign preview')
    expect(w.find(`a[href="http://localhost:3000/r/${TOKEN}?internal=1"]`).exists()).toBe(true)
    expect(w.text()).toContain('Turn off links')
  })
})
