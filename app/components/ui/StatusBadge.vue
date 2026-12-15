<script setup lang="ts">
const props = defineProps<{ tone: 'success' | 'warning' | 'danger' | 'neutral' | 'info', label: string }>()

const tones: Record<string, string> = {
  success: 'bg-success-50 text-success-600 ring-green-200',
  warning: 'bg-warning-50 text-warning-600 ring-amber-200',
  danger: 'bg-danger-50 text-danger-600 ring-red-200',
  info: 'bg-brand-50 text-brand-700 ring-blue-200',
  neutral: 'bg-slate-100 text-slate-600 ring-slate-200',
}
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset"
    :class="tones[props.tone]"
  >
    <span
      class="size-1.5 rounded-full bg-current"
      aria-hidden="true"
    />
    {{ props.label }}
  </span>
</template>
