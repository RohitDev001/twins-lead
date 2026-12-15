<script setup lang="ts">
import { useReferenceStore } from '~/stores/reference'

const props = defineProps<{ status: string }>()
const reference = useReferenceStore()
// Labels come from the API; load them once if this page hasn't yet.
onMounted(() => reference.ensureLoaded().catch(() => {}))

const tones: Record<string, 'success' | 'warning' | 'danger' | 'neutral' | 'info'> = {
  new: 'neutral',
  audited: 'info',
  qualified: 'info',
  contacted: 'warning',
  nurture: 'warning',
  won: 'success',
  lost: 'danger',
  disqualified: 'danger',
}
</script>

<template>
  <StatusBadge
    :tone="tones[props.status] ?? 'neutral'"
    :label="reference.label('statuses', props.status)"
  />
</template>
