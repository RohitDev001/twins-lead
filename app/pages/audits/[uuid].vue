<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import type { ApiError, AuditCategory, AuditCheck, WebsiteAuditDetail } from '~/types/api'

definePageMeta({ permission: 'audits.view' })

const route = useRoute()
const config = useRuntimeConfig()

const uuid = computed(() => String(route.params.uuid))
const audit = ref<WebsiteAuditDetail | null>(null)
const state = ref<'loading' | 'success' | 'error' | 'missing'>('loading')
const error = ref<string | null>(null)
const view = ref<'issues' | 'passed' | 'skipped'>('issues')
const category = ref<AuditCategory | ''>('')
const device = ref<'mobile' | 'desktop'>('mobile')

useHead(() => ({ title: `Audit · ${audit.value?.business?.name ?? audit.value?.url.replace(/^https?:\/\//, '') ?? 'Website'} · Twins Lead Intelligence` }))

const auth = useAuthStore()
const addOpen = ref(false)

const deleteOpen = ref(false)
const deleting = ref(false)

async function confirmDelete() {
  if (!audit.value) return
  deleting.value = true
  try {
    await useApi().del(`/audits/${audit.value.uuid}`)
    useToast().success('Audit deleted.')
    await navigateTo(audit.value.business ? `/businesses/${audit.value.business.uuid}` : '/audits')
  }
  catch (e) {
    useToast().error((e as ApiError).message)
  }
  finally {
    deleting.value = false
  }
}

async function onAdded(business: { uuid: string, name: string }) {
  await navigateTo(`/businesses/${business.uuid}`)
}

async function load() {
  state.value = 'loading'
  try {
    audit.value = await useApi().get<WebsiteAuditDetail>(`/audits/${uuid.value}`)
    state.value = 'success'
  }
  catch (e) {
    const err = e as ApiError
    state.value = err.status === 404 ? 'missing' : 'error'
    error.value = err.message
  }
}

const severityRank: Record<string, number> = { high: 0, medium: 1, low: 2 }
const statusRank: Record<string, number> = { fail: 0, warn: 1 }

function inView(c: AuditCheck): boolean {
  if (view.value === 'issues') return c.status === 'fail' || c.status === 'warn'
  if (view.value === 'passed') return c.status === 'pass'
  return c.status === 'not_applicable' || c.status === 'error'
}

const visible = computed(() => (audit.value?.checks ?? [])
  .filter(c => inView(c) && (!category.value || c.category === category.value))
  .sort((a, b) => (statusRank[a.status] ?? 2) - (statusRank[b.status] ?? 2) || (severityRank[a.severity ?? 'low'] ?? 3) - (severityRank[b.severity ?? 'low'] ?? 3)))

const counts = computed(() => {
  const checks = (audit.value?.checks ?? []).filter(c => !category.value || c.category === category.value)
  return {
    issues: checks.filter(c => c.status === 'fail' || c.status === 'warn').length,
    passed: checks.filter(c => c.status === 'pass').length,
    skipped: checks.filter(c => c.status === 'not_applicable' || c.status === 'error').length,
  }
})

function issuesIn(cat: AuditCategory): number {
  return (audit.value?.checks ?? []).filter(c => c.category === cat && (c.status === 'fail' || c.status === 'warn')).length
}

const screenshotUrl = computed(() => audit.value?.has_screenshot ? `${config.public.apiBase}/api/v1/audits/${audit.value.uuid}/screenshot` : null)
const desktopScreenshotUrl = computed(() => audit.value?.has_desktop_screenshot ? `${config.public.apiBase}/api/v1/audits/${audit.value.uuid}/screenshot?device=desktop` : null)


function kb(bytes: number | null): string {
  if (bytes === null) return '–'
  return bytes > 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}

