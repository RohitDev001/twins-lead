import { defineStore } from 'pinia'
import type { ApiError, HealthReport } from '~/types/api'

type LoadState = 'idle' | 'loading' | 'success' | 'error'

export const useSystemStore = defineStore('system', {
  state: () => ({
    health: null as HealthReport | null,
    state: 'idle' as LoadState,
    error: null as string | null,
  }),
  actions: {
    async fetchHealth() {
      this.state = 'loading'
      this.error = null
      try {
        this.health = await useApi().get<HealthReport>('/health')
        this.state = 'success'
      }
      catch (e) {
        const err = e as ApiError
        // 503 = API reachable but a component is down; the body is still a valid report.
        const report = err.payload as HealthReport | null
        if (err.status === 503 && report?.checks) {
          this.health = report
          this.state = 'success'
          return
        }
        this.health = null
        this.error = err.message
        this.state = 'error'
      }
    },
  },
})
