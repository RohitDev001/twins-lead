export interface ApiValidationErrors {
  [field: string]: string[]
}

/** Normalised error thrown by useApi for every failed request. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errors: ApiValidationErrors = {},
    public readonly payload: unknown = null,
  ) {
    super(message)
    this.name = 'ApiError'
  }

  get isValidation(): boolean {
    return this.status === 422
  }

  get isUnauthenticated(): boolean {
    return this.status === 401
  }

  get isForbidden(): boolean {
    return this.status === 403
  }
}

export interface HealthReport {
  status: 'ok' | 'degraded'
  version: string
  checks: Record<string, 'up' | 'down'>
  time: string
}

export type RoleName = 'Super Admin' | 'Admin' | 'Sales Manager' | 'Sales Executive' | 'Viewer'

export interface User {
  id: number
  name: string
  email: string
  role: RoleName | null
  is_active: boolean
  last_login_at: string | null
  created_at: string | null
  permissions?: string[]
}

export interface Role {
  name: RoleName
  description: string | null
  users_count: number
  permissions: string[]
}

export interface PermissionInfo {
  name: string
  label: string
}

export interface SecurityLogEntry {
  id: number
  action: string
  user: { id: number, name: string, email: string } | null
  subject_type: string | null
  subject_id: number | null
  ip_address: string | null
  user_agent: string | null
  changes: Record<string, unknown> | null
  created_at: string
}

/** Laravel paginator shape (resource collections). */
export interface Paginated<T> {
  data: T[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
    from: number | null
    to: number | null
  }
}

export interface Option {
  value: string
  label: string
  count?: number
}

export interface ReferenceOptions {
  statuses: Option[]
  tiers: Option[]
  email_statuses: Option[]
  contact_sources: Option[]
  lawful_bases: Option[]
  industries: string[]
  countries: Option[]
  sources: Option[]
  task_types: Option[]
  task_priorities: Option[]
}

export interface Tag {
  id: number
  name: string
  colour: string
}

export interface BusinessContact {
  id: number
  name: string | null
  role_title: string | null
  email: string | null
  email_status: string
  phone: string | null
  phone_e164: string | null
  linkedin_url: string | null
  is_primary: boolean
  source: string
  source_url: string | null
  lawful_basis: string
  collected_at: string | null
  created_at: string | null
}

export interface Business {
  uuid: string
  name: string
  industry: string | null
  country_code: string | null
  country: string | null
  region: string | null
  city: string | null
  postcode: string | null
  address: string | null
  lat: number | null
  lng: number | null
  phone: string | null
  phone_e164: string | null
  website_url: string | null
  primary_domain: string | null
  status: string
  lead_tier: 'hot' | 'warm' | 'cold' | null
  current_score: number | null
  do_not_contact: boolean
  owner?: { id: number, name: string } | null
  source?: { type: string, name: string, attribution: string | null, terms_url: string | null } | null
  source_ref: string | null
  source_collected_at: string | null
  created_by?: { id: number, name: string } | null
  tags?: Tag[]
  domains?: { domain: string, is_primary: boolean }[]
  contacts?: BusinessContact[]
  contacts_count?: number
  primary_contact?: { name: string | null, email: string | null } | null
  created_at: string | null
  updated_at: string | null
  latest_audit?: { uuid: string, health_score: number | null, reachable: boolean, down_reason?: 'dns' | 'down' | null, blocked?: boolean, audited_at: string } | null
  can: { update: boolean, delete: boolean, assign: boolean, audit: boolean } | null
}

export interface BusinessFacets {
  countries: Option[]
  cities: Option[]
  industries: Option[]
}

export interface BusinessSummary {
  uuid: string
  name: string
  website_url: string | null
  primary_domain: string | null
  phone: string | null
  phone_e164: string | null
  address: string | null
  city: string | null
  country_code: string | null
  industry: string | null
  status: string
  owner: string | null
  source: string | null
  contacts_count: number | null
  deleted: boolean
  created_at: string | null
}

