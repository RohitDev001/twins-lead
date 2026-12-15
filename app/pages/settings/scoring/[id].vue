<script setup lang="ts">
import type { ApiError, RuleSet, ScoringMeta, ScoringRule } from '~/types/api'

definePageMeta({ permission: 'scoring.manage' })

const route = useRoute()
const toast = useToast()

const id = computed(() => Number(route.params.id))
const set = ref<RuleSet | null>(null)
const meta = ref<ScoringMeta | null>(null)
const state = ref<'loading' | 'ready' | 'error' | 'missing'>('loading')
const saving = ref(false)
const activating = ref(false)
const errors = ref<Record<string, string[]>>({})

const form = reactive({ name: '', description: '', hot_threshold: '60', warm_threshold: '40' })
const rules = ref<ScoringRule[]>([])
let original = ''

useHead(() => ({ title: `${set.value?.name ?? 'Rule set'} · Lead scoring · Twins Lead Intelligence` }))

function snapshot() {
  return JSON.stringify({ ...form, rules: rules.value })
}
const dirty = computed(() => state.value === 'ready' && snapshot() !== original)

function fill(s: RuleSet) {
  set.value = s
  form.name = s.name
  form.description = s.description ?? ''
  form.hot_threshold = String(s.hot_threshold)
  form.warm_threshold = String(s.warm_threshold)
  rules.value = (s.rules ?? []).map(r => ({ ...r, condition: { ...r.condition } }))
  original = snapshot()
}

async function load() {
  state.value = 'loading'
  try {
    const [s, m] = await Promise.all([
      useApi().get<RuleSet>(`/scoring/rule-sets/${id.value}`),
      meta.value ? Promise.resolve(meta.value) : useApi().get<ScoringMeta>('/scoring/meta'),
    ])
    meta.value = m
    fill(s)
    errors.value = {}
    state.value = 'ready'
  }
  catch (e) {
    state.value = (e as ApiError).status === 404 ? 'missing' : 'error'
  }
}

function uniqueKey(label: string): string {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 50) || 'rule'
  let key = base
  let n = 2
  while (rules.value.some(r => r.key === key)) key = `${base}_${n++}`
  return key
}

function addRule() {
  rules.value.push({ key: uniqueKey('new_rule'), label: 'New rule', condition: { type: 'field', field: 'has_email', op: 'eq', value: true }, points: 5, max_points: null, is_enabled: true })
}

function removeRule(i: number) {
  rules.value.splice(i, 1)
}

function moveRule(i: number, dir: -1 | 1) {
  const j = i + dir
  if (j < 0 || j >= rules.value.length) return
  const list = [...rules.value]
  ;[list[i], list[j]] = [list[j]!, list[i]!]
  rules.value = list
}

async function save() {
  if (!set.value) return
  saving.value = true
  errors.value = {}
  try {
    const res = await useApi().patch<{ data: RuleSet, new_version: boolean, message: string }>(`/scoring/rule-sets/${set.value.id}`, {
      name: form.name,
      description: form.description || null,
      hot_threshold: Number(form.hot_threshold),
      warm_threshold: Number(form.warm_threshold),
      rules: rules.value.map(r => ({ key: r.key, label: r.label, condition: r.condition, points: Number(r.points), max_points: r.max_points, is_enabled: r.is_enabled })),
    })
    toast.success(res.message)
    if (res.new_version) await navigateTo(`/settings/scoring/${res.data.id}`)
    else fill({ ...res.data, rules: res.data.rules })
  }
  catch (e) {
    const err = e as ApiError
    errors.value = err.errors ?? {}
    toast.error(err.status === 422 ? 'Please fix the highlighted rules.' : err.message)
  }
  finally {
    saving.value = false
  }
}

async function activate() {
  if (!set.value) return
  activating.value = true
  try {
    fill(await useApi().post<RuleSet>(`/scoring/rule-sets/${set.value.id}/activate`))
    toast.success('Activated. All businesses are being re-scored in the background.')
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    activating.value = false
  }
}

const generalError = computed(() => Object.entries(errors.value).filter(([k]) => !k.startsWith('rules.')).map(([, v]) => v[0]).join(' '))

watch(id, load)
onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <NuxtLink
      to="/settings/scoring"
      class="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"
    >
      ← Lead scoring
    </NuxtLink>

    <SkeletonBlock
      v-if="state === 'loading' && !set"
      :lines="8"
    />
    <AppCard v-else-if="state === 'missing'">
      <EmptyState title="Rule set not found" />
    </AppCard>
    <AlertBanner
      v-else-if="state === 'error'"
      title="Couldn't load this rule set"
    />

    <template v-else-if="set && meta">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 class="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">
            {{ set.name }}
            <span class="rounded bg-slate-100 px-2 text-sm font-normal text-slate-600">v{{ set.version }}</span>
            <StatusBadge
              v-if="set.is_active"
              tone="success"
              label="Active"
            />
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            {{ set.scores_count ? `Used for ${set.scores_count} scores.` : 'Not used yet.' }}
            <template v-if="set.created_by">
              Created by {{ set.created_by.name }}.
            </template>
          </p>
        </div>
        <div class="flex gap-2">
          <AppButton
            v-if="!set.is_active"
            variant="secondary"
            :loading="activating"
            :disabled="dirty"
            :title="dirty ? 'Save your changes first' : undefined"
            @click="activate"
          >
            Activate
          </AppButton>
          <AppButton
            :loading="saving"
            :disabled="!dirty"
            @click="save"
          >
            {{ set.scores_count ? `Save as version ${set.version + 1}` : 'Save' }}
          </AppButton>
        </div>
      </div>

      <AlertBanner
        v-if="set.scores_count && dirty"
        tone="info"
        title="Saving creates a new version"
      >
        Version {{ set.version }} stays as it is so existing scores remain explainable.
        <template v-if="set.is_active">
          The new version becomes active and every business is re-scored.
        </template>
      </AlertBanner>
      <AlertBanner
        v-if="generalError"
        title="Can't save yet"
      >
        {{ generalError }}
      </AlertBanner>

      <AppCard title="Settings">
        <div class="grid gap-4 sm:grid-cols-4">
          <div class="sm:col-span-2">
            <TextField
              v-model="form.name"
              label="Name"
              :error="errors.name"
              :maxlength="100"
            />
          </div>
          <TextField
            v-model="form.hot_threshold"
            label="Hot from score"
            :error="errors.hot_threshold"
          />
          <TextField
            v-model="form.warm_threshold"
            label="Warm from score"
            :error="errors.warm_threshold"
            hint="Below this is Cold"
          />
          <div class="sm:col-span-4">
            <TextField
              v-model="form.description"
              label="Description (optional)"
              :maxlength="500"
            />
          </div>
        </div>
      </AppCard>

      <AppCard
        title="Rules"
        description="Points from every rule that applies are added up, then limited to 0–100. Businesses with a website are scored only after their audit."
      >
        <template #actions>
          <AppButton
            size="sm"
            variant="secondary"
            @click="addRule"
          >
            Add rule
          </AppButton>
        </template>
        <EmptyState
          v-if="!rules.length"
          title="No rules"
          description="Add a rule to start scoring."
        />
        <div
          v-else
          class="space-y-3"
        >
          <RuleRow
            v-for="(r, i) in rules"
            :key="r.key"
            v-model="rules[i]!"
            :meta="meta"
            :index="i"
            :errors="errors"
            @remove="removeRule(i)"
            @move="d => moveRule(i, d)"
          />
        </div>
      </AppCard>
    </template>
  </div>
</template>
