<script setup lang="ts">
import { useReferenceStore } from '~/stores/reference'
import type { ApiError, WebsiteAuditDetail } from '~/types/api'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ audit: WebsiteAuditDetail }>()
const emit = defineEmits<{ added: [business: { uuid: string, name: string }] }>()

const reference = useReferenceStore()
const toast = useToast()
const busy = ref(false)
const errors = ref<Record<string, string[]>>({})
const existing = ref<{ uuid: string, name: string } | null>(null)
const form = reactive({ name: '', country_code: '', city: '', industry: '' })

watch(open, (isOpen) => {
  if (!isOpen) return
  reference.ensureLoaded().catch(() => {})
  errors.value = {}
  existing.value = null
  form.name = props.audit.suggested_name ?? ''
  form.city = ''
  form.industry = ''
})

const countryOptions = computed(() => [{ value: '', label: 'Choose…' }, ...(reference.options?.countries ?? [])])

async function submit(body: Record<string, unknown>) {
  busy.value = true
  errors.value = {}
  try {
    const res = await useApi().post<{ business: { uuid: string, name: string }, message: string }>(`/audits/${props.audit.uuid}/attach`, body)
    toast.success(res.message)
    open.value = false
    emit('added', res.business)
  }
  catch (e) {
    const err = e as ApiError
    if (err.status === 409) {
      const payload = err.payload as { existing?: { uuid: string, name: string } | null } | null
      existing.value = payload?.existing ?? null
      if (!existing.value) toast.error(err.message)
    }
    else if (err.status === 422) errors.value = err.errors ?? {}
    else toast.error(err.message)
  }
  finally {
    busy.value = false
  }
}

const create = () => submit({ name: form.name, country_code: form.country_code, city: form.city || null, industry: form.industry || null })
const attachExisting = () => existing.value && submit({ business_uuid: existing.value.uuid })
</script>

<template>
  <AppModal
    v-model:open="open"
    title="Add as business"
  >
    <AlertBanner
      v-if="existing"
      tone="info"
      title="This website is already in your database"
    >
      It belongs to <strong>{{ existing.name }}</strong>. Attach this audit to it instead?
      <div class="mt-3 flex gap-2">
        <AppButton
          size="sm"
          :loading="busy"
          @click="attachExisting"
        >
          Attach to {{ existing.name }}
        </AppButton>
        <NuxtLink :to="`/businesses/${existing.uuid}`">
          <AppButton
            size="sm"
            variant="secondary"
          >
            Open it
          </AppButton>
        </NuxtLink>
      </div>
    </AlertBanner>
    <form
      v-else
      id="add-from-audit"
      class="space-y-4"
      @submit.prevent="create"
    >
      <p class="text-sm text-slate-600">
        Creates the business with website <span class="font-mono">{{ (audit.final_url ?? audit.url).replace(/^https?:\/\//, '') }}</span>,
        attaches this audit to it and calculates its lead score. You become its owner.
      </p>
      <TextField
        v-model="form.name"
        label="Business name"
        :error="errors.name"
        required
        :maxlength="200"
      />
      <div class="grid gap-4 sm:grid-cols-2">
        <SelectField
          v-model="form.country_code"
          label="Country"
          :options="countryOptions"
          :error="errors.country_code"
          required
        />
        <TextField
          v-model="form.city"
          label="City (optional)"
          :error="errors.city"
        />
      </div>
      <TextField
        v-model="form.industry"
        label="Industry (optional)"
        :suggestions="reference.options?.industries ?? []"
        :error="errors.industry"
      />
    </form>
    <template #footer>
      <AppButton
        variant="secondary"
        @click="open = false"
      >
        Cancel
      </AppButton>
      <AppButton
        v-if="!existing"
        type="submit"
        form="add-from-audit"
        :loading="busy"
      >
        Add business
      </AppButton>
    </template>
  </AppModal>
</template>
