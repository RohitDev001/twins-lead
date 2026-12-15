import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import RuleRow from '~/components/domain/RuleRow.vue'
import type { ScoringMeta, ScoringRule } from '~/types/api'

const meta: ScoringMeta = {
  types: { metric: 'Audit number is …', scaled: 'Points per audit number', check: 'Audit finding', field: 'Business detail' },
  metrics: { health_gap: 'How much the website needs work (100 − health)', issues_high: 'Number of critical problems' },
  operators: { lt: '<', gte: '≥' },
  fields: { has_email: { label: 'Has an email address', kind: 'bool' }, platform: { label: 'Website built with', kind: 'list' }, industry: { label: 'Industry', kind: 'text' } },
  checks: { ssl_certificate: 'SSL certificate problem' },
  check_statuses: { fail: 'Problem', warn: 'Minor problem', pass: 'Passed' },
  platforms: ['Wix', 'WordPress'],
  industries: ['Dentists'],
  statuses: { new: 'New' },
  countries: { CA: 'Canada' },
  recalculation: { status: 'idle', done: 0, total: 0, started_at: null, finished_at: null },
}

function rule(over: Partial<ScoringRule> = {}): ScoringRule {
  return { key: 'website_needs_work', label: 'Website needs work', condition: { type: 'scaled', metric: 'health_gap', per: 100 }, points: 105, max_points: 100, is_enabled: true, ...over }
}

describe('RuleRow', () => {
  it('summarises a scaled rule', async () => {
    const w = await mountSuspended(RuleRow, { props: { modelValue: rule(), meta, index: 0, errors: {} } })
    expect(w.text()).toContain('105 points per 100 × How much the website needs work (100 − health), at most 100')
  })

  it('resets the condition when the type changes', async () => {
    const r = rule()
    const w = await mountSuspended(RuleRow, { props: { 'modelValue': r, meta, 'index': 0, 'errors': {}, 'onUpdate:modelValue': () => {} } })
    const typeSelect = w.findAll('select')[0]!
    await typeSelect.setValue('check')
    expect(r.condition).toEqual({ type: 'check', check: 'ssl_certificate', status: ['fail'] })
    expect(r.max_points).toBeNull()
  })

  it('shows the server error for its condition', async () => {
    const w = await mountSuspended(RuleRow, { props: { modelValue: rule(), meta, index: 2, errors: { 'rules.2.condition': ['Choose an audit number.'] } } })
    expect(w.text()).toContain('Choose an audit number.')
  })
})
