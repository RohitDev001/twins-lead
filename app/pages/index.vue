<script setup lang="ts">
import type { DashboardData } from '~/types/api'

definePageMeta({ permission: 'dashboard.view' })
useHead({ title: 'Dashboard · Twins Lead Intelligence' })

const data = ref<DashboardData | null>(null)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const days = ref(30)

async function load() {
  state.value = data.value ? 'ready' : 'loading'
  try {
    data.value = await useApi().get<DashboardData>('/dashboard', { days: days.value })
    state.value = 'ready'
  }
  catch {
    state.value = 'error'
  }
}
watch(days, load)
onMounted(load)

const tierColors: Record<string, string> = { hot: 'bg-danger-600', warm: 'bg-warning-600', cold: 'bg-brand-500', none: 'bg-slate-300' }
const link = (filter: Record<string, string>) => ({ path: '/businesses', query: filter })

const stats = computed(() => {
  const t = data.value?.totals
  if (!t) return []
  return [
    { label: data.value?.scope === 'mine' ? 'My leads' : 'Businesses', value: t.businesses, hint: `${t.added_in_period} added in ${data.value?.period_days} days`, to: '/businesses' },
    { label: 'Hot leads', value: t.hot, hint: `${t.scored} scored`, to: '/businesses?tier=hot' },
    { label: 'Websites audited', value: t.audited, hint: `of ${t.with_website} with a website` },
    { label: 'Contacted', value: t.contacted, hint: `${t.won} won`, to: '/businesses?status=contacted' },
  ]
})
const funnel = computed(() => (data.value?.by_status ?? []).map(s => ({ ...s, to: `/businesses?status=${s.value}` })))
const tiers = computed(() => (data.value?.by_tier ?? []).map(t => ({ ...t, to: `/businesses?tier=${t.value}` })))
const countries = computed(() => (data.value?.by_country ?? []).map(c => ({ ...c, to: `/businesses?country=${c.value}` })))
const bands = computed(() => {
  const b = data.value?.audits.health_bands
  return b
    ? [
        { value: 'poor', label: 'Poor (below 50)', count: b.poor },
        { value: 'average', label: 'Average (50–89)', count: b.average },
        { value: 'good', label: 'Good (90+)', count: b.good },
        { value: 'down', label: 'Website down', count: b.down },
      ]
    : []
})
const bandColors = { poor: 'bg-danger-600', average: 'bg-warning-600', good: 'bg-success-600', down: 'bg-slate-500' }
const perDay = computed(() => (data.value?.audits.per_day ?? []).map(p => ({ date: p.date, a: p.audits, b: p.failed })))
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">
          Dashboard
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ data?.scope === 'mine' ? 'Your leads.' : 'All leads in the database.' }}
          <template v-if="data">
            Live numbers — {{ formatDateTime(data.generated_at) }}.
          </template>
        </p>
      </div>
      <div
        class="flex rounded-control border border-line bg-white p-0.5 text-sm"
        role="group"
        aria-label="Period"
      >
        <button
          v-for="d in [7, 30, 90]"
          :key="d"
          type="button"
          class="rounded px-3 py-1"
          :class="days === d ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'"
          :aria-pressed="days === d"
          @click="days = d"
        >
          {{ d }} days
        </button>
      </div>
    </div>

    <SkeletonBlock
      v-if="state === 'loading'"
      :lines="8"
    />
    <AlertBanner
      v-else-if="state === 'error'"
      title="Couldn't load the dashboard"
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

    <template v-else-if="data">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <component
          :is="s.to ? 'NuxtLink' : 'div'"
          v-for="s in stats"
          :key="s.label"
          :to="s.to"
          class="rounded-card border border-line bg-surface p-5 shadow-card"
          :class="s.to ? 'transition hover:border-brand-500' : ''"
        >
          <p class="text-sm text-slate-500">
            {{ s.label }}
          </p>
          <p class="mt-1 text-3xl font-semibold text-navy-900">
            {{ s.value.toLocaleString() }}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            {{ s.hint }}
          </p>
        </component>
      </div>

      <div class="grid gap-6 lg:grid-cols-3">
        <AppCard title="Pipeline">
          <BarList
            :items="funnel"
            empty-text="No leads yet."
          />
        </AppCard>
        <AppCard title="Lead tiers">
          <BarList
            :items="tiers"
            :colors="tierColors"
          />
        </AppCard>
        <AppCard title="Tasks">
          <dl class="grid grid-cols-3 gap-3 text-center">
            <NuxtLink
              to="/tasks?due=overdue"
              class="rounded-lg bg-danger-50 p-3"
            >
              <dt class="text-xs text-danger-600">Overdue</dt>
              <dd class="text-2xl font-semibold text-danger-600">{{ data.tasks.overdue }}</dd>
            </NuxtLink>
            <NuxtLink
              to="/tasks?due=today"
              class="rounded-lg bg-warning-50 p-3"
            >
              <dt class="text-xs text-warning-600">Due today</dt>
              <dd class="text-2xl font-semibold text-warning-600">{{ data.tasks.due_today }}</dd>
            </NuxtLink>
            <NuxtLink
              to="/tasks"
              class="rounded-lg bg-slate-50 p-3"
            >
              <dt class="text-xs text-slate-500">Open</dt>
              <dd class="text-2xl font-semibold text-navy-900">{{ data.tasks.open }}</dd>
            </NuxtLink>
          </dl>
          <p
            v-if="data.totals.do_not_contact"
            class="mt-4 text-xs text-slate-500"
          >
            {{ data.totals.do_not_contact }} {{ data.totals.do_not_contact === 1 ? 'lead is' : 'leads are' }} marked "do not contact".
          </p>
          <p
            v-if="data.totals.unassigned"
            class="mt-1 text-xs text-slate-500"
          >
            <NuxtLink
              to="/businesses?owner=none"
              class="text-brand-600 hover:text-brand-700"
            >{{ data.totals.unassigned }} unassigned {{ data.totals.unassigned === 1 ? 'lead' : 'leads' }}</NuxtLink>
          </p>
        </AppCard>
      </div>

      <div class="grid gap-6 lg:grid-cols-3">
        <AppCard
          class="lg:col-span-2"
          title="Website audits"
          :description="`${data.audits.in_period} in the last ${data.period_days} days${data.audits.running ? ` · ${data.audits.running} running now` : ''}${data.audits.average_health !== null ? ` · average health ${data.audits.average_health}` : ''}`"
        >
          <ColumnChart
            :points="perDay"
            label-a="audits"
            label-b="failed"
          />
        </AppCard>
        <AppCard
          title="Website health"
          description="Latest audit of each website"
        >
          <BarList
            :items="bands"
            :colors="bandColors"
            empty-text="No audits yet."
          />
        </AppCard>
      </div>

      <div class="grid gap-6 lg:grid-cols-3">
        <AppCard title="Countries">
          <BarList :items="countries" />
        </AppCard>
        <AppCard title="Sources">
          <BarList :items="data.by_source" />
        </AppCard>
        <AppCard title="Recent activity">
          <p
            v-if="!data.recent_activity.length"
            class="text-sm text-slate-500"
          >
            Nothing yet.
          </p>
          <ul
            v-else
            class="-my-2 divide-y divide-line text-sm"
          >
            <li
              v-for="a in data.recent_activity"
              :key="a.id"
              class="py-2"
            >
              <NuxtLink
                v-if="a.business"
                :to="`/businesses/${a.business.uuid}`"
                class="font-medium text-navy-900 hover:text-brand-600"
              >{{ a.business.name }}</NuxtLink>
              <p class="text-slate-600">
                {{ a.description }}
              </p>
              <p class="text-xs text-slate-400">
                {{ a.user ?? 'System' }} · {{ formatDateTime(a.occurred_at) }}
              </p>
            </li>
          </ul>
        </AppCard>
      </div>

      <AppCard
        v-if="data.team?.length"
        title="Team"
      >
        <div class="-mx-5 overflow-x-auto">
          <table class="min-w-full text-sm">
            <thead>
              <tr class="border-y border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th class="px-5 py-2">
                  Person
                </th>
                <th class="px-5 py-2 text-right">
                  Leads
                </th>
                <th class="px-5 py-2 text-right">
                  Hot
                </th>
                <th class="px-5 py-2 text-right">
                  Open tasks
                </th>
                <th class="px-5 py-2 text-right">
                  Overdue
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr
                v-for="m in data.team"
                :key="m.id"
              >
                <td class="px-5 py-2 font-medium text-navy-900">
                  <NuxtLink
                    :to="link({ owner: String(m.id) })"
                    class="hover:text-brand-600"
                  >
                    {{ m.name }}
                  </NuxtLink>
                </td>
                <td class="px-5 py-2 text-right font-mono">
                  {{ m.leads }}
                </td>
                <td class="px-5 py-2 text-right font-mono">
                  {{ m.hot }}
                </td>
                <td class="px-5 py-2 text-right font-mono">
                  {{ m.open_tasks }}
                </td>
                <td
                  class="px-5 py-2 text-right font-mono"
                  :class="m.overdue_tasks ? 'text-danger-600' : ''"
                >
                  {{ m.overdue_tasks }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </AppCard>
    </template>
  </div>
</template>
