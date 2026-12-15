<script setup lang="ts">
import type { ApiError, Paginated, SecurityLogEntry } from '~/types/api'

definePageMeta({ permission: 'security_logs.view' })
useHead({ title: 'Security log · Twins Lead Intelligence' })

const api = useApi()
const entries = ref<SecurityLogEntry[]>([])
const meta = ref<Paginated<SecurityLogEntry>['meta'] | null>(null)
const state = ref<'loading' | 'success' | 'error'>('loading')
const error = ref<string | null>(null)
const actions = ref<string[]>([])
const action = ref('')
const page = ref(1)
const expanded = ref<number | null>(null)

const actionOptions = computed(() => [{ value: '', label: 'All events' }, ...actions.value.map(a => ({ value: a, label: humanizeAction(a) }))])

async function load() {
  state.value = 'loading'
  error.value = null
  try {
    const res = await api.get<Paginated<SecurityLogEntry>>('/security-logs', {
      'filter[action]': action.value || undefined,
      'page': page.value,
      'per_page': 50,
    })
    entries.value = res.data
    meta.value = res.meta
    state.value = 'success'
  }
  catch (e) {
    error.value = (e as ApiError).message
    state.value = 'error'
  }
}

watch(action, () => {
  page.value = 1
  load()
})

function goToPage(p: number) {
  page.value = p
  load()
}

const tone = (a: string) => {
  if (/failed|lockout|blocked|deleted|deactivated/.test(a)) return 'danger'
  if (/role_changed|password/.test(a)) return 'warning'
  if (a === 'auth.login' || a === 'user.created' || a === 'user.activated') return 'success'
  return 'neutral'
}

function describeChanges(changes: Record<string, unknown> | null): string[] {
  if (!changes) return []
  return Object.entries(changes).map(([key, value]) => {
    if (value && typeof value === 'object' && 'from' in value && 'to' in value) {
      const v = value as { from: unknown, to: unknown }
      return `${key}: ${String(v.from)} → ${String(v.to)}`
    }
    return `${key}: ${String(value)}`
  })
}

onMounted(() => {
  load()
  api.get<{ data: string[] }>('/security-logs/actions').then(r => actions.value = r.data).catch(() => {})
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">
          Security log
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Sign-ins, failed attempts and changes to team members. Entries can't be edited or deleted.
        </p>
      </div>
      <div class="w-64">
        <SelectField
          v-model="action"
          label="Event type"
          hide-label
          :options="actionOptions"
        />
      </div>
    </div>

    <AppCard>
      <SkeletonBlock
        v-if="state === 'loading' && !entries.length"
        :lines="6"
      />
      <AlertBanner
        v-else-if="state === 'error'"
        title="Couldn't load the security log"
      >
        {{ error }}
        <AppButton
          class="mt-3"
          size="sm"
          variant="secondary"
          @click="load"
        >
          Try again
        </AppButton>
      </AlertBanner>
      <EmptyState
        v-else-if="!entries.length"
        title="No events yet"
        description="Sign-ins and team changes will appear here."
      />
      <div
        v-else
        class="-mx-5 -mt-5 overflow-x-auto"
        :class="{ 'opacity-60': state === 'loading' }"
      >
        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th class="px-5 py-2.5">
                When
              </th>
              <th class="px-5 py-2.5">
                Event
              </th>
              <th class="px-5 py-2.5">
                By
              </th>
              <th class="px-5 py-2.5">
                Details
              </th>
              <th class="px-5 py-2.5">
                IP address
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr
              v-for="e in entries"
              :key="e.id"
              class="align-top hover:bg-canvas"
            >
              <td class="whitespace-nowrap px-5 py-3 text-slate-500">
                {{ formatDateTime(e.created_at) }}
              </td>
              <td class="whitespace-nowrap px-5 py-3">
                <StatusBadge
                  :tone="tone(e.action)"
                  :label="humanizeAction(e.action)"
                />
              </td>
              <td class="px-5 py-3">
                <template v-if="e.user">
                  <p class="font-medium text-navy-900">
                    {{ e.user.name }}
                  </p>
                  <p class="text-xs text-slate-500">
                    {{ e.user.email }}
                  </p>
                </template>
                <span
                  v-else
                  class="text-slate-400"
                >—</span>
              </td>
              <td class="px-5 py-3 text-slate-600">
                <ul
                  v-if="e.changes"
                  class="space-y-0.5 font-mono text-xs"
                >
                  <li
                    v-for="line in describeChanges(e.changes)"
                    :key="line"
                  >
                    {{ line }}
                  </li>
                </ul>
                <span
                  v-else-if="e.subject_type"
                  class="text-xs text-slate-400"
                >{{ e.subject_type }} #{{ e.subject_id }}</span>
              </td>
              <td class="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-500">
                <button
                  type="button"
                  class="hover:text-navy-900"
                  :title="e.user_agent ?? ''"
                  @click="expanded = expanded === e.id ? null : e.id"
                >
                  {{ e.ip_address ?? '—' }}
                </button>
                <p
                  v-if="expanded === e.id"
                  class="mt-1 max-w-xs whitespace-normal break-words text-[11px] text-slate-400"
                >
                  {{ e.user_agent }}
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        v-if="meta && entries.length"
        class="mt-4"
        :meta="meta"
        @change="goToPage"
      />
    </AppCard>
  </div>
</template>
