<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import type { ApiError, AuditJob, BusinessAudits, WebsiteAuditSummary } from '~/types/api'

const props = defineProps<{ businessUuid: string, hasWebsite: boolean, domain: string | null }>()
const emit = defineEmits<{ completed: [] }>()

const auth = useAuthStore()
const toast = useToast()

const audits = ref<WebsiteAuditSummary[]>([])
const job = ref<AuditJob | null>(null)
const lastFailed = ref<AuditJob | null>(null)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const starting = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

const canRun = computed(() => auth.can('audits.run'))
const latest = computed(() => audits.value[0] ?? null)
const history = computed(() => audits.value.slice(1, 6))
const running = computed(() => job.value && (job.value.status === 'queued' || job.value.status === 'running'))

async function load() {
  try {
    const res = await useApi().get<BusinessAudits>(`/businesses/${props.businessUuid}/audits`)
    audits.value = res.data
    job.value = res.active_job
    lastFailed.value = res.last_failed_job
    state.value = 'ready'
    if (running.value) poll()
  }
  catch {
    state.value = 'error'
  }
}

async function poll() {
  clearTimeout(timer)
  if (!job.value) return
  timer = setTimeout(async () => {
    try {
      job.value = await useApi().get<AuditJob>(`/audit-jobs/${job.value!.uuid}`)
    }
    catch {
      // network hiccup: keep polling
    }
    if (job.value?.status === 'completed') {
      toast.success('Website audit finished.')
      job.value = null
      await load()
      emit('completed')
    }
    else if (job.value?.status === 'failed') {
      lastFailed.value = job.value
      job.value = null
    }
    else {
      poll()
    }
  }, 2500)
}

async function run() {
  starting.value = true
  try {
    job.value = await useApi().post<AuditJob>(`/businesses/${props.businessUuid}/audits`)
    lastFailed.value = null
    poll()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    starting.value = false
  }
}

watch(() => props.businessUuid, load)
onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <AppCard
    title="Website audit"
    :description="latest ? `Last audited ${formatDateTime(latest.audited_at)}` : 'Performance, SEO, mobile, technical, accessibility and conversion checks with evidence.'"
  >
    <template #actions>
      <AppButton
        v-if="canRun && hasWebsite && !running"
        size="sm"
        :variant="latest ? 'secondary' : 'primary'"
        :loading="starting"
        @click="run"
      >
        {{ latest ? 'Run again' : 'Run audit' }}
      </AppButton>
    </template>

    <SkeletonBlock
      v-if="state === 'loading'"
      :lines="3"
    />

    <AlertBanner
      v-else-if="state === 'error'"
      title="Couldn't load the audits"
    >
      <AppButton
        class="mt-2"
        size="sm"
        variant="secondary"
        @click="load"
      >
        Try again
      </AppButton>
    </AlertBanner>

    <div
      v-else
      class="space-y-4"
    >
      <AuditProgress
        v-if="running && job"
        :job="job"
      />

      <AlertBanner
        v-if="lastFailed && !running"
        title="The last audit could not run"
      >
        {{ lastFailed.error }}
      </AlertBanner>

      <EmptyState
        v-if="!latest && !running"
        :title="hasWebsite ? 'Not audited yet' : 'No website to audit'"
        :description="hasWebsite
          ? `Run an audit to check ${domain ?? 'the website'} for speed, SEO, mobile, security and conversion problems.`
          : 'Add the website address to this business (Edit) to run an audit.'"
      />

      <template v-if="latest">
        <AlertBanner
          v-if="!latest.reachable && latest.down_reason === 'dns'"
          title="Domain no longer exists — verify first"
        >
          The domain does not exist any more. The business may have closed or moved. Call or check their listing before pitching.
        </AlertBanner>
        <AlertBanner
          v-else-if="!latest.reachable"
          title="The website was not loading"
        >
          We tried several times and the site did not respond. That itself is worth raising with the business.
        </AlertBanner>

        <div
          v-else
          class="flex flex-wrap items-center gap-6"
        >
          <div class="flex items-center gap-3">
            <HealthScore
              :score="latest.health_score"
              size="lg"
              label="Website health"
            />
            <div>
              <p class="text-xs uppercase tracking-wide text-slate-500">
                Website health
              </p>
              <p class="text-sm text-navy-900">
                <span class="font-semibold text-danger-600">{{ latest.issues.high }}</span> critical ·
                <span class="font-semibold text-warning-600">{{ latest.issues.medium }}</span> medium ·
                <span class="font-semibold text-slate-600">{{ latest.issues.low }}</span> minor
              </p>
              <p
                v-if="latest.platforms.length"
                class="mt-0.5 text-xs text-slate-500"
              >
                Built with {{ latest.platforms.join(', ') }}
              </p>
            </div>
          </div>
          <dl class="grid flex-1 grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            <div
              v-for="c in AUDIT_CATEGORIES"
              :key="c.key"
              class="flex items-center gap-2"
            >
              <HealthScore :score="latest.scores[c.key]" />
              <dt class="text-slate-600">
                {{ c.label }}
              </dt>
            </div>
          </dl>
        </div>

        <NuxtLink
          :to="`/audits/${latest.uuid}`"
          class="inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          See all findings and evidence →
        </NuxtLink>

        <div
          v-if="history.length"
          class="border-t border-line pt-3"
        >
          <p class="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
            Earlier audits
          </p>
          <ul class="space-y-1 text-sm">
            <li
              v-for="a in history"
              :key="a.uuid"
            >
              <NuxtLink
                :to="`/audits/${a.uuid}`"
                class="text-slate-600 hover:text-navy-900"
              >
                {{ formatDateTime(a.audited_at) }} — health
                <span class="font-mono">{{ a.reachable ? (a.health_score ?? '–') : (a.down_reason === 'dns' ? 'domain gone' : 'site down') }}</span>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </template>
    </div>
  </AppCard>
</template>
