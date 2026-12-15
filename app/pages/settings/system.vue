<script setup lang="ts">
import { useSystemStore } from '~/stores/system'
import type { ApiError } from '~/types/api'

definePageMeta({ permission: 'system.manage' })
useHead({ title: 'System · Twins Lead Intelligence' })

interface QueueRow { name: string, label: string, waiting: number | null, oldest_waiting_at: string | null, failed: number }
interface FailedJob { uuid: string, queue: string, job: string, attempts: number | null, error: string, failed_at: string | null }

const system = useSystemStore()
const toast = useToast()
const queues = ref<{ driver: string, worker_command: string, queues: QueueRow[] } | null>(null)
const failed = ref<FailedJob[]>([])
const busy = ref<string | null>(null)

async function loadJobs() {
  try {
    const [q, f] = await Promise.all([
      useApi().get<{ driver: string, worker_command: string, queues: QueueRow[] }>('/system/queues'),
      useApi().get<{ data: FailedJob[] }>('/system/failed-jobs'),
    ])
    queues.value = q
    failed.value = f.data
  }
  catch {
    // the health card still works without these
  }
}

async function act(key: string, fn: () => Promise<unknown>, success: string) {
  busy.value = key
  try {
    await fn()
    toast.success(success)
    await loadJobs()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    busy.value = null
  }
}

const retry = (j: FailedJob) => act(`retry-${j.uuid}`, () => useApi().post(`/system/failed-jobs/${j.uuid}/retry`), 'The job is back in the queue.')
const forget = (j: FailedJob) => act(`forget-${j.uuid}`, () => useApi().del(`/system/failed-jobs/${j.uuid}`), 'Failed job deleted.')
const retryAll = () => act('all', () => useApi().post('/system/failed-jobs/retry-all'), 'All failed jobs are back in the queue.')

onMounted(() => {
  system.fetchHealth()
  loadJobs()
})

const labels: Record<string, string> = { database: 'Database (MySQL)', cache: 'Cache' }
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">
        System
      </h1>
      <p class="mt-1 text-sm text-slate-500">
        API health, background job queues and failed jobs.
      </p>
    </div>

    <AppCard
      title="API health"
      description="Data comes from GET /api/v1/health"
    >
      <template #actions>
        <AppButton
          variant="secondary"
          size="sm"
          :loading="system.state === 'loading'"
          @click="system.fetchHealth()"
        >
          Refresh
        </AppButton>
      </template>

      <SkeletonBlock
        v-if="system.state === 'loading' || system.state === 'idle'"
        :lines="3"
      />

      <AlertBanner
        v-else-if="system.state === 'error'"
        title="API not reachable"
      >
        {{ system.error }}
        <span class="mt-1 block">Make sure the Laravel site is running in Herd and NUXT_API_PROXY_TARGET points to it.</span>
      </AlertBanner>

      <template v-else-if="system.health">
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <StatusBadge
            :tone="system.health.status === 'ok' ? 'success' : 'warning'"
            :label="system.health.status === 'ok' ? 'All systems operational' : 'Degraded'"
          />
          <span class="text-xs text-slate-500">API v{{ system.health.version }} · checked {{ new Date(system.health.time).toLocaleString() }}</span>
        </div>

        <EmptyState
          v-if="Object.keys(system.health.checks).length === 0"
          title="No checks reported"
          description="The API responded but returned no component checks."
        />
        <ul
          v-else
          class="divide-y divide-line rounded-card border border-line"
        >
          <li
            v-for="(value, key) in system.health.checks"
            :key="key"
            class="flex items-center justify-between px-4 py-3 text-sm"
          >
            <span class="font-medium text-navy-900">{{ labels[key] ?? key }}</span>
            <StatusBadge
              :tone="value === 'up' ? 'success' : 'danger'"
              :label="value === 'up' ? 'Up' : 'Down'"
            />
          </li>
        </ul>
      </template>
    </AppCard>

    <AppCard
      v-if="queues"
      title="Background queues"
      :description="`Driver: ${queues.driver}. The worker must be running for audits, scoring, imports and discovery.`"
    >
      <template #actions>
        <AppButton
          size="sm"
          variant="secondary"
          @click="loadJobs"
        >
          Refresh
        </AppButton>
      </template>
      <ul class="divide-y divide-line rounded-card border border-line text-sm">
        <li
          v-for="q in queues.queues"
          :key="q.name"
          class="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
        >
          <span>
            <span class="font-medium text-navy-900">{{ q.label }}</span>
            <span class="ml-1 font-mono text-xs text-slate-400">{{ q.name }}</span>
          </span>
          <span class="flex items-center gap-3 text-xs text-slate-600">
            <span v-if="q.waiting !== null">
              {{ q.waiting }} waiting<template v-if="q.oldest_waiting_at"> · oldest {{ formatDateTime(q.oldest_waiting_at) }}</template>
            </span>
            <StatusBadge
              v-if="q.failed"
              tone="danger"
              :label="`${q.failed} failed`"
            />
          </span>
        </li>
      </ul>
      <p class="mt-3 text-xs text-slate-500">
        Worker command: <code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono">{{ queues.worker_command }}</code>
      </p>
    </AppCard>

    <AppCard
      v-if="queues"
      title="Failed jobs"
      description="Jobs that kept failing after all their retries. Retry puts them back in the queue."
    >
      <template #actions>
        <AppButton
          v-if="failed.length > 1"
          size="sm"
          :loading="busy === 'all'"
          @click="retryAll"
        >
          Retry all
        </AppButton>
      </template>
      <EmptyState
        v-if="!failed.length"
        title="No failed jobs"
        description="Everything that ran in the background finished."
      />
      <ul
        v-else
        class="-my-3 divide-y divide-line"
      >
        <li
          v-for="j in failed"
          :key="j.uuid"
          class="flex flex-wrap items-start justify-between gap-3 py-3 text-sm"
        >
          <div class="min-w-0">
            <p class="font-medium text-navy-900">
              {{ j.job }} <span class="ml-1 font-mono text-xs font-normal text-slate-400">{{ j.queue }}</span>
            </p>
            <p class="mt-0.5 break-words text-xs text-danger-600">
              {{ j.error }}
            </p>
            <p class="mt-0.5 text-xs text-slate-500">
              Failed {{ formatDateTime(j.failed_at) }}<template v-if="j.attempts">
                after {{ j.attempts }} {{ j.attempts === 1 ? 'try' : 'tries' }}
              </template>
            </p>
          </div>
          <div class="flex gap-1">
            <AppButton
              size="sm"
              variant="secondary"
              :loading="busy === `retry-${j.uuid}`"
              @click="retry(j)"
            >
              Retry
            </AppButton>
            <AppButton
              size="sm"
              variant="ghost"
              class="text-danger-600 hover:bg-danger-50"
              :loading="busy === `forget-${j.uuid}`"
              @click="forget(j)"
            >
              Delete
            </AppButton>
          </div>
        </li>
      </ul>
    </AppCard>
  </div>
</template>
