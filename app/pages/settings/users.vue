<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useUsersStore, type UserFilters } from '~/stores/users'
import type { ApiError, User } from '~/types/api'

definePageMeta({ permission: 'users.manage' })
useHead({ title: 'Team members · Twins Lead Intelligence' })

const auth = useAuthStore()
const store = useUsersStore()
const toast = useToast()
const route = useRoute()
const router = useRouter()

// Filters live in the URL so a filtered view can be shared or reloaded.
const filters = reactive<UserFilters>({
  search: typeof route.query.search === 'string' ? route.query.search : '',
  role: typeof route.query.role === 'string' ? route.query.role : '',
  status: typeof route.query.status === 'string' ? route.query.status : '',
  page: Number(route.query.page) || 1,
})

const formOpen = ref(false)
const editing = ref<User | null>(null)
const deleting = ref<User | null>(null)
const deleteOpen = ref(false)
const deleteBusy = ref(false)
const rowBusy = ref<number | null>(null)

const roleFilterOptions = computed(() => [{ value: '', label: 'All roles' }, ...store.roles.map(r => ({ value: r.name, label: r.name }))])
const statusOptions = [{ value: '', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Disabled' }]
const hasFilters = computed(() => Boolean(filters.search || filters.role || filters.status))

function load() {
  router.replace({ query: {
    search: filters.search || undefined,
    role: filters.role || undefined,
    status: filters.status || undefined,
    page: filters.page > 1 ? String(filters.page) : undefined,
  } })
  return store.fetch(filters)
}

let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(() => filters.search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    filters.page = 1
    load()
  }, 300)
})
watch(() => [filters.role, filters.status], () => {
  filters.page = 1
  load()
})

function goToPage(page: number) {
  filters.page = page
  load()
}

function clearFilters() {
  filters.search = ''
  filters.role = ''
  filters.status = ''
}

function openCreate() {
  editing.value = null
  formOpen.value = true
}

function openEdit(user: User) {
  editing.value = user
  formOpen.value = true
}

function onSaved(user: User, created: boolean) {
  toast.success(created ? `${user.name} has been added.` : `${user.name} has been updated.`)
  load()
  store.fetchRoles().catch(() => {})
}

/** UI hint only — the API makes the real decision and explains a refusal. */
function canManage(user: User): boolean {
  if (user.id === auth.user?.id) return false
  return user.role !== 'Super Admin' || auth.user?.role === 'Super Admin'
}

async function toggleActive(user: User) {
  rowBusy.value = user.id
  try {
    await store.setActive(user, !user.is_active)
    toast.success(user.is_active ? `${user.name} has been disabled and signed out.` : `${user.name} can sign in again.`)
    await load()
  }
  catch (e) {
    const err = e as ApiError
    toast.error(Object.values(err.errors)[0]?.[0] ?? err.message)
  }
  finally {
    rowBusy.value = null
  }
}

function askDelete(user: User) {
  deleting.value = user
  deleteOpen.value = true
}

async function confirmDelete() {
  if (!deleting.value) return
  deleteBusy.value = true
  try {
    await store.remove(deleting.value)
    toast.success(`${deleting.value.name} has been deleted.`)
    deleteOpen.value = false
    if (store.items.length === 1 && filters.page > 1) filters.page--
    await load()
    store.fetchRoles().catch(() => {})
  }
  catch (e) {
    const err = e as ApiError
    toast.error(Object.values(err.errors)[0]?.[0] ?? err.message)
  }
  finally {
    deleteBusy.value = false
  }
}

const roleTone = (role: string | null) => role === 'Super Admin' || role === 'Admin' ? 'info' : 'neutral'

