<script setup lang="ts">
import type { PageSpeedField, PageSpeedResult } from '~/types/api'

const props = defineProps<{ psi: PageSpeedResult | null, device: 'mobile' | 'desktop', screenshotUrl: string | null, error?: string | null }>()

const shotFailed = ref(false)
watch(() => props.screenshotUrl, () => { shotFailed.value = false })

const field = computed<PageSpeedField | null>(() => (props.psi && typeof props.psi.field === 'object') ? props.psi.field : null)
const legacyField = computed(() => (props.psi && typeof props.psi.field === 'string') ? props.psi.field : null)

const FIELD_ROWS = [
  { key: 'lcp_ms', label: 'Largest Contentful Paint (LCP)', core: true },
  { key: 'inp_ms', label: 'Interaction to Next Paint (INP)', core: true },
  { key: 'cls', label: 'Cumulative Layout Shift (CLS)', core: true },
  { key: 'fcp_ms', label: 'First Contentful Paint (FCP)', core: false },
  { key: 'ttfb_ms', label: 'Time to First Byte (TTFB)', core: false },
] as const

function fmt(key: string, v: number | null | undefined): string {
  if (v === null || v === undefined) return '–'
  if (key === 'cls') return v.toFixed(2)
  if (key === 'inp_ms' || key === 'tbt_ms') return `${Math.round(v)} ms`
  return `${(v / 1000).toFixed(1)} s`
}

const bandClass: Record<string, string> = { FAST: 'text-success-600', AVERAGE: 'text-warning-600', SLOW: 'text-danger-600' }
const bandDot: Record<string, string> = { FAST: 'bg-success-600', AVERAGE: 'bg-warning-600', SLOW: 'bg-danger-600' }

const lab = computed(() => {
  const m = props.psi?.metrics
  if (!m) return []
  return [
    { label: 'First Contentful Paint', value: fmt('fcp_ms', m.fcp_ms), bad: (m.fcp_ms ?? 0) > 3000 },
    { label: 'Largest Contentful Paint', value: fmt('lcp_ms', m.lcp_ms), bad: (m.lcp_ms ?? 0) > 2500 },
    { label: 'Total Blocking Time', value: fmt('tbt_ms', m.tbt_ms), bad: (m.tbt_ms ?? 0) > 600 },
    { label: 'Cumulative Layout Shift', value: fmt('cls', m.cls), bad: (m.cls ?? 0) > 0.1 },
    { label: 'Speed Index', value: fmt('si_ms', m.si_ms), bad: (m.si_ms ?? 0) > 5800 },
  ]
})

const GROUPS = [
  { key: 'performance', label: 'Performance' },
  { key: 'accessibility', label: 'Accessibility' },
  { key: 'best-practices', label: 'Best practices' },
  { key: 'seo', label: 'SEO' },
]
const issues = computed(() => GROUPS
  .map(g => ({ ...g, items: (props.psi?.opportunities ?? []).filter(o => o.category === g.key) }))
  .filter(g => g.items.length))
</script>

<template>
  <AlertBanner
    v-if="!psi"
    tone="warning"
    :title="`The ${device} speed test was not available for this audit`"
  >
    {{ error ?? 'No result.' }} The other checks still ran. Run the audit again for speed scores.
  </AlertBanner>

  <div
    v-else
    class="space-y-6"
  >
    <!-- Real users -->
    <section
      class="rounded-lg border p-4"
      :class="field?.assessment === 'failed' ? 'border-red-200 bg-danger-50/40' : field?.assessment === 'passed' ? 'border-green-200 bg-success-50/40' : 'border-line'"
    >
      <h3 class="text-sm font-semibold text-navy-900">
        What real users experience
        <span
          v-if="field?.assessment"
          class="ml-1"
          :class="field.assessment === 'passed' ? 'text-success-600' : 'text-danger-600'"
        >— Core Web Vitals {{ field.assessment === 'passed' ? 'Passed' : 'Failed' }}</span>
      </h3>
      <template v-if="field">
        <p class="mt-0.5 text-xs text-slate-500">
          Chrome users on {{ device }}, last 28 days, 75th percentile —
          {{ field.source === 'origin' ? 'whole site (this page has too little traffic on its own)' : 'this page' }}.
        </p>
        <dl class="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div
            v-for="row in FIELD_ROWS"
            :key="row.key"
          >
            <dt class="flex items-center gap-1.5 text-xs text-slate-600">
              <span
                class="size-2 rounded-full"
                :class="bandDot[field.metrics[row.key]?.category ?? ''] ?? 'bg-slate-300'"
              />
              {{ row.label }}
            </dt>
            <dd
              class="mt-0.5 font-mono text-lg font-semibold"
              :class="bandClass[field.metrics[row.key]?.category ?? ''] ?? 'text-slate-400'"
            >
              {{ fmt(row.key, field.metrics[row.key]?.value) }}
            </dd>
          </div>
        </dl>
      </template>
      <p
        v-else-if="legacyField"
        class="mt-1 text-sm text-slate-600"
      >
        Real-user speed is rated <span class="font-medium lowercase">{{ legacyField }}</span>. Run the audit again for the full breakdown.
      </p>
      <p
        v-else
        class="mt-1 text-sm text-slate-500"
      >
        Not enough real-user data for this site yet (common for smaller sites). The lab test below still applies.
      </p>
    </section>

    <!-- Lab test -->
    <div class="grid gap-6 lg:grid-cols-3">
      <div class="lg:col-span-2">
        <h3 class="text-sm font-semibold text-navy-900">
          Lab test <span class="font-normal text-slate-500">· {{ formatDateTime(psi.fetched_at) }}</span>
        </h3>
        <dl class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div
            v-for="(label, key) in { performance: 'Performance', accessibility: 'Accessibility', best_practices: 'Best practices', seo: 'SEO' }"
            :key="key"
            class="flex items-center gap-2"
          >
            <HealthScore :score="psi.scores[key]" />
            <dt class="text-sm text-slate-600">
              {{ label }}
            </dt>
          </div>
        </dl>
        <dl class="mt-4 grid gap-x-6 divide-y divide-line border-t border-line text-sm sm:grid-cols-2 sm:divide-y-0">
          <div
            v-for="m in lab"
            :key="m.label"
            class="flex items-center justify-between py-1.5"
          >
            <dt class="text-slate-600">
              {{ m.label }}
            </dt>
            <dd
              class="font-mono"
              :class="m.bad ? 'text-danger-600' : 'text-navy-900'"
            >
              {{ m.value }}
            </dd>
          </div>
        </dl>
      </div>
      <div v-if="screenshotUrl && !shotFailed">
        <img
          :src="screenshotUrl"
          :alt="`Screenshot of the homepage on ${device}`"
          class="mx-auto max-h-72 rounded-md border border-line"
          loading="lazy"
          @error="shotFailed = true"
        >
      </div>
    </div>

    <!-- Issues -->
    <div v-if="issues.length">
      <h3 class="text-sm font-semibold text-navy-900">
        Issues found on {{ device }}
      </h3>
      <div class="mt-3 grid gap-6 md:grid-cols-2">
        <section
          v-for="g in issues"
          :key="g.key"
        >
          <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {{ g.label }} ({{ g.items.length }})
          </h4>
          <ul class="mt-1 divide-y divide-line text-sm">
            <li
              v-for="o in g.items"
              :key="o.id"
              class="py-1.5"
            >
              <span class="text-navy-900">{{ o.title }}</span>
              <span
                v-if="o.display"
                class="text-xs text-slate-500"
              > — {{ o.display }}</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>
