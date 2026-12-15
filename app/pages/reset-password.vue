<script setup lang="ts">
definePageMeta({ layout: 'auth', guestOnly: true })
useHead({ title: 'Choose a new password · Twins Lead Intelligence' })

const route = useRoute()
const toast = useToast()
const token = computed(() => typeof route.query.token === 'string' ? route.query.token : '')
const form = reactive({
  email: typeof route.query.email === 'string' ? route.query.email : '',
  password: '',
  password_confirmation: '',
})
const { busy, errors, message, submit } = useFormState()

async function onSubmit() {
  const res = await submit(() => useApi().post<{ message: string }>('/auth/reset-password', { ...form, token: token.value }))
  if (res) {
    toast.success(res.message)
    await navigateTo('/login', { replace: true })
  }
}
</script>

<template>
  <div>
    <h1 class="text-xl font-semibold tracking-tight">
      Choose a new password
    </h1>

    <AlertBanner
      v-if="!token"
      class="mt-5"
      title="This reset link is incomplete"
    >
      Open the link from the email again, or request a new one.
    </AlertBanner>

    <template v-else>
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
          class="w-full"
          :loading="busy"
        >
          Save new password
        </AppButton>
      </form>
    </template>

    <p class="mt-6 text-center text-sm">
      <NuxtLink
        to="/forgot-password"
        class="font-medium text-brand-600 hover:text-brand-700"
      >
        Request a new link
      </NuxtLink>
    </p>
  </div>
</template>
