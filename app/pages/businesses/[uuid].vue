<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useBusinessesStore } from '~/stores/businesses'
import { useReferenceStore } from '~/stores/reference'
import type { ApiError, Business, BusinessContact, BusinessDuplicate } from '~/types/api'

definePageMeta({ permission: 'businesses.view' })

const route = useRoute()
const store = useBusinessesStore()
const reference = useReferenceStore()
const toast = useToast()

const uuid = computed(() => String(route.params.uuid))
const business = ref<Business | null>(null)
const state = ref<'loading' | 'success' | 'error' | 'missing'>('loading')
const error = ref<string | null>(null)

const editOpen = ref(false)
const deleteOpen = ref(false)
const deleteBusy = ref(false)
const contactOpen = ref(false)
const editingContact = ref<BusinessContact | null>(null)
const contactToDelete = ref<BusinessContact | null>(null)
const contactDeleteOpen = ref(false)
const statusBusy = ref(false)
const possibleDuplicates = ref<BusinessDuplicate[]>([])
const canReviewDuplicates = ref(false)

useHead(() => ({ title: `${business.value?.name ?? 'Business'} · Twins Lead Intelligence` }))

async function load() {
  state.value = 'loading'
  try {
    business.value = await store.get(uuid.value)
    state.value = 'success'
    loadDuplicates()
  }
  catch (e) {
    const err = e as ApiError
    state.value = err.status === 404 ? 'missing' : 'error'
    error.value = err.message
  }
}

/** Bumped whenever the business is reloaded, so the score card refreshes too. */
const scoreVersion = ref(0)

/** After an audit the status may change from New to Audited, and the score is recalculated. */
async function reloadBusiness() {
  try {
    business.value = await store.get(uuid.value)
    scoreVersion.value++
  }
  catch {
    // keep what we have
  }
}

async function loadDuplicates() {
  try {
    const res = await useApi().get<{ data: BusinessDuplicate[], can_review: boolean }>(`/businesses/${uuid.value}/duplicates`)
    possibleDuplicates.value = res.data
    canReviewDuplicates.value = res.can_review
  }
  catch {
    possibleDuplicates.value = []
  }
}

const auth = useAuthStore()
const canEdit = computed(() => business.value?.can?.update ?? false)
const canChangeStatus = computed(() => auth.can('leads.update'))
const timeline = ref<{ load: () => Promise<void> } | null>(null)

/** Something changed on the lead: refresh the timeline (and the score, which may have moved). */
function refreshCrm() {
  timeline.value?.load()
  scoreVersion.value++
}

const ownerBusy = ref(false)
const ownerOptions = computed(() => [{ value: '', label: 'Unassigned' }, ...reference.owners.map(o => ({ value: String(o.id), label: o.name }))])
const ownerModel = computed({
  get: () => business.value?.owner ? String(business.value.owner.id) : '',
  set: value => assignOwner(value),
})

async function assignOwner(value: string) {
  if (!business.value) return
  ownerBusy.value = true
  try {
    business.value = await useApi().post<Business>(`/businesses/${business.value.uuid}/assign`, { user_id: value ? Number(value) : null })
    toast.success(value ? `Assigned to ${business.value.owner?.name}.` : 'Lead unassigned.')
    timeline.value?.load()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    ownerBusy.value = false
  }
}
const statusModel = computed({
  get: () => business.value?.status ?? 'new',
  set: value => changeStatus(value),
})

async function changeStatus(status: string) {
  if (!business.value || status === business.value.status) return
  statusBusy.value = true
  try {
    business.value = await useApi().post<Business>(`/businesses/${business.value.uuid}/status`, { status })
    toast.success(`Status changed to ${reference.label('statuses', status)}.`)
    refreshCrm()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    statusBusy.value = false
  }
}

function onBusinessSaved(saved: Business) {
  business.value = saved
  refreshCrm()
  toast.success('Business updated.')
  loadDuplicates()
}

