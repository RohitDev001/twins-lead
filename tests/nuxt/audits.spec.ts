import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import HealthScore from '~/components/domain/HealthScore.vue'
import AuditFinding from '~/components/domain/AuditFinding.vue'
import AuditProgress from '~/components/domain/AuditProgress.vue'
import type { AuditCheck, AuditJob } from '~/types/api'

describe('HealthScore', () => {
  it('shows the number and a red ring for poor scores', async () => {
    const w = await mountSuspended(HealthScore, { props: { score: 32 } })
    expect(w.text()).toContain('32')
    expect(w.html()).toContain('text-danger-600')
  })

  it('shows a dash when not measured', async () => {
    const w = await mountSuspended(HealthScore, { props: { score: null } })
    expect(w.text()).toContain('–')
    expect(w.attributes('aria-label')).toContain('not measured')
  })
})

describe('AuditFinding', () => {
  const check: AuditCheck = {
    id: 1, category: 'technical', key: 'broken_links', status: 'fail', severity: 'high',
    title: '3 broken links on the homepage', message: 'Visitors clicking these hit an error page.',
    recommendation: 'Fix or remove the broken links.', value: '3/12',
    evidence: { source: 'https://example.com/', links_checked: 12, broken: [{ url: 'https://example.com/team', status: 404 }] },
    measured_at: '2026-11-30T10:00:00+00:00',
  }

  it('renders the finding, the fix and the evidence', async () => {
    const w = await mountSuspended(AuditFinding, { props: { check } })
    const text = w.text()
    expect(text).toContain('3 broken links on the homepage')
    expect(text).toContain('Critical')
    expect(text).toContain('Fix: Fix or remove the broken links.')
    expect(text).toContain('Evidence')
    expect(text).toContain('Links checked')
    expect(text).toContain('https://example.com/team · status: 404')
    expect(w.find('a[href="https://example.com/"]').exists()).toBe(true)
  })

  it('shows no fix for a passed check', async () => {
    const w = await mountSuspended(AuditFinding, { props: { check: { ...check, status: 'pass', severity: null, recommendation: null, title: 'No broken links' } } })
    expect(w.text()).not.toContain('Fix:')
    expect(w.text()).not.toContain('Critical')
  })
})

describe('AuditProgress', () => {
  it('shows the current step and retry attempt', async () => {
    const job: AuditJob = { uuid: 'x', status: 'running', attempts: 2, progress_pct: 55, current_step: 'Running speed test (mobile)', error: null, queued_at: null, started_at: null, finished_at: null }
    const w = await mountSuspended(AuditProgress, { props: { job } })
    expect(w.text()).toContain('55%')
    expect(w.text()).toContain('Running speed test (mobile)')
    expect(w.text()).toContain('attempt 2 of 3')
  })
})
