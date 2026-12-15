<script setup lang="ts">
withDefaults(defineProps<{ lines?: number }>(), { lines: 3 })
</script>

<template>
  <div
    class="space-y-3"
    role="status"
    aria-label="Loading"
  >
    <div
      v-for="n in lines"
      :key="n"
      class="h-4 animate-pulse rounded bg-slate-200"
      :style="{ width: `${100 - (n % 3) * 18}%` }"
    />
  </div>
</template>
