<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useUsersStore, type UserForm } from '~/stores/users'
import type { Role, User } from '~/types/api'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ user: User | null, roles: Role[] }>()
const emit = defineEmits<{ saved: [user: User, created: boolean] }>()

const auth = useAuthStore()
const users = useUsersStore()
const { busy, errors, message, submit, reset } = useFormState()

const blank = (): UserForm => ({ name: '', email: '', role: 'Sales Executive', is_active: true, password: '', password_confirmation: '' })
const form = reactive<UserForm>(blank())

const isEdit = computed(() => props.user !== null)
const isSelf = computed(() => props.user?.id === auth.user?.id)
const actorIsSuper = computed(() => auth.user?.role === 'Super Admin')

const roleOptions = computed(() => props.roles
  .filter(r => r.name !== 'Super Admin' || actorIsSuper.value || props.user?.role === 'Super Admin')
  .map(r => ({ value: r.name, label: r.name })))

const roleHint = computed(() => {
  if (isSelf.value) return 'You cannot change your own role.'
  return props.roles.find(r => r.name === form.role)?.description ?? undefined
})

watch(open, (value) => {
  if (!value) return
  reset()
  Object.assign(form, blank(), props.user
    ? { name: props.user.name, email: props.user.email, role: props.user.role ?? 'Viewer', is_active: props.user.is_active }
    : {})
})

async function onSubmit() {
  const saved = await submit(() => isEdit.value ? users.update(props.user!, form) : users.create(form))
  if (saved) {
    emit('saved', saved, !isEdit.value)
    open.value = false
  }
}
</script>

<template>
  <AppModal
    v-model:open="open"
    :title="isEdit ? 'Edit team member' : 'Add team member'"
    :description="isEdit ? props.user?.email : 'They can sign in straight away with the password you set.'"
  >
    <form
      id="user-form"
      class="space-y-4"
      novalidate
      @submit.prevent="onSubmit"
    >
      <AlertBanner
        v-if="message || errors.user"
        :title="message ?? errors.user?.[0] ?? ''"
      />
      <TextField
        v-model="form.name"
        label="Full name"
        autocomplete="off"
        required
        :error="errors.name"
      />
      <TextField
        v-model="form.email"
        label="Email"
        type="email"
        autocomplete="off"
        required
        :error="errors.email"
      />
      <SelectField
        v-model="form.role"
        label="Role"
        :options="roleOptions"
        :disabled="isSelf"
        :hint="roleHint"
        :error="errors.role"
      />
      <TextField
        v-model="form.password"
        :label="isEdit ? 'New password (optional)' : 'Password'"
        type="password"
        autocomplete="new-password"
        :required="!isEdit"
        :hint="isEdit ? 'Leave empty to keep the current password. Setting one signs them out everywhere.' : 'At least 10 characters, with upper and lower case letters and a number.'"
        :error="errors.password"
      />
      <TextField
        v-if="!isEdit || form.password"
        v-model="form.password_confirmation"
        label="Confirm password"
        type="password"
        autocomplete="new-password"
        :required="!isEdit"
      />
      <label
        class="flex items-start gap-3 rounded-control border border-line p-3"
        :class="{ 'opacity-60': isSelf }"
      >
        <input
          v-model="form.is_active"
          type="checkbox"
          :disabled="isSelf"
          class="mt-0.5 size-4 rounded border-line text-brand-600 focus:ring-brand-600"
        >
        <span class="text-sm">
          <span class="block font-medium text-navy-900">Account active</span>
          <span class="block text-slate-500">Disabled accounts can't sign in and are signed out immediately.</span>
        </span>
      </label>
      <p
        v-if="errors.is_active"
        class="text-sm text-danger-600"
      >
        {{ errors.is_active[0] }}
      </p>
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
        form="user-form"
        :loading="busy"
      >
        {{ isEdit ? 'Save changes' : 'Add member' }}
      </AppButton>
    </template>
  </AppModal>
</template>
