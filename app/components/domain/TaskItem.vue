<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import type { ApiError, CrmTask } from '~/types/api'

const props = withDefaults(defineProps<{ task: CrmTask, showBusiness?: boolean }>(), { showBusiness: false })
const emit = defineEmits<{ changed: [task: CrmTask], edit: [task: CrmTask] }>()

const auth = useAuthStore()
const toast = useToast()
const busy = ref(false)

const typeIcon: Record<string, string> = { call: '☎', email: '✉', meeting: '◷', follow_up: '↻', other: '•' }

async function toggle() {
  busy.value = true
  try {
    const updated = await useApi().post<CrmTask>(`/tasks/${props.task.id}/complete`, { done: !props.task.completed_at })
    emit('changed', updated)
    if (updated.completed_at) toast.success('Task done.')
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    busy.value = false
  }
}

function due(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  const tomorrow = new Date()
  tomorrow.setDate(today.getDate() + 1)
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === today.toDateString()) return `Today ${time}`
  if (d.toDateString() === tomorrow.toDateString()) return `Tomorrow ${time}`
  return formatDateTime(iso)
}
</script>

<template>
  <li class="flex items-start gap-3 py-2.5">
    <input
      type="checkbox"
      class="mt-0.5 size-4 shrink-0 rounded border-line"
      :checked="!!task.completed_at"
      :disabled="busy || !auth.can('tasks.manage')"
      :aria-label="task.completed_at ? `Reopen ${task.title}` : `Mark ${task.title} done`"
      @change="toggle"
    >
    <div class="min-w-0 flex-1 text-sm">
      <p
        class="font-medium"
        :class="task.completed_at ? 'text-slate-400 line-through' : 'text-navy-900'"
      >
        <span
          class="mr-1 text-slate-400"
          aria-hidden="true"
        >{{ typeIcon[task.type] ?? '•' }}</span>
        {{ task.title }}
        <span
          v-if="task.priority === 'high' && !task.completed_at"
          class="ml-1 rounded bg-danger-50 px-1.5 text-xs font-medium text-danger-600"
        >High</span>
      </p>
      <p class="mt-0.5 flex flex-wrap gap-x-2 text-xs text-slate-500">
        <span
          v-if="task.due_at"
          :class="task.is_overdue ? 'font-medium text-danger-600' : ''"
        >{{ task.is_overdue ? 'Overdue · ' : '' }}{{ due(task.due_at) }}</span>
        <span v-else>No due date</span>
        <NuxtLink
          v-if="showBusiness && task.business"
          :to="`/businesses/${task.business.uuid}`"
          class="text-brand-600 hover:text-brand-700"
        >{{ task.business.name }}</NuxtLink>
        <a
          v-if="showBusiness && task.business?.phone && task.type === 'call'"
          :href="`tel:${task.business.phone}`"
          class="text-brand-600"
        >{{ task.business.phone }}</a>
        <span v-if="task.assignee && task.assignee.id !== auth.user?.id">· {{ task.assignee.name }}</span>
      </p>
      <p
        v-if="task.details && !task.completed_at"
        class="mt-0.5 whitespace-pre-line text-xs text-slate-600"
      >
        {{ task.details }}
      </p>
    </div>
    <AppButton
      v-if="!task.completed_at && auth.can('tasks.manage')"
      size="sm"
      variant="ghost"
      @click="emit('edit', task)"
    >
      Edit
    </AppButton>
  </li>
</template>
