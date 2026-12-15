<script setup lang="ts">
import type { ActivityItem, Paginated } from '~/types/api'

const props = defineProps<{ businessUuid: string }>()

const items = ref<ActivityItem[]>([])
const page = ref(1)
const lastPage = ref(1)
const loading = ref(false)

const icons: Record<string, string> = {
  created: '＋', assigned: '→', unassigned: '→', status_changed: '◆', note_added: '✎', note_deleted: '✎',
  task_created: '☐', task_completed: '☑', task_reopened: '☐', task_deleted: '☐', audited: '◎', audit_failed: '!',
  scored: '★', contact_added: '☺', contact_updated: '☺', contact_removed: '☺', updated: '✎', merged: '⇄',
}

async function load(reset = true) {
  loading.value = true
  if (reset) page.value = 1
  try {
    const res = await useApi().get<Paginated<ActivityItem>>(`/businesses/${props.businessUuid}/activities`, { page: page.value })
    items.value = reset ? res.data : [...items.value, ...res.data]
    lastPage.value = res.meta.last_page
  }
  finally {
    loading.value = false
  }
}

function more() {
  page.value++
  load(false)
}

onMounted(() => load())
defineExpose({ load })
</script>

<template>
  <AppCard
    title="Activity"
    description="Everything that happened with this lead."
  >
    <SkeletonBlock
      v-if="loading && !items.length"
      :lines="4"
    />
    <p
      v-else-if="!items.length"
      class="text-sm text-slate-500"
    >
      Nothing recorded yet.
    </p>
    <ol
      v-else
      class="relative space-y-4 border-l border-line pl-5"
    >
      <li
        v-for="a in items"
        :key="a.id"
        class="relative"
      >
        <span
          class="absolute -left-[1.85rem] grid size-5 place-items-center rounded-full border border-line bg-white text-[10px] text-slate-500"
          aria-hidden="true"
        >{{ icons[a.type] ?? '•' }}</span>
        <p class="text-sm text-navy-900">
          {{ a.description }}
        </p>
        <p
          v-if="a.properties?.note"
          class="mt-0.5 text-xs italic text-slate-600"
        >
          “{{ a.properties.note }}”
        </p>
        <p class="mt-0.5 text-xs text-slate-500">
          {{ a.user?.name ?? 'System' }} · {{ formatDateTime(a.occurred_at) }}
          <NuxtLink
            v-if="a.type === 'audited' && a.properties?.audit_uuid"
            :to="`/audits/${a.properties.audit_uuid}`"
            class="ml-1 text-brand-600 hover:text-brand-700"
          >View audit</NuxtLink>
        </p>
      </li>
    </ol>
    <AppButton
      v-if="page < lastPage"
      class="mt-4"
      size="sm"
      variant="secondary"
      :loading="loading"
      @click="more"
    >
      Show older
    </AppButton>
  </AppCard>
</template>
