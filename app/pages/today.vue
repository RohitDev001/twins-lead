<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import type { CrmTask, TodayData } from '~/types/api'

definePageMeta({ permission: 'leads.view' })
useHead({ title: 'Today · Twins Lead Intelligence' })

const auth = useAuthStore()
const data = ref<TodayData | null>(null)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const editing = ref<CrmTask | null>(null)
const formOpen = ref(false)

async function load() {
  try {
    data.value = await useApi().get<TodayData>('/me/today')
    state.value = 'ready'
  }
  catch {
    state.value = 'error'
  }
}

function edit(t: CrmTask) {
  editing.value = t
  formOpen.value = true
}

const greeting = computed(() => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
})
const firstName = computed(() => auth.user?.name.split(' ')[0] ?? '')
const sections = computed(() => data.value
  ? [
      { key: 'overdue', title: 'Overdue', items: data.value.overdue, tone: 'text-danger-600' },
      { key: 'today', title: 'Due today', items: data.value.today, tone: 'text-navy-900' },
      { key: 'upcoming', title: 'Next 7 days', items: data.value.upcoming, tone: 'text-navy-900' },
      { key: 'no_date', title: 'No due date', items: data.value.no_date, tone: 'text-slate-600' },
    ].filter(s => s.items.length)
  : [])

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">
        {{ greeting }}, {{ firstName }}
      </h1>
      <p
        v-if="data"
        class="mt-1 text-sm text-slate-500"
      >
        {{ data.counts.my_leads }} leads assigned to you · {{ data.counts.open_tasks }} open tasks
        · {{ data.counts.contacted_this_week }} contacted this week
      </p>
    </div>

    <SkeletonBlock
      v-if="state === 'loading'"
      :lines="6"
    />
    <AlertBanner
      v-else-if="state === 'error'"
      title="Couldn't load your day"
    />

    <div
      v-else-if="data"
      class="grid gap-6 lg:grid-cols-3"
    >
      <AppCard
        class="lg:col-span-2"
        title="My tasks"
      >
        <template #actions>
          <NuxtLink
            to="/tasks"
            class="text-sm font-medium text-brand-600 hover:text-brand-700"
          >All tasks →</NuxtLink>
        </template>
        <EmptyState
          v-if="!sections.length"
          title="You're all caught up"
          description="No open tasks. Add follow-ups from a business page."
        />
        <div
          v-else
          class="space-y-5"
        >
          <section
            v-for="s in sections"
            :key="s.key"
          >
            <h2
              class="text-xs font-semibold uppercase tracking-wide"
              :class="s.tone"
            >
              {{ s.title }} ({{ s.items.length }})
            </h2>
            <ul class="divide-y divide-line">
              <TaskItem
                v-for="t in s.items"
                :key="t.id"
                :task="t"
                show-business
                @changed="load"
                @edit="edit"
              />
            </ul>
          </section>
        </div>
      </AppCard>

      <div class="space-y-6">
        <AppCard
          title="Hot leads to contact"
          description="Yours, not contacted yet, best first."
        >
          <p
            v-if="!data.hot_leads.length"
            class="text-sm text-slate-500"
          >
            No hot leads waiting.
          </p>
          <ul
            v-else
            class="-my-2 divide-y divide-line"
          >
            <li
              v-for="b in data.hot_leads"
              :key="b.uuid"
              class="flex items-center justify-between gap-2 py-2 text-sm"
            >
              <NuxtLink
                :to="`/businesses/${b.uuid}`"
                class="min-w-0 truncate font-medium text-navy-900 hover:text-brand-600"
              >
                {{ b.name }}
                <span class="block truncate text-xs font-normal text-slate-500">{{ [b.city, b.industry].filter(Boolean).join(' · ') }}</span>
              </NuxtLink>
              <LeadTierBadge
                :tier="b.lead_tier"
                :score="b.current_score"
              />
            </li>
          </ul>
        </AppCard>

        <AppCard
          title="Newly assigned"
          description="Given to you in the last 7 days."
        >
          <p
            v-if="!data.newly_assigned.length"
            class="text-sm text-slate-500"
          >
            Nothing new.
          </p>
          <ul
            v-else
            class="-my-2 divide-y divide-line"
          >
            <li
              v-for="b in data.newly_assigned"
              :key="b.uuid"
              class="flex items-center justify-between gap-2 py-2 text-sm"
            >
              <NuxtLink
                :to="`/businesses/${b.uuid}`"
                class="min-w-0 truncate font-medium text-navy-900 hover:text-brand-600"
              >{{ b.name }}</NuxtLink>
              <BusinessStatusBadge :status="b.status" />
            </li>
          </ul>
        </AppCard>
      </div>
    </div>

    <TaskFormModal
      v-if="editing?.business"
      v-model:open="formOpen"
      :business-uuid="editing.business.uuid"
      :task="editing"
      @saved="load"
      @deleted="load"
    />
  </div>
</template>
