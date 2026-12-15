import { defineStore } from 'pinia'
import type { ApiError, Paginated, PermissionInfo, Role, User } from '~/types/api'

type LoadState = 'idle' | 'loading' | 'success' | 'error'

export interface UserFilters {
  search: string
  role: string
  status: string
  page: number
}

export interface UserForm {
  name: string
  email: string
  role: string
  is_active: boolean
  password: string
  password_confirmation: string
}

export const useUsersStore = defineStore('users', {
  state: () => ({
    items: [] as User[],
    meta: null as Paginated<User>['meta'] | null,
    state: 'idle' as LoadState,
    error: null as string | null,
    roles: [] as Role[],
    permissions: [] as PermissionInfo[],
  }),
  actions: {
    async fetch(filters: UserFilters) {
      this.state = 'loading'
      this.error = null
      try {
        const res = await useApi().get<Paginated<User>>('/users', {
          'search': filters.search || undefined,
          'filter[role]': filters.role || undefined,
          'filter[status]': filters.status || undefined,
          'page': filters.page,
          'per_page': 25,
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

    async fetchRoles() {
      const api = useApi()
      const [roles, permissions] = await Promise.all([
        api.get<{ data: Role[] }>('/roles'),
        api.get<{ data: PermissionInfo[] }>('/permissions'),
      ])
      this.roles = roles.data
      this.permissions = permissions.data
    },

    async create(form: UserForm): Promise<User> {
      return await useApi().post<User>('/users', { ...form })
    },

    /** Saves details first, then the role (separate endpoint so role changes are checked and logged on their own). */
    async update(original: User, form: UserForm): Promise<User> {
      const api = useApi()
      const body: Record<string, unknown> = {}
      if (form.name !== original.name) body.name = form.name
      if (form.email !== original.email) body.email = form.email
      if (form.is_active !== original.is_active) body.is_active = form.is_active
      if (form.password) {
        body.password = form.password
        body.password_confirmation = form.password_confirmation
      }

      let user = original
      if (Object.keys(body).length) user = await api.patch<User>(`/users/${original.id}`, body)
      if (form.role && form.role !== original.role) user = await api.patch<User>(`/users/${original.id}/role`, { role: form.role })
      return user
    },

    async setActive(user: User, active: boolean): Promise<User> {
      return await useApi().patch<User>(`/users/${user.id}`, { is_active: active })
    },

    async remove(user: User): Promise<void> {
      await useApi().del(`/users/${user.id}`)
    },
  },
})