onMounted(() => {
  load()
  store.fetchRoles().catch(e => toast.error((e as ApiError).message))
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">
          Team members
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Who can sign in, and what each person is allowed to do.
        </p>
      </div>
      <AppButton @click="openCreate">
        Add team member
      </AppButton>
    </div>

    <AppCard>
      <div class="mb-4 grid gap-3 sm:grid-cols-[1fr_12rem_12rem]">
        <TextField
          v-model="filters.search"
          label="Search"
          type="search"
          placeholder="Name or email"
          class="[&_label]:sr-only"
        />
        <SelectField
          v-model="filters.role"
          label="Role"
          hide-label
          :options="roleFilterOptions"
        />
        <SelectField
          v-model="filters.status"
          label="Status"
          hide-label
          :options="statusOptions"
        />
      </div>

      <SkeletonBlock
        v-if="store.state === 'loading' && !store.items.length"
        :lines="5"
      />

      <AlertBanner
        v-else-if="store.state === 'error'"
        title="Couldn't load team members"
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
        :title="hasFilters ? 'No one matches these filters' : 'No team members yet'"
        :description="hasFilters ? 'Try a different search or clear the filters.' : 'Add your sales team so they can sign in.'"
      >
        <AppButton
          v-if="hasFilters"
          variant="secondary"
          @click="clearFilters"
        >
          Clear filters
        </AppButton>
        <AppButton
          v-else
          @click="openCreate"
        >
          Add team member
        </AppButton>
      </EmptyState>

      <div
        v-else
        class="-mx-5 overflow-x-auto"
        :class="{ 'opacity-60': store.state === 'loading' }"
      >
        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-y border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th class="px-5 py-2.5">
                Member
              </th>
              <th class="px-5 py-2.5">
                Role
              </th>
              <th class="px-5 py-2.5">
                Status
              </th>
              <th class="hidden px-5 py-2.5 md:table-cell">
                Last sign-in
              </th>
              <th class="px-5 py-2.5 text-right">
                <span class="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr
              v-for="u in store.items"
              :key="u.id"
              class="hover:bg-canvas"
            >
              <td class="px-5 py-3">
                <div class="flex items-center gap-3">
                  <span class="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{{ initials(u.name) }}</span>
                  <div class="min-w-0">
                    <p class="truncate font-medium text-navy-900">
                      {{ u.name }}
                      <span
                        v-if="u.id === auth.user?.id"
                        class="ml-1 text-xs font-normal text-slate-400"
                      >(you)</span>
                    </p>
                    <p class="truncate text-slate-500">
                      {{ u.email }}
                    </p>
                  </div>
                </div>
              </td>
              <td class="px-5 py-3">
                <StatusBadge
                  :tone="roleTone(u.role)"
                  :label="u.role ?? 'No role'"
                />
              </td>
              <td class="px-5 py-3">
                <StatusBadge
                  :tone="u.is_active ? 'success' : 'danger'"
                  :label="u.is_active ? 'Active' : 'Disabled'"
                />
              </td>
              <td class="hidden whitespace-nowrap px-5 py-3 text-slate-500 md:table-cell">
                {{ u.last_login_at ? formatDateTime(u.last_login_at) : 'Never' }}
              </td>
              <td class="whitespace-nowrap px-5 py-3 text-right">
                <div class="inline-flex gap-1">
                  <AppButton
                    size="sm"
                    variant="ghost"
                    :disabled="u.role === 'Super Admin' && auth.user?.role !== 'Super Admin'"
                    @click="openEdit(u)"
                  >
                    Edit
                  </AppButton>
                  <AppButton
                    v-if="canManage(u)"
                    size="sm"
                    variant="ghost"
                    :loading="rowBusy === u.id"
                    @click="toggleActive(u)"
                  >
                    {{ u.is_active ? 'Disable' : 'Enable' }}
                  </AppButton>
                  <AppButton
                    v-if="canManage(u)"
                    size="sm"
                    variant="ghost"
                    class="text-danger-600 hover:bg-danger-50"
                    @click="askDelete(u)"
                  >
                    Delete
                  </AppButton>
                </div>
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
    </AppCard>

    <AppCard
      title="Roles"
      description="What each role can do. Access is enforced by the server on every request."
    >
      <SkeletonBlock
        v-if="!store.roles.length"
        :lines="4"
      />
      <ul
        v-else
        class="divide-y divide-line"
      >
        <li
          v-for="r in store.roles"
          :key="r.name"
          class="py-3 first:pt-0 last:pb-0"
        >
          <details class="group">
            <summary class="flex cursor-pointer list-none items-center justify-between gap-4">
              <span>
                <span class="font-medium text-navy-900">{{ r.name }}</span>
                <span class="ml-2 text-sm text-slate-500">{{ r.description }}</span>
              </span>
              <span class="shrink-0 text-xs text-slate-500">
                {{ r.users_count }} {{ r.users_count === 1 ? 'member' : 'members' }} · {{ r.permissions.length }} permissions
                <span class="ml-1 inline-block transition-transform group-open:rotate-90">›</span>
              </span>
            </summary>
            <ul class="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
              <li
                v-for="p in store.permissions"
                :key="p.name"
                class="flex items-center gap-2"
                :class="r.permissions.includes(p.name) ? 'text-navy-900' : 'text-slate-400 line-through'"
              >
                <span
                  class="size-1.5 rounded-full"
                  :class="r.permissions.includes(p.name) ? 'bg-success-600' : 'bg-slate-300'"
                  aria-hidden="true"
                />
                {{ p.label }}
              </li>
            </ul>
          </details>
        </li>
      </ul>
    </AppCard>

    <UserFormModal
      v-model:open="formOpen"
      :user="editing"
      :roles="store.roles"
      @saved="onSaved"
    />

    <AppModal
      v-model:open="deleteOpen"
      title="Delete team member?"
      size="sm"
    >
      <p class="text-sm text-slate-600">
        <strong class="text-navy-900">{{ deleting?.name }}</strong> ({{ deleting?.email }}) will be signed out and removed.
        This can't be undone. To keep their history, disable the account instead.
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
  </div>
</template>
