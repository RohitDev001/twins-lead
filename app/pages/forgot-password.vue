<script setup lang="ts">
definePageMeta({ layout: 'auth', guestOnly: true })
useHead({ title: 'Forgot password · Twins Lead Intelligence' })

const email = ref('')
const sent = ref<string | null>(null)
const { busy, errors, message, submit } = useFormState()

async function onSubmit() {
  const res = await submit(() => useApi().post<{ message: string }>('/auth/forgot-password', { email: email.value }))
  if (res) sent.value = res.message
}
</script>

<template>
  <div>
    <h1 class="text-xl font-semibold tracking-tight">
      Reset your password
    </h1>
    <p class="mt-1 text-sm text-slate-500">
      Enter your email and we'll send you a link to choose a new password.
    </p>

    <AlertBanner
      v-if="sent"
      class="mt-5"
      tone="success"
      title="Check your inbox"
    >
      {{ sent }} The link is valid for 60 minutes.
    </AlertBanner>
    <AlertBanner
      v-else-if="message"
      class="mt-5"
      :title="message"
    />

    <form
      v-if="!sent"
      class="mt-6 space-y-4"
      novalidate
      @submit.prevent="onSubmit"
    >
      <TextField
        v-model="email"
        label="Email"
        type="email"
        autocomplete="email"
        required
        :error="errors.email"
      />
      <AppButton
        type="submit"
        class="w-full"
        :loading="busy"
      >
        Send reset link
      </AppButton>
    </form>

    <p class="mt-6 text-center text-sm">
      <NuxtLink
        to="/login"
        class="font-medium text-brand-600 hover:text-brand-700"
      >
        Back to sign in
      </NuxtLink>
    </p>
  </div>
</template>
