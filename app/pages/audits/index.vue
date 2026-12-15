<script setup lang="ts">
import type { ApiError, AuditJob, QuickAuditRow } from '~/types/api'

definePageMeta({ permission: 'audits.run' })
useHead({ title: 'Quick audit · Twins Lead Intelligence' })

const toast = useToast()
const url = ref('')
const error = ref<string | null>(null)
const starting = ref(false)
const job = ref<AuditJob | null>(null)
const rows = ref<QuickAuditRow[]>([])
const loaded = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function loadList() {
  try {
    rows.value = (await useApi().get<{ data: QuickAuditRow[] }>('/audits/quick')).data
  }
  finally {
    loaded.value = true
  }
}

async function start() {
  starting.value = true
  error.value = null
  try {
    job.value = await useApi().post<AuditJob>('/audits/quick', { url: url.value })
    poll()
    loadList()
  }
  catch (e) {
    const err = e as ApiError
    error.value = err.errors?.url?.[0] ?? err.message
  }
  finally {
    starting.value = false
  }
}

function poll() {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    if (!job.value) return
    try {
      job.value = await useApi().get<AuditJob>(`/audit-jobs/${job.value.uuid}`)
    }
    catch {
      // keep polling
    }
    if (job.value?.status === 'completed' && job.value.website_audit_uuid) {
      toast.success('Audit finished.')
      await navigateTo(`/audits/${job.value.website_audit_uuid}`)
    }
    else if (job.value?.status === 'failed') {
      error.value = job.value.error
      job.value = null
      loadList()
    }
    else {
      poll()
    }
  }, 2500)
}

const toDelete = ref<QuickAuditRow | null>(null)
const deleting = ref(false)

async function confirmDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await useApi().del(`/audit-jobs/${toDelete.value.uuid}`)
    toast.success('Quick audit deleted.')
    toDelete.value = null
    await loadList()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    deleting.value = false
  }
}

const running = computed(() => job.value && (job.value.status === 'queued' || job.value.status === 'running'))
const host = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '')

onMounted(async () => {
  await loadList()
  // Re-attach to an audit still running from an earlier visit.
  const active = rows.value.find(r => r.status === 'queued' || r.status === 'running')
  if (active) {
    job.value = { ...active, business: active.business ?? undefined }
    poll()
  }
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">
        Quick audit
      </h1>
      <p class="mt-1 max-w-2xl text-sm text-slate-500">
        Check any website without adding it to your businesses — the same 48 checks, mobile and desktop speed tests and screenshots.
        If it's a good lead, add it as a business from the report.
      </p>
    </div>

    <AppCard>
      <form
        class="flex flex-wrap items-end gap-3"
        @submit.prevent="start"
      >
        <div class="min-w-[16rem] flex-1">
          <TextField
            v-model="url"
            label="Website address"
            placeholder="https://example.com"
            :error="error"
            :disabled="!!running"
            required
          />
        </div>
        <AppButton
          type="submit"
          :loading="starting"
          :disabled="!!running || !url.trim()"
        >
          Audit
        </AppButton>
      </form>
      <AuditProgress
        v-if="running && job"
        class="mt-4"
        :job="job"
      />
    </AppCard>

    <AppCard
      title="Recent quick audits"
      description="Kept here so you can open the report again later."
    >
      <SkeletonBlock
        v-if="!loaded"
        :lines="3"
      />
      <EmptyState
        v-else-if="!rows.length"
        title="No quick audits yet"
        description="Paste a website address above to check it."
      />
      <ul
        v-else
        class="-my-3 divide-y divide-line"
      >
        <li
          v-for="r in rows"
          :key="r.uuid"
          class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
        >
          <div class="flex min-w-0 items-center gap-3">
            <HealthScore
              v-if="r.audit?.reachable"
              :score="r.audit.health_score"
            />
            <span
              v-else-if="r.audit"
              class="w-10 text-xs font-medium text-danger-600"
            >Down</span>
            <span
              v-else
              class="w-10"
            />
            <div class="min-w-0">
              <NuxtLink
                v-if="r.audit"
                :to="`/audits/${r.audit.uuid}`"
                class="block truncate font-medium text-navy-900 hover:text-brand-600"
              >{{ host(r.url) }}</NuxtLink>
              <span
                v-else
                class="block truncate font-medium text-navy-900"
              >{{ host(r.url) }}</span>
              <span class="text-xs text-slate-500">
                {{ formatDateTime(r.finished_at ?? r.queued_at) }}
                <template v-if="r.requested_by"> · {{ r.requested_by.name }}</template>
              </span>
            </div>
          </div>
          <div class="flex items-center gap-3 text-xs">
            <NuxtLink
              v-if="r.business"
              :to="`/businesses/${r.business.uuid}`"
              class="text-brand-600 hover:text-brand-700"
            >Added as {{ r.business.name }}</NuxtLink>
            <span
              v-else-if="r.status === 'failed'"
              class="text-danger-600"
              :title="r.error ?? undefined"
            >Failed</span>
            <span
              v-else-if="r.status !== 'completed'"
              class="text-slate-500"
            >{{ r.progress_pct }}% · {{ r.current_step }}</span>
            <span
              v-else-if="r.audit"
              class="text-slate-600"
            >{{ r.audit.issues.high }} critical · {{ r.audit.issues.medium }} medium</span>
            <AppButton
              v-if="!r.business && (r.status === 'completed' || r.status === 'failed')"
              size="sm"
              variant="ghost"
              class="text-danger-600 hover:bg-danger-50"
              :aria-label="`Delete the quick audit of ${host(r.url)}`"
              @click="toDelete = r"
            >
              Delete
            </AppButton>
          </div>
        </li>
      </ul>
    </AppCard>

    <AppModal
      :open="!!toDelete"
      title="Delete this quick audit?"
      size="sm"
      @update:open="v => { if (!v) toDelete = null }"
    >
      <p class="text-sm text-slate-600">
        The audit of <strong class="text-navy-900">{{ host(toDelete?.url ?? '') }}</strong> from {{ formatDateTime(toDelete?.finished_at ?? toDelete?.queued_at) }} and its screenshots will be deleted.
      </p>
      <template #footer>
        <AppButton
          variant="secondary"
          @click="toDelete = null"
        >
          Cancel
        </AppButton>
        <AppButton
          variant="danger"
          :loading="deleting"
          @click="confirmDelete"
        >
          Delete
        </AppButton>
      </template>
    </AppModal>
  </div>
</template>
