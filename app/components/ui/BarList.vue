<script setup lang="ts">
/** Horizontal bars with label, count and share — a simple, accessible chart for counts. */
const props = withDefaults(defineProps<{
  items: { label: string, count: number, value?: string, to?: string }[]
  colors?: Record<string, string>
  emptyText?: string
}>(), { colors: () => ({}), emptyText: 'No data yet.' })

const total = computed(() => props.items.reduce((s, i) => s + i.count, 0))
const max = computed(() => Math.max(1, ...props.items.map(i => i.count)))
</script>

<template>
  <p
    v-if="!total"
    class="text-sm text-slate-500"
  >
    {{ emptyText }}
  </p>
  <ul
    v-else
    class="space-y-2.5"
  >
    <li
      v-for="i in items"
      :key="i.value ?? i.label"
      class="text-sm"
    >
      <div class="mb-1 flex justify-between gap-2">
        <NuxtLink
          v-if="i.to"
          :to="i.to"
          class="truncate text-slate-700 hover:text-brand-600"
        >{{ i.label }}</NuxtLink>
        <span
          v-else
          class="truncate text-slate-700"
        >{{ i.label }}</span>
        <span class="shrink-0 font-mono text-xs text-slate-500">
          {{ i.count.toLocaleString() }} <span class="text-slate-400">· {{ Math.round(i.count / total * 100) }}%</span>
        </span>
      </div>
      <div
        class="h-2 overflow-hidden rounded-full bg-slate-100"
        role="presentation"
      >
        <div
          class="h-full rounded-full"
          :class="colors[i.value ?? ''] ?? 'bg-brand-600'"
          :style="{ width: `${i.count ? Math.max(2, i.count / max * 100) : 0}%` }"
        />
      </div>
    </li>
  </ul>
</template>
