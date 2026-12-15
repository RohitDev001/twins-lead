<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { emptyFilters, FILTER_KEYS, useBusinessesStore, type BusinessFilters } from '~/stores/businesses'
import { useReferenceStore } from '~/stores/reference'
import type { ApiError, Business } from '~/types/api'

definePageMeta({ permission: 'businesses.view' })
useHead({ title: 'Businesses · Twins Lead Intelligence' })

const auth = useAuthStore()
const store = useBusinessesStore()
const reference = useReferenceStore()
const toast = useToast()
const route = useRoute()
const router = useRouter()

// Filters live in the URL so a filtered list can be bookmarked, shared or reloaded.
function fromQuery(): BusinessFilters {
  const f = emptyFilters()
  for (const key of [...FILTER_KEYS, 'sort'] as const) {
    const v = route.query[key]
    if (typeof v === 'string') f[key] = v
  }
  f.page = Number(route.query.page) || 1
  return f
}

const filters = reactive<BusinessFilters>(fromQuery())
const formOpen = ref(false)
const showAll = ref(FILTER_KEYS.some(k => !['search', 'country', 'status', 'import'].includes(k) && filters[k]))

const canSeeAll = computed(() => auth.can('businesses.view_all'))
const activeCount = computed(() => FILTER_KEYS.filter(k => filters[k]).length)

const opt = (all: string, list: { value: string, label: string, count?: number }[] = []) =>
  [{ value: '', label: all }, ...list.map(o => ({ value: o.value, label: o.count !== undefined ? `${o.label} (${o.count})` : o.label }))]

const countryOptions = computed(() => opt('All countries', store.facets.countries))
const cityOptions = computed(() => opt('All cities', store.facets.cities))
const industryOptions = computed(() => opt('All industries', store.facets.industries))
const statusOptions = computed(() => opt('All statuses', reference.options?.statuses))
const tierOptions = computed(() => opt('All tiers', [...(reference.options?.tiers ?? []), { value: 'none', label: 'Not scored' }]))
const ownerOptions = computed(() => opt('Anyone', [
  { value: 'me', label: 'Me' },
  { value: 'none', label: 'Unassigned' },
  ...reference.owners.filter(o => o.id !== auth.user?.id).map(o => ({ value: String(o.id), label: o.name })),
]))
const websiteOptions = [{ value: '', label: 'With or without website' }, { value: 'yes', label: 'Has a website' }, { value: 'no', label: 'No website' }]
const tagOptions = computed(() => opt('All tags', reference.tags.map(t => ({ value: String(t.id), label: t.name }))))

function syncUrl() {
  const query: Record<string, string> = {}
  for (const key of FILTER_KEYS) if (filters[key]) query[key] = filters[key]
  if (filters.sort !== '-created_at') query.sort = filters.sort
  if (filters.page > 1) query.page = String(filters.page)
  router.replace({ query })
}

function load() {
  syncUrl()
  return store.fetch(filters)
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(() => filters.search, () => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    filters.page = 1
    load()
  }, 300)
})

watch(() => FILTER_KEYS.filter(k => k !== 'search').map(k => filters[k]).join('|'), () => {
  filters.page = 1
  load()
})

watch(() => filters.country, (country) => {
  filters.city = ''
  store.fetchFacets(country).catch(() => {})
})

function clearFilters() {
  Object.assign(filters, { ...emptyFilters(), sort: filters.sort })
}

function sortBy(column: string) {
  filters.sort = filters.sort === column ? `-${column}` : filters.sort === `-${column}` ? column : (column === 'name' || column === 'city' ? column : `-${column}`)
  filters.page = 1
  load()
}

function sortIcon(column: string): string {
  if (filters.sort === column) return '↑'
  if (filters.sort === `-${column}`) return '↓'
  return ''
}

