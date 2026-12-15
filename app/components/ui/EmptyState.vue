<script setup lang="ts">
defineProps<{ title: string, description?: string }>()
</script>

<template>
  <div class="flex flex-col items-center justify-center px-6 py-12 text-center">
    <div
      class="mb-4 grid size-12 place-items-center rounded-full bg-brand-50 text-brand-600"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        class="size-6"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
      ><path d="M4 7h16M4 12h16M4 17h10" /></svg>
    </div>
    <h3 class="text-base font-semibold">
      {{ title }}
    </h3>
    <p
      v-if="description"
      class="mt-1 max-w-md text-sm text-slate-500"
    >
      {{ description }}
    </p>
    <div
      v-if="$slots.default"
      class="mt-5"
    >
      <slot />
    </div>
  </div>
</template>
