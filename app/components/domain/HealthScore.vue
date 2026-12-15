<script setup lang="ts">
const props = withDefaults(defineProps<{ score: number | null, size?: 'sm' | 'lg', label?: string }>(), { size: 'sm', label: undefined })

const ring: Record<string, string> = {
  success: 'text-success-600',
  warning: 'text-warning-600',
  danger: 'text-danger-600',
  neutral: 'text-slate-300',
}
const tone = computed(() => scoreTone(props.score))
const dims = computed(() => props.size === 'lg' ? { box: 96, r: 40, w: 8, text: 'text-2xl' } : { box: 40, r: 16, w: 4, text: 'text-xs' })
const circumference = computed(() => 2 * Math.PI * dims.value.r)
const offset = computed(() => circumference.value * (1 - (props.score ?? 0) / 100))
</script>

<template>
  <div
    class="relative inline-grid shrink-0 place-items-center"
    :style="{ width: `${dims.box}px`, height: `${dims.box}px` }"
    :title="props.label ?? (props.score === null ? 'Not measured' : `Score ${props.score}/100`)"
    role="img"
    :aria-label="`${props.label ?? 'Score'}: ${props.score ?? 'not measured'}`"
  >
    <svg
      :width="dims.box"
      :height="dims.box"
      class="-rotate-90"
    >
      <circle
        :cx="dims.box / 2"
        :cy="dims.box / 2"
        :r="dims.r"
        fill="none"
        stroke="currentColor"
        :stroke-width="dims.w"
        class="text-slate-100"
      />
      <circle
        v-if="props.score !== null"
        :cx="dims.box / 2"
        :cy="dims.box / 2"
        :r="dims.r"
        fill="none"
        stroke="currentColor"
        :stroke-width="dims.w"
        stroke-linecap="round"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="offset"
        :class="ring[tone]"
      />
    </svg>
    <span
      class="absolute font-mono font-semibold text-navy-900"
      :class="dims.text"
    >{{ props.score ?? '–' }}</span>
  </div>
</template>
