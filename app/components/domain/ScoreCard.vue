<script setup lang="ts">
import type { BusinessScore } from '~/types/api'

const props = defineProps<{ businessUuid: string, version: number | null }>()

const data = ref<BusinessScore | null>(null)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const showHistory = ref(false)

async function load() {
  try {
    data.value = await useApi().get<BusinessScore>(`/businesses/${props.businessUuid}/score`)
    state.value = 'ready'
  }
  catch {
    state.value = 'error'
  }
}

const triggers: Record<string, string> = {
  audit: 'after an audit', rules: 'rules changed', business: 'details changed', contact: 'contacts changed', merge: 'after a merge', manual: 'recalculated',
}

const positive = computed(() => (data.value?.current?.items ?? []).filter(i => i.points > 0))
const negative = computed(() => (data.value?.current?.items ?? []).filter(i => i.points < 0))

// `version` changes when the parent reloads the business (e.g. after an audit) → reload the score.
watch(() => [props.businessUuid, props.version], load)
onMounted(load)
</script>

<template>
  <AppCard
    title="Lead score"
    :description="data?.current ? `${data.current.rule_set.name} v${data.current.rule_set.version} · ${formatDateTime(data.current.calculated_at)}` : 'Why this business is (or isn\'t) a good lead.'"
  >
    <SkeletonBlock
      v-if="state === 'loading'"
      :lines="3"
    />
    <p
      v-else-if="state === 'error'"
      class="text-sm text-danger-600"
    >
      Couldn't load the score.
    </p>
    <EmptyState
      v-else-if="!data?.current"
      :title="data?.needs_audit ? 'Scored after the website audit' : 'Not scored yet'"
      :description="data?.needs_audit ? 'Run the website audit — the score is calculated as soon as it finishes.' : 'The score appears when the scoring rules are recalculated.'"
    />
    <div
      v-else
      class="space-y-4"
    >
      <div class="flex items-center gap-4">
        <HealthScore
          :score="data.current.score"
          size="lg"
          label="Lead score"
        />
        <div>
          <LeadTierBadge
            :tier="data.current.tier"
            :score="null"
          />
          <p class="mt-1 text-xs text-slate-500">
            Hot ≥ {{ data.current.rule_set.hot_threshold }} · Warm ≥ {{ data.current.rule_set.warm_threshold }}
            <template v-if="data.current.raw_points !== data.current.score">
              · {{ data.current.raw_points }} points before the 0–100 limit
            </template>
          </p>
        </div>
      </div>

      <ul class="space-y-2 text-sm">
        <li
          v-for="i in [...positive, ...negative]"
          :key="i.rule_key"
          class="flex items-start justify-between gap-3"
        >
          <div class="min-w-0">
            <p class="font-medium text-navy-900">
              {{ i.label }}
            </p>
            <p class="text-xs text-slate-500">
              {{ i.reason }}
            </p>
          </div>
          <span
            class="shrink-0 font-mono text-sm font-semibold"
            :class="i.points > 0 ? 'text-success-600' : 'text-danger-600'"
          >{{ i.points > 0 ? '+' : '' }}{{ i.points }}</span>
        </li>
      </ul>

      <NuxtLink
        v-if="data.current.website_audit"
        :to="`/audits/${data.current.website_audit.uuid}`"
        class="inline-block text-xs font-medium text-brand-600 hover:text-brand-700"
      >
        Based on the audit of {{ formatDateTime(data.current.website_audit.audited_at) }} →
      </NuxtLink>

      <div
        v-if="data.history.length > 1"
        class="border-t border-line pt-3"
      >
        <button
          type="button"
          class="text-xs font-medium text-slate-500 hover:text-navy-900"
          :aria-expanded="showHistory"
          @click="showHistory = !showHistory"
        >
          {{ showHistory ? 'Hide' : 'Show' }} score history ({{ data.history.length }})
        </button>
        <ul
          v-if="showHistory"
          class="mt-2 space-y-1 text-xs text-slate-600"
        >
          <li
            v-for="h in data.history"
            :key="h.id"
            class="flex justify-between gap-2"
          >
            <span>{{ formatDateTime(h.calculated_at) }} · {{ triggers[h.trigger] ?? h.trigger }} · v{{ h.rule_set.version }}</span>
            <span class="font-mono capitalize">{{ h.score }} {{ h.tier }}</span>
          </li>
        </ul>
      </div>
    </div>
  </AppCard>
</template>
