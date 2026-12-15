<script setup lang="ts">
const model = defineModel<string>({ default: '' })

const props = withDefaults(defineProps<{
  label: string
  type?: 'text' | 'email' | 'password' | 'search'
  error?: string | string[] | null
  hint?: string
  autocomplete?: string
  required?: boolean
  placeholder?: string
  disabled?: boolean
  /** Suggestions shown as the user types (free text is still allowed). */
  suggestions?: string[]
  maxlength?: number
}>(), { type: 'text', error: null, hint: undefined, autocomplete: undefined, required: false, placeholder: undefined, disabled: false, suggestions: undefined, maxlength: undefined })

const id = useId()
const message = computed(() => Array.isArray(props.error) ? props.error[0] : props.error)
const revealed = ref(false)
const inputType = computed(() => props.type === 'password' && revealed.value ? 'text' : props.type)
</script>

<template>
  <div>
    <label
      :for="id"
      class="mb-1.5 block text-sm font-medium text-navy-900"
    >
      {{ props.label }}<span
        v-if="props.required"
        class="text-danger-600"
        aria-hidden="true"
      > *</span>
    </label>
    <div class="relative">
      <input
        :id="id"
        v-model="model"
        :type="inputType"
        :autocomplete="props.autocomplete"
        :required="props.required"
        :placeholder="props.placeholder"
        :disabled="props.disabled"
        :list="props.suggestions?.length ? `${id}-list` : undefined"
        :maxlength="props.maxlength"
        :aria-invalid="message ? 'true' : undefined"
        :aria-describedby="message ? `${id}-error` : props.hint ? `${id}-hint` : undefined"
        class="block h-10 w-full rounded-control border bg-white px-3 text-sm text-navy-900 shadow-sm placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-500"
        :class="[message ? 'border-danger-600' : 'border-line', props.type === 'password' ? 'pr-16' : '']"
      >
      <datalist
        v-if="props.suggestions?.length"
        :id="`${id}-list`"
      >
        <option
          v-for="s in props.suggestions"
          :key="s"
          :value="s"
        />
      </datalist>
      <button
        v-if="props.type === 'password'"
        type="button"
        class="absolute inset-y-0 right-0 px-3 text-xs font-medium text-slate-500 hover:text-navy-900"
        :aria-label="revealed ? 'Hide password' : 'Show password'"
        @click="revealed = !revealed"
      >
        {{ revealed ? 'Hide' : 'Show' }}
      </button>
    </div>
    <p
      v-if="message"
      :id="`${id}-error`"
      class="mt-1.5 text-sm text-danger-600"
    >
      {{ message }}
    </p>
    <p
      v-else-if="props.hint"
      :id="`${id}-hint`"
      class="mt-1.5 text-xs text-slate-500"
    >
      {{ props.hint }}
    </p>
  </div>
</template>
