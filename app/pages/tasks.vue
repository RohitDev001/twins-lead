<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useReferenceStore } from '~/stores/reference'
import type { CrmTask, Paginated } from '~/types/api'

definePageMeta({ permission: 'leads.view' })
useHead({ title: 'Tasks · Twins Lead Intelligence' })

const auth = useAuthStore()
const reference = useReferenceStore()
const route = useRoute()
const router = useRouter()

const due = ref(typeof route.query.due === 'string' ? route.query.due : 'open')
const assignee = ref(typeof route.query.assignee === 'string' ? route.query.assignee : 'me')
const page = ref(1)
const tasks = ref<CrmTask[]>([])
const meta = ref<Paginated<CrmTask>['meta'] | null>(null)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const editing = ref<CrmTask | null>(null)
const formOpen = ref(false)

const tabs = [
  { value: 'open', label: 'All open' }, { value: 'overdue', label: 'Overdue' }, { value: 'today', label: 'Today' },
  { value: 'upcoming', label: 'Upcoming' }, { value: 'done', label: 'Done' },
]
const canSeeOthers = computed(() => auth.can('leads.assign') || auth.can('businesses.view_all'))
const assigneeOptions = computed(() => [
  { value: 'me', label: 'My tasks' }, { value: 'all', label: 'Everyone' },
  ...reference.owners.filter(o => o.id !== auth.user?.id).map(o => ({ value: String(o.id), label: o.name })),
])

async function load() {
  state.value = 'loading'
  router.replace({ query: { due: due.value !== 'open' ? due.value : undefined, assignee: assignee.value !== 'me' ? assignee.value : undefined } })
  try {
    const res = await useApi().get<Paginated<CrmTask>>('/tasks', { 'filter[due]': due.value, 'filter[assignee]': assignee.value, 'page': page.value })
    tasks.value = res.data
    meta.value = res.meta
    state.value = 'ready'
  }
  catch {
    state.value = 'error'
  }
}

watch([due, assignee], () => {
  page.value = 1
  load()
})

function goToPage(p: number) {
  page.value = p
  load()
}

function edit(t: CrmTask) {
  editing.value = t
  formOpen.value = true
}

onMounted(() => {
  load()
  reference.ensureLoaded().catch(() => {})
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">
          Tasks
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Follow-ups for your leads. Add a task from a business page.
        </p>
      </div>
      <div
        v-if="canSeeOthers"
        class="w-48"
      >
        <SelectField
          v-model="assignee"
          label="Whose tasks"
          hide-label
          :options="assigneeOptions"
        />
      </div>
    </div>

    <AppCard>
      <div
        class="-mt-1 mb-3 flex flex-wrap gap-1 border-b border-line"
        role="tablist"
      >
        <button
          v-for="t in tabs"
          :key="t.value"
          type="button"
          role="tab"
          :aria-selected="due === t.value"
          class="-mb-px border-b-2 px-3 py-2 text-sm font-medium"
          :class="due === t.value ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-navy-900'"
          @click="due = t.value"
        >
          {{ t.label }}
        </button>
      </div>
      <SkeletonBlock
        v-if="state === 'loading' && !tasks.length"
        :lines="4"
      />
      <AlertBanner
        v-else-if="state === 'error'"
        title="Couldn't load tasks"
      />
      <EmptyState
        v-else-if="!tasks.length"
        :title="due === 'done' ? 'Nothing done yet' : 'Nothing to do here'"
        description="Tasks you add on a business page show up here."
      />
      <ul
        v-else
        class="-my-2 divide-y divide-line"
        :class="{ 'opacity-60': state === 'loading' }"
      >
        <TaskItem
          v-for="t in tasks"
          :key="t.id"
          :task="t"
          show-business
          @changed="load"
          @edit="edit"
        />
      </ul>
      <PaginationBar
        v-if="meta && meta.last_page > 1"
        class="mt-4"
        :meta="meta"
        @change="goToPage"
      />
    </AppCard>

    <TaskFormModal
      v-if="editing?.business"
      v-model:open="formOpen"
      :business-uuid="editing.business.uuid"
      :task="editing"
      @saved="load"
      @deleted="load"
    />
  </div>
</template>
