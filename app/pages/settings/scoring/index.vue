<script setup lang="ts">
import type { ApiError, Recalculation, RuleSet, ScoringMeta } from '~/types/api'

definePageMeta({ permission: 'scoring.manage' })
useHead({ title: 'Lead scoring · Twins Lead Intelligence' })

const toast = useToast()
const sets = ref<RuleSet[]>([])
const state = ref<'loading' | 'ready' | 'error'>('loading')
const progress = ref<Recalculation | null>(null)
const busy = ref<string | null>(null)
const deleting = ref<RuleSet | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

const active = computed(() => sets.value.find(s => s.is_active) ?? null)
const running = computed(() => progress.value?.status === 'queued' || progress.value?.status === 'running')

async function load() {
  try {
    const [list, meta] = await Promise.all([
      useApi().get<{ data: RuleSet[] }>('/scoring/rule-sets'),
      useApi().get<ScoringMeta>('/scoring/meta'),
    ])
    sets.value = list.data
    progress.value = meta.recalculation
    state.value = 'ready'
    if (running.value) poll()
  }
  catch {
    state.value = 'error'
  }
}

function poll() {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    try {
      progress.value = await useApi().get<Recalculation>('/scoring/recalculate')
    }
    catch {
      // keep polling
    }
    if (running.value) poll()
    else if (progress.value?.status === 'completed') {
      toast.success('All businesses have been re-scored.')
      load()
    }
  }, 2000)
}

async function recalculate() {
  busy.value = 'recalc'
  try {
    const res = await useApi().post<{ recalculation: Recalculation }>('/scoring/recalculate')
    progress.value = res.recalculation
    poll()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    busy.value = null
  }
}

async function activate(set: RuleSet) {
  busy.value = `activate-${set.id}`
  try {
    await useApi().post(`/scoring/rule-sets/${set.id}/activate`)
    toast.success(`${set.name} v${set.version} is now active. Re-scoring all businesses…`)
    await load()
    progress.value = { status: 'queued', done: 0, total: 0, started_at: null, finished_at: null }
    poll()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    busy.value = null
  }
}

async function duplicate(set: RuleSet) {
  busy.value = `copy-${set.id}`
  try {
    const created = await useApi().post<RuleSet>('/scoring/rule-sets', { name: `${set.name} (copy)`, copy_from: set.id })
    await navigateTo(`/settings/scoring/${created.id}`)
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    busy.value = null
  }
}

async function confirmDelete() {
  if (!deleting.value) return
  try {
    await useApi().del(`/scoring/rule-sets/${deleting.value.id}`)
    toast.success('Rule set deleted.')
    deleting.value = null
    load()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
}

onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">
          Lead scoring
        </h1>
        <p class="mt-1 max-w-2xl text-sm text-slate-500">
          Rules turn audit results and business details into a 0–100 lead score and a Hot / Warm / Cold tier.
          Only one rule set is active. A rule set that has scored businesses is never changed in place — saving creates a new version, so old scores stay explainable.
        </p>
      </div>
      <AppButton
        variant="secondary"
        :loading="busy === 'recalc'"
        :disabled="running"
        @click="recalculate"
      >
        Re-score all businesses
      </AppButton>
    </div>

    <div
      v-if="running && progress"
      class="rounded-lg border border-line bg-slate-50 p-4"
      role="status"
      aria-live="polite"
    >
      <div class="flex justify-between text-sm">
        <span class="font-medium text-navy-900">Re-scoring businesses…</span>
        <span class="font-mono text-xs text-slate-500">{{ progress.done }} / {{ progress.total || '…' }}</span>
      </div>
      <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          class="h-full rounded-full bg-brand-600 transition-all"
          :style="{ width: `${progress.total ? Math.max(3, Math.round(progress.done / progress.total * 100)) : 3}%` }"
        />
      </div>
      <p class="mt-1 text-xs text-slate-500">
        Runs in the background on the "scoring" queue.
      </p>
    </div>
    <p
      v-else-if="progress?.status === 'completed' && progress.finished_at"
      class="text-xs text-slate-500"
    >
      Last full re-score: {{ formatDateTime(progress.finished_at) }} ({{ progress.done }} businesses).
    </p>

    <SkeletonBlock
      v-if="state === 'loading'"
      :lines="5"
    />
    <AlertBanner
      v-else-if="state === 'error'"
      title="Couldn't load the rule sets"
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

    <AppCard
      v-else
      title="Rule sets"
      :description="active ? `Active: ${active.name} v${active.version}` : 'No active rule set — businesses are not scored.'"
    >
      <ul class="-my-3 divide-y divide-line">
        <li
          v-for="s in sets"
          :key="s.id"
          class="flex flex-wrap items-center justify-between gap-3 py-3"
        >
          <div class="min-w-0">
            <p class="flex flex-wrap items-center gap-2 font-medium text-navy-900">
              <NuxtLink
                :to="`/settings/scoring/${s.id}`"
                class="hover:text-brand-600"
              >
                {{ s.name }}
              </NuxtLink>
              <span class="rounded bg-slate-100 px-1.5 text-xs font-normal text-slate-600">v{{ s.version }}</span>
              <StatusBadge
                v-if="s.is_active"
                tone="success"
                label="Active"
              />
            </p>
            <p class="mt-0.5 text-xs text-slate-500">
              {{ s.rules_count }} rules · Hot ≥ {{ s.hot_threshold }} · Warm ≥ {{ s.warm_threshold }}
              · {{ s.scores_count ? `${s.scores_count} scores calculated` : 'not used yet' }}
              · updated {{ formatDateTime(s.updated_at) }}
            </p>
          </div>
          <div class="flex flex-wrap gap-1">
            <NuxtLink :to="`/settings/scoring/${s.id}`">
              <AppButton
                size="sm"
                variant="secondary"
              >
                {{ s.scores_count ? 'View / edit' : 'Edit' }}
              </AppButton>
            </NuxtLink>
            <AppButton
              v-if="!s.is_active"
              size="sm"
              :loading="busy === `activate-${s.id}`"
              @click="activate(s)"
            >
              Activate
            </AppButton>
            <AppButton
              size="sm"
              variant="ghost"
              :loading="busy === `copy-${s.id}`"
              @click="duplicate(s)"
            >
              Duplicate
            </AppButton>
            <AppButton
              v-if="!s.is_active && !s.scores_count"
              size="sm"
              variant="ghost"
              class="text-danger-600 hover:bg-danger-50"
              @click="deleting = s"
            >
              Delete
            </AppButton>
          </div>
        </li>
      </ul>
    </AppCard>

    <AppModal
      :open="!!deleting"
      title="Delete rule set?"
      size="sm"
      @update:open="v => { if (!v) deleting = null }"
    >
      <p class="text-sm text-slate-600">
        <strong class="text-navy-900">{{ deleting?.name }} v{{ deleting?.version }}</strong> has never scored a business and will be removed.
      </p>
      <template #footer>
        <AppButton
          variant="secondary"
          @click="deleting = null"
        >
          Cancel
        </AppButton>
        <AppButton
          variant="danger"
          @click="confirmDelete"
        >
          Delete
        </AppButton>
      </template>
    </AppModal>
  </div>
</template>
