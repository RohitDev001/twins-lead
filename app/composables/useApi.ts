import { ApiError, type ApiValidationErrors } from '~/types/api'
import { useAuthStore } from '~/stores/auth'

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface ApiRequestOptions {
  method?: HttpMethod
  body?: Record<string, unknown> | FormData
  query?: Record<string, unknown>
  /** Don't redirect to the login page on 401 (used by the auth store itself). */
  skipAuthRedirect?: boolean
}

const MUTATING: HttpMethod[] = ['POST', 'PUT', 'PATCH', 'DELETE']

/** Reads the XSRF-TOKEN cookie Laravel sets (via /sanctum/csrf-cookie). */
export function readXsrfToken(cookieString: string): string | null {
  const match = cookieString.split('; ').find(c => c.startsWith('XSRF-TOKEN='))
  return match ? decodeURIComponent(match.slice('XSRF-TOKEN='.length)) : null
}

/** Converts any fetch failure into an ApiError with a user-safe message. */
export function toApiError(error: unknown): ApiError {
  const e = error as { status?: number, statusCode?: number, data?: { message?: string, errors?: ApiValidationErrors } & Record<string, unknown> }
  const status = e?.status ?? e?.statusCode ?? 0

  if (status === 0) {
    return new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }

  const fallback: Record<number, string> = {
    401: 'Your session has expired. Please sign in again.',
    403: 'You do not have permission to do this.',
    404: 'The requested item was not found.',
    419: 'Your session has expired. Please refresh the page.',
    429: 'Too many requests. Please wait a moment and try again.',
  }

  const message = e?.data?.message || fallback[status] || 'Something went wrong. Please try again.'
  return new ApiError(message, status, e?.data?.errors ?? {}, e?.data ?? null)
}

/** Session ended on the server (expired, signed out elsewhere, account disabled): go to the login page. */
function onUnauthenticated(): void {
  const auth = useAuthStore()
  auth.clear()
  const route = useRoute()
  if (!route.meta.guestOnly && !route.meta.public) {
    navigateTo({ path: '/login', query: route.fullPath !== '/' ? { redirect: route.fullPath } : {} })
  }
}

export function useApi() {
  const config = useRuntimeConfig()
  const base = `${config.public.apiBase}/api/v1`

  async function refreshCsrfCookie(): Promise<void> {
    await $fetch(`${config.public.apiBase}/sanctum/csrf-cookie`, { credentials: 'include' })
  }

  async function send<T>(path: string, method: HttpMethod, options: ApiRequestOptions): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' }

    if (MUTATING.includes(method)) {
      if (!readXsrfToken(document.cookie)) await refreshCsrfCookie()
      const token = readXsrfToken(document.cookie)
      if (token) headers['X-XSRF-TOKEN'] = token
    }

    return await $fetch<T>(`${base}${path}`, {
      method,
      body: options.body,
      query: options.query,
      headers,
      credentials: 'include',
    })
  }

  async function request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET'

    try {
      return await send<T>(path, method, options)
    }
    catch (error) {
      let apiError = toApiError(error)

      // 419 = CSRF token expired (e.g. after signing in again in another tab). Refresh it and retry once.
      if (apiError.status === 419 && MUTATING.includes(method)) {
        try {
          await refreshCsrfCookie()
          return await send<T>(path, method, options)
        }
        catch (retryError) {
          apiError = toApiError(retryError)
        }
      }

      if (apiError.status === 401 && !options.skipAuthRedirect) {
        onUnauthenticated()
      }
      throw apiError
    }
  }

  return {
    get: <T>(path: string, query?: Record<string, unknown>) => request<T>(path, { query }),
    post: <T>(path: string, body?: ApiRequestOptions['body']) => request<T>(path, { method: 'POST', body }),
    put: <T>(path: string, body?: ApiRequestOptions['body']) => request<T>(path, { method: 'PUT', body }),
    patch: <T>(path: string, body?: ApiRequestOptions['body']) => request<T>(path, { method: 'PATCH', body }),
    del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
    request,
  }
}
