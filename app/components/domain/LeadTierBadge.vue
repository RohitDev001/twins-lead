<script setup lang="ts">
const props = defineProps<{ tier: string | null, score: number | null }>()

const styles: Record<string, string> = {
  hot: 'bg-danger-50 text-danger-600 ring-red-200',
  warm: 'bg-warning-50 text-warning-600 ring-amber-200',
  cold: 'bg-brand-50 text-brand-700 ring-blue-200',
}
</script>

<template>
  <span
    v-if="props.tier || props.score !== null"
    class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset"
    :class="styles[props.tier ?? ''] ?? 'bg-slate-100 text-slate-600 ring-slate-200'"
  >
    {{ props.tier ?? 'Scored' }}<span
      v-if="props.score !== null"
      class="font-mono"
    >{{ props.score }}</span>
  </span>
  <span
    v-else
    class="text-xs text-slate-400"
    title="Businesses with a website are scored after their website audit"
  >Not scored</span>
</template>
