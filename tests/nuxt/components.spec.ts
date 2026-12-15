import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import AppButton from '~/components/ui/AppButton.vue'
import StatusBadge from '~/components/ui/StatusBadge.vue'
import EmptyState from '~/components/ui/EmptyState.vue'

describe('AppButton', () => {
  it('is disabled and busy while loading', async () => {
    const w = await mountSuspended(AppButton, { props: { loading: true }, slots: { default: () => 'Save' } })
    expect(w.attributes('disabled')).toBeDefined()
    expect(w.attributes('aria-busy')).toBe('true')
  })
})

describe('StatusBadge', () => {
  it('renders the label with the tone class', async () => {
    const w = await mountSuspended(StatusBadge, { props: { tone: 'danger', label: 'Down' } })
    expect(w.text()).toContain('Down')
    expect(w.classes()).toContain('text-danger-600')
  })
})

describe('EmptyState', () => {
  it('renders title and description', async () => {
    const w = await mountSuspended(EmptyState, { props: { title: 'No leads yet', description: 'Import a CSV to start.' } })
    expect(w.text()).toContain('No leads yet')
    expect(w.text()).toContain('Import a CSV to start.')
  })
})
