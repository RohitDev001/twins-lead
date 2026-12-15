import { describe, expect, it } from 'vitest'
import { AUDIT_CATEGORIES, evidenceLabel, scoreGrade, scoreTone } from '~/utils/audit'

describe('audit helpers', () => {
  it('colours scores like Lighthouse', () => {
    expect(scoreTone(95)).toBe('success')
    expect(scoreTone(90)).toBe('success')
    expect(scoreTone(89)).toBe('warning')
    expect(scoreTone(50)).toBe('warning')
    expect(scoreTone(49)).toBe('danger')
    expect(scoreTone(null)).toBe('neutral')
  })

  it('grades the health score', () => {
    expect(scoreGrade(92)).toBe('A')
    expect(scoreGrade(76)).toBe('B')
    expect(scoreGrade(61)).toBe('C')
    expect(scoreGrade(45)).toBe('D')
    expect(scoreGrade(12)).toBe('F')
    expect(scoreGrade(undefined)).toBe('–')
  })

  it('labels evidence keys and covers all six categories', () => {
    expect(evidenceLabel('source')).toBe('Measured on')
    expect(evidenceLabel('some_new_key')).toBe('Some new key')
    expect(AUDIT_CATEGORIES.find(c => c.key === 'mobile')?.label).toBe('Mobile-friendly')
    expect(AUDIT_CATEGORIES.map(c => c.key)).toEqual(['performance', 'seo', 'mobile', 'technical', 'accessibility', 'conversion'])
  })
})
