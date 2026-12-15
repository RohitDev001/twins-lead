<script setup lang="ts">
const props = withDefaults(defineProps<{ status: string, runningLabel?: string }>(), { runningLabel: 'Importing' })

const map = computed<Record<string, { tone: 'success' | 'warning' | 'danger' | 'neutral' | 'info', label: string }>>(() => ({
  uploaded: { tone: 'neutral', label: 'Not started' },
  queued: { tone: 'neutral', label: 'Waiting' },
  running: { tone: 'info', label: props.runningLabel },
  completed: { tone: 'success', label: 'Completed' },
  failed: { tone: 'danger', label: 'Failed' },
}))
</script>

<template>
  <StatusBadge
    :tone="map[props.status]?.tone ?? 'neutral'"
    :label="map[props.status]?.label ?? props.status"
  />
</template>
