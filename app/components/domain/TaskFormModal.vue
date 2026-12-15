<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useReferenceStore } from '~/stores/reference'
import type { ApiError, CrmTask } from '~/types/api'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ businessUuid: string, task?: CrmTask | null }>()
const emit = defineEmits<{ saved: [task: CrmTask], deleted: [id: number] }>()

const auth = useAuthStore()
const reference = useReferenceStore()
const toast = useToast()
const busy = ref(false)
const errors = ref<Record<string, string[]>>({})
const form = reactive({ title: '', type: 'follow_up', priority: 'normal', date: '', time: '10:00', details: '', assigned_to: '' })

/** Local date (yyyy-mm-dd) n days from today. */
function dayFromNow(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

watch(open, (isOpen) => {
  if (!isOpen) return
  errors.value = {}
  reference.ensureLoaded().catch(() => {})
  const t = props.task
  if (t) {
    const d = t.due_at ? new Date(t.due_at) : null
    Object.assign(form, {
      title: t.title, type: t.type, priority: t.priority, details: t.details ?? '',
      date: d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '',
      time: d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '10:00',
      assigned_to: t.assignee ? String(t.assignee.id) : '',
    })
  }
  else {
    Object.assign(form, { title: '', type: 'follow_up', priority: 'normal', date: dayFromNow(1), time: '10:00', details: '', assigned_to: '' })
  }
})

const canAssign = computed(() => auth.can('leads.assign') && reference.owners.length > 0)
const assigneeOptions = computed(() => [{ value: '', label: 'Me' }, ...reference.owners.filter(o => o.id !== auth.user?.id).map(o => ({ value: String(o.id), label: o.name }))])

async function save() {
  busy.value = true
  errors.value = {}
  const due = form.date ? new Date(`${form.date}T${form.time || '09:00'}`).toISOString() : null
  const payload: Record<string, unknown> = { title: form.title, type: form.type, priority: form.priority, details: form.details || null, due_at: due }
  if (canAssign.value) payload.assigned_to = form.assigned_to ? Number(form.assigned_to) : null
  try {
    const saved = props.task
      ? await useApi().patch<CrmTask>(`/tasks/${props.task.id}`, payload)
      : await useApi().post<CrmTask>(`/businesses/${props.businessUuid}/tasks`, payload)
    emit('saved', saved)
    open.value = false
  }
  catch (e) {
    const err = e as ApiError
    errors.value = err.errors ?? {}
    if (err.status !== 422) toast.error(err.message)
  }
  finally {
    busy.value = false
  }
}

async function remove() {
  if (!props.task) return
  busy.value = true
  try {
    await useApi().del(`/tasks/${props.task.id}`)
    emit('deleted', props.task.id)
    open.value = false
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <AppModal
    v-model:open="open"
    :title="task ? 'Edit task' : 'New task'"
  >
    <form
      id="task-form"
      class="space-y-4"
      @submit.prevent="save"
    >
      <TextField
        v-model="form.title"
        label="What needs to happen?"
        placeholder="Call the owner about the website audit"
        :error="errors.title"
        required
        :maxlength="200"
      />
      <div class="grid gap-4 sm:grid-cols-2">
        <SelectField
          v-model="form.type"
          label="Type"
          :options="reference.options?.task_types ?? []"
        />
        <SelectField
          v-model="form.priority"
          label="Priority"
          :options="reference.options?.task_priorities ?? []"
        />
      </div>
      <div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              for="task-date"
              class="mb-1.5 block text-sm font-medium text-navy-900"
            >Due date</label>
            <input
              id="task-date"
              v-model="form.date"
              type="date"
              class="w-full rounded-md border border-line px-3 py-2 text-sm"
            >
          </div>
          <div>
            <label
              for="task-time"
              class="mb-1.5 block text-sm font-medium text-navy-900"
            >Time</label>
            <input
              id="task-time"
              v-model="form.time"
              type="time"
              class="w-full rounded-md border border-line px-3 py-2 text-sm"
              :disabled="!form.date"
            >
          </div>
        </div>
        <div class="mt-2 flex flex-wrap gap-1 text-xs">
          <button
            v-for="q in [{ l: 'Today', d: 0 }, { l: 'Tomorrow', d: 1 }, { l: 'In 3 days', d: 3 }, { l: 'Next week', d: 7 }]"
            :key="q.l"
            type="button"
            class="rounded-full border border-line px-2 py-0.5 text-slate-600 hover:border-brand-500"
            @click="form.date = dayFromNow(q.d)"
          >
            {{ q.l }}
          </button>
          <button
            type="button"
            class="rounded-full border border-line px-2 py-0.5 text-slate-600 hover:border-brand-500"
            @click="form.date = ''"
          >
            No date
          </button>
        </div>
        <p
          v-if="errors.due_at"
          class="mt-1 text-xs text-danger-600"
        >
          {{ errors.due_at[0] }}
        </p>
      </div>
      <SelectField
        v-if="canAssign"
        v-model="form.assigned_to"
        label="For"
        :options="assigneeOptions"
        :error="errors.assigned_to"
      />
      <div>
        <label
          for="task-details"
          class="mb-1.5 block text-sm font-medium text-navy-900"
        >Details (optional)</label>
        <textarea
          id="task-details"
          v-model="form.details"
          rows="3"
          maxlength="2000"
          class="w-full rounded-md border border-line px-3 py-2 text-sm"
        />
      </div>
    </form>
    <template #footer>
      <AppButton
        v-if="task"
        variant="ghost"
        class="mr-auto text-danger-600 hover:bg-danger-50"
        :disabled="busy"
        @click="remove"
      >
        Delete
      </AppButton>
      <AppButton
        variant="secondary"
        @click="open = false"
      >
        Cancel
      </AppButton>
      <AppButton
        type="submit"
        form="task-form"
        :loading="busy"
      >
        {{ task ? 'Save' : 'Add task' }}
      </AppButton>
    </template>
  </AppModal>
</template>
