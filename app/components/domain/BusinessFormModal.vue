<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useBusinessesStore, type BusinessPayload } from '~/stores/businesses'
import { useReferenceStore } from '~/stores/reference'
import type { Business } from '~/types/api'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ business: Business | null }>()
const emit = defineEmits<{ saved: [business: Business, created: boolean] }>()

const auth = useAuthStore()
const store = useBusinessesStore()
const reference = useReferenceStore()
const { busy, errors, message, payload, submit, reset } = useFormState()

interface FormState {
  name: string
  website_url: string
  industry: string
  country_code: string
  region: string
  city: string
  postcode: string
  address: string
  phone: string
  status: string
  owner_id: string
  tags: string[]
  do_not_contact: boolean
}

const blank = (): FormState => ({
  name: '', website_url: '', industry: '', country_code: '', region: '', city: '', postcode: '', address: '',
  phone: '', status: 'new', owner_id: auth.user ? String(auth.user.id) : '', tags: [], do_not_contact: false,
})
const form = reactive<FormState>(blank())

const isEdit = computed(() => props.business !== null)
const canAssign = computed(() => auth.can('leads.assign'))
const duplicate = computed(() => (payload.value as { duplicate?: { uuid: string, name: string } | null } | null)?.duplicate ?? null)

const countryOptions = computed(() => [{ value: '', label: 'Choose a country' }, ...(reference.options?.countries ?? [])])
const statusOptions = computed(() => reference.options?.statuses ?? [])
const ownerOptions = computed(() => [{ value: '', label: 'Unassigned' }, ...reference.owners.map(o => ({ value: String(o.id), label: o.name }))])

watch(open, (value) => {
  if (!value) return
  reset()
  reference.ensureLoaded().catch(() => {})
  const b = props.business
  Object.assign(form, blank(), b
    ? {
        name: b.name, website_url: b.website_url ?? '', industry: b.industry ?? '', country_code: b.country_code ?? '',
        region: b.region ?? '', city: b.city ?? '', postcode: b.postcode ?? '', address: b.address ?? '', phone: b.phone ?? '',
        status: b.status, owner_id: b.owner ? String(b.owner.id) : '', tags: (b.tags ?? []).map(t => t.name), do_not_contact: b.do_not_contact,
      }
    : {})
})

function toPayload(): BusinessPayload {
  const nullIfEmpty = (v: string) => v.trim() === '' ? null : v.trim()
  const body: BusinessPayload = {
    name: form.name.trim(),
    website_url: nullIfEmpty(form.website_url),
    industry: nullIfEmpty(form.industry),
    country_code: form.country_code,
    region: nullIfEmpty(form.region),
    city: nullIfEmpty(form.city),
    postcode: nullIfEmpty(form.postcode),
    address: nullIfEmpty(form.address),
    phone: nullIfEmpty(form.phone),
    status: form.status,
    tags: form.tags,
    do_not_contact: form.do_not_contact,
  }
  if (canAssign.value) body.owner_id = form.owner_id ? Number(form.owner_id) : null
  return body
}

async function onSubmit() {
  const saved = await submit(() => isEdit.value ? store.update(props.business!.uuid, toPayload()) : store.create(toPayload()))
  if (saved) {
    emit('saved', saved, !isEdit.value)
    open.value = false
    reference.refreshTags().catch(() => {})
  }
}
</script>

<template>
  <AppModal
    v-model:open="open"
    size="lg"
    :title="isEdit ? 'Edit business' : 'Add business'"
    :description="isEdit ? props.business?.name : 'Add a business by hand. Imports and discovery come in later milestones.'"
  >
    <form
      id="business-form"
      class="max-h-[65vh] space-y-4 overflow-y-auto px-0.5"
      novalidate
      @submit.prevent="onSubmit"
    >
      <AlertBanner
        v-if="message"
        :title="message"
      />
      <AlertBanner
        v-if="duplicate"
        tone="warning"
        title="This business is already in the database"
      >
        <NuxtLink
          :to="`/businesses/${duplicate.uuid}`"
          class="font-medium underline"
          @click="open = false"
        >
          Open {{ duplicate.name }}
        </NuxtLink>
      </AlertBanner>

      <TextField
        v-model="form.name"
        label="Business name"
        required
        :maxlength="190"
        :error="errors.name"
      />
      <TextField
        v-model="form.website_url"
        label="Website"
        placeholder="example.com"
        hint="Used to find duplicates and, later, for the website audit."
        :error="errors.website_url"
      />
      <div class="grid gap-4 sm:grid-cols-2">
        <TextField
          v-model="form.industry"
          label="Industry"
          :suggestions="reference.options?.industries"
          :maxlength="100"
          :error="errors.industry"
        />
        <TextField
          v-model="form.phone"
          label="Phone"
          autocomplete="off"
          :error="errors.phone"
        />
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <SelectField
          v-model="form.country_code"
          label="Country"
          required
          :options="countryOptions"
          :error="errors.country_code"
        />
        <TextField
          v-model="form.city"
          label="City"
          :maxlength="100"
          :error="errors.city"
        />
        <TextField
          v-model="form.region"
          label="State / province / region"
          :maxlength="100"
          :error="errors.region"
        />
        <TextField
          v-model="form.postcode"
          label="Postcode"
          :maxlength="20"
          :error="errors.postcode"
        />
      </div>
      <TextField
        v-model="form.address"
        label="Street address"
        :maxlength="255"
        :error="errors.address"
      />
      <div class="grid gap-4 sm:grid-cols-2">
        <SelectField
          v-model="form.status"
          label="Status"
          :options="statusOptions"
          :error="errors.status"
        />
        <SelectField
          v-if="canAssign"
          v-model="form.owner_id"
          label="Owner"
          :options="ownerOptions"
          :error="errors.owner_id"
        />
      </div>
      <TagInput
        v-model="form.tags"
        label="Tags"
        :suggestions="reference.tags.map(t => t.name)"
        hint="Press Enter after each tag."
        :error="errors.tags"
      />
      <label class="flex items-start gap-3 rounded-control border border-line p-3">
        <input
          v-model="form.do_not_contact"
          type="checkbox"
          class="mt-0.5 size-4 rounded border-line text-brand-600 focus:ring-brand-600"
        >
        <span class="text-sm">
          <span class="block font-medium text-navy-900">Do not contact</span>
          <span class="block text-slate-500">They asked not to be contacted, or we must not reach out.</span>
        </span>
      </label>
    </form>
    <template #footer>
      <AppButton
        variant="secondary"
        @click="open = false"
      >
        Cancel
      </AppButton>
      <AppButton
        type="submit"
        form="business-form"
        :loading="busy"
      >
        {{ isEdit ? 'Save changes' : 'Add business' }}
      </AppButton>
    </template>
  </AppModal>
</template>
