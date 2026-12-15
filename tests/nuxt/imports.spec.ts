import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import ImportMapper from '~/components/domain/ImportMapper.vue'
import { emptyFilters, useBusinessesStore } from '~/stores/businesses'
import type { ImportPreview } from '~/types/api'

const preview = (suggested: Record<string, number>): ImportPreview => ({
  batch: {
    uuid: 'U1', filename: 'leeds.csv', status: 'uploaded', total_rows: 2, processed_rows: 0, progress_pct: 0, imported: 0,
    duplicates: 0, failed: 0, contacts_added: 0, error: null, has_error_file: false,
    headers: ['Company Name', 'Website', 'Town'], column_map: null, options: null, created_at: null, started_at: null, finished_at: null,
  },
  delimiter: ',',
  sample: [['Bright Smile Dental', 'brightsmile.example', 'Leeds'], ['Leeds Plumbing', '', 'Leeds']],
  suggested_map: suggested,
  fields: [
    { value: 'name', label: 'Business name' }, { value: 'website_url', label: 'Website' },
    { value: 'city', label: 'City' }, { value: 'country_code', label: 'Country' },
  ],
})

describe('ImportMapper', () => {
  it('pre-selects the suggested mapping and previews mapped rows', async () => {
    const w = await mountSuspended(ImportMapper, { props: { preview: preview({ name: 0, website_url: 1, city: 2 }) } })
    const selects = w.findAll('select')
    expect((selects[0]!.element as HTMLSelectElement).value).toBe('name')
    expect((selects[2]!.element as HTMLSelectElement).value).toBe('city')
    expect(w.text()).toContain('Import 2 rows')
    // No country column and no default country yet → can't start.
    const start = w.findAll('button').find(b => b.text().startsWith('Import 2 rows'))!
    expect(start.attributes('disabled')).toBeDefined()
  })

  it('asks for the name column when it is not mapped', async () => {
    const w = await mountSuspended(ImportMapper, { props: { preview: preview({ website_url: 1 }) } })
    expect(w.text()).toContain('Choose which column holds the business name.')
  })
})

describe('export link', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('carries the same filters as the list', () => {
    const url = useBusinessesStore().exportUrl({ ...emptyFilters(), country: 'GB', status: 'new', search: 'dental' })
    expect(url).toContain('/api/v1/exports/businesses.csv?')
    expect(decodeURIComponent(url)).toContain('filter[country]=GB')
    expect(decodeURIComponent(url)).toContain('filter[status]=new')
    expect(url).toContain('search=dental')
    expect(decodeURIComponent(url)).not.toContain('filter[city]')
  })
})
