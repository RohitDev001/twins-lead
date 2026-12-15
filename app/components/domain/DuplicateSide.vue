<script setup lang="ts">
import type { BusinessSummary } from '~/types/api'

const props = defineProps<{ business: BusinessSummary, other: BusinessSummary | null, label: string }>()

/** Highlights values both records share, so the reviewer sees why they matched. */
function same(field: keyof BusinessSummary): boolean {
  const a = props.business[field]
  const b = props.other?.[field]
  return a !== null && a !== undefined && a !== '' && String(a).toLowerCase() === String(b ?? '').toLowerCase()
}

const rows = computed(() => [
  { key: 'primary_domain' as const, label: 'Website', value: props.business.primary_domain },
  { key: 'phone_e164' as const, label: 'Phone', value: props.business.phone },
  { key: 'address' as const, label: 'Address', value: props.business.address },
  { key: 'city' as const, label: 'City', value: [props.business.city, props.business.country_code].filter(Boolean).join(', ') || null },
  { key: 'industry' as const, label: 'Industry', value: props.business.industry },
  { key: 'owner' as const, label: 'Owner', value: props.business.owner },
  { key: 'source' as const, label: 'Source', value: props.business.source },
])
</script>

<template>
  <div class="min-w-0 rounded-card border border-line bg-canvas p-4">
    <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">
      {{ props.label }}
    </p>
    <NuxtLink
      v-if="!props.business.deleted"
      :to="`/businesses/${props.business.uuid}`"
      class="mt-1 block truncate text-base font-semibold text-navy-900 hover:text-brand-600"
    >
      {{ props.business.name }}
    </NuxtLink>
    <p
      v-else
      class="mt-1 truncate text-base font-semibold text-slate-500 line-through"
    >
      {{ props.business.name }}
    </p>
    <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
      <BusinessStatusBadge :status="props.business.status" />
      <span v-if="props.business.contacts_count !== null">{{ props.business.contacts_count }} {{ props.business.contacts_count === 1 ? 'contact' : 'contacts' }}</span>
      <span>· added {{ formatDateTime(props.business.created_at).split(',')[0] }}</span>
    </div>
    <dl class="mt-3 space-y-1.5 text-sm">
      <div
        v-for="row in rows"
        :key="row.key"
        class="flex gap-3"
      >
        <dt class="w-20 shrink-0 text-xs leading-5 text-slate-500">
          {{ row.label }}
        </dt>
        <dd
          class="min-w-0 break-words"
          :class="same(row.key) ? 'font-medium text-warning-600' : 'text-navy-900'"
        >
          {{ row.value || '—' }}
          <span
            v-if="same(row.key)"
            class="sr-only"
          >(same as the other record)</span>
        </dd>
      </div>
    </dl>
    <slot />
  </div>
</template>
