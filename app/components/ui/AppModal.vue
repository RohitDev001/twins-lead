<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })
const props = withDefaults(defineProps<{ title: string, description?: string, size?: 'sm' | 'md' | 'lg' }>(), { description: undefined, size: 'md' })

const panel = ref<HTMLElement | null>(null)
const titleId = useId()

function close() {
  open.value = false
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
}

watch(open, async (value) => {
  if (!value) return
  await nextTick()
  // Move focus into the dialog (first field, else the panel).
  const first = panel.value?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')
  ;(first ?? panel.value)?.focus()
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/40 p-4 sm:items-center"
      @keydown="onKeydown"
      @mousedown.self="close"
    >
      <div
        ref="panel"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        tabindex="-1"
        class="w-full rounded-card bg-surface shadow-xl focus:outline-none"
        :class="{ sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl' }[props.size]"
      >
        <header class="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2
              :id="titleId"
              class="text-base font-semibold"
            >
              {{ props.title }}
            </h2>
            <p
              v-if="props.description"
              class="mt-0.5 text-sm text-slate-500"
            >
              {{ props.description }}
            </p>
          </div>
          <button
            type="button"
            data-close
            class="rounded-control p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
            aria-label="Close"
            @click="close"
          >
            <svg
              viewBox="0 0 24 24"
              class="size-5"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            ><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div class="px-5 py-4">
          <slot />
        </div>
        <footer
          v-if="$slots.footer"
          class="flex justify-end gap-2 border-t border-line bg-canvas px-5 py-3"
        >
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>
