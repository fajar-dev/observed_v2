<script setup lang="ts">
const { t } = useLocalization()
const route = useRoute()

const { kiosk } = useDashboardKiosk()
</script>

<template>
  <UDashboardGroup
    unit="rem"
    storage="local"
    storage-key="observed"
    data-application-shell
    class="relative inset-auto h-dvh flex-col text-default lg:flex-row"
    :class="kiosk ? 'gap-none bg-default p-none' : 'gap-none bg-default p-none lg:gap-space-sm lg:bg-muted lg:p-space-sm'"
    :data-kiosk="kiosk"
  >
    <ApplicationSidebar v-if="!kiosk" />
    <section
      data-application-frame
      class="relative flex min-h-none min-w-none flex-fill flex-col overflow-hidden bg-default"
      :class="!kiosk ? 'lg:rounded-shell lg:border lg:border-muted lg:shadow-shell' : undefined"
      :aria-label="t('common.application')"
    >
      <ApplicationHeader v-if="!kiosk" />
      <main
        id="application-main"
        :aria-label="t('common.mainContent')"
        tabindex="0"
        class="flex min-h-none min-w-none flex-fill flex-col overflow-y-auto overscroll-y-contain focus-visible:outline-primary"
        :class="!kiosk ? 'scroll-pt-header pt-header' : undefined"
      >
        <div class="min-w-none flex-fill">
          <slot />
        </div>
        <ApplicationFooter v-if="route.meta.contentFooter !== 'page'" />
      </main>
    </section>
    <ApplicationBottomNavigation v-if="!kiosk" />
  </UDashboardGroup>
</template>
