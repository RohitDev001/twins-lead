<script setup lang="ts">
import type { ApiError, ImportBatch } from '~/types/api'

definePageMeta({ permission: 'businesses.import' })
useHead({ title: 'Import · Twins Lead Intelligence' })

const route = useRoute()
const batch = ref<ImportBatch | null>(null)
const state = ref<'loading' | 'success' | 'error' | 'missing'>('loading')
const error = ref<string | null>(null)
const waitingSince = ref<number | null>(null)
const now = ref(Date.now())
let timer: ReturnType<typeof setTimeout> | undefined

const uuid = computed(() => String(route.params.uuid))
const finished = computed(() => batch.value?.status === 'completed' || batch.value?.status === 'failed')
const stuck = computed(() => batch.value?.status === 'queued' && waitingSince.value !== null && now.value - waitingSince.value > 15000)

async function poll() {
  try {
    batch.value = await useApi().get<ImportBatch>(`/imports/${uuid.value}`)
    state.value = 'success'
    now.value = Date.now()
    if (batch.value.status === 'queued') waitingSince.value ??= Date.now()
    else waitingSince.value = null
  }
  catch (e) {
    const err = e as ApiError
    state.value = err.status === 404 ? 'missing' : 'error'
    error.value = err.message
    return
  }
  if (!finished.value) timer = setTimeout(poll, 2000)
}

onMounted(poll)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="space-y-6">
    <NuxtLink
      to="/imports"
      class="text-sm text-slate-500 hover:text-navy-900"
    >← Imports</NuxtLink>

    <SkeletonBlock
      v-if="state === 'loading'"
      :lines="4"
    />
    <AppCard v-else-if="state === 'missing'">
      <EmptyState
        title="Import not found"
        description="It may belong to someone else."
      />
    </AppCard>
    <AlertBanner
      v-else-if="state === 'error'"
      title="Couldn't load this import"
    >
      {{ error }}
    </AlertBanner>

    <template v-else-if="batch">
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="text-2xl font-semibold tracking-tight">
          {{ batch.filename }}
        </h1>
        <ImportStatusBadge :status="batch.status" />
      </div>

      <AppCard>
        <div class="flex items-center justify-between text-sm">
          <span class="text-slate-600">
            {{ batch.processed_rows.toLocaleString() }} of {{ batch.total_rows.toLocaleString() }} rows processed
          </span>
          <span class="font-medium text-navy-900">{{ batch.progress_pct }}%</span>
        </div>
        <div
          class="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          :aria-valuenow="batch.progress_pct"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div
            class="h-full rounded-full transition-all duration-500"
            :class="batch.status === 'failed' ? 'bg-danger-600' : 'bg-brand-600'"
            :style="{ width: `${batch.progress_pct}%` }"
          />
        </div>

        <AlertBanner
          v-if="stuck"
          class="mt-4"
          tone="warning"
          title="Waiting for the queue worker"
        >
          Imports run in the background. Make sure this is running in a terminal in the <code>api</code> folder:
          <code class="mt-1 block font-mono text-xs">php artisan queue:work --queue=imports,discovery,default</code>
        </AlertBanner>
        <AlertBanner
          v-if="batch.status === 'failed'"
          class="mt-4"
          :title="batch.error ?? 'The import failed.'"
        />

        <dl class="mt-6 grid gap-4 sm:grid-cols-4">
          <div class="rounded-card border border-line p-4">
            <dt class="text-xs text-slate-500">
              Imported
            </dt>
            <dd class="mt-1 text-2xl font-semibold text-success-600">
              {{ batch.imported.toLocaleString() }}
            </dd>
          </div>
          <div class="rounded-card border border-line p-4">
            <dt class="text-xs text-slate-500">
              Already in the database
            </dt>
            <dd class="mt-1 text-2xl font-semibold text-warning-600">
              {{ batch.duplicates.toLocaleString() }}
            </dd>
          </div>
          <div class="rounded-card border border-line p-4">
            <dt class="text-xs text-slate-500">
              Not imported (errors)
            </dt>
            <dd class="mt-1 text-2xl font-semibold text-danger-600">
              {{ batch.failed.toLocaleString() }}
            </dd>
          </div>
          <div class="rounded-card border border-line p-4">
            <dt class="text-xs text-slate-500">
              Contacts added
            </dt>
            <dd class="mt-1 text-2xl font-semibold text-navy-900">
              {{ batch.contacts_added.toLocaleString() }}
            </dd>
          </div>
        </dl>

        <div
          v-if="finished"
          class="mt-6 flex flex-wrap gap-2"
        >
          <NuxtLink
            v-if="batch.imported"
            :to="`/businesses?import=${batch.uuid}`"
          >
            <AppButton>View imported businesses</AppButton>
          </NuxtLink>
          <a
            v-if="batch.has_error_file"
            :href="`/api/v1/imports/${batch.uuid}/errors.csv`"
          >
            <AppButton variant="secondary">Download rows that weren't imported</AppButton>
          </a>
          <NuxtLink to="/duplicates">
            <AppButton variant="ghost">Check possible duplicates</AppButton>
          </NuxtLink>
        </div>
        <p
          v-if="finished && batch.has_error_file"
          class="mt-3 text-xs text-slate-500"
        >
          The download has your original columns plus a "Problem" column. Fix the rows and import that file again.
        </p>
      </AppCard>
    </template>
  </div>
</template>
