import { defineStore } from 'pinia'
import type { ReferenceOptions, Tag } from '~/types/api'
import { useAuthStore } from '~/stores/auth'

/** Option lists from the API (statuses, countries …), loaded once per session. */
export const useReferenceStore = defineStore('reference', {
  state: () => ({
    options: null as ReferenceOptions | null,
    tags: [] as Tag[],
    owners: [] as { id: number, name: string }[],
    loading: null as Promise<void> | null,
  }),
  getters: {
    label: state => (list: keyof Omit<ReferenceOptions, 'industries'>, value: string | null | undefined): string => {
      if (!value) return '—'
      return state.options?.[list].find(o => o.value === value)?.label ?? value
    },
  },
  actions: {
    ensureLoaded(): Promise<void> {
      if (this.options) return Promise.resolve()
      this.loading ??= this.load().finally(() => {
        this.loading = null
      })
      return this.loading
    },

    async load() {
      const api = useApi()
      const auth = useAuthStore()
      const canSeeOwners = auth.can('businesses.view_all') || auth.can('leads.assign')
      const [options, tags, owners] = await Promise.all([
        api.get<ReferenceOptions>('/reference/options'),
        api.get<{ data: Tag[] }>('/tags'),
        canSeeOwners ? api.get<{ data: { id: number, name: string }[] }>('/reference/owners') : Promise.resolve({ data: [] }),
      ])
      this.options = options
      this.tags = tags.data
      this.owners = owners.data
    },

    async refreshTags() {
      this.tags = (await useApi().get<{ data: Tag[] }>('/tags')).data
    },
  },
})
