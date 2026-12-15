<script setup lang="ts">
const config = useRuntimeConfig()
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
    <div class="mb-8 flex items-center gap-3">
      <div class="grid size-10 place-items-center rounded-lg bg-navy-900 text-sm font-bold text-white">
        TL
      </div>
      <div class="leading-tight">
        <p class="text-base font-semibold text-navy-900">
          Twins Lead
        </p>
        <p class="text-sm text-slate-500">
          Intelligence
        </p>
      </div>
    </div>
    <main class="w-full max-w-sm rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
      <slot />
    </main>
    <p class="mt-8 text-xs text-slate-400">
      {{ config.public.appName }} · Twins Technolabs
    </p>
  </div>
</template>
