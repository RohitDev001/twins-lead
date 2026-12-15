<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useDuplicatesStore } from '~/stores/duplicates'

const route = useRoute()
const auth = useAuthStore()
const duplicates = useDuplicatesStore()
const toast = useToast()
const sidebarOpen = ref(false)
const menuOpen = ref(false)
const signingOut = ref(false)

// Only modules that actually exist are listed; new items are added as each milestone ships.
const sections = [
  {
    label: null,
    items: [
      { label: 'Dashboard', to: '/', permission: 'dashboard.view' },
      { label: 'Today', to: '/today', permission: 'leads.view' },
      { label: 'Businesses', to: '/businesses', permission: 'businesses.view' },
      { label: 'Tasks', to: '/tasks', permission: 'leads.view' },
      { label: 'Quick audit', to: '/audits', permission: 'audits.run' },
      { label: 'Find businesses', to: '/discovery', permission: 'discovery.run' },
      { label: 'Duplicates', to: '/duplicates', permission: 'businesses.merge' },
      { label: 'Imports', to: '/imports', permission: 'businesses.import' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Team members', to: '/settings/users', permission: 'users.manage' },
      { label: 'Lead scoring', to: '/settings/scoring', permission: 'scoring.manage' },
      { label: 'Do not contact', to: '/settings/privacy', permission: 'privacy.manage' },
      { label: 'Security log', to: '/settings/security-log', permission: 'security_logs.view' },
      { label: 'System', to: '/settings/system', permission: 'system.manage' },
    ],
  },
]

const navigation = computed(() => sections
  .map(s => ({ ...s, items: s.items.filter(i => !i.permission || auth.can(i.permission)) }))
  .filter(s => s.items.length > 0))

async function signOut() {
  signingOut.value = true
  try {
    await auth.logout()
  }
  catch {
    // Session is cleared locally either way.
  }
  finally {
    signingOut.value = false
  }
  toast.info('You have been signed out.')
  await navigateTo('/login')
}

function onDocumentClick(e: MouseEvent) {
  if (!(e.target as HTMLElement).closest('[data-user-menu]')) menuOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  if (auth.can('businesses.merge')) duplicates.refreshCount()
})
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))

watch(() => route.fullPath, () => {
  sidebarOpen.value = false
  menuOpen.value = false
})
</script>

<template>
  <div class="min-h-screen lg:flex">
    <!-- Mobile top bar -->
    <div class="flex h-14 items-center justify-between bg-navy-900 px-4 lg:hidden">
      <span class="text-sm font-semibold text-white">Twins Lead Intelligence</span>
      <button
        type="button"
        class="rounded-control p-2 text-slate-200 hover:bg-navy-800"
        :aria-expanded="sidebarOpen"
        aria-controls="sidebar"
        aria-label="Toggle navigation"
        @click="sidebarOpen = !sidebarOpen"
      >
        <svg
          viewBox="0 0 24 24"
          class="size-5"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        ><path d="M4 6h16M4 12h16M4 18h16" /></svg>
      </button>
    </div>

    <aside
      id="sidebar"
      class="flex-col bg-navy-900 text-slate-300 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0"
      :class="sidebarOpen ? 'flex' : 'hidden'"
    >
      <div class="hidden h-16 items-center gap-3 border-b border-navy-800 px-5 lg:flex">
        <div class="grid size-8 place-items-center rounded-md bg-brand-600 text-sm font-bold text-white">
          TL
        </div>
        <div class="leading-tight">
          <p class="text-sm font-semibold text-white">
            Twins Lead
          </p>
          <p class="text-xs text-slate-400">
            Intelligence
          </p>
        </div>
      </div>
      <nav
        class="flex-1 space-y-6 overflow-y-auto p-3"
        aria-label="Main"
      >
        <div
          v-for="section in navigation"
          :key="section.label ?? 'main'"
        >
          <p
            v-if="section.label"
            class="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            {{ section.label }}
          </p>
          <div class="space-y-1">
            <NuxtLink
              v-for="item in section.items"
              :key="item.to"
              :to="item.to"
              class="block rounded-control px-3 py-2 text-sm font-medium transition-colors hover:bg-navy-800 hover:text-white"
              :active-class="item.to === '/' ? '' : 'bg-navy-800 text-white'"
              exact-active-class="bg-navy-800 text-white"
            >
              <span class="flex items-center justify-between gap-2">
                {{ item.label }}
                <span
                  v-if="item.to === '/duplicates' && duplicates.pending"
                  class="rounded-full bg-danger-600 px-1.5 text-xs font-semibold text-white"
                  :aria-label="`${duplicates.pending} to review`"
                >{{ duplicates.pending }}</span>
              </span>
            </NuxtLink>
          </div>
        </div>
      </nav>
    </aside>

    <div class="min-w-0 flex-1">
      <header class="flex h-16 items-center justify-end gap-2 border-b border-line bg-surface px-4 sm:px-8">
        <NotificationBell v-if="auth.user" />
        <div
          v-if="auth.user"
          class="relative"
          data-user-menu
        >
          <button
            type="button"
            class="flex items-center gap-3 rounded-control px-2 py-1.5 text-left hover:bg-slate-50"
            :aria-expanded="menuOpen"
            aria-haspopup="menu"
            @click="menuOpen = !menuOpen"
          >
            <span class="grid size-8 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
              {{ initials(auth.user.name) }}
            </span>
            <span class="hidden leading-tight sm:block">
              <span class="block text-sm font-medium text-navy-900">{{ auth.user.name }}</span>
              <span class="block text-xs text-slate-500">{{ auth.user.role ?? 'No role' }}</span>
            </span>
            <svg
              viewBox="0 0 20 20"
              class="size-4 text-slate-400"
              fill="currentColor"
              aria-hidden="true"
            ><path d="M5.5 7.5L10 12l4.5-4.5" /></svg>
          </button>
          <div
            v-if="menuOpen"
            role="menu"
            class="absolute right-0 z-40 mt-2 w-56 rounded-card border border-line bg-surface py-1 shadow-lg"
          >
            <p class="truncate border-b border-line px-4 py-2 text-xs text-slate-500">
              {{ auth.user.email }}
            </p>
            <NuxtLink
              to="/account"
              role="menuitem"
              class="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              My account
            </NuxtLink>
            <button
              type="button"
              role="menuitem"
              class="block w-full px-4 py-2 text-left text-sm text-danger-600 hover:bg-danger-50 disabled:opacity-60"
              :disabled="signingOut"
              @click="signOut"
            >
              {{ signingOut ? 'Signing out…' : 'Sign out' }}
            </button>
          </div>
        </div>
      </header>
      <main class="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <slot />
      </main>
    </div>
  </div>
</template>