export type MatchType = 'domain' | 'phone' | 'name_city'

export interface DuplicateCandidate {
  id: number
  match_type: MatchType
  match_label: string
  confidence: number
  details: Record<string, unknown> | null
  resolution: 'pending' | 'merged' | 'kept_both'
  resolved_by?: string | null
  resolved_at: string | null
  created_at: string | null
  business: BusinessSummary | null
  duplicate_of: BusinessSummary | null
}

export interface BusinessDuplicate {
  id: number
  match_type: MatchType
  match_label: string
  confidence: number
  other: BusinessSummary
}

export interface ImportBatch {
  uuid: string
  filename: string
  status: 'uploaded' | 'queued' | 'running' | 'completed' | 'failed'
  total_rows: number
  processed_rows: number
  progress_pct: number
  imported: number
  duplicates: number
  failed: number
  contacts_added: number
  error: string | null
  has_error_file: boolean
  headers: string[] | null
  column_map: Record<string, number> | null
  options: { default_country?: string | null, tags?: string[], owner_id?: number | null } | null
  user?: { id: number, name: string } | null
  created_at: string | null
  started_at: string | null
  finished_at: string | null
}

export interface ImportPreview {
  batch: ImportBatch
  delimiter: string
  sample: string[][]
  suggested_map: Record<string, number>
  fields: Option[]
}

export interface DiscoverySearch {
  uuid: string
  provider: string
  industry: string
  country_code: string
  country: string
  city: string
  website_filter: 'any' | 'with' | 'without'
  max_results: number
  area_name: string | null
  status: 'queued' | 'running' | 'completed' | 'failed'
  progress_pct: number
  current_step: string | null
  found_count: number
  new_count: number
  existing_count: number
  skipped_count?: number
  added_count: number
  error: string | null
  user?: { id: number, name: string } | null
  attribution: { text: string, url: string } | null
  created_at: string | null
  finished_at: string | null
}

export interface DiscoveryResult {
  id: number
  name: string
  website_url: string | null
  primary_domain: string | null
  phone: string | null
  email: string | null
  address: string | null
  city: string | null
  postcode: string | null
  status: 'new' | 'existing' | 'added'
  match_reason: string | null
  business: { uuid: string, name: string } | null
  source_url: string | null
}

// ---------- Website audits (M6) ----------

export type AuditCategory = 'performance' | 'seo' | 'mobile' | 'technical' | 'accessibility' | 'conversion'

export interface AuditJob {
  uuid: string
  url?: string | null
  status: 'queued' | 'running' | 'completed' | 'failed'
  attempts: number
  progress_pct: number
  current_step: string | null
  error: string | null
  business?: { uuid: string, name: string }
  requested_by?: { id: number, name: string } | null
  website_audit_uuid?: string | null
  queued_at: string | null
  started_at: string | null
  finished_at: string | null
}

export interface WebsiteAuditSummary {
  uuid: string
  is_quick: boolean
  can_delete: boolean
  url: string
  final_url: string | null
  reachable: boolean
  down_reason?: 'dns' | 'down' | null
  blocked?: boolean
  http_status: number | null
  health_score: number | null
  scores: Record<AuditCategory, number | null>
  issues: { high: number, medium: number, low: number }
  platforms: string[]
  has_screenshot: boolean
  audited_at: string
}

export interface AuditCheck {
  id: number
  category: AuditCategory
  key: string
  status: 'pass' | 'warn' | 'fail' | 'error' | 'not_applicable'
  severity: 'high' | 'medium' | 'low' | null
  title: string
  message: string | null
  recommendation: string | null
  value: string | null
  evidence: Record<string, unknown> | null
  measured_at: string
}

