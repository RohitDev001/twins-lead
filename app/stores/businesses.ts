import { defineStore } from 'pinia'
import type { ApiError, Business, BusinessContact, BusinessFacets, Paginated } from '~/types/api'

type LoadState = 'idle' | 'loading' | 'success' | 'error'

export interface BusinessFilters {
  search: string
  country: string
  city: string
  industry: string
  status: string
  tier: string
  owner: string
  has_website: string
  tag: string
  /** Import batch uuid — set from the import result page. */
  import: string
  sort: string
  page: number
}

export const FILTER_KEYS = ['search', 'country', 'city', 'industry', 'status', 'tier', 'owner', 'has_website', 'tag', 'import'] as const

export function emptyFilters(): BusinessFilters {
  return { search: '', country: '', city: '', industry: '', status: '', tier: '', owner: '', has_website: '', tag: '', import: '', sort: '-created_at', page: 1 }
}

export type BusinessPayload = Partial<Pick<Business,
  'name' | 'industry' | 'country_code' | 'region' | 'city' | 'postcode' | 'address' | 'phone' | 'website_url' | 'status' | 'do_not_contact'
>> & { owner_id?: number | null, tags?: string[] }

export type ContactPayload = Partial<Pick<BusinessContact,
  'name' | 'role_title' | 'email' | 'email_status' | 'phone' | 'linkedin_url' | 'is_primary' | 'source' | 'source_url' | 'lawful_basis'
>>

export const useBusinessesStore = defineStore('businesses', {
  state: () => ({
    items: [] as Business[],
    meta: null as Paginated<Business>['meta'] | null,
    state: 'idle' as LoadState,
    error: null as string | null,
    facets: { countries: [], cities: [], industries: [] } as BusinessFacets,
  }),
  actions: {
    async fetch(f: BusinessFilters) {
      this.state = 'loading'
      this.error = null
      const query: Record<string, unknown> = { sort: f.sort, page: f.page, per_page: 25, search: f.search || undefined }
      for (const key of FILTER_KEYS) {
        if (key !== 'search' && f[key]) query[`filter[${key}]`] = f[key]
      }
      try {
        const res = await useApi().get<Paginated<Business>>('/businesses', query)
        this.items = res.data
        this.meta = res.meta
        this.state = 'success'
      }
      catch (e) {
        this.error = (e as ApiError).message
        this.state = 'error'
      }
    },

    /** Same filters as the list, as a query string for the CSV export link. */
    exportUrl(f: BusinessFilters): string {
      const params = new URLSearchParams()
      if (f.search) params.set('search', f.search)
      for (const key of FILTER_KEYS) {
        if (key !== 'search' && f[key]) params.set(`filter[${key}]`, f[key])
      }
      params.set('sort', f.sort)
      return `/api/v1/exports/businesses.csv?${params.toString()}`
    },

    /** Queue website audits for the businesses that match the current filters (server caps the number). */
    bulkAudit(f: BusinessFilters, onlyUnaudited: boolean) {
      const filter: Record<string, string> = {}
      for (const key of FILTER_KEYS) {
        if (key !== 'search' && f[key]) filter[key] = f[key]
      }
      return useApi().post<{ queued: number, limit: number, message: string }>('/audits/bulk', {
        search: f.search || undefined, filter, only_unaudited: onlyUnaudited,
      })
    },

    /** Assign chosen businesses, or every business matching the filters, to one person (null = unassign). */
    bulkAssign(f: BusinessFilters, target: { uuids?: string[], allMatching?: boolean }, userId: number | null, reason?: string) {
      const filter: Record<string, string> = {}
      for (const key of FILTER_KEYS) {
        if (key !== 'search' && f[key]) filter[key] = f[key]
      }
      return useApi().post<{ changed: number, message: string }>('/leads/assign', {
        uuids: target.uuids, all_matching: target.allMatching ?? false, search: f.search || undefined, filter,
        user_id: userId, reason: reason || undefined,
      })
    },

    async fetchFacets(country = '') {
      this.facets = await useApi().get<BusinessFacets>('/businesses/facets', { country: country || undefined })
    },

    get: (uuid: string) => useApi().get<Business>(`/businesses/${uuid}`),
    create: (payload: BusinessPayload) => useApi().post<Business>('/businesses', payload),
    update: (uuid: string, payload: BusinessPayload) => useApi().patch<Business>(`/businesses/${uuid}`, payload),
    remove: (uuid: string) => useApi().del(`/businesses/${uuid}`),

    addContact: (uuid: string, payload: ContactPayload) => useApi().post<BusinessContact>(`/businesses/${uuid}/contacts`, payload),
    updateContact: (uuid: string, id: number, payload: ContactPayload) => useApi().patch<BusinessContact>(`/businesses/${uuid}/contacts/${id}`, payload),
    removeContact: (uuid: string, id: number) => useApi().del(`/businesses/${uuid}/contacts/${id}`),
  },
})