function goToPage(page: number) {
  filters.page = page
  load()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function onSaved(business: Business) {
  toast.success(`${business.name} has been added.`)
  navigateTo(`/businesses/${business.uuid}`)
}

// Bulk assign (leads.assign)
const canAssign = computed(() => auth.can('leads.assign'))
const selected = ref<Set<string>>(new Set())
const assignOpen = ref(false)
const assignTo = ref('')
const assignReason = ref('')
const assignAll = ref(false)
const assignBusy = ref(false)
const allOnPageSelected = computed(() => store.items.length > 0 && store.items.every(b => selected.value.has(b.uuid)))

function toggleSelect(uuid: string) {
  const next = new Set(selected.value)
  if (next.has(uuid)) next.delete(uuid)
  else next.add(uuid)
  selected.value = next
}

function toggleAllOnPage() {
  const next = new Set(selected.value)
  if (allOnPageSelected.value) store.items.forEach(b => next.delete(b.uuid))
  else store.items.forEach(b => next.add(b.uuid))
  selected.value = next
}

function openAssign(all: boolean) {
  assignAll.value = all
  assignTo.value = ''
  assignReason.value = ''
  assignOpen.value = true
  reference.ensureLoaded().catch(() => {})
}

async function bulkAssign() {
  assignBusy.value = true
  try {
    const res = await store.bulkAssign(filters, assignAll.value ? { allMatching: true } : { uuids: [...selected.value] }, assignTo.value ? Number(assignTo.value) : null, assignReason.value)
    toast.success(res.message)
    assignOpen.value = false
    selected.value = new Set()
    load()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    assignBusy.value = false
  }
}

const auditOpen = ref(false)
const auditOnlyNew = ref(true)
const auditBusy = ref(false)

async function bulkAudit() {
  auditBusy.value = true
  try {
    const res = await store.bulkAudit(filters, auditOnlyNew.value)
    if (res.queued) toast.success(res.message)
    else toast.error(res.message)
    auditOpen.value = false
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    auditBusy.value = false
  }
}

function location(b: Business): string {
  return [b.city, b.country_code].filter(Boolean).join(', ') || '—'
}

onMounted(async () => {
  load()
  try {
    await Promise.all([reference.ensureLoaded(), store.fetchFacets(filters.country)])
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">
          Businesses
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          {{ canSeeAll ? 'Every business in the database.' : 'Businesses assigned to you.' }}
          <template v-if="store.meta">
            {{ store.meta.total.toLocaleString() }} {{ activeCount ? 'match your filters' : 'in total' }}.
          </template>
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <a
          v-if="auth.can('businesses.export') && store.meta?.total"
          :href="store.exportUrl(filters)"
          :title="`Download ${store.meta.total} businesses as CSV`"
        >
          <AppButton variant="secondary">Export CSV</AppButton>
        </a>
        <AppButton
          v-if="auth.can('audits.run') && store.meta?.total"
          variant="secondary"
          @click="auditOpen = true"
        >
          Audit websites
        </AppButton>
        <NuxtLink
          v-if="auth.can('businesses.import')"
          to="/imports"
        >
          <AppButton variant="secondary">Import CSV</AppButton>
        </NuxtLink>
        <AppButton
          v-if="auth.can('businesses.create')"
          @click="formOpen = true"
        >
          Add business
        </AppButton>
      </div>
    </div>
    <AlertBanner
      v-if="filters.import"
      tone="info"
      title="Showing businesses from one CSV import"
    >
      <button
        type="button"
        class="font-medium underline"
        @click="filters.import = ''"
      >
        Show all businesses
      </button>
    </AlertBanner>

    <AppCard>
      <div class="space-y-3">
        <div class="grid gap-3 md:grid-cols-[1fr_11rem_11rem_auto]">
          <TextField
            v-model="filters.search"
            label="Search"
            type="search"
            placeholder="Name, website, city or phone"
            class="[&_label]:sr-only"
          />
          <SelectField
            v-model="filters.country"
            label="Country"
            hide-label
            :options="countryOptions"
          />
          <SelectField
            v-model="filters.status"
            label="Status"
            hide-label
            :options="statusOptions"
          />
          <AppButton
            variant="secondary"
            :aria-expanded="showAll"
            @click="showAll = !showAll"
          >
            {{ showAll ? 'Fewer filters' : 'More filters' }}
          </AppButton>
        </div>
        <div
          v-if="showAll"
          class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <SelectField
            v-model="filters.city"
            label="City"
            hide-label
            :options="cityOptions"
          />
          <SelectField
            v-model="filters.industry"
            label="Industry"
            hide-label
            :options="industryOptions"
          />
          <SelectField
            v-model="filters.tier"
            label="Lead tier"
            hide-label
            :options="tierOptions"
          />
          <SelectField
            v-if="canSeeAll"
            v-model="filters.owner"
            label="Owner"
            hide-label
            :options="ownerOptions"
          />
          <SelectField
            v-model="filters.has_website"
            label="Website"
            hide-label
            :options="websiteOptions"
          />
          <SelectField
            v-model="filters.tag"
            label="Tag"
            hide-label
            :options="tagOptions"
          />
        </div>
        <p
          v-if="activeCount"
          class="text-sm text-slate-500"
        >
          {{ activeCount }} {{ activeCount === 1 ? 'filter' : 'filters' }} active ·
          <button
            type="button"
            class="font-medium text-brand-600 hover:text-brand-700"
            @click="clearFilters"
          >
            Clear all
          </button>
        </p>
      </div>

      <div class="mt-5">
        <SkeletonBlock
          v-if="store.state === 'loading' && !store.items.length"
          :lines="8"
        />

        <AlertBanner
          v-else-if="store.state === 'error'"
          title="Couldn't load businesses"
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

        <EmptyState
          v-else-if="store.state === 'success' && !store.items.length"
          :title="activeCount ? 'No businesses match these filters' : 'No businesses yet'"
          :description="activeCount
            ? 'Try a different search or clear the filters.'
            : canSeeAll ? 'Add a business, import a CSV file or find businesses on the map.' : 'Businesses assigned to you will appear here.'"
        >
          <AppButton
            v-if="activeCount"
            variant="secondary"
            @click="clearFilters"
          >
            Clear filters
          </AppButton>
          <AppButton
            v-else-if="auth.can('businesses.create')"
            @click="formOpen = true"
          >
            Add business
          </AppButton>
        </EmptyState>

        <div
          v-if="canAssign && (selected.size || store.meta?.total)"
          class="mb-3 flex flex-wrap items-center gap-2 text-sm"
        >
          <template v-if="selected.size">
            <span class="font-medium text-navy-900">{{ selected.size }} selected</span>
            <AppButton
              size="sm"
              @click="openAssign(false)"
            >
              Assign selected
            </AppButton>
            <AppButton
              size="sm"
              variant="ghost"
              @click="selected = new Set()"
            >
              Clear
            </AppButton>
          </template>
          <AppButton
            v-else-if="activeCount && store.meta && store.meta.total <= 1000"
            size="sm"
            variant="ghost"
            @click="openAssign(true)"
          >
            Assign all {{ store.meta.total }} matching…
          </AppButton>
        </div>
        <div
          v-if="store.items.length"
          class="-mx-5 overflow-x-auto"
          :class="{ 'opacity-60': store.state === 'loading' }"
        >
          <table class="min-w-full text-sm">
            <thead>
              <tr class="border-y border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th
                  v-if="canAssign"
                  class="w-10 py-2.5 pl-5"
                >
                  <input
                    type="checkbox"
                    class="size-4 rounded border-line"
                    :checked="allOnPageSelected"
                    aria-label="Select all businesses on this page"
                    @change="toggleAllOnPage"
                  >
                </th>
                <th
                  class="px-5 py-2.5"
                  :aria-sort="filters.sort.endsWith('name') ? (filters.sort.startsWith('-') ? 'descending' : 'ascending') : 'none'"
                >
                  <button
                    type="button"
                    class="uppercase hover:text-navy-900"
                    @click="sortBy('name')"
                  >
                    Business {{ sortIcon('name') }}
                  </button>
                </th>
                <th class="px-5 py-2.5">
                  <button
                    type="button"
                    class="uppercase hover:text-navy-900"
                    @click="sortBy('city')"
                  >
                    Location {{ sortIcon('city') }}
                  </button>
                </th>
                <th class="hidden px-5 py-2.5 lg:table-cell">
                  Industry
                </th>
                <th class="px-5 py-2.5">
                  Status
                </th>
                <th class="px-5 py-2.5">
                  <button
                    type="button"
                    class="uppercase hover:text-navy-900"
                    @click="sortBy('current_score')"
                  >
                    Lead {{ sortIcon('current_score') }}
                  </button>
                </th>
                <th class="px-5 py-2.5">
                  Website
                </th>
                <th class="hidden px-5 py-2.5 xl:table-cell">
                  Main contact
                </th>
                <th
                  v-if="canSeeAll"
                  class="hidden px-5 py-2.5 md:table-cell"
                >
                  Owner
                </th>
                <th class="hidden px-5 py-2.5 xl:table-cell">
                  <button
                    type="button"
                    class="uppercase hover:text-navy-900"
                    @click="sortBy('created_at')"
                  >
                    Added {{ sortIcon('created_at') }}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr
                v-for="b in store.items"
                :key="b.uuid"
                class="hover:bg-canvas"
                :class="{ 'bg-brand-50/40': selected.has(b.uuid) }"
              >
                <td
                  v-if="canAssign"
                  class="py-3 pl-5"
                >
                  <input
                    type="checkbox"
                    class="size-4 rounded border-line"
                    :checked="selected.has(b.uuid)"
                    :aria-label="`Select ${b.name}`"
                    @change="toggleSelect(b.uuid)"
                  >
                </td>
                <td class="max-w-xs px-5 py-3">
                  <NuxtLink
                    :to="`/businesses/${b.uuid}`"
                    class="block truncate font-medium text-navy-900 hover:text-brand-600"
                  >
                    {{ b.name }}
                  </NuxtLink>
                  <p class="flex items-center gap-2 truncate text-xs text-slate-500">
                    <span v-if="b.primary_domain">{{ b.primary_domain }}</span>
                    <span
                      v-else
                      class="text-warning-600"
                    >No website</span>
                    <span
                      v-if="b.do_not_contact"
                      class="font-medium text-danger-600"
                    >· Do not contact</span>
                  </p>
                  <div
                    v-if="b.tags?.length"
                    class="mt-1 flex flex-wrap gap-1"
                  >
                    <span
                      v-for="t in b.tags"
                      :key="t.id"
                      class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600"
                    >{{ t.name }}</span>
                  </div>
                </td>
                <td class="whitespace-nowrap px-5 py-3 text-slate-600">
                  {{ location(b) }}
                </td>
                <td class="hidden px-5 py-3 text-slate-600 lg:table-cell">
                  {{ b.industry ?? '—' }}
                </td>
                <td class="px-5 py-3">
                  <BusinessStatusBadge :status="b.status" />
                </td>
                <td class="px-5 py-3">
                  <LeadTierBadge
                    :tier="b.lead_tier"
                    :score="b.current_score"
                  />
                </td>
                <td class="px-5 py-3">
                  <NuxtLink
                    v-if="b.latest_audit"
                    :to="`/audits/${b.latest_audit.uuid}`"
                    class="inline-flex items-center gap-2 hover:opacity-80"
                    :title="`Audited ${formatDateTime(b.latest_audit.audited_at)}`"
                  >
                    <HealthScore
                      v-if="b.latest_audit.reachable"
                      :score="b.latest_audit.health_score"
                    />
                    <span
                      v-else-if="b.latest_audit.down_reason === 'dns'"
                      class="text-xs font-medium text-amber-700"
                      title="The domain no longer exists. Check the business is still open before pitching."
                    >Domain gone<br>verify first</span>
                    <span
                      v-else
                      class="text-xs font-medium text-danger-600"
                    >Site down</span>
                    <span
                      v-if="b.latest_audit.blocked"
                      class="text-[11px] text-slate-500"
                      title="The site showed a bot-protection page, so only speed and SSL were checked."
                    >partial</span>
                  </NuxtLink>
                  <span
                    v-else
                    class="text-xs text-slate-400"
                  >{{ b.primary_domain ? 'Not audited' : '—' }}</span>
                </td>
                <td class="hidden max-w-[14rem] px-5 py-3 xl:table-cell">
                  <template v-if="b.primary_contact">
                    <p class="truncate text-navy-900">
                      {{ b.primary_contact.name ?? b.primary_contact.email }}
                    </p>
                    <p
                      v-if="b.primary_contact.name && b.primary_contact.email"
                      class="truncate text-xs text-slate-500"
                    >
                      {{ b.primary_contact.email }}
                    </p>
                  </template>
                  <span
                    v-else
                    class="text-slate-400"
                  >—</span>
                </td>
                <td
                  v-if="canSeeAll"
                  class="hidden whitespace-nowrap px-5 py-3 text-slate-600 md:table-cell"
                >
                  {{ b.owner?.name ?? 'Unassigned' }}
                </td>
                <td class="hidden whitespace-nowrap px-5 py-3 text-slate-500 xl:table-cell">
                  {{ formatDateTime(b.created_at).split(',')[0] }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <PaginationBar
          v-if="store.meta && store.items.length"
          class="mt-4"
          :meta="store.meta"
          @change="goToPage"
        />
      </div>
    </AppCard>

    <AppModal
      v-model:open="assignOpen"
      title="Assign leads"
      size="sm"
    >
      <div class="space-y-4 text-sm">
        <p class="text-slate-600">
          {{ assignAll ? `All ${store.meta?.total ?? 0} businesses matching your filters` : `${selected.size} selected ${selected.size === 1 ? 'business' : 'businesses'}` }}
          will be assigned. The new owner gets one notification.
        </p>
        <SelectField
          v-model="assignTo"
          label="Assign to"
          :options="[{ value: '', label: 'Nobody (unassign)' }, ...reference.owners.map(o => ({ value: String(o.id), label: o.name }))]"
        />
        <TextField
          v-model="assignReason"
          label="Reason (optional)"
          placeholder="e.g. Dutch-speaking leads"
          :maxlength="255"
        />
      </div>
      <template #footer>
        <AppButton
          variant="secondary"
          @click="assignOpen = false"
        >
          Cancel
        </AppButton>
        <AppButton
          :loading="assignBusy"
          @click="bulkAssign"
        >
          Assign
        </AppButton>
      </template>
    </AppModal>

    <AppModal
      v-model:open="auditOpen"
      title="Audit websites"
      size="sm"
    >
      <div class="space-y-3 text-sm text-slate-600">
        <p>
          Queue website audits for the businesses that match your current filters and have a website — up to 50 at a time.
          They run one after another in the background (about 1–2 minutes each).
        </p>
        <label class="flex items-center gap-2 text-navy-900">
          <input
            v-model="auditOnlyNew"
            type="checkbox"
            class="size-4 rounded border-line"
          >
          Only businesses that were never audited
        </label>
      </div>
      <template #footer>
        <AppButton
          variant="secondary"
          @click="auditOpen = false"
        >
          Cancel
        </AppButton>
        <AppButton
          :loading="auditBusy"
          @click="bulkAudit"
        >
          Queue audits
        </AppButton>
      </template>
    </AppModal>

    <BusinessFormModal
      v-model:open="formOpen"
      :business="null"
      @saved="onSaved"
    />
  </div>
</template>