export interface PageSpeedResult {
  strategy: string
  scores: { performance: number | null, accessibility: number | null, best_practices: number | null, seo: number | null }
  metrics: { fcp_ms: number | null, lcp_ms: number | null, tbt_ms: number | null, cls: number | null, si_ms: number | null }
  opportunities: { id: string, title: string, description: string, display: string, savings_ms: number, savings_kb: number, category: string }[]
  /** Real-user data (Chrome UX Report). Older audits stored only the overall category as a string. */
  field: PageSpeedField | string | null
  fetched_at: string
}

export interface PageSpeedField {
  source: 'url' | 'origin'
  overall: string | null
  assessment: 'passed' | 'failed' | null
  metrics: Partial<Record<'lcp_ms' | 'inp_ms' | 'cls' | 'fcp_ms' | 'ttfb_ms', { value: number, category: 'FAST' | 'AVERAGE' | 'SLOW' | string }>>
}

export interface WebsiteAuditDetail extends WebsiteAuditSummary {
  has_desktop_screenshot: boolean
  business: { uuid: string, name: string, website_url: string | null } | null
  suggested_name: string | null
  redirect_chain: { url: string, status: number }[]
  ip_address: string | null
  response_ms: number | null
  ttfb_ms: number | null
  page_bytes: number | null
  psi_mobile: PageSpeedResult | null
  psi_desktop: PageSpeedResult | null
  psi_error: string | null
  tech: Record<string, string>
  checks: AuditCheck[]
}

export interface BusinessAudits {
  active_job: AuditJob | null
  last_failed_job: AuditJob | null
  data: WebsiteAuditSummary[]
}

// ---------- Lead scoring (M7) ----------

export interface ScoringCondition {
  type: 'metric' | 'scaled' | 'check' | 'field' | ''
  metric?: string
  op?: string
  value?: number | string | boolean | string[]
  per?: number
  check?: string
  status?: string[]
  field?: string
}

export interface ScoringRule {
  id?: number
  key: string
  label: string
  condition: ScoringCondition
  points: number
  max_points: number | null
  is_enabled: boolean
}

export interface RuleSet {
  id: number
  name: string
  version: number
  description: string | null
  is_active: boolean
  hot_threshold: number
  warm_threshold: number
  based_on_id: number | null
  scores_count?: number
  rules_count?: number
  created_by?: { id: number, name: string } | null
  rules?: ScoringRule[]
  activated_at: string | null
  created_at: string | null
  updated_at: string | null
}

export interface Recalculation {
  status: 'idle' | 'queued' | 'running' | 'completed' | 'failed'
  done: number
  total: number
  started_at: string | null
  finished_at: string | null
}

export interface ScoringMeta {
  types: Record<string, string>
  metrics: Record<string, string>
  operators: Record<string, string>
  fields: Record<string, { label: string, kind: 'bool' | 'list' | 'text' }>
  checks: Record<string, string>
  check_statuses: Record<string, string>
  platforms: string[]
  industries: string[]
  statuses: Record<string, string>
  countries: Record<string, string>
  recalculation: Recalculation
}

export interface LeadScoreDetail {
  id: number
  score: number
  tier: 'hot' | 'warm' | 'cold'
  raw_points: number
  trigger: string
  rule_set: { id: number, name: string, version: number, hot_threshold: number, warm_threshold: number }
  website_audit: { uuid: string, audited_at: string } | null
  items: { rule_key: string, label: string, points: number, reason: string }[]
  calculated_at: string
}

export interface BusinessScore {
  current: LeadScoreDetail | null
  history: { id: number, score: number, tier: string, trigger: string, rule_set: { name: string, version: number }, calculated_at: string }[]
  needs_audit: boolean
}

// ---------- CRM (M8) ----------

export interface ActivityItem {
  id: number
  type: string
  description: string
  properties: Record<string, unknown>
  user: { id: number, name: string } | null
  occurred_at: string
}

export interface Note {
  id: number
  body: string
  is_pinned: boolean
  user: { id: number, name: string } | null
  created_at: string
  updated_at: string
  can: { update: boolean } | null
}

