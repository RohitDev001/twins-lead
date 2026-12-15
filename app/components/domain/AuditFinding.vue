<script setup lang="ts">
import type { AuditCheck } from '~/types/api'

const props = defineProps<{ check: AuditCheck }>()

const icon = computed(() => ({
  fail: { symbol: '✕', cls: 'bg-danger-50 text-danger-600' },
  warn: { symbol: '!', cls: 'bg-warning-50 text-warning-600' },
  pass: { symbol: '✓', cls: 'bg-success-50 text-success-600' },
  error: { symbol: '?', cls: 'bg-slate-100 text-slate-500' },
  not_applicable: { symbol: '–', cls: 'bg-slate-100 text-slate-400' },
}[props.check.status]))

const severityTone = computed(() => ({ high: 'danger', medium: 'warning', low: 'neutral' } as const)[props.check.severity ?? 'low'])
const severityLabel = computed(() => ({ high: 'Critical', medium: 'Medium', low: 'Minor' })[props.check.severity ?? 'low'])

const evidence = computed(() => Object.entries(props.check.evidence ?? {}).filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)))

function isUrl(v: unknown): v is string {
  return typeof v === 'string' && /^https?:\/\//i.test(v)
}

function show(v: unknown): string {
  if (typeof v === 'boolean') return v ? 'yes' : 'no'
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return formatDateTime(v)
  if (v && typeof v === 'object') {
    return Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== null && x !== '' && x !== 0).map(([k, x]) => k === 'url' || k === 'title' ? String(x) : `${k.replace(/_/g, ' ')}: ${x}`).join(' · ')
  }
  return String(v)
}
</script>

<template>
  <li class="flex gap-3 py-3">
    <span
      class="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold"
      :class="icon.cls"
      aria-hidden="true"
    >{{ icon.symbol }}</span>
    <div class="min-w-0 flex-1 text-sm">
      <p class="flex flex-wrap items-center gap-2">
        <span class="font-medium text-navy-900">{{ props.check.title }}</span>
        <StatusBadge
          v-if="props.check.status === 'fail' || props.check.status === 'warn'"
          :tone="severityTone"
          :label="severityLabel"
        />
        <span
          v-if="props.check.value && props.check.status !== 'not_applicable'"
          class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600"
        >{{ props.check.value.length > 60 ? `${props.check.value.slice(0, 60)}…` : props.check.value }}</span>
      </p>
      <p
        v-if="props.check.message"
        class="mt-0.5 text-slate-600"
      >
        {{ props.check.message }}
      </p>
      <p
        v-if="props.check.recommendation"
        class="mt-1 text-slate-700"
      >
        <span class="font-medium">Fix:</span> {{ props.check.recommendation }}
      </p>
      <details
        v-if="evidence.length"
        class="mt-1.5 group"
      >
        <summary class="cursor-pointer text-xs font-medium text-brand-600 hover:text-brand-700">
          Evidence
        </summary>
        <dl class="mt-1.5 space-y-1 rounded-md border border-line bg-slate-50 p-3 text-xs">
          <div
            v-for="[k, v] in evidence"
            :key="k"
            class="grid gap-1 sm:grid-cols-[9rem_1fr]"
          >
            <dt class="text-slate-500">
              {{ evidenceLabel(k) }}
            </dt>
            <dd class="min-w-0 break-words text-slate-800">
              <ul
                v-if="Array.isArray(v)"
                class="space-y-0.5"
              >
                <li
                  v-for="(item, i) in v.slice(0, 10)"
                  :key="i"
                  class="font-mono"
                >
                  {{ show(item) }}
                </li>
              </ul>
              <a
                v-else-if="isUrl(v)"
                :href="v"
                target="_blank"
                rel="noopener noreferrer nofollow"
                class="font-mono text-brand-600 hover:underline"
              >{{ v }}</a>
              <span
                v-else
                class="font-mono"
              >{{ show(v) }}</span>
            </dd>
          </div>
          <div class="grid gap-1 sm:grid-cols-[9rem_1fr]">
            <dt class="text-slate-500">
              Checked
            </dt>
            <dd class="text-slate-800">
              {{ formatDateTime(props.check.measured_at) }}
            </dd>
          </div>
        </dl>
      </details>
    </div>
  </li>
</template>
