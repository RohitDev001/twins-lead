<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import type { ApiError, ClientReportData, ClientSpeed } from '~/types/api'

/**
 * Public website report for the business owner (no login). Only confident findings, in plain
 * language, with the proof they can check themselves — and a way to reach us.
 */
definePageMeta({ layout: false, public: true })

const route = useRoute()
const auth = useAuthStore()
const config = useRuntimeConfig()
const token = computed(() => String(route.params.token))

const data = ref<ClientReportData | null>(null)
const state = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')

useHead(() => ({
  title: data.value ? `Website report — ${data.value.business.name}` : 'Website report',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
}))

onMounted(async () => {
  try {
    // Our own team (signed in, or opened from the app) is not counted as the prospect viewing.
    const internal = auth.isSignedIn || route.query.internal === '1' ? { internal: 1 } : undefined
    data.value = await useApi().get<ClientReportData>(`/public/report/${token.value}`, internal)
    state.value = 'ready'
  }
  catch (e) {
    state.value = (e as ApiError).status === 404 ? 'missing' : 'error'
  }
})

const audit = computed(() => data.value?.audit ?? null)
const agency = computed(() => data.value?.agency ?? {})
const accent = computed(() => agency.value.color || '#4f46e5')
const shot = (device: 'mobile' | 'desktop') => `${config.public.apiBase}/api/v1/public/shots/${token.value}/${device}`
const checkedOn = computed(() => audit.value?.audited_at
  ? new Date(audit.value.audited_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  : null)

function tone(score: number | null | undefined): string {
  if (score == null) return 'text-slate-400'
  return score >= 90 ? 'text-emerald-600' : score >= 50 ? 'text-amber-600' : 'text-red-600'
}
function bar(score: number | null | undefined): string {
  if (score == null) return 'bg-slate-300'
  return score >= 90 ? 'bg-emerald-500' : score >= 50 ? 'bg-amber-500' : 'bg-red-500'
}
function speedLine(s: ClientSpeed | null, device: string): string {
  if (!s) return `The ${device} speed test did not run.`
  if (s.lcp_s == null) return `Speed score ${s.score}/100.`
  return `The main content appears after ${s.lcp_s} s (target: under 2.5 s).`
}
const realUsers = computed(() => audit.value?.speed.mobile?.real_users ?? null)
const mailto = computed(() => agency.value.email
  ? `mailto:${agency.value.email}?subject=${encodeURIComponent(`Website report — ${data.value?.business.name ?? ''}`)}`
  : null)
</script>

<template>
  <div
    class="min-h-screen bg-slate-50 text-slate-900"
    :style="{ '--accent': accent }"
  >
    <!-- Agency bar -->
    <header class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
        <a
          :href="agency.website || '#'"
          target="_blank"
          rel="noopener"
          class="font-semibold text-slate-900"
        >{{ agency.name || 'Website report' }}</a>
        <span class="text-sm text-slate-500">Website report</span>
      </div>
    </header>

    <main class="mx-auto max-w-5xl space-y-8 px-5 py-10">
      <div
        v-if="state === 'loading'"
        class="py-24 text-center text-slate-500"
      >
        Loading the report…
      </div>
      <div
        v-else-if="state === 'missing'"
        class="rounded-2xl bg-white p-10 text-center shadow-sm"
      >
        <h1 class="text-xl font-semibold">
          This report is no longer available
        </h1>
        <p class="mt-2 text-slate-600">
          The link may have been turned off. Please ask the sender for a new one.
        </p>
      </div>
      <div
        v-else-if="state === 'error'"
        class="rounded-2xl bg-white p-10 text-center shadow-sm"
      >
        <h1 class="text-xl font-semibold">
          The report could not be loaded
        </h1>
        <p class="mt-2 text-slate-600">
          Please try again in a moment.
        </p>
      </div>

      <template v-else-if="data">
        <!-- Title -->
        <section class="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <p class="text-sm font-semibold uppercase tracking-wider text-[var(--accent)]">
            Website check
          </p>
          <h1 class="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
            {{ data.business.name }}
          </h1>
          <p class="mt-2 text-slate-600">
            <span v-if="audit">{{ audit.url }}</span>
            <span v-if="checkedOn"> · checked on {{ checkedOn }}</span>
          </p>

          <div
            v-if="!audit"
            class="mt-6 rounded-xl bg-slate-50 p-5 text-slate-700"
          >
            We haven't finished checking this website yet.
          </div>

          <div
            v-else-if="!audit.reachable"
            class="mt-6 rounded-xl border border-red-200 bg-red-50 p-5"
          >
            <p class="font-semibold text-red-800">
              {{ audit.down_reason === 'dns' ? 'Your web address no longer leads to a website' : 'Your website was not loading when we checked' }}
            </p>
            <p class="mt-1 text-red-900/80">
              {{ audit.down_reason === 'dns'
                ? 'The domain does not point anywhere, so people who search for you or type your address find nothing. It may have expired.'
                : 'We tried several times and the site did not respond. Visitors would see an error instead of your business.' }}
            </p>
          </div>

          <div
            v-else
            class="mt-6 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center"
          >
            <div class="flex items-center gap-4">
              <HealthScore
                :score="audit.health_score"
                size="lg"
                label="Website health"
              />
              <div>
                <p class="text-sm text-slate-500">
                  Website health
                </p>
                <p class="text-lg font-semibold">
                  {{ audit.all_issues }} things to improve · {{ audit.passed }} checks passed
                </p>
              </div>
            </div>
            <p
              v-if="audit.blocked"
              class="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"
            >
              Your website's security settings blocked part of our automated check, so this report covers speed and security only.
            </p>
          </div>
        </section>

        <!-- Screenshots -->
        <section
          v-if="audit?.reachable && (audit.has_mobile_screenshot || audit.has_desktop_screenshot)"
          class="grid items-end gap-6 sm:grid-cols-[1fr_2.2fr]"
        >
          <figure
            v-if="audit.has_mobile_screenshot"
            class="mx-auto w-48"
          >
            <div class="overflow-hidden rounded-[2rem] border-8 border-slate-900 bg-slate-900 shadow-xl">
              <img
                :src="shot('mobile')"
                :alt="`${data.business.name} homepage on a phone`"
                class="w-full"
              >
            </div>
            <figcaption class="mt-2 text-center text-xs text-slate-500">
              On a phone
            </figcaption>
          </figure>
          <figure v-if="audit.has_desktop_screenshot">
            <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              <div class="flex gap-1.5 border-b border-slate-200 bg-slate-100 px-3 py-2">
                <span class="size-2.5 rounded-full bg-red-400" /><span class="size-2.5 rounded-full bg-amber-400" /><span class="size-2.5 rounded-full bg-emerald-400" />
              </div>
              <img
                :src="shot('desktop')"
                :alt="`${data.business.name} homepage on a computer`"
                class="w-full"
              >
            </div>
            <figcaption class="mt-2 text-center text-xs text-slate-500">
              On a computer
            </figcaption>
          </figure>
        </section>

        <!-- Key findings -->
        <section
          v-if="audit?.findings.length"
          class="space-y-4"
        >
          <h2 class="text-2xl font-bold tracking-tight">
            The {{ audit.findings.length === 1 ? 'thing' : `${audit.findings.length} things` }} costing you customers
          </h2>
          <article
            v-for="(f, i) in audit.findings"
            :key="f.key"
            class="rounded-2xl bg-white p-6 shadow-sm"
          >
            <div class="flex items-start gap-4">
              <span class="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--accent)] font-bold text-white">{{ i + 1 }}</span>
              <div class="min-w-0 flex-1">
                <h3 class="text-lg font-semibold">
                  {{ f.title }}
                </h3>
                <p
                  v-if="f.why"
                  class="mt-1 text-slate-700"
                >
                  {{ f.why }}
                </p>
                <div
                  v-if="f.proof.length"
                  class="mt-3 rounded-lg bg-slate-50 p-3"
                >
                  <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    What we found
                  </p>
                  <p
                    v-for="p in f.proof"
                    :key="p"
                    class="mt-1 whitespace-pre-line break-words font-mono text-xs text-slate-700"
                  >
                    {{ p }}
                  </p>
                </div>
                <p
                  v-if="f.fix"
                  class="mt-3 text-sm"
                >
                  <span class="font-semibold text-[var(--accent)]">How it gets fixed:</span> {{ f.fix }}
                </p>
              </div>
            </div>
          </article>
          <p
            v-if="audit.more_findings"
            class="text-sm text-slate-600"
          >
            + {{ audit.more_findings }} more {{ audit.more_findings === 1 ? 'point' : 'points' }} in the full check — happy to walk you through them.
          </p>
        </section>

        <!-- Speed -->
        <section
          v-if="audit?.reachable && (audit.speed.mobile || audit.speed.desktop)"
          class="rounded-2xl bg-white p-6 shadow-sm sm:p-8"
        >
          <h2 class="text-2xl font-bold tracking-tight">
            How fast it loads
          </h2>
          <div class="mt-5 grid gap-6 sm:grid-cols-2">
            <div
              v-for="d in (['mobile', 'desktop'] as const)"
              :key="d"
            >
              <div class="flex items-baseline justify-between">
                <p class="font-semibold">
                  {{ d === 'mobile' ? 'On phones' : 'On computers' }}
                </p>
                <p
                  class="text-2xl font-bold"
                  :class="tone(audit.speed[d]?.score)"
                >
                  {{ audit.speed[d]?.score ?? '–' }}<span class="text-sm font-medium text-slate-400">/100</span>
                </p>
              </div>
              <div class="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  class="h-full rounded-full"
                  :class="bar(audit.speed[d]?.score)"
                  :style="{ width: `${Math.max(3, audit.speed[d]?.score ?? 0)}%` }"
                />
              </div>
              <p class="mt-2 text-sm text-slate-600">
                {{ speedLine(audit.speed[d], d === 'mobile' ? 'phone' : 'computer') }}
              </p>
            </div>
          </div>
          <p
            v-if="realUsers?.assessment"
            class="mt-5 rounded-xl p-4 text-sm"
            :class="realUsers.assessment === 'passed' ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'"
          >
            <span class="font-semibold">Your real visitors (last 28 days, on phones):</span>
            {{ realUsers.assessment === 'passed' ? 'pages load fast enough for most of them.' : `pages load too slowly for many of them${realUsers.lcp_s ? ` — the main content takes about ${realUsers.lcp_s} s` : ''}.` }}
          </p>
        </section>

        <!-- Competitors -->
        <section
          v-if="data.competitors && audit?.speed.mobile"
          class="rounded-2xl bg-white p-6 shadow-sm sm:p-8"
        >
          <h2 class="text-2xl font-bold tracking-tight">
            Compared with others nearby
          </h2>
          <p class="mt-1 text-slate-600">
            Speed on phones, compared with {{ data.competitors.count }} other {{ data.competitors.industry?.toLowerCase() || 'businesses' }} in {{ data.competitors.area }} that we checked.
          </p>
          <div class="mt-5 space-y-3">
            <div
              v-for="row in [
                { label: data.business.name, value: audit.speed.mobile.score, you: true },
                { label: 'Average nearby', value: data.competitors.avg_mobile_speed, you: false },
                { label: 'Fastest nearby', value: data.competitors.best_mobile_speed, you: false },
              ]"
              :key="row.label"
              class="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm sm:grid-cols-[14rem_1fr_3rem]"
            >
              <span
                class="truncate"
                :class="row.you ? 'font-semibold' : 'text-slate-600'"
              >{{ row.label }}</span>
              <div class="h-3 overflow-hidden rounded-full bg-slate-100">
                <div
                  class="h-full rounded-full"
                  :class="row.you ? 'bg-[var(--accent)]' : 'bg-slate-400'"
                  :style="{ width: `${Math.max(3, row.value)}%` }"
                />
              </div>
              <span class="text-right font-semibold">{{ row.value }}</span>
            </div>
          </div>
        </section>

        <!-- What works -->
        <section
          v-if="audit?.strengths.length"
          class="rounded-2xl bg-white p-6 shadow-sm sm:p-8"
        >
          <h2 class="text-xl font-bold tracking-tight">
            What's already working
          </h2>
          <ul class="mt-3 grid gap-2 sm:grid-cols-2">
            <li
              v-for="s in audit.strengths"
              :key="s"
              class="flex gap-2 text-slate-700"
            >
              <span class="text-emerald-600">✓</span>{{ s }}
            </li>
          </ul>
        </section>

        <!-- Call to action -->
        <section class="rounded-2xl bg-slate-900 p-8 text-white sm:p-10">
          <h2 class="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Want these fixed?
          </h2>
          <p class="mt-2 max-w-2xl text-slate-300">
            {{ agency.name || 'We' }} can fix these for {{ data.business.name }}. We also sketched what a refreshed homepage could look like, using your own content.
          </p>
          <div class="mt-6 flex flex-wrap gap-3">
            <NuxtLink
              :to="`/p/${token}${route.query.internal === '1' ? '?internal=1' : ''}`"
              class="rounded-xl bg-[var(--accent)] px-5 py-3 font-semibold text-white hover:opacity-90"
            >
              See the redesign idea
            </NuxtLink>
            <a
              v-if="agency.booking_url"
              :href="agency.booking_url"
              target="_blank"
              rel="noopener"
              class="rounded-xl bg-white px-5 py-3 font-semibold text-slate-900 hover:bg-slate-100"
            >Book a 15-minute call</a>
            <a
              v-if="mailto"
              :href="mailto"
              class="rounded-xl border border-white/30 px-5 py-3 font-semibold hover:bg-white/10"
            >Email {{ agency.email }}</a>
            <a
              v-if="agency.phone"
              :href="`tel:${agency.phone.replace(/[^\d+]/g, '')}`"
              class="rounded-xl border border-white/30 px-5 py-3 font-semibold hover:bg-white/10"
            >Call {{ agency.phone }}</a>
          </div>
        </section>

        <p class="text-center text-xs text-slate-500">
          Prepared by {{ agency.name || 'us' }}{{ checkedOn ? ` on ${checkedOn}` : '' }}. Speed comes from a lab test of your homepage, plus data from real visitors where enough is available. Nothing on your website was changed.
        </p>
      </template>
    </main>
  </div>
</template>
