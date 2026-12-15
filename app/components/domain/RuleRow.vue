<script setup lang="ts">
import type { ScoringCondition, ScoringMeta, ScoringRule } from '~/types/api'

const rule = defineModel<ScoringRule>({ required: true })
const props = defineProps<{ meta: ScoringMeta, index: number, errors: Record<string, string[]>, readonly?: boolean }>()
const emit = defineEmits<{ remove: [], move: [direction: -1 | 1] }>()

const c = computed(() => rule.value.condition)
const err = (field: string) => props.errors[`rules.${props.index}.${field}`]?.[0] ?? null

const typeOptions = computed(() => Object.entries(props.meta.types).map(([value, label]) => ({ value, label })))
const metricOptions = computed(() => Object.entries(props.meta.metrics).map(([value, label]) => ({ value, label })))
const opOptions = computed(() => Object.entries(props.meta.operators).map(([value, label]) => ({ value, label })))
const checkOptions = computed(() => Object.entries(props.meta.checks).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)))
const fieldOptions = computed(() => Object.entries(props.meta.fields).map(([value, f]) => ({ value, label: f.label })))
const fieldKind = computed(() => props.meta.fields[c.value.field ?? '']?.kind ?? null)

/** Switching type resets the condition to sensible defaults for that type. */
function setType(type: string) {
  const defaults: Record<string, ScoringCondition> = {
    metric: { type: 'metric', metric: 'health_score', op: 'lt', value: 50 },
    scaled: { type: 'scaled', metric: 'health_gap', per: 100 },
    check: { type: 'check', check: 'ssl_certificate', status: ['fail'] },
    field: { type: 'field', field: 'has_email', op: 'eq', value: true },
  }
  rule.value.condition = { ...(defaults[type] ?? { type: '' }) }
  if (type !== 'scaled') rule.value.max_points = null
}

function setField(field: string) {
  const kind = props.meta.fields[field]?.kind
  rule.value.condition = { type: 'field', field, op: kind === 'bool' ? 'eq' : 'in', value: kind === 'bool' ? true : [] }
}

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v))

const boolModel = computed({
  get: () => (c.value.value === true || c.value.value === 'true' || c.value.value === 1) ? 'yes' : 'no',
  set: (v: string) => { rule.value.condition = { ...c.value, op: 'eq', value: v === 'yes' } },
})
const inModel = computed({
  get: () => c.value.op === 'not_in' || c.value.op === 'neq' ? 'not_in' : 'in',
  set: (v: string) => { rule.value.condition = { ...c.value, op: v } },
})
const listModel = computed({
  get: () => Array.isArray(c.value.value) ? c.value.value as string[] : (c.value.value ? [String(c.value.value)] : []),
  set: (v: string[]) => { rule.value.condition = { ...c.value, value: v } },
})
const textSuggestions = computed(() => {
  switch (c.value.field) {
    case 'industry': return props.meta.industries
    case 'status': return Object.keys(props.meta.statuses)
    case 'country': return Object.keys(props.meta.countries)
    case 'source': return ['manual', 'csv', 'osm', 'demo']
    default: return []
  }
})

function toggleStatus(s: string) {
  const now = new Set(c.value.status ?? [])
  if (now.has(s)) now.delete(s)
  else now.add(s)
  rule.value.condition = { ...c.value, status: [...now] }
}

function togglePlatform(p: string) {
  const now = new Set(listModel.value)
  if (now.has(p)) now.delete(p)
  else now.add(p)
  listModel.value = [...now]
}

const summary = computed(() => {
  const x = c.value
  if (x.type === 'scaled') return `${rule.value.points} points per ${x.per} × ${props.meta.metrics[x.metric ?? ''] ?? '?'}${rule.value.max_points ? `, at most ${rule.value.max_points}` : ''}`
  return `${rule.value.points > 0 ? '+' : ''}${rule.value.points} points`
})
</script>

