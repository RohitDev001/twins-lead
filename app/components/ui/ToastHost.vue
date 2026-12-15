<script setup lang="ts">
const { toasts, dismiss } = useToast()

const tones: Record<string, string> = {
  success: 'border-green-200 bg-white text-green-800 [&_.dot]:bg-success-600',
  danger: 'border-red-200 bg-white text-red-800 [&_.dot]:bg-danger-600',
  info: 'border-blue-200 bg-white text-blue-800 [&_.dot]:bg-brand-600',
}
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end"
    aria-live="polite"
  >
    <div
      v-for="t in toasts"
      :key="t.id"
      class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-card border px-4 py-3 text-sm shadow-lg"
      :class="tones[t.tone]"
      :role="t.tone === 'danger' ? 'alert' : 'status'"
    >
      <span
        class="dot mt-1.5 size-2 shrink-0 rounded-full"
        aria-hidden="true"
      />
      <p class="flex-1">
        {{ t.message }}
      </p>
      <button
        type="button"
        class="text-slate-400 hover:text-navy-900"
        aria-label="Dismiss"
        @click="dismiss(t.id)"
      >
        ×
      </button>
    </div>
  </div>
</template>
