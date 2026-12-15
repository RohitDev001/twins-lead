<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

definePageMeta({ layout: 'auth', guestOnly: true })
useHead({ title: 'Sign in · Twins Lead Intelligence' })

const auth = useAuthStore()
const route = useRoute()
const form = reactive({ email: '', password: '', remember: true })
const { busy, errors, message, submit } = useFormState()

/** Only follow internal paths after sign-in (never an external URL from the query string). */
function safeRedirect(): string {
  const target = route.query.redirect
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : '/'
}

async function onSubmit() {
  const user = await submit(() => auth.login({ ...form }))
  if (user) await navigateTo(safeRedirect(), { replace: true })
}
</script>

<template>
  <div>
    <h1 class="text-xl font-semibold tracking-tight">
      Sign in
    </h1>
    <p class="mt-1 text-sm text-slate-500">
      Use the account your administrator created for you.
    </p>

    <AlertBanner
      v-if="message"
      class="mt-5"
      :title="message"
    />

    <form
      class="mt-6 space-y-4"
      novalidate
      @submit.prevent="onSubmit"
    >
      <TextField
        v-model="form.email"
        label="Email"
        type="email"
        autocomplete="username"
        required
        :error="errors.email"
      />
      <TextField
        v-model="form.password"
        label="Password"
        type="password"
        autocomplete="current-password"
        required
        :error="errors.password"
      />
      <div class="flex items-center justify-between">
        <label class="flex items-center gap-2 text-sm text-slate-600">
          <input
            v-model="form.remember"
            type="checkbox"
            class="size-4 rounded border-line text-brand-600 focus:ring-brand-600"
          >
          Keep me signed in
        </label>
        <NuxtLink
          to="/forgot-password"
          class="text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          Forgot password?
        </NuxtLink>
      </div>
      <AppButton
        type="submit"
        class="w-full"
        :loading="busy"
      >
        Sign in
      </AppButton>
    </form>
  </div>
</template>
