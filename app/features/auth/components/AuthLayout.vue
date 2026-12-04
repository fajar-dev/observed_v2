<script setup lang="ts">
defineProps<{ company?: string }>()
</script>

<template>
  <main class="auth-layout">
    <section
      class="auth-entry"
      aria-labelledby="auth-title"
    >
      <header class="auth-brand">
        <ApplicationBrand
          size="xl"
          full
        />
      </header>
      <div class="auth-form-container">
        <slot />
      </div>
    </section>
    <AuthBanner :company="company" />
  </main>
</template>
