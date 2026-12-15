<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import type { CrmTask } from '~/types/api'

const props = defineProps<{ businessUuid: string }>()
const emit = defineEmits<{ changed: [] }>()

const auth = useAuthStore()
const tasks = ref<CrmTask[]>([])
const loaded = ref(false)
const formOpen = ref(false)
const editing = ref<CrmTask | null>(null)
const showDone = ref(false)

const open = computed(() => tasks.value.filter(t => !t.completed_at))
const done = computed(() => tasks.value.filter(t => t.completed_at))

async function load() {
  tasks.value = (await useApi().get<{ data: CrmTask[] }>(`/businesses/${props.businessUuid}/tasks`)).data
  loaded.value = true
}

function add() {
  editing.value = null
  formOpen.value = true
}

function edit(t: CrmTask) {
  editing.value = t
  formOpen.value = true
}

function changed() {
  load()
  emit('changed')
}

onMounted(load)
defineExpose({ load })
</script>

<template>
  <AppCard
    title="Tasks"
    :description="loaded ? `${open.length} open` : undefined"
  >
    <template #actions>
      <AppButton
        v-if="auth.can('tasks.manage')"
        size="sm"
        @click="add"
      >
        Add task
      </AppButton>
    </template>
    <SkeletonBlock
      v-if="!loaded"
      :lines="2"
    />
    <p
      v-else-if="!tasks.length"
      class="text-sm text-slate-500"
    >
      No tasks yet. Add a follow-up so this lead isn't forgotten.
    </p>
    <template v-else>
      <ul class="-my-2 divide-y divide-line">
        <TaskItem
          v-for="t in open"
          :key="t.id"
          :task="t"
          @changed="changed"
          @edit="edit"
        />
      </ul>
      <button
        v-if="done.length"
        type="button"
        class="mt-3 text-xs font-medium text-slate-500 hover:text-navy-900"
        :aria-expanded="showDone"
        @click="showDone = !showDone"
      >
        {{ showDone ? 'Hide' : 'Show' }} {{ done.length }} done
      </button>
      <ul
        v-if="showDone"
        class="divide-y divide-line"
      >
        <TaskItem
          v-for="t in done"
          :key="t.id"
          :task="t"
          @changed="changed"
        />
      </ul>
    </template>
    <TaskFormModal
      v-model:open="formOpen"
      :business-uuid="businessUuid"
      :task="editing"
      @saved="changed"
      @deleted="changed"
    />
  </AppCard>
</template>
