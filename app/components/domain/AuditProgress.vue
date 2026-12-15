<script setup lang="ts">
import type { AuditJob } from '~/types/api'

const props = defineProps<{ job: AuditJob }>()
</script>

<template>
  <div
    class="rounded-lg border border-line bg-slate-50 p-4"
    role="status"
    aria-live="polite"
  >
    <div class="flex items-center justify-between gap-3 text-sm">
      <span class="font-medium text-navy-900">
        {{ props.job.status === 'queued' ? 'Waiting to start…' : 'Auditing the website…' }}
      </span>
      <span class="font-mono text-xs text-slate-500">{{ props.job.progress_pct }}%</span>
    </div>
    <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
      <div
        class="h-full rounded-full bg-brand-600 transition-all duration-500"
        :style="{ width: `${Math.max(4, props.job.progress_pct)}%` }"
      />
    </div>
    <p class="mt-2 text-xs text-slate-500">
      {{ props.job.current_step ?? 'Waiting in the queue' }}
      <span v-if="props.job.attempts > 1"> · attempt {{ props.job.attempts }} of 3</span>
    </p>
    <p class="mt-1 text-xs text-slate-400">
      A full audit usually takes 1–2 minutes (the speed tests are the slow part). You can leave this page.
    </p>
  </div>
</template>
