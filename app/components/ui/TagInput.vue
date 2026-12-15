<script setup lang="ts">
const model = defineModel<string[]>({ default: () => [] })
const props = withDefaults(defineProps<{ label: string, suggestions?: string[], max?: number, hint?: string, error?: string | string[] | null }>(), {
  suggestions: () => [],
  max: 20,
  hint: undefined,
  error: null,
})

const id = useId()
const draft = ref('')
const message = computed(() => Array.isArray(props.error) ? props.error[0] : props.error)
const available = computed(() => props.suggestions.filter(s => !model.value.some(t => t.toLowerCase() === s.toLowerCase())))

function add(raw = draft.value) {
  const value = raw.trim().replace(/\s+/g, ' ').slice(0, 50)
  draft.value = ''
  if (!value || model.value.length >= props.max) return
  if (model.value.some(t => t.toLowerCase() === value.toLowerCase())) return
  model.value = [...model.value, value]
}

function remove(tag: string) {
  model.value = model.value.filter(t => t !== tag)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault()
    add()
  }
  else if (e.key === 'Backspace' && !draft.value && model.value.length) {
    model.value = model.value.slice(0, -1)
  }
}
</script>

<template>
  <div>
    <label
      :for="id"
      class="mb-1.5 block text-sm font-medium text-navy-900"
    >{{ props.label }}</label>
    <div class="flex min-h-10 flex-wrap items-center gap-1.5 rounded-control border border-line bg-white px-2 py-1.5 shadow-sm focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-100">
      <span
        v-for="tag in model"
        :key="tag"
        class="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700"
      >
        {{ tag }}
        <button
          type="button"
          class="text-brand-500 hover:text-brand-700"
          :aria-label="`Remove tag ${tag}`"
          @click="remove(tag)"
        >×</button>
      </span>
      <input
        :id="id"
        v-model="draft"
        :list="`${id}-list`"
        type="text"
        class="min-w-24 flex-1 border-0 bg-transparent p-0.5 text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none focus:ring-0"
        placeholder="Type and press Enter"
        @keydown="onKeydown"
        @change="add()"
      >
      <datalist :id="`${id}-list`">
        <option
          v-for="s in available"
          :key="s"
          :value="s"
        />
      </datalist>
    </div>
    <p
      v-if="message"
      class="mt-1.5 text-sm text-danger-600"
    >
      {{ message }}
    </p>
    <p
      v-else-if="props.hint"
      class="mt-1.5 text-xs text-slate-500"
    >
      {{ props.hint }}
    </p>
  </div>
</template>