async function confirmDelete() {
  if (!business.value) return
  deleteBusy.value = true
  try {
    await store.remove(business.value.uuid)
    toast.success(`${business.value.name} has been deleted.`)
    await navigateTo('/businesses')
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
  finally {
    deleteBusy.value = false
  }
}

function addContact() {
  editingContact.value = null
  contactOpen.value = true
}

function editContact(c: BusinessContact) {
  editingContact.value = c
  contactOpen.value = true
}

async function onContactSaved(_c: BusinessContact, created: boolean) {
  toast.success(created ? 'Contact added.' : 'Contact updated.')
  business.value = await store.get(uuid.value)
  refreshCrm()
}

function askDeleteContact(c: BusinessContact) {
  contactToDelete.value = c
  contactDeleteOpen.value = true
}

async function confirmDeleteContact() {
  if (!contactToDelete.value || !business.value) return
  try {
    await store.removeContact(business.value.uuid, contactToDelete.value.id)
    toast.success('Contact removed.')
    contactDeleteOpen.value = false
    business.value = await store.get(uuid.value)
    refreshCrm()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
}

const fullAddress = computed(() => {
  const b = business.value
  if (!b) return ''
  return [b.address, [b.postcode, b.city].filter(Boolean).join(' '), b.region, b.country].filter(Boolean).join(', ')
})

const mapsUrl = computed(() => fullAddress.value
  ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(`${business.value?.name}, ${fullAddress.value}`)}`
  : null)

watch(uuid, load)

onMounted(() => {
  load()
  reference.ensureLoaded().catch(() => {})
})
</script>

<template>
  <div class="space-y-6">
    <NuxtLink
      to="/businesses"
      class="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"
    >
      ← All businesses
    </NuxtLink>

    <SkeletonBlock
      v-if="state === 'loading' && !business"
      :lines="6"
    />

    <AppCard v-else-if="state === 'missing'">
      <EmptyState
        title="Business not found"
        description="It may have been deleted, or it isn't assigned to you."
      >
        <NuxtLink to="/businesses">
          <AppButton variant="secondary">
            Back to businesses
          </AppButton>
        </NuxtLink>
      </EmptyState>
    </AppCard>

    <AlertBanner
      v-else-if="state === 'error'"
      title="Couldn't load this business"
    >
      {{ error }}
      <AppButton
        class="mt-3"
        size="sm"
        variant="secondary"
        @click="load"
      >
        Try again
      </AppButton>
    </AlertBanner>

    <template v-else-if="business">
      <!-- Header -->
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-3">
            <h1 class="text-2xl font-semibold tracking-tight">
              {{ business.name }}
            </h1>
            <BusinessStatusBadge :status="business.status" />
            <LeadTierBadge
              :tier="business.lead_tier"
              :score="business.current_score"
            />
          </div>
          <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
            <a
              v-if="business.website_url"
              :href="business.website_url"
              target="_blank"
              rel="noopener noreferrer nofollow"
              class="font-medium text-brand-600 hover:text-brand-700"
            >{{ business.primary_domain }} ↗</a>
            <span
              v-else
              class="text-warning-600"
            >No website on record</span>
            <span v-if="business.industry">· {{ business.industry }}</span>
            <span v-if="business.city || business.country">· {{ [business.city, business.country].filter(Boolean).join(', ') }}</span>
          </p>
          <AlertBanner
            v-if="business.do_not_contact"
            class="mt-3"
            tone="warning"
            title="Do not contact this business"
          />
        </div>
        <div class="flex flex-wrap items-end gap-2">
          <div
            v-if="canChangeStatus"
            class="w-44"
          >
            <SelectField
              v-model="statusModel"
              label="Status"
              hide-label
              :disabled="statusBusy"
              :options="reference.options?.statuses ?? []"
            />
          </div>
          <AppButton
            v-if="canEdit"
            variant="secondary"
            @click="editOpen = true"
          >
            Edit
          </AppButton>
          <AppButton
            v-if="business.can?.delete"
            variant="ghost"
            class="text-danger-600 hover:bg-danger-50"
            @click="deleteOpen = true"
          >
            Delete
          </AppButton>
        </div>
      </div>

      <AlertBanner
        v-if="possibleDuplicates.length"
        tone="warning"
        :title="possibleDuplicates.length === 1 ? 'This may be a duplicate of another business' : `This may be a duplicate of ${possibleDuplicates.length} other businesses`"
      >
        <ul class="mt-1 space-y-0.5">
          <li
            v-for="d in possibleDuplicates"
            :key="d.id"
          >
            <NuxtLink
              :to="`/businesses/${d.other.uuid}`"
              class="font-medium underline"
            >
              {{ d.other.name }}
            </NuxtLink>
            — {{ d.match_label.toLowerCase() }} ({{ d.confidence }}%)
          </li>
        </ul>
        <NuxtLink
          v-if="canReviewDuplicates"
          to="/duplicates"
          class="mt-2 inline-block font-medium underline"
        >
          Review on the Duplicates screen →
        </NuxtLink>
      </AlertBanner>

      <div class="grid gap-6 lg:grid-cols-3">
        <!-- Contacts -->
        <div class="space-y-6 lg:col-span-2">
          <AppCard
            title="Contacts"
            :description="`${business.contacts?.length ?? 0} ${business.contacts?.length === 1 ? 'person' : 'people'} at this business`"
          >
            <template #actions>
              <AppButton
                v-if="canEdit"
                size="sm"
                @click="addContact"
              >
                Add contact
              </AppButton>
            </template>

            <EmptyState
              v-if="!business.contacts?.length"
              title="No contacts yet"
              description="Add the owner or decision-maker so the team knows who to approach."
            >
              <AppButton
                v-if="canEdit"
                variant="secondary"
                @click="addContact"
              >
                Add contact
              </AppButton>
            </EmptyState>

            <ul
              v-else
              class="-my-3 divide-y divide-line"
            >
              <li
                v-for="c in business.contacts"
                :key="c.id"
                class="flex flex-wrap items-start justify-between gap-3 py-3"
              >
                <div class="flex min-w-0 gap-3">
                  <span class="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                    {{ initials(c.name ?? c.email ?? '?') }}
                  </span>
                  <div class="min-w-0 text-sm">
                    <p class="font-medium text-navy-900">
                      {{ c.name ?? 'Unnamed contact' }}
                      <span
                        v-if="c.role_title"
                        class="font-normal text-slate-500"
                      >· {{ c.role_title }}</span>
                      <StatusBadge
                        v-if="c.is_primary"
                        class="ml-1 align-middle"
                        tone="info"
                        label="Main contact"
                      />
                    </p>
                    <p
                      v-if="c.email"
                      class="mt-0.5 break-all"
                    >
                      <a
                        :href="`mailto:${c.email}`"
                        class="text-brand-600 hover:text-brand-700"
                      >{{ c.email }}</a>
                      <span class="ml-2 text-xs text-slate-500">{{ reference.label('email_statuses', c.email_status) }}</span>
                    </p>
                    <p
                      v-if="c.phone"
                      class="mt-0.5 text-slate-600"
                    >
                      <a
                        :href="`tel:${c.phone_e164 ?? c.phone}`"
                        class="hover:text-navy-900"
                      >{{ c.phone }}</a>
                    </p>
                    <p
                      v-if="c.linkedin_url"
                      class="mt-0.5"
                    >
                      <a
                        :href="c.linkedin_url"
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        class="text-brand-600 hover:text-brand-700"
                      >LinkedIn ↗</a>
                    </p>
                    <p class="mt-1 text-xs text-slate-400">
                      Source: {{ reference.label('contact_sources', c.source) }}<template v-if="c.source_url">
                        (<a
                          :href="c.source_url"
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          class="underline"
                        >page</a>)
                      </template>
                      · {{ reference.label('lawful_bases', c.lawful_basis) }}
                      · added {{ formatDateTime(c.collected_at ?? c.created_at) }}
                    </p>
                  </div>
                </div>
                <div
                  v-if="canEdit"
                  class="flex gap-1"
                >
                  <AppButton
                    size="sm"
                    variant="ghost"
                    @click="editContact(c)"
                  >
                    Edit
                  </AppButton>
                  <AppButton
                    size="sm"
                    variant="ghost"
                    class="text-danger-600 hover:bg-danger-50"
                    @click="askDeleteContact(c)"
                  >
                    Remove
                  </AppButton>
                </div>
              </li>
            </ul>
          </AppCard>

          <BusinessTasksCard
            :business-uuid="business.uuid"
            @changed="timeline?.load()"
          />

          <NotesCard
            :business-uuid="business.uuid"
            @changed="timeline?.load()"
          />

          <AuditCard
            :business-uuid="business.uuid"
            :has-website="!!(business.website_url || business.primary_domain)"
            :domain="business.primary_domain"
            @completed="reloadBusiness(); timeline?.load()"
          />

          <TimelineCard
            ref="timeline"
            :business-uuid="business.uuid"
          />
        </div>

        <!-- Details -->
        <div class="space-y-6">
          <ScoreCard
            :business-uuid="business.uuid"
            :version="scoreVersion"
          />
          <ShareLinksCard
            v-if="business.website_url || business.primary_domain"
            :key="`share-${business.uuid}-${business.do_not_contact}`"
            :business-uuid="business.uuid"
            :can-turn-off="canEdit"
            @changed="timeline?.load()"
          />
          <AppCard title="Details">
            <dl class="-my-2 divide-y divide-line text-sm">
              <div class="py-2">
                <dt class="text-xs text-slate-500">
                  Phone
                </dt>
                <dd class="text-navy-900">
                  <a
                    v-if="business.phone"
                    :href="`tel:${business.phone_e164 ?? business.phone}`"
                    class="hover:text-brand-600"
                  >{{ business.phone }}</a>
                  <span v-else>—</span>
                </dd>
              </div>
              <div class="py-2">
                <dt class="text-xs text-slate-500">
                  Address
                </dt>
                <dd class="text-navy-900">
                  {{ fullAddress || '—' }}
                  <a
                    v-if="mapsUrl"
                    :href="mapsUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="ml-1 text-xs text-brand-600 hover:text-brand-700"
                  >Map ↗</a>
                </dd>
              </div>
              <div class="py-2">
                <dt class="text-xs text-slate-500">
                  Owner
                </dt>
                <dd
                  v-if="business.can?.assign && reference.owners.length"
                  class="mt-1"
                >
                  <SelectField
                    v-model="ownerModel"
                    label="Owner"
                    hide-label
                    :disabled="ownerBusy"
                    :options="ownerOptions"
                  />
                </dd>
                <dd
                  v-else
                  class="text-navy-900"
                >
                  {{ business.owner?.name ?? 'Unassigned' }}
                </dd>
              </div>
              <div class="py-2">
                <dt class="text-xs text-slate-500">
                  Tags
                </dt>
                <dd class="mt-1 flex flex-wrap gap-1">
                  <span
                    v-for="t in business.tags"
                    :key="t.id"
                    class="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                  >{{ t.name }}</span>
                  <span
                    v-if="!business.tags?.length"
                    class="text-navy-900"
                  >—</span>
                </dd>
              </div>
              <div
                v-if="(business.domains?.length ?? 0) > 1"
                class="py-2"
              >
                <dt class="text-xs text-slate-500">
                  Domains
                </dt>
                <dd class="text-navy-900">
                  {{ business.domains?.map(d => d.domain).join(', ') }}
                </dd>
              </div>
            </dl>
          </AppCard>

          <AppCard title="Source">
            <dl class="-my-2 divide-y divide-line text-sm">
              <div class="py-2">
                <dt class="text-xs text-slate-500">
                  Came from
                </dt>
                <dd class="text-navy-900">
                  {{ business.source?.name ?? '—' }}
                  <a
                    v-if="business.source?.terms_url"
                    :href="business.source.terms_url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="ml-1 text-xs text-brand-600"
                  >terms ↗</a>
                </dd>
                <dd
                  v-if="business.source?.attribution"
                  class="mt-0.5 text-xs text-slate-500"
                >
                  {{ business.source.attribution }}
                </dd>
              </div>
              <div class="py-2">
                <dt class="text-xs text-slate-500">
                  Collected
                </dt>
                <dd class="text-navy-900">
                  {{ formatDateTime(business.source_collected_at) }}
                </dd>
              </div>
              <div class="py-2">
                <dt class="text-xs text-slate-500">
                  Added by
                </dt>
                <dd class="text-navy-900">
                  {{ business.created_by?.name ?? '—' }} · {{ formatDateTime(business.created_at) }}
                </dd>
              </div>
            </dl>
          </AppCard>
        </div>
      </div>

      <BusinessFormModal
        v-model:open="editOpen"
        :business="business"
        @saved="onBusinessSaved"
      />
      <ContactFormModal
        v-model:open="contactOpen"
        :business-uuid="business.uuid"
        :contact="editingContact"
        @saved="onContactSaved"
      />

      <AppModal
        v-model:open="deleteOpen"
        title="Delete business?"
        size="sm"
      >
        <p class="text-sm text-slate-600">
          <strong class="text-navy-900">{{ business.name }}</strong> and its contacts will be removed from all lists.
          The deletion is recorded in the security log.
        </p>
        <template #footer>
          <AppButton
            variant="secondary"
            @click="deleteOpen = false"
          >
            Cancel
          </AppButton>
          <AppButton
            variant="danger"
            :loading="deleteBusy"
            @click="confirmDelete"
          >
            Delete
          </AppButton>
        </template>
      </AppModal>

      <AppModal
        v-model:open="contactDeleteOpen"
        title="Remove contact?"
        size="sm"
      >
        <p class="text-sm text-slate-600">
          {{ contactToDelete?.name ?? contactToDelete?.email ?? 'This contact' }} will be removed from {{ business.name }}.
        </p>
        <template #footer>
          <AppButton
            variant="secondary"
            @click="contactDeleteOpen = false"
          >
            Cancel
          </AppButton>
          <AppButton
            variant="danger"
            @click="confirmDeleteContact"
          >
            Remove
          </AppButton>
        </template>
      </AppModal>
    </template>
  </div>
</template>
