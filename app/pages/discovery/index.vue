<script setup lang="ts">
import { useReferenceStore } from '~/stores/reference'
import type { ApiError, DiscoverySearch, Paginated } from '~/types/api'

definePageMeta({ permission: 'discovery.run' })
useHead({ title: 'Find businesses · Twins Lead Intelligence' })

const reference = useReferenceStore()
const toast = useToast()
const { busy, errors, message, submit } = useFormState()

const form = reactive({ industry: '', country_code: '', city: '', website_filter: 'any', max_results: '100' })
const recent = ref<DiscoverySearch[]>([])
const recentState = ref<'loading' | 'success' | 'error'>('loading')

const countryOptions = computed(() => [{ value: '', label: 'Choose a country' }, ...(reference.options?.countries ?? [])])
const websiteOptions = [
  { value: 'any', label: 'All businesses' },
  { value: 'with', label: 'Only with a website (to audit)' },
  { value: 'without', label: 'Only without a website on the map' },
]
const maxOptions = ['25', '50', '100', '200', '300'].map(v => ({ value: v, label: `Up to ${v}` }))

async function loadRecent() {
  try {
    recent.value = (await useApi().get<Paginated<DiscoverySearch>>('/discovery/searches')).data
    recentState.value = 'success'
  }
  catch {
    recentState.value = 'error'
  }
}

async function onSubmit() {
  const search = await submit(() => useApi().post<DiscoverySearch>('/discovery/searches', { ...form, max_results: Number(form.max_results) }))
  if (search) {
    toast.success('Search started.')
    await navigateTo(`/discovery/${search.uuid}`)
  }
}

const toDelete = ref<DiscoverySearch | null>(null)
const deleting = ref(false)

async function confirmDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await useApi().del(`/discovery/searches/${toDelete.value.uuid}`)
    toast.success('Search deleted. Businesses you added from it stay in your database.')
    toDelete.value = null
    await loadRecent()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    deleting.value = false
  }
}

function repeat(s: DiscoverySearch) {
  Object.assign(form, { industry: s.industry, country_code: s.country_code, city: s.city, website_filter: s.website_filter, max_results: String(s.max_results) })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  reference.ensureLoaded().catch(() => {})
  loadRecent()
})
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">
        Find businesses
      </h1>
      <p class="mt-1 text-sm text-slate-500">
        Search OpenStreetMap — free, worldwide — for a type of business in a city. You choose which results to add.
      </p>
    </div>

    <AppCard>
      <AlertBanner
        v-if="message"
        class="mb-4"
        :title="message"
      />
      <form
        class="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
        novalidate
        @submit.prevent="onSubmit"
      >
        <TextField
          v-model="form.industry"
          label="Type of business"
          placeholder="Dentists, plumbers, law firms…"
          required
          :suggestions="reference.options?.industries"
          :maxlength="100"
          :error="errors.industry"
        />
        <SelectField
          v-model="form.country_code"
          label="Country"
          required
          :options="countryOptions"
          :error="errors.country_code"
        />
        <TextField
          v-model="form.city"
          label="City or area"
          placeholder="Hamilton"
          required
          :maxlength="100"
          :error="errors.city"
        />
        <SelectField
          v-model="form.website_filter"
          label="Show"
          :options="websiteOptions"
        />
        <SelectField
          v-model="form.max_results"
          label="How many"
          :options="maxOptions"
        />
        <div class="flex items-end">
          <AppButton
            type="submit"
            class="w-full"
            :loading="busy"
            :disabled="!form.industry || !form.country_code || !form.city"
          >
            Search
          </AppButton>
        </div>
      </form>
      <p class="mt-4 text-xs text-slate-500">
        Searches usually take 10–60 seconds and run in the background. OpenStreetMap often has no website on file even when
        a business has one — treat "no website" as "unknown".
      </p>
    </AppCard>

    <AppCard title="Recent searches">
      <SkeletonBlock
        v-if="recentState === 'loading'"
        :lines="3"
      />
      <p
        v-else-if="recentState === 'error'"
        class="text-sm text-danger-600"
      >
        Couldn't load recent searches.
      </p>
      <p
        v-else-if="!recent.length"
        class="text-sm text-slate-500"
      >
        No searches yet.
      </p>
      <ul
        v-else
        class="-my-3 divide-y divide-line"
      >
        <li
          v-for="s in recent"
          :key="s.uuid"
          class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
        >
          <div class="min-w-0">
            <NuxtLink
              :to="`/discovery/${s.uuid}`"
              class="font-medium text-navy-900 hover:text-brand-600"
            >
              {{ s.industry }} in {{ s.city }}, {{ s.country }}
            </NuxtLink>
            <p class="text-xs text-slate-500">
              {{ formatDateTime(s.created_at) }}<template v-if="s.user">
                · {{ s.user.name }}
              </template>
              <template v-if="s.status === 'completed'">
                · {{ s.found_count }} found, {{ s.new_count }} new, {{ s.added_count }} added
              </template>
            </p>
          </div>
          <div class="flex items-center gap-2">
            <ImportStatusBadge
              :status="s.status"
              running-label="Searching"
            />
            <AppButton
              size="sm"
              variant="ghost"
              @click="repeat(s)"
            >
              Search again
            </AppButton>
            <AppButton
              v-if="s.status === 'completed' || s.status === 'failed'"
              size="sm"
              variant="ghost"
              class="text-danger-600 hover:bg-danger-50"
              :aria-label="`Delete the search ${s.industry} in ${s.city}`"
              @click="toDelete = s"
            >
              Delete
            </AppButton>
          </div>
        </li>
      </ul>
    </AppCard>

    <AppModal
      :open="!!toDelete"
      title="Delete this search?"
      size="sm"
      @update:open="v => { if (!v) toDelete = null }"
    >
      <p class="text-sm text-slate-600">
        <strong class="text-navy-900">{{ toDelete?.industry }} in {{ toDelete?.city }}</strong> and its result list will be deleted. Businesses you already added from it stay in your database.
      </p>
      <template #footer>
        <AppButton
          variant="secondary"
          @click="toDelete = null"
        >
          Cancel
        </AppButton>
        <AppButton
          variant="danger"
          :loading="deleting"
          @click="confirmDelete"
        >
          Delete
        </AppButton>
      </template>
    </AppModal>
  </div>
</template>
