import { describe, expect, it } from 'vitest'
import { formatDateTime, humanizeAction, initials } from '~/utils/format'

describe('format helpers', () => {
  it('builds initials', () => {
    expect(initials('Riya Sharma')).toBe('RS')
    expect(initials('twins')).toBe('T')
    expect(initials('  ')).toBe('?')
  })

  it('labels security events', () => {
    expect(humanizeAction('auth.login_failed')).toBe('Failed sign-in')
    expect(humanizeAction('export.created_csv')).toBe('Created csv')
  })

  it('handles missing dates', () => {
    expect(formatDateTime(null)).toBe('—')
    expect(formatDateTime('nonsense')).toBe('—')
  })
})