<template>
  <div
    class="rounded-lg border p-4"
    :class="rule.is_enabled ? 'border-line bg-white' : 'border-dashed border-line bg-slate-50 opacity-75'"
  >
    <div class="flex flex-wrap items-start gap-3">
      <label class="mt-8 flex items-center gap-2 text-xs text-slate-600">
        <input
          v-model="rule.is_enabled"
          type="checkbox"
          class="size-4 rounded border-line"
          :disabled="readonly"
        >
        On
      </label>
      <div class="min-w-[14rem] flex-1">
        <TextField
          v-model="rule.label"
          label="Rule name"
          :error="err('label') ?? err('key')"
          :disabled="readonly"
          :maxlength="150"
        />
      </div>
      <div class="w-28">
        <label class="mb-1.5 block text-sm font-medium text-navy-900">Points</label>
        <input
          v-model.number="rule.points"
          type="number"
          min="-100"
          max="200"
          class="w-full rounded-md border border-line px-3 py-2 text-sm"
          :disabled="readonly"
          :aria-invalid="!!err('points')"
        >
        <p
          v-if="err('points')"
          class="mt-1 text-xs text-danger-600"
        >
          {{ err('points') }}
        </p>
      </div>
      <div
        v-if="!readonly"
        class="mt-7 flex gap-1"
      >
        <AppButton
          size="sm"
          variant="ghost"
          :aria-label="`Move ${rule.label} up`"
          @click="emit('move', -1)"
        >
          ↑
        </AppButton>
        <AppButton
          size="sm"
          variant="ghost"
          :aria-label="`Move ${rule.label} down`"
          @click="emit('move', 1)"
        >
          ↓
        </AppButton>
        <AppButton
          size="sm"
          variant="ghost"
          class="text-danger-600 hover:bg-danger-50"
          @click="emit('remove')"
        >
          Remove
        </AppButton>
      </div>
    </div>

    <fieldset
      class="mt-3 grid gap-3 sm:grid-cols-4"
      :disabled="readonly"
    >
      <legend class="sr-only">
        When this rule applies
      </legend>
      <SelectField
        :model-value="c.type"
        label="Looks at"
        :options="[{ value: '', label: 'Choose…' }, ...typeOptions]"
        @update:model-value="setType"
      />

      <!-- Audit number -->
      <template v-if="c.type === 'metric' || c.type === 'scaled'">
        <div class="sm:col-span-2">
          <SelectField
            :model-value="c.metric ?? ''"
            label="Audit number"
            :options="metricOptions"
            @update:model-value="v => rule.condition = { ...c, metric: v }"
          />
        </div>
        <div
          v-if="c.type === 'metric'"
          class="flex gap-2"
        >
          <div class="w-20">
            <SelectField
              :model-value="c.op ?? 'lt'"
              label="Is"
              :options="opOptions"
              @update:model-value="v => rule.condition = { ...c, op: v }"
            />
          </div>
          <TextField
            :model-value="str(c.value)"
            label="Value"
            @update:model-value="v => rule.condition = { ...c, value: Number(v) }"
          />
        </div>
        <div
          v-else
          class="flex gap-2"
        >
          <TextField
            :model-value="str(c.per)"
            label="Per"
            hint="units"
            @update:model-value="v => rule.condition = { ...c, per: Number(v) }"
          />
          <TextField
            :model-value="str(rule.max_points)"
            label="Max points"
            @update:model-value="v => rule.max_points = v === '' ? null : Number(v)"
          />
        </div>
      </template>

      <!-- Audit finding -->
      <template v-else-if="c.type === 'check'">
        <div class="sm:col-span-2">
          <SelectField
            :model-value="c.check ?? ''"
            label="Audit finding"
            :options="checkOptions"
            @update:model-value="v => rule.condition = { ...c, check: v }"
          />
        </div>
        <div>
          <span class="mb-1.5 block text-sm font-medium text-navy-900">Counts when</span>
          <div class="flex flex-wrap gap-3 text-sm">
            <label
              v-for="(label, s) in meta.check_statuses"
              :key="s"
              class="flex items-center gap-1.5"
            >
              <input
                type="checkbox"
                class="size-4 rounded border-line"
                :checked="(c.status ?? []).includes(String(s))"
                @change="toggleStatus(String(s))"
              >
              {{ label }}
            </label>
          </div>
        </div>
      </template>

      <!-- Business detail -->
      <template v-else-if="c.type === 'field'">
        <SelectField
          :model-value="c.field ?? ''"
          label="Business detail"
          :options="fieldOptions"
          @update:model-value="setField"
        />
        <SelectField
          v-if="fieldKind === 'bool'"
          v-model="boolModel"
          label="Is"
          :options="[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]"
        />
        <template v-else-if="fieldKind">
          <SelectField
            v-model="inModel"
            label="Is"
            :options="[{ value: 'in', label: 'one of' }, { value: 'not_in', label: 'not one of' }]"
          />
          <div v-if="fieldKind === 'list'">
            <span class="mb-1.5 block text-sm font-medium text-navy-900">Platforms</span>
            <div class="flex flex-wrap gap-1">
              <button
                v-for="p in meta.platforms"
                :key="p"
                type="button"
                class="rounded-full border px-2 py-0.5 text-xs"
                :class="listModel.includes(p) ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line text-slate-600'"
                :aria-pressed="listModel.includes(p)"
                @click="togglePlatform(p)"
              >
                {{ p }}
              </button>
            </div>
          </div>
          <TagInput
            v-else
            v-model="listModel"
            label="Values"
            :suggestions="textSuggestions"
          />
        </template>
      </template>
    </fieldset>

    <p
      v-if="err('condition')"
      class="mt-2 text-xs text-danger-600"
    >
      {{ err('condition') }}
    </p>
    <p
      v-else-if="c.type"
      class="mt-2 text-xs text-slate-500"
    >
      {{ summary }}
    </p>
  </div>
</template>
