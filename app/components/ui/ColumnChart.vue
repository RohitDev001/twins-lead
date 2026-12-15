<script setup lang="ts">
/** Daily columns (SVG) with an optional second series stacked on top, plus a readable table for screen readers. */
const props = defineProps<{
  points: { date: string, a: number, b?: number }[]
  labelA: string
  labelB?: string
}>()

const max = computed(() => Math.max(1, ...props.points.map(p => p.a + (p.b ?? 0))))
const width = computed(() => props.points.length * 12)
const hover = ref<number | null>(null)
const current = computed(() => hover.value === null ? null : props.points[hover.value] ?? null)
const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
</script>

<template>
  <div>
    <div class="relative">
      <svg
        :viewBox="`0 0 ${width} 100`"
        preserveAspectRatio="none"
        class="h-32 w-full"
        aria-hidden="true"
      >
        <g
          v-for="(p, i) in points"
          :key="p.date"
          @mouseenter="hover = i"
          @mouseleave="hover = null"
        >
          <rect
            :x="i * 12 + 1"
            y="0"
            width="10"
            height="100"
            fill="transparent"
          />
          <rect
            :x="i * 12 + 1"
            :y="100 - (p.a / max) * 96"
            width="10"
            :height="(p.a / max) * 96"
            rx="1.5"
            class="fill-brand-600"
            :opacity="hover === null || hover === i ? 1 : 0.5"
          />
          <rect
            v-if="p.b"
            :x="i * 12 + 1"
            :y="100 - ((p.a + p.b) / max) * 96"
            width="10"
            :height="(p.b / max) * 96"
            rx="1.5"
            class="fill-danger-600"
            :opacity="hover === null || hover === i ? 1 : 0.5"
          />
        </g>
      </svg>
      <p
        v-if="current"
        class="pointer-events-none absolute right-0 top-0 rounded bg-navy-900 px-2 py-1 text-xs text-white"
      >
        {{ fmt(current.date) }}: {{ current.a }} {{ labelA }}<template v-if="labelB && current.b">
          · {{ current.b }} {{ labelB }}
        </template>
      </p>
    </div>
    <div class="mt-1 flex justify-between text-[11px] text-slate-400">
      <span>{{ points[0] ? fmt(points[0].date) : '' }}</span>
      <span>{{ points.length ? fmt(points[points.length - 1]!.date) : '' }}</span>
    </div>
    <div class="mt-2 flex gap-4 text-xs text-slate-600">
      <span class="flex items-center gap-1.5"><span class="size-2.5 rounded-sm bg-brand-600" />{{ labelA }}</span>
      <span
        v-if="labelB"
        class="flex items-center gap-1.5"
      ><span class="size-2.5 rounded-sm bg-danger-600" />{{ labelB }}</span>
    </div>
    <table class="sr-only">
      <caption>{{ labelA }} per day</caption>
      <tr
        v-for="p in points"
        :key="p.date"
      >
        <th>{{ p.date }}</th><td>{{ p.a }}</td><td v-if="labelB">
          {{ p.b ?? 0 }}
        </td>
      </tr>
    </table>
  </div>
</template>
