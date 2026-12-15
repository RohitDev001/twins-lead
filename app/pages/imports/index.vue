<script setup lang="ts">
import type { ApiError, ImportBatch, ImportPreview, Paginated } from '~/types/api'

definePageMeta({ permission: 'businesses.import' })
useHead({ title: 'Import CSV · Twins Lead Intelligence' })

const toast = useToast()
const preview = ref<ImportPreview | null>(null)
const uploading = ref(false)
const uploadError = ref<string | null>(null)
const dragging = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const recent = ref<ImportBatch[]>([])
const recentState = ref<'loading' | 'success' | 'error'>('loading')

async function loadRecent() {
  try {
    recent.value = (await useApi().get<Paginated<ImportBatch>>('/imports')).data
    recentState.value = 'success'
  }
  catch {
    recentState.value = 'error'
  }
}

async function upload(file: File | undefined) {
  if (!file) return
  uploadError.value = null
  if (file.size > 10 * 1024 * 1024) {
    uploadError.value = 'The file can be at most 10 MB.'
    return
  }
  uploading.value = true
  try {
    const form = new FormData()
    form.append('file', file)
    preview.value = await useApi().post<ImportPreview>('/imports/preview', form)
  }
  catch (e) {
    const err = e as ApiError
    uploadError.value = err.errors.file?.[0] ?? err.message
  }
  finally {
    uploading.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}

function onDrop(e: DragEvent) {
  dragging.value = false
  upload(e.dataTransfer?.files[0])
}

function onStarted(batch: ImportBatch) {
  toast.success('Import started.')
  navigateTo(`/imports/${batch.uuid}`)
}

onMounted(loadRecent)
</script>

<template>
  <div class="space-y-6">
    <div>
      <NuxtLink
        to="/businesses"
        class="text-sm text-slate-500 hover:text-navy-900"
      >← Businesses</NuxtLink>
      <h1 class="mt-2 text-2xl font-semibold tracking-tight">
        Import businesses from CSV
      </h1>
      <p class="mt-1 text-sm text-slate-500">
        Upload a list, match its columns, and the import runs in the background. Duplicates are skipped or flagged for review.
      </p>
    </div>

    <ImportMapper
      v-if="preview"
      :preview="preview"
      @started="onStarted"
      @cancel="preview = null"
    />

    <template v-else>
      <AppCard>
        <div
          class="flex flex-col items-center justify-center rounded-card border-2 border-dashed px-6 py-12 text-center transition-colors"
          :class="dragging ? 'border-brand-600 bg-brand-50' : 'border-line'"
          @dragover.prevent="dragging = true"
          @dragleave.prevent="dragging = false"
          @drop.prevent="onDrop"
        >
          <div
            class="mb-3 grid size-12 place-items-center rounded-full bg-brand-50 text-brand-600"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              class="size-6"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
            ><path d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" /></svg>
          </div>
          <p class="font-medium text-navy-900">
            Drop a CSV file here, or
            <button
              type="button"
              class="text-brand-600 underline hover:text-brand-700"
              :disabled="uploading"
              @click="fileInput?.click()"
            >
              choose a file
            </button>
          </p>
          <p class="mt-1 text-sm text-slate-500">
            .csv up to 10 MB and 50,000 rows. From Excel: File → Save As → "CSV UTF-8".
          </p>
          <input
            ref="fileInput"
            type="file"
            accept=".csv,.txt,.tsv,text/csv"
            class="sr-only"
            aria-label="Choose a CSV file"
            @change="upload(($event.target as HTMLInputElement).files?.[0])"
          >
          <p
            v-if="uploading"
            class="mt-4 text-sm text-slate-500"
          >
            Reading the file…
          </p>
          <AlertBanner
            v-if="uploadError"
            class="mt-4 w-full max-w-md text-left"
            :title="uploadError"
          />
        </div>
        <details class="mt-4 text-sm text-slate-600">
          <summary class="cursor-pointer font-medium text-navy-900">
            What columns can I import?
          </summary>
          <p class="mt-2">
            Business name (required), website, phone, industry, street address, city, state/region, postcode, country
            (name or code — "United Kingdom", "UK" and "GB" all work), latitude/longitude, tags, and one contact per row
            (name, job title, email, phone). Column names don't have to match exactly; you choose the mapping in the next step.
          </p>
        </details>
      </AppCard>

      <AppCard title="Recent imports">
        <SkeletonBlock
          v-if="recentState === 'loading'"
          :lines="3"
        />
        <p
          v-else-if="recentState === 'error'"
          class="text-sm text-danger-600"
        >
          Couldn't load recent imports.
        </p>
        <p
          v-else-if="!recent.length"
          class="text-sm text-slate-500"
        >
          No imports yet.
        </p>
        <ul
          v-else
          class="-my-3 divide-y divide-line"
        >
          <li
            v-for="b in recent"
            :key="b.uuid"
            class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
          >
            <div class="min-w-0">
              <NuxtLink
                :to="`/imports/${b.uuid}`"
                class="font-medium text-navy-900 hover:text-brand-600"
              >
                {{ b.filename }}
              </NuxtLink>
              <p class="text-xs text-slate-500">
                {{ formatDateTime(b.created_at) }}<template v-if="b.user">
                  · {{ b.user.name }}
                </template>
                · {{ b.imported.toLocaleString() }} imported, {{ b.duplicates }} duplicates, {{ b.failed }} not imported
              </p>
            </div>
            <ImportStatusBadge :status="b.status" />
          </li>
        </ul>
      </AppCard>
    </template>
  </div>
</template>
