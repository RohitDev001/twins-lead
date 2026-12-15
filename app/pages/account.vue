<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

useHead({ title: 'My account · Twins Lead Intelligence' })

const auth = useAuthStore()
const toast = useToast()
const form = reactive({ current_password: '', password: '', password_confirmation: '' })
const { busy, errors, message, submit } = useFormState()

async function onSubmit() {
  const res = await submit(() => useApi().put<{ message: string }>('/auth/password', { ...form }))
  if (res) {
    toast.success(res.message)
    form.current_password = ''
    form.password = ''
    form.password_confirmation = ''
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">
        My account
      </h1>
      <p class="mt-1 text-sm text-slate-500">
        Your profile and sign-in details.
      </p>
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <AppCard
        v-if="auth.user"
        title="Profile"
        description="Ask an administrator to change your name, email or role."
      >
        <dl class="divide-y divide-line text-sm">
          <div class="flex justify-between gap-4 py-2.5">
            <dt class="text-slate-500">
              Name
            </dt>
            <dd class="font-medium text-navy-900">
              {{ auth.user.name }}
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5">
            <dt class="text-slate-500">
              Email
            </dt>
            <dd class="font-medium text-navy-900">
              {{ auth.user.email }}
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5">
            <dt class="text-slate-500">
              Role
            </dt>
            <dd>
              <StatusBadge
                tone="info"
                :label="auth.user.role ?? 'No role'"
              />
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5">
            <dt class="text-slate-500">
              Last sign-in
            </dt>
            <dd class="text-navy-900">
              {{ formatDateTime(auth.user.last_login_at) }}
            </dd>
          </div>
        </dl>
      </AppCard>

      <AppCard
        title="Change password"
        description="You'll stay signed in here; other devices are signed out."
      >
        <AlertBanner
          v-if="message"
          class="mb-4"
          :title="message"
        />
        <form
          class="space-y-4"
          novalidate
          @submit.prevent="onSubmit"
        >
          <TextField
            v-model="form.current_password"
            label="Current password"
            type="password"
            autocomplete="current-password"
            required
            :error="errors.current_password"
          />
          <TextField
            v-model="form.password"
            label="New password"
            type="password"
            autocomplete="new-password"
            required
            hint="At least 10 characters, with upper and lower case letters and a number."
            :error="errors.password"
          />
          <TextField
            v-model="form.password_confirmation"
            label="Confirm new password"
            type="password"
            autocomplete="new-password"
            required
          />
          <AppButton
            type="submit"
            :loading="busy"
          >
            Update password
          </AppButton>
        </form>
      </AppCard>
    </div>
  </div>
</template>
