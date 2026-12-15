<script setup lang="ts">
import { useDuplicatesStore } from '~/stores/duplicates'
import type { ApiError, BusinessSummary, DuplicateCandidate } from '~/types/api'

definePageMeta({ permission: 'businesses.merge' })
useHead({ title: 'Duplicates · Twins Lead Intelligence' })

const store = useDuplicatesStore()
const toast = useToast()

const status = ref<'pending' | 'merged' | 'kept_both'>('pending')
const matchType = ref('')
const page = ref(1)
const scanning = ref(false)
const busyId = ref<number | null>(null)

const confirmOpen = ref(false)
const pending = ref<{ candidate: DuplicateCandidate, keep: BusinessSummary, remove: BusinessSummary } | null>(null)

const tabs = [
  { value: 'pending', label: 'To review' },
  { value: 'merged', label: 'Merged' },
  { value: 'kept_both', label: 'Not duplicates' },
] as const

const matchOptions = [
  { value: '', label: 'All match types' },
  { value: 'domain', label: 'Same website' },
  { value: 'phone', label: 'Same phone number' },
  { value: 'name_city', label: 'Similar name, same city' },
]

function load() {
  return store.fetch(status.value, matchType.value, page.value)
}

watch([status, matchType], () => {
  page.value = 1
  load()
})

function goToPage(p: number) {
  page.value = p
  load()
}

function confidenceTone(c: number): 'danger' | 'warning' | 'neutral' {
  return c >= 95 ? 'danger' : c >= 85 ? 'warning' : 'neutral'
}

function detailText(c: DuplicateCandidate): string {
  const d = c.details ?? {}
  if (c.match_type === 'domain') return `Both use ${String(d.domain ?? '')}`
  if (c.match_type === 'phone') return `Both use ${String(d.phone ?? '')}`
  const sim = Number(d.name_similarity ?? 0)
  return `Names are ${Math.round(sim * 100)}% alike, both in ${String(d.city ?? 'the same city')}`
}

function askMerge(candidate: DuplicateCandidate, keep: BusinessSummary, remove: BusinessSummary) {
  pending.value = { candidate, keep, remove }
  confirmOpen.value = true
}

async function confirmMerge() {
  if (!pending.value) return
  const { candidate, keep } = pending.value
  busyId.value = candidate.id
  try {
    const res = await store.merge(candidate.id, keep.uuid)
    const extra = res.skipped_contacts ? ` (${res.skipped_contacts} duplicate ${res.skipped_contacts === 1 ? 'contact' : 'contacts'} skipped)` : ''
    toast.success(`${res.message} ${res.moved_contacts} ${res.moved_contacts === 1 ? 'contact' : 'contacts'} moved${extra}.`)
    confirmOpen.value = false
    await Promise.all([load(), store.refreshCount()])
  }
  catch (e) {
    const err = e as ApiError
    toast.error(Object.values(err.errors)[0]?.[0] ?? err.message)
  }
  finally {
    busyId.value = null
  }
}

async function dismiss(candidate: DuplicateCandidate) {
  busyId.value = candidate.id
  try {
    await store.dismiss(candidate.id)
    toast.success('Marked as different businesses. This pair won\'t be suggested again.')
    await Promise.all([load(), store.refreshCount()])
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    busyId.value = null
  }
}

async function scan() {
  scanning.value = true
  try {
    const r = await store.scan()
    toast.success(`Checked ${r.businesses} businesses: ${r.new_candidates} new possible ${r.new_candidates === 1 ? 'duplicate' : 'duplicates'}${r.domains_updated ? `, ${r.domains_updated} websites re-normalised` : ''}.`)
    status.value = 'pending'
    await Promise.all([load(), store.refreshCount()])
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    scanning.value = false
  }
}

