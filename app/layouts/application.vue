<script setup lang="ts">
const { kiosk } = useDashboardKiosk()
</script>

<template>
  <UDashboardGroup
    unit="rem"
    storage="local"
    storage-key="observed"
    class="relative inset-auto h-dvh flex-col bg-default text-default"
  >
    <ApplicationHeader v-if="!kiosk" />
    <div class="flex min-h-none flex-fill overflow-hidden">
      <ApplicationSidebar
        v-if="!kiosk"
        class="hidden lg:flex"
      />
      <UDashboardPanel
        id="observe-content"
        class="min-h-none min-w-none flex-fill overflow-hidden"
      >
        <main
          id="application-main"
          aria-label="Main content"
          tabindex="0"
          class="min-h-none min-w-none flex-fill overflow-y-auto overscroll-y-contain focus-visible:outline-primary"
        >
          <slot />
        </main>
      </UDashboardPanel>
    </div>
    <ApplicationBottomNavigation v-if="!kiosk" />
  </UDashboardGroup>
</template>
