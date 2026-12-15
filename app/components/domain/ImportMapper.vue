<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useReferenceStore } from '~/stores/reference'
import type { ImportBatch, ImportPreview } from '~/types/api'

const props = defineProps<{ preview: ImportPreview }>()
const emit = defineEmits<{ started: [batch: ImportBatch], cancel: [] }>()

const auth = useAuthStore()
const reference = useReferenceStore()
const { busy, errors, message, submit } = useFormState()

const headers = computed(() => props.preview.batch.headers ?? [])

// column index → field ('' = don't import)
const columnField = ref<string[]>(headers.value.map((_, i) => {
  const hit = Object.entries(props.preview.suggested_map).find(([, col]) => col === i)
  return hit ? hit[0] : ''
}))
const defaultCountry = ref('')
const tags = ref<string[]>([])
const ownerId = ref(auth.user ? String(auth.user.id) : '')
const canAssign = computed(() => auth.can('leads.assign'))

const mapping = computed<Record<string, number>>(() => {
  const m: Record<string, number> = {}
  columnField.value.forEach((field, i) => {
    if (field) m[field] = i
  })
  return m
})
const hasName = computed(() => mapping.value.name !== undefined)
const hasCountryColumn = computed(() => mapping.value.country_code !== undefined)

function optionsFor(index: number) {
  const usedElsewhere = new Set(columnField.value.filter((f, i) => f && i !== index))
  return [
    { value: '', label: "Don't import" },
    ...props.preview.fields.filter(f => !usedElsewhere.has(f.value)),
  ]
}

function sampleValues(index: number): string {
  return props.preview.sample.slice(0, 3).map(r => r[index]).filter(Boolean).join(' · ') || '(empty)'
}

const previewRows = computed(() => props.preview.sample.slice(0, 5).map(row => ({
  name: mapping.value.name !== undefined ? row[mapping.value.name] : '',
  website: mapping.value.website_url !== undefined ? row[mapping.value.website_url] : '',
  city: mapping.value.city !== undefined ? row[mapping.value.city] : '',
  country: hasCountryColumn.value ? row[mapping.value.country_code!] : defaultCountry.value,
  contact: [mapping.value.contact_name, mapping.value.contact_email].filter(i => i !== undefined).map(i => row[i!]).filter(Boolean).join(' · '),
})))

const countryOptions = computed(() => [
  { value: '', label: hasCountryColumn.value ? 'Only use the country column' : 'Choose a country' },
  ...(reference.options?.countries ?? []),
])
const ownerOptions = computed(() => [{ value: '', label: 'Unassigned' }, ...reference.owners.map(o => ({ value: String(o.id), label: o.name }))])

async function start() {
  const body: Record<string, unknown> = {
    column_map: mapping.value,
    default_country: defaultCountry.value || null,
    tags: tags.value,
  }
  if (canAssign.value) body.owner_id = ownerId.value ? Number(ownerId.value) : null
  const batch = await submit(() => useApi().post<ImportBatch>(`/imports/${props.preview.batch.uuid}/start`, body))
  if (batch) emit('started', batch)
}

onMounted(() => reference.ensureLoaded().catch(() => {}))
</script>

<template>
  <div class="space-y-6">
    <AppCard
      title="Match your columns"
      :description="`${preview.batch.filename} · ${preview.batch.total_rows.toLocaleString()} rows · separated by ${preview.delimiter === 'tab' ? 'tabs' : `'${preview.delimiter}'`}. We guessed what we could — check each column.`"
    >
      <AlertBanner
        v-if="message || errors.column_map"
        class="mb-4"
        :title="message ?? errors.column_map?.[0] ?? ''"
      />
      <div class="-mx-5 overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-y border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th class="px-5 py-2.5">
                Column in your file
              </th>
              <th class="px-5 py-2.5">
                Example values
              </th>
              <th class="w-64 px-5 py-2.5">
                Import as
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr
              v-for="(header, i) in headers"
              :key="i"
              :class="columnField[i] ? '' : 'text-slate-400'"
            >
              <td class="px-5 py-2.5 font-medium text-navy-900">
                {{ header }}
              </td>
              <td class="max-w-xs truncate px-5 py-2.5 text-slate-500">
                {{ sampleValues(i) }}
              </td>
              <td class="px-5 py-2">
                <SelectField
                  v-model="columnField[i]!"
                  :label="`Import ${header} as`"
                  hide-label
                  :options="optionsFor(i)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p
        v-if="!hasName"
        class="mt-3 text-sm text-danger-600"
      >
        Choose which column holds the business name.
      </p>
    </AppCard>

    <AppCard
      title="Options"
      description="Applied to every imported business."
    >
      <div class="grid gap-4 md:grid-cols-3">
        <SelectField
          v-model="defaultCountry"
          :label="hasCountryColumn ? 'Country when a row has none' : 'Country for all rows'"
          :options="countryOptions"
          :error="errors.default_country"
        />
        <TagInput
          v-model="tags"
          label="Add tags"
          :suggestions="reference.tags.map(t => t.name)"
          hint="E.g. the list's name, so you can find these later."
        />
        <SelectField
          v-if="canAssign"
          v-model="ownerId"
          label="Owner"
          :options="ownerOptions"
          :error="errors.owner_id"
        />
      </div>
    </AppCard>

    <AppCard
      title="Preview"
      description="The first rows as they will be imported. Websites, phones and countries are cleaned up during the import; rows that are already in the database are skipped."
    >
      <div class="-mx-5 overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-y border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th class="px-5 py-2">
                Business
              </th>
              <th class="px-5 py-2">
                Website
              </th>
              <th class="px-5 py-2">
                City
              </th>
              <th class="px-5 py-2">
                Country
              </th>
              <th class="px-5 py-2">
                Contact
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr
              v-for="(r, i) in previewRows"
              :key="i"
            >
              <td class="px-5 py-2 text-navy-900">
                {{ r.name || '—' }}
              </td>
              <td class="px-5 py-2 text-slate-600">
                {{ r.website || '—' }}
              </td>
              <td class="px-5 py-2 text-slate-600">
                {{ r.city || '—' }}
              </td>
              <td class="px-5 py-2 text-slate-600">
                {{ r.country || '—' }}
              </td>
              <td class="px-5 py-2 text-slate-600">
                {{ r.contact || '—' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </AppCard>

    <div class="flex justify-end gap-2">
      <AppButton
        variant="secondary"
        @click="emit('cancel')"
      >
        Choose another file
      </AppButton>
      <AppButton
        :loading="busy"
        :disabled="!hasName || (!hasCountryColumn && !defaultCountry)"
        @click="start"
      >
        Import {{ preview.batch.total_rows.toLocaleString() }} rows
      </AppButton>
    </div>
  </div>
</template>
