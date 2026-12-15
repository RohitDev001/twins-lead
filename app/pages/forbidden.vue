<script setup lang="ts">
useHead({ title: 'No access · Twins Lead Intelligence' })
</script>

<template>
  <AppCard>
    <EmptyState
      title="You don't have access to this page"
      description="Your role doesn't include this module. Ask an administrator if you need access."
    >
      <NuxtLink to="/">
        <AppButton variant="secondary">
          Go to start page
        </AppButton>
      </NuxtLink>
    </EmptyState>
  </AppCard>
</template>
