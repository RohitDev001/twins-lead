<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import type { ApiError, Note } from '~/types/api'

const props = defineProps<{ businessUuid: string }>()
const emit = defineEmits<{ changed: [] }>()

const auth = useAuthStore()
const toast = useToast()
const notes = ref<Note[]>([])
const loaded = ref(false)
const draft = ref('')
const busy = ref(false)
const editingId = ref<number | null>(null)
const editText = ref('')
const showAll = ref(false)

const visible = computed(() => showAll.value ? notes.value : notes.value.slice(0, 5))

async function load() {
  notes.value = (await useApi().get<{ data: Note[] }>(`/businesses/${props.businessUuid}/notes`)).data
  loaded.value = true
}

async function add() {
  if (!draft.value.trim()) return
  busy.value = true
  try {
    await useApi().post(`/businesses/${props.businessUuid}/notes`, { body: draft.value })
    draft.value = ''
    await load()
    emit('changed')
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    busy.value = false
  }
}

async function patch(note: Note, body: Record<string, unknown>) {
  try {
    await useApi().patch(`/businesses/${props.businessUuid}/notes/${note.id}`, body)
    editingId.value = null
    await load()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
}

async function remove(note: Note) {
  try {
    await useApi().del(`/businesses/${props.businessUuid}/notes/${note.id}`)
    await load()
    emit('changed')
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
}

function startEdit(note: Note) {
  editingId.value = note.id
  editText.value = note.body
}

onMounted(load)
</script>

<template>
  <AppCard title="Notes">
    <form
      v-if="auth.can('leads.update')"
      class="mb-4"
      @submit.prevent="add"
    >
      <label
        for="new-note"
        class="sr-only"
      >New note</label>
      <textarea
        id="new-note"
        v-model="draft"
        rows="2"
        maxlength="5000"
        placeholder="Write a note — what was said, what to do next…"
        class="w-full rounded-md border border-line px-3 py-2 text-sm"
        @keydown.ctrl.enter="add"
        @keydown.meta.enter="add"
      />
      <div class="mt-2 flex items-center justify-between">
        <p class="text-xs text-slate-400">
          Ctrl + Enter to save
        </p>
        <AppButton
          size="sm"
          type="submit"
          :loading="busy"
          :disabled="!draft.trim()"
        >
          Add note
        </AppButton>
      </div>
    </form>

    <SkeletonBlock
      v-if="!loaded"
      :lines="2"
    />
    <p
      v-else-if="!notes.length"
      class="text-sm text-slate-500"
    >
      No notes yet.
    </p>
    <ul
      v-else
      class="-my-3 divide-y divide-line"
    >
      <li
        v-for="n in visible"
        :key="n.id"
        class="py-3"
      >
        <div class="flex items-start justify-between gap-2 text-xs text-slate-500">
          <span>
            <span
              v-if="n.is_pinned"
              class="mr-1 rounded bg-warning-50 px-1.5 font-medium text-warning-600"
            >Pinned</span>
            {{ n.user?.name ?? 'Someone' }} · {{ formatDateTime(n.created_at) }}<template v-if="n.updated_at !== n.created_at">
              (edited)
            </template>
          </span>
          <span
            v-if="n.can?.update && editingId !== n.id"
            class="flex gap-2"
          >
            <button
              type="button"
              class="hover:text-navy-900"
              @click="patch(n, { is_pinned: !n.is_pinned })"
            >{{ n.is_pinned ? 'Unpin' : 'Pin' }}</button>
            <button
              type="button"
              class="hover:text-navy-900"
              @click="startEdit(n)"
            >Edit</button>
            <button
              type="button"
              class="hover:text-danger-600"
              @click="remove(n)"
            >Delete</button>
          </span>
        </div>
        <div
          v-if="editingId === n.id"
          class="mt-1"
        >
          <textarea
            v-model="editText"
            rows="3"
            maxlength="5000"
            class="w-full rounded-md border border-line px-3 py-2 text-sm"
            aria-label="Edit note"
          />
          <div class="mt-1 flex justify-end gap-2">
            <AppButton
              size="sm"
              variant="ghost"
              @click="editingId = null"
            >
              Cancel
            </AppButton>
            <AppButton
              size="sm"
              :disabled="!editText.trim()"
              @click="patch(n, { body: editText })"
            >
              Save
            </AppButton>
          </div>
        </div>
        <p
          v-else
          class="mt-1 whitespace-pre-line break-words text-sm text-navy-900"
        >
          {{ n.body }}
        </p>
      </li>
    </ul>
    <button
      v-if="notes.length > 5"
      type="button"
      class="mt-3 text-xs font-medium text-slate-500 hover:text-navy-900"
      @click="showAll = !showAll"
    >
      {{ showAll ? 'Show fewer' : `Show all ${notes.length} notes` }}
    </button>
  </AppCard>
</template>
