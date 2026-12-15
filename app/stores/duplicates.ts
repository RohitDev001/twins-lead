import { defineStore } from 'pinia'
import type { ApiError, Business, DuplicateCandidate, Paginated } from '~/types/api'

export interface ScanResult {
  businesses: number
  domains_updated: number
  new_candidates: number
  pending: number
}

export const useDuplicatesStore = defineStore('duplicates', {
  state: () => ({
    items: [] as DuplicateCandidate[],
    meta: null as Paginated<DuplicateCandidate>['meta'] | null,
    state: 'idle' as 'idle' | 'loading' | 'success' | 'error',
    error: null as string | null,
    /** Pending count for the sidebar badge (null = unknown / no permission). */
    pending: null as number | null,
  }),
  actions: {
    async fetch(status: string, matchType: string, page: number) {
      this.state = 'loading'
      this.error = null
      try {
        const res = await useApi().get<Paginated<DuplicateCandidate>>('/duplicates', {
          status, match_type: matchType || undefined, page, per_page: 20,
        })
        this.items = res.data
        this.meta = res.meta
        this.state = 'success'
      }
      catch (e) {
        this.error = (e as ApiError).message
        this.state = 'error'
      }
    },

    async refreshCount() {
      try {
        this.pending = (await useApi().get<{ pending: number }>('/duplicates/summary')).pending
      }
      catch {
        this.pending = null
      }
    },

    merge: (id: number, keepUuid: string) =>
      useApi().post<{ message: string, moved_contacts: number, skipped_contacts: number, business: Business }>(`/duplicates/${id}/merge`, { keep: keepUuid }),
    dismiss: (id: number) => useApi().post<{ message: string }>(`/duplicates/${id}/dismiss`),
    scan: () => useApi().post<ScanResult>('/duplicates/scan'),
  },
})
