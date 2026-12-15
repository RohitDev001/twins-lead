<script setup lang="ts">
defineProps<{ title?: string, description?: string }>()
</script>

<template>
  <section class="rounded-card border border-line bg-surface shadow-card">
    <header
      v-if="title || $slots.actions"
      class="flex items-start justify-between gap-4 border-b border-line px-5 py-4"
    >
      <div>
        <h2 class="text-base font-semibold">
          {{ title }}
        </h2>
        <p
          v-if="description"
          class="mt-0.5 text-sm text-slate-500"
        >
          {{ description }}
        </p>
      </div>
      <slot name="actions" />
    </header>
    <div class="p-5">
      <slot />
    </div>
  </section>
</template>
