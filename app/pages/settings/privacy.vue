<script setup lang="ts">
import type { ApiError, Paginated } from '~/types/api'

definePageMeta({ permission: 'privacy.manage' })
useHead({ title: 'Do not contact · Twins Lead Intelligence' })

interface Entry { id: number, type: 'email' | 'domain', value: string, reason: string, reason_label: string, note: string | null, added_by: string | null, created_at: string }

const toast = useToast()
const entries = ref<Entry[]>([])
const meta = ref<Paginated<Entry>['meta'] | null>(null)
const reasons = ref<{ value: string, label: string }[]>([])
const search = ref('')
const page = ref(1)
const state = ref<'loading' | 'ready' | 'error'>('loading')

const form = reactive({ value: '', reason: 'manual', note: '' })
const formErrors = ref<Record<string, string[]>>({})
const adding = ref(false)

const erase = reactive({ email: '', reference: '' })
const eraseErrors = ref<Record<string, string[]>>({})
const eraseOpen = ref(false)
const erasing = ref(false)
const removing = ref<Entry | null>(null)

async function load() {
  try {
    const res = await useApi().get<{ data: Entry[], meta: Paginated<Entry>['meta'], reasons: { value: string, label: string }[] }>('/suppressions', { search: search.value || undefined, page: page.value })
    entries.value = res.data
    meta.value = res.meta
    reasons.value = res.reasons
    state.value = 'ready'
  }
  catch {
    state.value = 'error'
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(search, () => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    page.value = 1
    load()
  }, 300)
})

async function add() {
  adding.value = true
  formErrors.value = {}
  try {
    const res = await useApi().post<{ message: string }>('/suppressions', { value: form.value, reason: form.reason, note: form.note || null })
    toast.success(res.message)
    form.value = ''
    form.note = ''
    await load()
  }
  catch (e) {
    const err = e as ApiError
    formErrors.value = err.errors ?? {}
    if (err.status !== 422) toast.error(err.message)
  }
  finally {
    adding.value = false
  }
}

async function confirmRemove() {
  if (!removing.value) return
  try {
    await useApi().del(`/suppressions/${removing.value.id}`)
    toast.success('Removed from the list. Businesses already marked keep their "do not contact" flag until someone changes it.')
    removing.value = null
    await load()
  }
  catch (e) {
    toast.error((e as ApiError).message)
  }
}

async function doErase() {
  erasing.value = true
  eraseErrors.value = {}
  try {
    const res = await useApi().post<{ message: string }>('/privacy/erase', { email: erase.email, reference: erase.reference || null })
    toast.success(res.message)
    eraseOpen.value = false
    erase.email = ''
    erase.reference = ''
    await load()
  }
  catch (e) {
    const err = e as ApiError
    eraseErrors.value = err.errors ?? {}
    eraseOpen.value = false
    if (err.status !== 422) toast.error(err.message)
  }
  finally {
    erasing.value = false
  }
}