watch(uuid, load)
onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <NuxtLink
      :to="audit?.business ? `/businesses/${audit.business.uuid}` : '/audits'"
      class="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"
    >
      ← {{ audit?.business?.name ?? 'Quick audits' }}
    </NuxtLink>

    <SkeletonBlock
      v-if="state === 'loading' && !audit"
      :lines="8"
    />

    <AppCard v-else-if="state === 'missing'">
      <EmptyState
        title="Audit not found"
        description="It may belong to a business that isn't assigned to you."
      />
    </AppCard>

    <AlertBanner
      v-else-if="state === 'error'"
      title="Couldn't load this audit"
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

    <template v-else-if="audit">
      <!-- Header -->
      <div class="flex flex-wrap items-start justify-between gap-6">
        <div class="min-w-0">
          <h1 class="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">
            Website audit
            <StatusBadge
              v-if="audit.is_quick"
              tone="neutral"
              label="Quick audit"
            />
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            <a
              :href="audit.final_url ?? audit.url"
              target="_blank"
              rel="noopener noreferrer nofollow"
              class="font-medium text-brand-600 hover:text-brand-700"
            >{{ (audit.final_url ?? audit.url).replace(/^https?:\/\//, '') }} ↗</a>
            · {{ formatDateTime(audit.audited_at) }}
          </p>
          <dl class="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
            <div v-if="audit.http_status">
              <dt class="inline">
                HTTP
              </dt> <dd class="inline font-mono text-navy-900">
                {{ audit.http_status }}
              </dd>
            </div>
            <div v-if="audit.ttfb_ms !== null">
              <dt class="inline">
                Server response
              </dt> <dd class="inline font-mono text-navy-900">
                {{ (audit.ttfb_ms / 1000).toFixed(1) }}s
              </dd>
            </div>
            <div v-if="audit.page_bytes !== null">
              <dt class="inline">
                HTML size
              </dt> <dd class="inline font-mono text-navy-900">
                {{ kb(audit.page_bytes) }}
              </dd>
            </div>
            <div v-if="audit.ip_address">
              <dt class="inline">
                IP
              </dt> <dd class="inline font-mono text-navy-900">
                {{ audit.ip_address }}
              </dd>
            </div>
            <div v-if="audit.platforms.length">
              <dt class="inline">
                Built with
              </dt> <dd class="inline text-navy-900">
                {{ audit.platforms.join(', ') }}
              </dd>
            </div>
            <div
              v-for="(v, k) in audit.tech"
              v-show="['server', 'wordpress', 'php', 'jquery'].includes(String(k))"
              :key="k"
            >
              <dt class="inline capitalize">
                {{ k }}
              </dt> <dd class="inline font-mono text-navy-900">
                {{ v }}
              </dd>
            </div>
          </dl>
          <p
            v-if="audit.redirect_chain.length"
            class="mt-2 text-xs text-slate-500"
          >
            Redirects: <span
              v-for="r in audit.redirect_chain"
              :key="r.url"
              class="font-mono"
            >{{ r.url.replace(/^https?:\/\//, '') }} ({{ r.status }}) → </span><span class="font-mono">{{ (audit.final_url ?? '').replace(/^https?:\/\//, '') }}</span>
          </p>
        </div>
        <div class="flex items-center gap-3">
          <AppButton
            v-if="audit.is_quick && auth.can('businesses.create')"
            @click="addOpen = true"
          >
            Add as business
          </AppButton>
          <AppButton
            v-if="audit.can_delete"
            variant="ghost"
            class="mr-3 text-danger-600 hover:bg-danger-50"
            @click="deleteOpen = true"
          >
            Delete
          </AppButton>
          <HealthScore
            :score="audit.health_score"
            size="lg"
            label="Website health"
          />
          <div class="text-sm">
            <p class="text-xs uppercase tracking-wide text-slate-500">
              Website health
            </p>
            <p class="text-3xl font-semibold text-navy-900">
              {{ scoreGrade(audit.health_score) }}
            </p>
          </div>
        </div>
      </div>

      <AlertBanner
        v-if="!audit.reachable"
        :title="audit.down_reason === 'dns' ? 'The domain no longer exists — verify the business first' : 'The website was not loading'"
      >
        {{ audit.checks[0]?.message }}
        <template v-if="audit.down_reason === 'dns'">
          The business may have closed, moved to a new website, or let the domain expire. Call or check their listing before pitching.
        </template>
      </AlertBanner>

      <AlertBanner
        v-if="audit.reachable && audit.blocked"
        tone="info"
        title="Partial audit: the site blocked our checker"
      >
        The website showed a bot-protection page to our checker, so only the speed test and SSL were checked. Page content checks are marked "Not checked".
      </AlertBanner>

      <template v-else>
        <!-- Category scores -->
        <div class="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <button
            v-for="c in AUDIT_CATEGORIES"
            :key="c.key"
            type="button"
            class="flex items-center gap-3 rounded-lg border bg-white p-3 text-left transition hover:border-brand-500"
            :class="category === c.key ? 'border-brand-600 ring-1 ring-brand-600' : 'border-line'"
            :aria-pressed="category === c.key"
            @click="category = category === c.key ? '' : c.key"
          >
            <HealthScore :score="audit.scores[c.key]" />
            <span class="min-w-0">
              <span class="block text-sm font-medium text-navy-900">{{ c.label }}</span>
              <span class="block text-xs text-slate-500">{{ issuesIn(c.key) }} {{ issuesIn(c.key) === 1 ? 'issue' : 'issues' }}</span>
            </span>
          </button>
        </div>

        <!-- Speed: mobile and desktop -->
        <AppCard
          title="Speed test"
          description="Real users and a lab test, for mobile and desktop."
        >
          <template #actions>
            <div
              class="flex rounded-control border border-line bg-white p-0.5 text-sm"
              role="tablist"
              aria-label="Device"
            >
              <button
                v-for="d in (['mobile', 'desktop'] as const)"
                :key="d"
                type="button"
                role="tab"
                class="rounded px-3 py-1 capitalize"
                :class="device === d ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'"
                :aria-selected="device === d"
                @click="device = d"
              >
                {{ d }}<span
                  v-if="(d === 'mobile' ? audit.psi_mobile : audit.psi_desktop)?.scores.performance != null"
                  class="ml-1 font-mono text-xs opacity-75"
                >{{ (d === 'mobile' ? audit.psi_mobile : audit.psi_desktop)?.scores.performance }}</span>
              </button>
            </div>
          </template>
          <PageSpeedPanel
            :psi="device === 'mobile' ? audit.psi_mobile : audit.psi_desktop"
            :device="device"
            :screenshot-url="device === 'mobile' ? screenshotUrl : desktopScreenshotUrl"
            :error="audit.psi_error"
          />
        </AppCard>

        <div class="grid gap-6">
          <!-- Findings -->
          <AppCard
            :title="category ? `Findings — ${AUDIT_CATEGORIES.find(c => c.key === category)?.label}` : 'Findings'"
            description="Every finding shows where and when it was measured."
          >
            <template #actions>
              <AppButton
                v-if="category"
                size="sm"
                variant="ghost"
                @click="category = ''"
              >
                Show all categories
              </AppButton>
            </template>

            <div
              class="mb-3 flex flex-wrap gap-1 border-b border-line"
              role="tablist"
            >
              <button
                v-for="t in [{ v: 'issues', l: 'Problems', n: counts.issues }, { v: 'passed', l: 'Passed', n: counts.passed }, { v: 'skipped', l: 'Not checked', n: counts.skipped }] as const"
                :key="t.v"
                type="button"
                role="tab"
                :aria-selected="view === t.v"
                class="-mb-px border-b-2 px-3 py-2 text-sm font-medium"
                :class="view === t.v ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-navy-900'"
                @click="view = t.v"
              >
                {{ t.l }} <span class="ml-1 rounded-full bg-slate-100 px-1.5 text-xs text-slate-600">{{ t.n }}</span>
              </button>
            </div>

            <EmptyState
              v-if="!visible.length"
              :title="view === 'issues' ? 'No problems found here' : 'Nothing to show'"
            />
            <ul
              v-else
              class="-my-3 divide-y divide-line"
            >
              <AuditFinding
                v-for="c in visible"
                :key="c.id"
                :check="c"
              />
            </ul>
          </AppCard>

        </div>
      </template>
      <AppModal
        v-model:open="deleteOpen"
        title="Delete this audit?"
        size="sm"
      >
        <p class="text-sm text-slate-600">
          The audit of {{ formatDateTime(audit.audited_at) }} and its screenshots will be deleted.
          <template v-if="audit.business">
            The lead score of {{ audit.business.name }} is recalculated from its remaining audits.
          </template>
        </p>
        <template #footer>
          <AppButton
            variant="secondary"
            @click="deleteOpen = false"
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
      <AddFromAuditModal
        v-model:open="addOpen"
        :audit="audit"
        @added="onAdded"
      />
    </template>
  </div>
</template>
