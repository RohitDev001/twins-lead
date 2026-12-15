<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useReferenceStore } from '~/stores/reference'
import type { ApiError, DiscoveryResult, DiscoverySearch, Paginated } from '~/types/api'

definePageMeta({ permission: 'discovery.run' })

const route = useRoute()
const auth = useAuthStore()
const reference = useReferenceStore()
const toast = useToast()

const uuid = computed(() => String(route.params.uuid))
const search = ref<DiscoverySearch | null>(null)
const state = ref<'loading' | 'success' | 'error' | 'missing'>('loading')
const error = ref<string | null>(null)

const results = ref<DiscoveryResult[]>([])
const meta = ref<Paginated<DiscoveryResult>['meta'] | null>(null)
const tab = ref<'' | 'new' | 'existing' | 'added'>('')
const page = ref(1)
const selected = ref<Set<number>>(new Set())
const tags = ref<string[]>([])
const adding = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

useHead(() => ({ title: `${search.value ? `${search.value.industry} in ${search.value.city}` : 'Search'} · Twins Lead Intelligence` }))

const finished = computed(() => search.value?.status === 'completed' || search.value?.status === 'failed')
const canAdd = computed(() => auth.can('businesses.create'))
const selectableOnPage = computed(() => results.value.filter(r => r.status === 'new'))
const allOnPageSelected = computed(() => selectableOnPage.value.length > 0 && selectableOnPage.value.every(r => selected.value.has(r.id)))

async function loadSearch() {
  try {
    search.value = await useApi().get<DiscoverySearch>(`/discovery/searches/${uuid.value}`)
    state.value = 'success'
  }
  catch (e) {
    const err = e as ApiError
    state.value = err.status === 404 ? 'missing' : 'error'
    error.value = err.message
    return
  }
  if (!finished.value) {
    timer = setTimeout(loadSearch, 2000)
  }
  else if (search.value.status === 'completed' && !results.value.length) {
    loadResults()
  }
}

async function loadResults() {
  const res = await useApi().get<Paginated<DiscoveryResult>>(`/discovery/searches/${uuid.value}/results`, {
    status: tab.value || undefined, page: page.value,
  })
  results.value = res.data
  meta.value = res.meta
}

watch(tab, () => {
  page.value = 1
  loadResults()
})

function goToPage(p: number) {
  page.value = p
  loadResults()
}

