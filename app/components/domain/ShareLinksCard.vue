<script setup lang="ts">
import type { ApiError, ShareLinks } from '~/types/api'

const props = defineProps<{ businessUuid: string, canTurnOff: boolean }>()
const emit = defineEmits<{ changed: [] }>()

const toast = useToast()
const links = ref<ShareLinks | null>(null)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const busy = ref(false)

async function load() {
  try {
    links.value = await useApi().get<ShareLinks>(`/businesses/${props.businessUuid}/share`)
    state.value = 'ready'
  }
  catch {
    state.value = 'error'
  }
}

async function create() {
  busy.value = true
  try {
    links.value = await useApi().post<ShareLinks>(`/businesses/${props.businessUuid}/share`)
    toast.success('Links created. Copy one and send it to the business.')
    emit('changed')
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    busy.value = false
  }
}

async function turnOff() {
  busy.value = true
  try {
    links.value = await useApi().del<ShareLinks>(`/businesses/${props.businessUuid}/share`)
    toast.success('Links turned off. Anyone who has them now sees "not found".')
    emit('changed')
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    busy.value = false
  }
}

async function copy(url: string, what: string) {
  try {
    await navigator.clipboard.writeText(url)
    toast.success(`${what} link copied.`)
  }
  catch {
    toast.error('Could not copy. Select the link and copy it yourself.')
  }
}

/** Our own visits are not counted as the prospect opening the link. */
const internal = (url: string) => `${url}?internal=1`

onMounted(load)
</script>

<template>
  <AppCard
    title="Share with the business"
    description="A website report and a redesign concept made from their own site. You'll see on the timeline when they open them."
  >
    <SkeletonBlock
      v-if="state === 'loading'"
      :lines="2"
    />
    <p
      v-else-if="state === 'error'"
      class="text-sm text-danger-600"
    >
      Couldn't load the links.
    </p>
    <template v-else-if="links">
      <p
        v-if="links.blocked_reason"
        class="text-sm text-slate-600"
      >
        {{ links.blocked_reason }} Links can't be shared.
      </p>
      <div v-else-if="!links.enabled">
        <AppButton
          :loading="busy"
          @click="create"
        >
          Create share links
        </AppButton>
      </div>
      <div
        v-else
        class="space-y-3"
      >
        <div
          v-for="l in [{ label: 'Website report', url: links.report_url! }, { label: 'Redesign preview', url: links.preview_url! }]"
          :key="l.label"
          class="rounded-lg border border-line p-3"
        >
          <p class="text-sm font-medium text-navy-900">
            {{ l.label }}
          </p>
          <p class="mt-0.5 truncate font-mono text-xs text-slate-500">
            {{ l.url }}
          </p>
          <div class="mt-2 flex gap-2">
            <a
              :href="internal(l.url)"
              target="_blank"
              rel="noopener"
              class="inline-flex h-8 items-center rounded-lg border border-line bg-white px-3 text-sm font-medium text-navy-900 shadow-sm hover:bg-slate-50"
            >Open</a>
            <AppButton
              size="sm"
              variant="secondary"
              @click="copy(l.url, l.label)"
            >
              Copy link
            </AppButton>
          </div>
        </div>
        <p class="text-xs text-slate-500">
          Links only work for people who have them. Opening them from here is not counted as the business viewing them.
        </p>
        <AppButton
          v-if="canTurnOff"
          size="sm"
          variant="ghost"
          :loading="busy"
          @click="turnOff"
        >
          Turn off links
        </AppButton>
      </div>
    </template>
  </AppCard>
</template>
