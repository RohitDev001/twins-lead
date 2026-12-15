import type { AuditCategory } from '~/types/api'

export const AUDIT_CATEGORIES: { key: AuditCategory, label: string }[] = [
  { key: 'performance', label: 'Performance' },
  { key: 'seo', label: 'SEO' },
  { key: 'mobile', label: 'Mobile-friendly' },
  { key: 'technical', label: 'Technical & security' },
  { key: 'accessibility', label: 'Accessibility' },
  { key: 'conversion', label: 'Conversion' },
]

/** Colour band for a 0–100 score (0–49 poor, 50–89 needs work, 90+ good). */
export function scoreTone(score: number | null | undefined): 'success' | 'warning' | 'danger' | 'neutral' {
  if (score === null || score === undefined) return 'neutral'
  if (score >= 90) return 'success'
  if (score >= 50) return 'warning'
  return 'danger'
}

export function scoreGrade(score: number | null | undefined): string {
  if (score === null || score === undefined) return '–'
  return score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 45 ? 'D' : 'F'
}

/** Evidence keys → readable labels for the findings list. */
export function evidenceLabel(key: string): string {
  const labels: Record<string, string> = {
    source: 'Measured on',
    url: 'Page',
    metric: 'Metric',
    measured: 'Measured value',
    measured_ms: 'Measured (ms)',
    target: 'Target',
    fetched_at: 'Measured at',
    header: 'Response header',
    looked_for: 'Looked for',
    http_status: 'HTTP status',
    requested_url: 'Requested',
    final_url: 'Final address',
    meta_robots: 'Meta robots',
    meta_viewport: 'Viewport tag',
    meta_generator: 'Generator tag',
    meta_description: 'Meta description',
    missing_headers: 'Missing headers',
    links_checked: 'Links checked',
    broken: 'Broken links',
    top_opportunities: 'Biggest savings',
    failing_audits: 'Failing items',
    examples: 'Examples',
    resources: 'Insecure resources',
    script: 'Script',
    days_left: 'Days left',
    valid_to: 'Valid until',
    issuer: 'Issuer',
    subject: 'Issued to',
    trusted: 'Trusted',
    location: 'Redirects to',
    without_alt: 'Without alt text',
    images: 'Images',
  }
  return labels[key] ?? key.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())
}
