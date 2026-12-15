import { useAuthStore } from '~/stores/auth'

/**
 * Runs before every page:
 *  - asks the API once who is signed in;
 *  - sends guests to /login (keeping the page they wanted);
 *  - keeps signed-in users away from the login pages;
 *  - blocks pages whose permission the user doesn't have.
 * This only shapes the UI — the API enforces every permission itself.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()

  if (!auth.checked) {
    try {
      await auth.fetchUser()
    }
    catch {
      // API unreachable: let guest pages render; protected pages fall through to the login page.
      auth.checked = true
    }
  }

  if (to.meta.public) {
    return
  }

  if (to.meta.guestOnly) {
    return auth.isSignedIn ? navigateTo('/') : undefined
  }

  if (!auth.isSignedIn) {
    return navigateTo({ path: '/login', query: to.fullPath !== '/' ? { redirect: to.fullPath } : {} })
  }

  if (to.meta.permission && !auth.can(to.meta.permission)) {
    return navigateTo('/forbidden')
  }
})
