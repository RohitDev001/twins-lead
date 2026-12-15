import { describe, expect, it, vi, beforeEach } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import TaskItem from '~/components/domain/TaskItem.vue'
import TimelineCard from '~/components/domain/TimelineCard.vue'
import { useAuthStore } from '~/stores/auth'
import type { CrmTask } from '~/types/api'

function task(over: Partial<CrmTask> = {}): CrmTask {
  return {
    id: 7, title: 'Call the owner', details: null, type: 'call', priority: 'high', due_at: '2020-01-01T10:00:00Z', is_overdue: true,
    completed_at: null, assignee: { id: 1, name: 'Ravi' }, creator: null,
    business: { uuid: 'b1', name: 'Leeds Roofing', city: 'Leeds', lead_tier: 'hot', phone: '0113 496 0000' }, created_at: '2020-01-01T00:00:00Z', ...over,
  }
}

describe('TaskItem', () => {
  beforeEach(() => {
    const auth = useAuthStore()
    auth.user = { id: 1, name: 'Ravi', email: 'r@x', role: 'Sales Executive', permissions: ['tasks.manage'], is_active: true } as never
  })

  it('shows overdue, priority, business and a call link', async () => {
    const w = await mountSuspended(TaskItem, { props: { task: task(), showBusiness: true } })
    const text = w.text()
    expect(text).toContain('Overdue')
    expect(text).toContain('High')
    expect(text).toContain('Leeds Roofing')
    expect(w.find('a[href="tel:0113 496 0000"]').exists()).toBe(true)
  })

  it('strikes through done tasks and hides edit', async () => {
    const w = await mountSuspended(TaskItem, { props: { task: task({ completed_at: '2020-01-02T00:00:00Z', is_overdue: false }) } })
    expect(w.find('.line-through').exists()).toBe(true)
    expect(w.text()).not.toContain('Edit')
    expect(w.text()).not.toContain('Overdue')
  })
})

describe('TimelineCard', () => {
  it('lists activities with who did them and a quoted note', async () => {
    registerEndpoint('/api/v1/businesses/b1/activities', () => ({
      data: [
        { id: 2, type: 'status_changed', description: 'Status changed from Audited to Contacted', properties: { note: 'Left a voicemail' }, user: { id: 1, name: 'Ravi' }, occurred_at: '2026-11-30T10:00:00Z' },
        { id: 1, type: 'scored', description: 'Lead score 73 — Hot', properties: {}, user: null, occurred_at: '2026-11-30T09:00:00Z' },
      ],
      meta: { current_page: 1, last_page: 1, per_page: 30, total: 2, from: 1, to: 2 },
    }))
    const w = await mountSuspended(TimelineCard, { props: { businessUuid: 'b1' } })
    await vi.waitFor(() => expect(w.text()).toContain('Status changed from Audited to Contacted'))
    expect(w.text()).toContain('“Left a voicemail”')
    expect(w.text()).toContain('System')
  })
})
