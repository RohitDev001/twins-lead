<script setup lang="ts">
const props = withDefaults(defineProps<{ tone?: 'danger' | 'warning' | 'success' | 'info', title: string }>(), { tone: 'danger' })

const tones: Record<string, string> = {
  danger: 'border-red-200 bg-danger-50 text-red-800',
  warning: 'border-amber-200 bg-warning-50 text-amber-800',
  success: 'border-green-200 bg-success-50 text-green-800',
  info: 'border-blue-200 bg-brand-50 text-blue-800',
}
</script>

<template>
  <div
    class="rounded-card border px-4 py-3 text-sm"
    :class="tones[props.tone]"
    :role="props.tone === 'danger' ? 'alert' : 'status'"
  >
    <p class="font-semibold">
      {{ props.title }}
    </p>
    <div
      v-if="$slots.default"
      class="mt-1"
    >
      <slot />
    </div>
  </div>
</template>