function goToPage(p: number) {
  page.value = p
  load()
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">
        Do not contact
      </h1>
      <p class="mt-1 max-w-2xl text-sm text-slate-500">
        Emails and whole domains that must never be contacted. Matching businesses are marked "do not contact" (their lead score drops to 0) — now, and whenever they are added again later.
      </p>
    </div>

    <div class="grid gap-6 lg:grid-cols-3">
      <AppCard
        class="lg:col-span-2"
        title="Add to the list"
      >
        <form
          class="grid gap-4 sm:grid-cols-3"
          @submit.prevent="add"
        >
          <div class="sm:col-span-2">
            <TextField
              v-model="form.value"
              label="Email or website / domain"
              placeholder="owner@clinic.com or clinic.com"
              :error="formErrors.value"
              required
            />
          </div>
          <SelectField
            v-model="form.reason"
            label="Reason"
            :options="reasons.filter(r => r.value !== 'legal')"
            :error="formErrors.reason"
          />
          <div class="sm:col-span-2">
            <TextField
              v-model="form.note"
              label="Note (optional)"
              :maxlength="255"
            />
          </div>
          <div class="flex items-end">
            <AppButton
              type="submit"
              :loading="adding"
              class="w-full"
            >
              Add
            </AppButton>
          </div>
        </form>
      </AppCard>

      <AppCard
        title="Erase a person"
        description="For a deletion (right to erasure) request."
      >
        <form
          class="space-y-3"
          @submit.prevent="eraseOpen = true"
        >
          <TextField
            v-model="erase.email"
            label="Their email address"
            type="email"
            :error="eraseErrors.email"
            required
          />
          <TextField
            v-model="erase.reference"
            label="Request reference (optional)"
            placeholder="e.g. ticket number"
            :maxlength="100"
          />
          <AppButton
            type="submit"
            variant="danger"
            :disabled="!erase.email"
          >
            Erase…
          </AppButton>
        </form>
      </AppCard>
    </div>

    <AppCard :title="meta ? `On the list (${meta.total})` : 'On the list'">
      <template #actions>
        <div class="w-56">
          <TextField
            v-model="search"
            label="Search"
            type="search"
            placeholder="Search…"
          />
        </div>
      </template>
      <SkeletonBlock
        v-if="state === 'loading'"
        :lines="3"
      />
      <AlertBanner
        v-else-if="state === 'error'"
        title="Couldn't load the list"
      />
      <EmptyState
        v-else-if="!entries.length"
        :title="search ? 'Nothing matches' : 'The list is empty'"
      />
      <ul
        v-else
        class="-my-3 divide-y divide-line"
      >
        <li
          v-for="e in entries"
          :key="e.id"
          class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
        >
          <div class="min-w-0">
            <p class="font-medium text-navy-900">
              <span class="mr-1 rounded bg-slate-100 px-1.5 text-xs font-normal text-slate-600">{{ e.type === 'email' ? 'Email' : 'Domain' }}</span>
              {{ e.value }}
            </p>
            <p class="mt-0.5 text-xs text-slate-500">
              {{ e.reason_label }}<template v-if="e.note">
                · {{ e.note }}
              </template> · {{ e.added_by ?? 'System' }} · {{ formatDateTime(e.created_at) }}
            </p>
          </div>
          <AppButton
            v-if="e.reason !== 'legal'"
            size="sm"
            variant="ghost"
            class="text-danger-600 hover:bg-danger-50"
            @click="removing = e"
          >
            Remove
          </AppButton>
          <span
            v-else
            class="text-xs text-slate-400"
            title="Kept so the person is never collected again"
          >Kept permanently</span>
        </li>
      </ul>
      <PaginationBar
        v-if="meta && meta.last_page > 1"
        class="mt-4"
        :meta="meta"
        @change="goToPage"
      />
    </AppCard>

    <AppModal
      v-model:open="eraseOpen"
      title="Erase this person?"
      size="sm"
    >
      <div class="space-y-2 text-sm text-slate-600">
        <p>For <strong class="text-navy-900">{{ erase.email }}</strong>:</p>
        <ul class="list-disc space-y-1 pl-5">
          <li>every contact record with this email is <strong>permanently deleted</strong>;</li>
          <li>the address is removed from notes and the activity timeline;</li>
          <li>their businesses are marked "do not contact";</li>
          <li>the address is kept only as a one-way hash, so they are never added again.</li>
        </ul>
        <p>This cannot be undone.</p>
      </div>
      <template #footer>
        <AppButton
          variant="secondary"
          @click="eraseOpen = false"
        >
          Cancel
        </AppButton>
        <AppButton
          variant="danger"
          :loading="erasing"
          @click="doErase"
        >
          Erase permanently
        </AppButton>
      </template>
    </AppModal>

    <AppModal
      :open="!!removing"
      title="Remove from the list?"
      size="sm"
      @update:open="v => { if (!v) removing = null }"
    >
      <p class="text-sm text-slate-600">
        <strong class="text-navy-900">{{ removing?.value }}</strong> can be contacted again in future. Businesses already marked "do not contact" stay marked until someone changes them.
      </p>
      <template #footer>
        <AppButton
          variant="secondary"
          @click="removing = null"
        >
          Cancel
        </AppButton>
        <AppButton
          variant="danger"
          @click="confirmRemove"
        >
          Remove
        </AppButton>
      </template>
    </AppModal>
  </div>
</template>
