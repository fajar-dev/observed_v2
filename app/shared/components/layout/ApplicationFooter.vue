<script setup lang="ts">
const { t } = useLocalization()
const { configuration } = useAuthentication()
const { data } = useAsyncData('auth-config', configuration, { server: false })
</script>

<template>
  <footer
    data-application-footer
    class="flex bg-transparent min-w-none shrink-none items-end justify-between gap-space-lg px-space-lg pb-space-lg pt-space-md text-xs text-muted lg:px-space-xl"
  >
    <p class="min-w-none break-words">
      {{ data?.company }}
    </p>
    <p class="shrink-none font-semibold text-toned">
      {{ t('common.poweredBy') }}
      <ULink
        to="https://amti.co.id"
        external
        target="_blank"
        rel="noopener noreferrer"
        class="text-primary hover:text-primary/80 hover:underline focus-visible:outline-primary"
      >AMTI</ULink>
    </p>
  </footer>
</template>