onMounted(() => {
  load()
  store.refreshCount()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">
          Duplicates
        </h1>
        <p class="mt-1 max-w-2xl text-sm text-slate-500">
          Businesses that look like the same company. Nothing is merged automatically — choose which record to keep,
          or mark them as different.
        </p>
      </div>
      <AppButton
        variant="secondary"
        :loading="scanning"
        @click="scan"
      >
        Scan all businesses
      </AppButton>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <div
        class="inline-flex rounded-control border border-line bg-surface p-1"
        role="tablist"
      >
        <button
          v-for="t in tabs"
          :key="t.value"
          type="button"
          role="tab"
          :aria-selected="status === t.value"
          class="rounded px-3 py-1.5 text-sm font-medium transition-colors"
          :class="status === t.value ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'"
          @click="status = t.value"
        >
          {{ t.label }}
          <span
            v-if="t.value === 'pending' && store.pending"
            class="ml-1 rounded-full bg-danger-600 px-1.5 text-xs text-white"
          >{{ store.pending }}</span>
        </button>
      </div>
      <div class="w-56">
        <SelectField
          v-model="matchType"
          label="Match type"
          hide-label
          :options="matchOptions"
        />
      </div>
    </div>

    <SkeletonBlock
      v-if="store.state === 'loading' && !store.items.length"
      :lines="6"
    />

    <AlertBanner
      v-else-if="store.state === 'error'"
      title="Couldn't load duplicates"
    >
      {{ store.error }}
      <AppButton
        class="mt-3"
        size="sm"
        variant="secondary"
        @click="load"
      >
        Try again
      </AppButton>
    </AlertBanner>

    <AppCard v-else-if="store.state === 'success' && !store.items.length">
      <EmptyState
        :title="status === 'pending' ? 'Nothing to review' : status === 'merged' ? 'No merges yet' : 'No pairs marked as different'"
        :description="status === 'pending'
          ? 'New businesses are checked automatically. Run a full scan after big imports or to apply new matching rules.'
          : 'Decisions you make will be listed here.'"
      >
        <AppButton
          v-if="status === 'pending'"
          variant="secondary"
          :loading="scanning"
          @click="scan"
        >
          Scan all businesses
        </AppButton>
      </EmptyState>
    </AppCard>

    <div
      v-else
      class="space-y-4"
      :class="{ 'opacity-60': store.state === 'loading' }"
    >
      <AppCard
        v-for="c in store.items"
        :key="c.id"
      >
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <StatusBadge
              :tone="confidenceTone(c.confidence)"
              :label="`${c.match_label} · ${c.confidence}%`"
            />
            <span class="text-sm text-slate-500">{{ detailText(c) }}</span>
          </div>
          <p
            v-if="c.resolution !== 'pending'"
            class="text-xs text-slate-500"
          >
            {{ c.resolution === 'merged' ? 'Merged' : 'Kept both' }} by {{ c.resolved_by ?? '—' }} · {{ formatDateTime(c.resolved_at) }}
          </p>
        </div>

        <div
          v-if="c.business && c.duplicate_of"
          class="grid gap-4 md:grid-cols-2"
        >
          <DuplicateSide
            :business="c.duplicate_of"
            :other="c.business"
            label="Older record"
          >
            <AppButton
              v-if="c.resolution === 'pending'"
              class="mt-4 w-full"
              size="sm"
              variant="secondary"
              :disabled="busyId === c.id"
              @click="askMerge(c, c.duplicate_of, c.business)"
            >
              Keep this one
            </AppButton>
          </DuplicateSide>
          <DuplicateSide
            :business="c.business"
            :other="c.duplicate_of"
            label="Newer record"
          >
            <AppButton
              v-if="c.resolution === 'pending'"
              class="mt-4 w-full"
              size="sm"
              variant="secondary"
              :disabled="busyId === c.id"
              @click="askMerge(c, c.business, c.duplicate_of)"
            >
              Keep this one
            </AppButton>
          </DuplicateSide>
        </div>

        <div
          v-if="c.resolution === 'pending'"
          class="mt-4 flex justify-end"
        >
          <AppButton
            size="sm"
            variant="ghost"
            :loading="busyId === c.id && !confirmOpen"
            @click="dismiss(c)"
          >
            Not the same business
          </AppButton>
        </div>
      </AppCard>

      <PaginationBar
        v-if="store.meta"
        :meta="store.meta"
        @change="goToPage"
      />
    </div>

    <AppModal
      v-model:open="confirmOpen"
      title="Merge these businesses?"
      size="sm"
    >
      <div
        v-if="pending"
        class="space-y-3 text-sm text-slate-600"
      >
        <p>
          <strong class="text-navy-900">{{ pending.remove.name }}</strong> will be merged into
          <strong class="text-navy-900">{{ pending.keep.name }}</strong>.
        </p>
        <ul class="list-disc space-y-1 pl-5">
          <li>Its contacts, websites and tags move over (contacts with the same email are skipped).</li>
          <li>Empty fields on {{ pending.keep.name }} are filled in; nothing it already has is overwritten.</li>
          <li>The status becomes the further-along one (e.g. Contacted beats New). Lost and Disqualified are never copied over.</li>
          <li>If either record says "Do not contact", the merged one does too.</li>
          <li>{{ pending.remove.name }} is removed from all lists. The merge is recorded in the security log.</li>
        </ul>
      </div>
      <template #footer>
        <AppButton
          variant="secondary"
          @click="confirmOpen = false"
        >
          Cancel
        </AppButton>
        <AppButton
          :loading="busyId !== null"
          @click="confirmMerge"
        >
          Merge
        </AppButton>
      </template>
    </AppModal>
  </div>
</template>
