/** "2026-11-30T05:18:06+00:00" → "30 Nov 2026, 10:48" in the viewer's time zone. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** "Riya Sharma" → "RS" */
export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('') || '?'
}

/** "auth.login_failed" → "Login failed" */
export function humanizeAction(action: string): string {
  const labels: Record<string, string> = {
    'auth.login': 'Signed in',
    'auth.logout': 'Signed out',
    'auth.login_failed': 'Failed sign-in',
    'auth.login_blocked_inactive': 'Sign-in blocked (disabled account)',
    'auth.lockout': 'Sign-in locked (too many attempts)',
    'auth.password_changed': 'Changed own password',
    'auth.password_reset_requested': 'Requested password reset',
    'auth.password_reset': 'Reset password',
    'user.created': 'Created user',
    'user.updated': 'Updated user',
    'user.activated': 'Activated user',
    'user.deactivated': 'Deactivated user',
    'user.role_changed': 'Changed role',
    'user.deleted': 'Deleted user',
  }
  if (labels[action]) return labels[action]
  const text = action.split('.').pop()!.replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
