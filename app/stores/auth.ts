import { defineStore } from 'pinia'
import type { ApiError, User } from '~/types/api'

export interface LoginPayload {
  email: string
  password: string
  remember: boolean
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as User | null,
    /** True once we've asked the API who is signed in (so the middleware asks only once). */
    checked: false,
  }),
  getters: {
    isSignedIn: state => state.user !== null,
    permissions: state => new Set(state.user?.permissions ?? []),
  },
  actions: {
    can(permission: string): boolean {
      return this.permissions.has(permission)
    },

    async fetchUser(): Promise<User | null> {
      try {
        this.user = await useApi().request<User>('/auth/me', { skipAuthRedirect: true })
      }
      catch (e) {
        const err = e as ApiError
        if (err.status !== 401) throw err
        this.user = null
      }
      finally {
        this.checked = true
      }
      return this.user
    },

    async login(payload: LoginPayload): Promise<User> {
      this.user = await useApi().request<User>('/auth/login', { method: 'POST', body: { ...payload }, skipAuthRedirect: true })
      this.checked = true
      return this.user
    },

    async logout(): Promise<void> {
      try {
        await useApi().request('/auth/logout', { method: 'POST', skipAuthRedirect: true })
      }
      finally {
        this.clear()
      }
    },

    clear() {
      this.user = null
      this.checked = true
    },
  },
})
