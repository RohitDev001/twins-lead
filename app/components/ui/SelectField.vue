<script setup lang="ts">
const model = defineModel<string>({ default: '' })

const props = withDefaults(defineProps<{
  label: string
  options: { value: string, label: string }[]
  error?: string | string[] | null
  hint?: string
  required?: boolean
  disabled?: boolean
  hideLabel?: boolean
}>(), { error: null, hint: undefined, required: false, disabled: false, hideLabel: false })

const id = useId()
const message = computed(() => Array.isArray(props.error) ? props.error[0] : props.error)
</script>

<template>
  <div>
    <label
      :for="id"
      class="mb-1.5 block text-sm font-medium text-navy-900"
      :class="{ 'sr-only': props.hideLabel }"
    >
      {{ props.label }}
    </label>
    <select
      :id="id"
      v-model="model"
      :required="props.required"
      :disabled="props.disabled"
      :aria-invalid="message ? 'true' : undefined"
      class="block h-10 w-full rounded-control border bg-white px-3 text-sm text-navy-900 shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50"
      :class="message ? 'border-danger-600' : 'border-line'"
    >
      <option
        v-for="o in props.options"
        :key="o.value"
        :value="o.value"
      >
        {{ o.label }}
      </option>
    </select>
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
