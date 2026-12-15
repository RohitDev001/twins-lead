<script setup lang="ts">
const props = defineProps<{ meta: { current_page: number, last_page: number, total: number, from: number | null, to: number | null } }>()
const emit = defineEmits<{ change: [page: number] }>()
</script>

<template>
  <div class="flex items-center justify-between gap-4 text-sm text-slate-500">
    <p>
      <template v-if="props.meta.total">
        Showing <span class="font-medium text-navy-900">{{ props.meta.from }}–{{ props.meta.to }}</span>
        of <span class="font-medium text-navy-900">{{ props.meta.total }}</span>
      </template>
    </p>
    <div
      v-if="props.meta.last_page > 1"
      class="flex gap-2"
    >
      <AppButton
        size="sm"
        variant="secondary"
        :disabled="props.meta.current_page <= 1"
        @click="emit('change', props.meta.current_page - 1)"
      >
        Previous
      </AppButton>
      <AppButton
        size="sm"
        variant="secondary"
        :disabled="props.meta.current_page >= props.meta.last_page"
        @click="emit('change', props.meta.current_page + 1)"
      >
        Next
      </AppButton>
    </div>
  </div>
</template>