function toggle(id: number) {
  const next = new Set(selected.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selected.value = next
}

function toggleAllOnPage() {
  const next = new Set(selected.value)
  if (allOnPageSelected.value) selectableOnPage.value.forEach(r => next.delete(r.id))
  else selectableOnPage.value.forEach(r => next.add(r.id))
  selected.value = next
}

async function add(all: boolean) {
  adding.value = true
  try {
    const res = await useApi().post<{ added: number, already: number, message: string, search: DiscoverySearch }>(
      `/discovery/searches/${uuid.value}/add`,
      all ? { all_new: true, tags: tags.value } : { result_ids: [...selected.value], tags: tags.value },
    )
    search.value = res.search
    selected.value = new Set()
    toast.success(res.message + (res.already ? ` ${res.already} were already in the database.` : ''))
    await loadResults()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    adding.value = false
  }
}

const tabs = computed(() => [
  { value: '' as const, label: 'All', count: search.value?.found_count ?? 0 },
  { value: 'new' as const, label: 'New', count: search.value?.new_count ?? 0 },
  { value: 'existing' as const, label: 'Already in database', count: search.value?.existing_count ?? 0 },
  { value: 'added' as const, label: 'Added', count: search.value?.added_count ?? 0 },
])

onMounted(() => {
  loadSearch()
  reference.ensureLoaded().catch(() => {})
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="space-y-6">
    <NuxtLink
      to="/discovery"
      class="text-sm text-slate-500 hover:text-navy-900"
    >← Find businesses</NuxtLink>

    <SkeletonBlock
      v-if="state === 'loading'"
      :lines="4"
    />
    <AppCard v-else-if="state === 'missing'">
      <EmptyState
        title="Search not found"
        description="It may belong to someone else."
      />
    </AppCard>
    <AlertBanner
      v-else-if="state === 'error'"
      title="Couldn't load this search"
    >
      {{ error }}
    </AlertBanner>

    <template v-else-if="search">
      <div>
        <div class="flex flex-wrap items-center gap-3">
          <h1 class="text-2xl font-semibold tracking-tight">
            {{ search.industry }} in {{ search.city }}
          </h1>
          <ImportStatusBadge
            :status="search.status"
            running-label="Searching"
          />
        </div>
        <p class="mt-1 text-sm text-slate-500">
          {{ search.area_name ?? search.country }}
          <template v-if="search.skipped_count">
            · {{ search.skipped_count }} chain / franchise {{ search.skipped_count === 1 ? 'location' : 'locations' }} left out (their website is run by head office)
          </template>
        </p>
      </div>

      <!-- Progress -->
      <AppCard v-if="!finished">
        <div class="flex items-center justify-between text-sm">
          <span class="text-slate-600">{{ search.current_step ?? 'Working…' }}</span>
          <span class="font-medium text-navy-900">{{ search.progress_pct }}%</span>
        </div>
        <div
          class="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          :aria-valuenow="search.progress_pct"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div
            class="h-full rounded-full bg-brand-600 transition-all duration-500"
            :style="{ width: `${Math.max(4, search.progress_pct)}%` }"
          />
        </div>
        <p
          v-if="search.status === 'queued'"
          class="mt-3 text-xs text-slate-500"
        >
          If this stays at "Waiting", check that the queue worker is running:
          <code class="font-mono">php artisan queue:work --queue=imports,discovery,default</code>
        </p>
      </AppCard>

      <AlertBanner
        v-if="search.status === 'failed'"
        :title="search.error ?? 'The search failed.'"
      >
        <NuxtLink
          to="/discovery"
          class="font-medium underline"
        >Try another search</NuxtLink>
      </AlertBanner>

      <!-- Results -->
      <template v-if="search.status === 'completed'">
        <AppCard v-if="!search.found_count">
          <EmptyState
            title="No businesses found"
            description="OpenStreetMap has nothing matching in this area. Try a broader business type or a bigger nearby city."
          />
        </AppCard>

        <AppCard v-else>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div
              class="inline-flex flex-wrap rounded-control border border-line bg-surface p-1"
              role="tablist"
            >
              <button
                v-for="t in tabs"
                :key="t.value"
                type="button"
                role="tab"
                :aria-selected="tab === t.value"
                class="rounded px-3 py-1.5 text-sm font-medium transition-colors"
                :class="tab === t.value ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'"
                @click="tab = t.value"
              >
                {{ t.label }} <span class="opacity-70">{{ t.count }}</span>
              </button>
            </div>
            <div
              v-if="canAdd && search.new_count"
              class="flex flex-wrap items-end gap-2"
            >
              <div class="w-56">
                <TagInput
                  v-model="tags"
                  label="Tag added businesses"
                  :suggestions="reference.tags.map(t => t.name)"
                  class="[&_label]:sr-only"
                />
              </div>
              <AppButton
                variant="secondary"
                :disabled="!selected.size"
                :loading="adding && selected.size > 0"
                @click="add(false)"
              >
                Add selected ({{ selected.size }})
              </AppButton>
              <AppButton
                :loading="adding && !selected.size"
                @click="add(true)"
              >
                Add all {{ search.new_count }} new
              </AppButton>
            </div>
          </div>

          <div class="-mx-5 mt-4 overflow-x-auto">
            <table class="min-w-full text-sm">
              <thead>
                <tr class="border-y border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th class="w-10 px-5 py-2.5">
                    <input
                      v-if="canAdd && selectableOnPage.length"
                      type="checkbox"
                      class="size-4 rounded border-line text-brand-600"
                      :checked="allOnPageSelected"
                      aria-label="Select all new businesses on this page"
                      @change="toggleAllOnPage"
                    >
                  </th>
                  <th class="px-5 py-2.5">
                    Business
                  </th>
                  <th class="px-5 py-2.5">
                    Website
                  </th>
                  <th class="hidden px-5 py-2.5 md:table-cell">
                    Phone
                  </th>
                  <th class="hidden px-5 py-2.5 lg:table-cell">
                    Address
                  </th>
                  <th class="px-5 py-2.5">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-line">
                <tr
                  v-for="r in results"
                  :key="r.id"
                  :class="selected.has(r.id) ? 'bg-brand-50' : 'hover:bg-canvas'"
                >
                  <td class="px-5 py-3">
                    <input
                      v-if="canAdd && r.status === 'new'"
                      type="checkbox"
                      class="size-4 rounded border-line text-brand-600"
                      :checked="selected.has(r.id)"
                      :aria-label="`Select ${r.name}`"
                      @change="toggle(r.id)"
                    >
                  </td>
                  <td class="max-w-xs px-5 py-3">
                    <p class="font-medium text-navy-900">
                      {{ r.name }}
                    </p>
                    <a
                      v-if="r.source_url"
                      :href="r.source_url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="text-xs text-slate-400 hover:text-brand-600"
                    >View on map ↗</a>
                  </td>
                  <td class="max-w-[14rem] px-5 py-3">
                    <a
                      v-if="r.website_url"
                      :href="r.website_url"
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      class="block truncate text-brand-600 hover:text-brand-700"
                    >{{ r.primary_domain ?? r.website_url }}</a>
                    <span
                      v-else
                      class="text-xs text-slate-400"
                    >Not on the map</span>
                  </td>
                  <td class="hidden whitespace-nowrap px-5 py-3 text-slate-600 md:table-cell">
                    {{ r.phone ?? '—' }}
                  </td>
                  <td class="hidden px-5 py-3 text-slate-600 lg:table-cell">
                    {{ [r.address, r.postcode, r.city].filter(Boolean).join(', ') || '—' }}
                  </td>
                  <td class="px-5 py-3">
                    <StatusBadge
                      v-if="r.status === 'new'"
                      tone="info"
                      label="New"
                    />
                    <template v-else-if="r.status === 'added'">
                      <StatusBadge
                        tone="success"
                        label="Added"
                      />
                      <NuxtLink
                        v-if="r.business"
                        :to="`/businesses/${r.business.uuid}`"
                        class="mt-1 block text-xs text-brand-600 hover:text-brand-700"
                      >Open →</NuxtLink>
                    </template>
                    <template v-else>
                      <StatusBadge
                        tone="neutral"
                        label="Already in database"
                      />
                      <p class="mt-1 text-xs text-slate-500">
                        {{ r.match_reason }}<template v-if="r.business">
                          ·
                          <NuxtLink
                            :to="`/businesses/${r.business.uuid}`"
                            class="text-brand-600 hover:text-brand-700"
                          >{{ r.business.name }}</NuxtLink>
                        </template>
                      </p>
                    </template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <PaginationBar
            v-if="meta && results.length"
            class="mt-4"
            :meta="meta"
            @change="goToPage"
          />

          <p
            v-if="search.attribution"
            class="mt-4 text-xs text-slate-400"
          >
            Data
            <a
              :href="search.attribution.url"
              target="_blank"
              rel="noopener noreferrer"
              class="underline"
            >{{ search.attribution.text }}</a>, available under the Open Database Licence.
          </p>
        </AppCard>
      </template>
    </template>
  </div>
</template>
