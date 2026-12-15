<script setup lang="ts">
import type { AppNotification } from '~/types/api'

const open = ref(false)
const items = ref<AppNotification[]>([])
const unread = ref(0)
let timer: ReturnType<typeof setInterval> | undefined

async function load() {
  try {
    const res = await useApi().get<{ unread: number, data: AppNotification[] }>('/notifications')
    items.value = res.data
    unread.value = res.unread
  }
  catch {
    // the bell is not worth an error message
  }
}

async function markAll() {
  const res = await useApi().post<{ unread: number }>('/notifications/read')
  unread.value = res.unread
  items.value = items.value.map(n => ({ ...n, read_at: n.read_at ?? new Date().toISOString() }))
}

async function openItem(n: AppNotification) {
  open.value = false
  if (!n.read_at) {
    useApi().post('/notifications/read', { ids: [n.id] }).then(load).catch(() => {})
  }
  if (n.url) await navigateTo(n.url)
}

function onDocumentClick(e: MouseEvent) {
  if (!(e.target as HTMLElement).closest('[data-bell]')) open.value = false
}

onMounted(() => {
  load()
  timer = setInterval(load, 60_000)
  document.addEventListener('click', onDocumentClick)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('click', onDocumentClick)
})
</script>

<template>
  <div
    class="relative"
    data-bell
  >
    <button
      type="button"
      class="relative rounded-control p-2 text-slate-500 hover:bg-slate-50 hover:text-navy-900"
      :aria-label="unread ? `Notifications, ${unread} unread` : 'Notifications'"
      :aria-expanded="open"
      @click="open = !open; if (open) load()"
    >
      <svg
        viewBox="0 0 24 24"
        class="size-5"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        aria-hidden="true"
      ><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 20a1.9 1.9 0 0 0 3.4 0" /></svg>
      <span
        v-if="unread"
        class="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-danger-600 px-1 text-[10px] font-semibold text-white"
      >{{ unread > 9 ? '9+' : unread }}</span>
    </button>
    <div
      v-if="open"
      class="absolute right-0 z-40 mt-2 w-80 rounded-card border border-line bg-surface shadow-lg"
    >
      <div class="flex items-center justify-between border-b border-line px-4 py-2">
        <p class="text-sm font-semibold text-navy-900">
          Notifications
        </p>
        <button
          v-if="unread"
          type="button"
          class="text-xs font-medium text-brand-600 hover:text-brand-700"
          @click="markAll"
        >
          Mark all read
        </button>
      </div>
      <p
        v-if="!items.length"
        class="px-4 py-6 text-center text-sm text-slate-500"
      >
        Nothing yet.
      </p>
      <ul
        v-else
        class="max-h-96 divide-y divide-line overflow-y-auto"
      >
        <li
          v-for="n in items"
          :key="n.id"
        >
          <button
            type="button"
            class="block w-full px-4 py-3 text-left hover:bg-slate-50"
            :class="{ 'bg-brand-50/50': !n.read_at }"
            @click="openItem(n)"
          >
            <p class="flex items-center gap-2 text-sm font-medium text-navy-900">
              <span
                v-if="!n.read_at"
                class="size-2 shrink-0 rounded-full bg-brand-600"
                aria-label="Unread"
              />
              {{ n.title }}
            </p>
            <p class="mt-0.5 line-clamp-2 text-xs text-slate-600">
              {{ n.body }}
            </p>
            <p class="mt-1 text-[11px] text-slate-400">
              {{ formatDateTime(n.created_at) }}
            </p>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