export interface CrmTask {
  id: number
  title: string
  details: string | null
  type: string
  priority: 'low' | 'normal' | 'high'
  due_at: string | null
  is_overdue: boolean
  completed_at: string | null
  assignee?: { id: number, name: string } | null
  creator?: { id: number, name: string } | null
  business?: { uuid: string, name: string, city: string | null, lead_tier: string | null, phone: string | null } | null
  created_at: string
}

export interface AppNotification {
  id: string
  kind: string
  title: string
  body: string
  url: string | null
  read_at: string | null
  created_at: string
}

export interface TodayData {
  overdue: CrmTask[]
  today: CrmTask[]
  upcoming: CrmTask[]
  no_date: CrmTask[]
  newly_assigned: Business[]
  hot_leads: Business[]
  counts: { my_leads: number, open_tasks: number, contacted_this_week: number }
}

// ---------- Dashboard (M9) ----------

export interface CountItem { value?: string, label: string, count: number }

export interface DashboardData {
  scope: 'all' | 'mine'
  period_days: number
  generated_at: string
  totals: {
    businesses: number, with_website: number, audited: number, scored: number, hot: number, contacted: number,
    won: number, do_not_contact: number, added_in_period: number, unassigned?: number
  }
  by_status: CountItem[]
  by_tier: CountItem[]
  by_country: CountItem[]
  by_source: CountItem[]
  audits: {
    in_period: number, average_health: number | null, running: number
    health_bands: { poor: number, average: number, good: number, down: number }
    per_day: { date: string, audits: number, failed: number }[]
  }
  tasks: { open: number, overdue: number, due_today: number }
  recent_activity: { id: number, type: string, description: string, user: string | null, business: { uuid: string, name: string } | null, occurred_at: string }[]
  team?: { id: number, name: string, leads: number, hot: number, open_tasks: number, overdue_tasks: number }[]
}

export interface QuickAuditRow extends Omit<AuditJob, 'business'> {
  url: string
  audit: WebsiteAuditSummary | null
  business: { uuid: string, name: string } | null
}

/** Public client links of a business. */
export interface ShareLinks {
  enabled: boolean
  blocked_reason: string | null
  report_url: string | null
  preview_url: string | null
  created_at: string | null
}

export interface AgencyInfo {
  name?: string
  website?: string
  email?: string
  phone?: string
  address?: string
  color?: string
  booking_url?: string
}

export interface ClientFinding {
  key: string
  severity: 'high' | 'medium' | 'low' | null
  title: string
  why: string | null
  fix: string | null
  proof: string[]
  source: string | null
}

export interface ClientSpeed {
  score: number
  lcp_s: number | null
  real_users: { assessment: string | null, source: string | null, lcp_s: number | null } | null
}

export interface ClientReportData {
  business: { name: string, industry: string | null, city: string | null, country: string | null, website: string | null }
  agency: AgencyInfo
  audit: {
    audited_at: string | null
    url: string
    reachable: boolean
    down_reason: 'dns' | 'down' | null
    blocked: boolean
    health_score: number | null
    findings: ClientFinding[]
    more_findings: number
    all_issues: number
    passed: number
    strengths: string[]
    speed: { mobile: ClientSpeed | null, desktop: ClientSpeed | null }
    has_mobile_screenshot: boolean
    has_desktop_screenshot: boolean
  } | null
  competitors: { area: string, industry: string, count: number, avg_mobile_speed: number, best_mobile_speed: number, avg_health: number } | null
}

export interface RedesignPreviewData {
  business: { name: string, industry: string | null, city: string | null, address: string | null, phone: string | null, website: string | null }
  content: {
    headline: string | null
    description: string | null
    nav: string[]
    services: string[]
    paragraphs: string[]
    logo: string | null
    logo_light: boolean
    color: string | null
    hero_image: string | null
    emails: string[]
    socials: Record<string, string>
  }
  has_site_content: boolean
  agency: AgencyInfo
}
