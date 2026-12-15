<script setup lang="ts">
import { useBusinessesStore, type ContactPayload } from '~/stores/businesses'
import { useReferenceStore } from '~/stores/reference'
import type { BusinessContact } from '~/types/api'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ businessUuid: string, contact: BusinessContact | null }>()
const emit = defineEmits<{ saved: [contact: BusinessContact, created: boolean] }>()

const store = useBusinessesStore()
const reference = useReferenceStore()
const { busy, errors, message, submit, reset } = useFormState()

interface ContactForm {
  name: string
  role_title: string
  email: string
  email_status: string
  phone: string
  linkedin_url: string
  is_primary: boolean
  source: string
  source_url: string
  lawful_basis: string
}

const blank = (): ContactForm => ({
  name: '', role_title: '', email: '', email_status: 'unknown', phone: '', linkedin_url: '',
  is_primary: false, source: 'manual', source_url: '', lawful_basis: 'legitimate_interest',
})
const fields = reactive<ContactForm>(blank())
const isEdit = computed(() => props.contact !== null)

watch(open, (value) => {
  if (!value) return
  reset()
  const c = props.contact
  Object.assign(fields, blank(), c
    ? {
        name: c.name ?? '', role_title: c.role_title ?? '', email: c.email ?? '', email_status: c.email_status, phone: c.phone ?? '',
        linkedin_url: c.linkedin_url ?? '', is_primary: c.is_primary, source: c.source, source_url: c.source_url ?? '', lawful_basis: c.lawful_basis,
      }
    : {})
})

/** "linkedin.com/in/x" → "https://linkedin.com/in/x" */
function withHttps(url: string | null): string | null {
  if (!url) return null
  return /^https?:\/\//i.test(url) ? url : `https://${url.replace(/^\/+/, '')}`
}

function toPayload(): ContactPayload {
  const n = (v: string) => v.trim() === '' ? null : v.trim()
  return {
    name: n(fields.name), role_title: n(fields.role_title), email: n(fields.email), email_status: fields.email_status,
    phone: n(fields.phone), linkedin_url: withHttps(n(fields.linkedin_url)), is_primary: fields.is_primary, source: fields.source,
    source_url: n(fields.source_url), lawful_basis: fields.lawful_basis,
  }
}

async function onSubmit() {
  const saved = await submit(() => isEdit.value
    ? store.updateContact(props.businessUuid, props.contact!.id, toPayload())
    : store.addContact(props.businessUuid, toPayload()))
  if (saved) {
    emit('saved', saved, !isEdit.value)
    open.value = false
  }
}
</script>

<template>
  <AppModal
    v-model:open="open"
    size="lg"
    :title="isEdit ? 'Edit contact' : 'Add contact'"
    description="Record where the details came from — it's needed for privacy requests."
  >
    <form
      id="contact-form"
      class="max-h-[65vh] space-y-4 overflow-y-auto px-0.5"
      novalidate
      @submit.prevent="onSubmit"
    >
      <AlertBanner
        v-if="message"
        :title="message"
      />
      <div class="grid gap-4 sm:grid-cols-2">
        <TextField
          v-model="fields.name"
          label="Name"
          autocomplete="off"
          :error="errors.name"
        />
        <TextField
          v-model="fields.role_title"
          label="Job title"
          placeholder="Owner, Practice Manager…"
          :error="errors.role_title"
        />
        <TextField
          v-model="fields.email"
          label="Email"
          type="email"
          autocomplete="off"
          :error="errors.email"
        />
        <SelectField
          v-model="fields.email_status"
          label="Email status"
          :options="reference.options?.email_statuses ?? []"
          :error="errors.email_status"
        />
        <TextField
          v-model="fields.phone"
          label="Phone"
          autocomplete="off"
          :error="errors.phone"
        />
        <TextField
          v-model="fields.linkedin_url"
          label="LinkedIn"
          placeholder="linkedin.com/in/their-name"
          :error="errors.linkedin_url"
        />
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <SelectField
          v-model="fields.source"
          label="Where did these details come from?"
          :options="reference.options?.contact_sources ?? []"
          :error="errors.source"
        />
        <SelectField
          v-model="fields.lawful_basis"
          label="Lawful basis"
          :options="reference.options?.lawful_bases ?? []"
          :error="errors.lawful_basis"
        />
      </div>
      <TextField
        v-model="fields.source_url"
        label="Source page (optional)"
        placeholder="Link to the page where you found them"
        :error="errors.source_url"
      />
      <label class="flex items-center gap-3 text-sm text-navy-900">
        <input
          v-model="fields.is_primary"
          type="checkbox"
          class="size-4 rounded border-line text-brand-600 focus:ring-brand-600"
        >
        Main contact for this business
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
        form="contact-form"
        :loading="busy"
      >
        {{ isEdit ? 'Save contact' : 'Add contact' }}
      </AppButton>
    </template>
  </AppModal>
</template>
