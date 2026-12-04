<script setup lang="ts">
const items = useAppBreadcrumb()
const navigation = useAppNavigation()
const { data: dashboards } = useDashboards()
const groups = computed(() => [
  {
    id: 'pages',
    label: 'Monitoring',
    items: navigation.value.map(item => ({
      label: item.label,
      to: item.to,
      icon: item.icon
    }))
  },
  {
    id: 'dashboards',
    label: 'Dashboards',
    items: dashboards.value.map(item => ({
      label: item.name,
      to: '/dashboards/' + item.id,
      icon: 'i-lucide-layout-dashboard'
    }))
  }
])
</script>

<template>
  <UDashboardNavbar
    as="header"
    data-application-header
    :toggle="false"
    :ui="{ root: 'absolute inset-x-none top-none z-sticky h-header min-h-header shrink-none border-b border-muted bg-default/50 px-space-md backdrop-blur-2xl sm:px-space-lg', left: 'min-w-none flex-fill gap-space-sm', right: 'gap-space-xs sm:gap-space-sm' }"
  >
    <template #left>
      <UDashboardSidebarCollapse
        size="sm"
        color="neutral"
        variant="ghost"
        class="hidden lg:inline-flex"
        square
      />
      <ApplicationBrand
        compact
        class="lg:hidden"
      />
      <USeparator
        orientation="vertical"
        class="hidden h-icon-md shrink-none lg:flex"
      />
      <UBreadcrumb
        :items="items"
        class="min-w-none overflow-hidden"
        :ui="{ list: 'min-w-none flex-nowrap', item: 'min-w-none shrink', link: 'min-w-none', linkLabel: 'truncate' }"
      />
    </template>
    <template #right>
      <UDashboardSearchButton
        label="Search"
        aria-label="Search"
        size="sm"
        color="neutral"
        variant="soft"
        class="hidden w-field lg:flex"
        :ui="{ base: 'justify-start', trailing: 'ms-auto' }"
      />
      <UDashboardSearchButton
        label="Search"
        collapsed
        tooltip
        size="sm"
        variant="ghost"
        class="lg:hidden"
      />
      <UTooltip text="Documentation">
        <UButton
          to="/docs"
          external
          target="_blank"
          rel="noopener noreferrer"
          icon="i-lucide-book-open"
          aria-label="Documentation"
          size="sm"
          color="neutral"
          variant="ghost"
          square
          class="lg:hidden"
        />
      </UTooltip>
      <UColorModeButton
        size="sm"
        color="neutral"
        variant="ghost"
        aria-label="Change appearance"
        class="lg:hidden"
      />
      <AlertNotificationMenu />
      <div class="flex lg:hidden">
        <AccountMenu
          collapsed
          variant="ghost"
          side="bottom"
        />
      </div>
    </template>
  </UDashboardNavbar>
  <UDashboardSearch
    :groups="groups"
    :color-mode="false"
    title="Search Observed"
    placeholder="Search"
  />
</template>
