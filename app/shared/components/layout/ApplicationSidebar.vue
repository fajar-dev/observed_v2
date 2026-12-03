<script setup lang="ts">
const collapsed = useState('application-sidebar-collapsed', () => false)
const navigation = useAppNavigation()
const colorMode = useColorMode()
const appearanceLabel = computed(() => (colorMode.value === 'dark' ? 'Dark mode' : 'Light mode'))
</script>

<template>
  <UDashboardSidebar
    id="observe-navigation"
    v-model:collapsed="collapsed"
    data-application-sidebar
    collapsible
    :toggle="false"
    :default-size="15"
    :collapsed-size="3.5"
    :ui="{ root: 'overflow-hidden transition-[width,min-width] duration-(--duration-sidebar) ease-sidebar motion-reduce:transition-none data-[dragging=true]:transition-none group/sidebar h-full min-h-none min-w-sidebar-rail max-w-sidebar border-none bg-transparent lg:data-[collapsed=false]:min-w-sidebar', header: 'transition-[padding-inline] duration-(--duration-sidebar) ease-sidebar motion-reduce:transition-none h-sidebar-brand shrink-none px-space-lg py-space-md lg:group-data-[collapsed=true]/sidebar:px-space-sm', body: 'transition-[padding-inline] duration-(--duration-sidebar) ease-sidebar motion-reduce:transition-none gap-space-lg px-space-md pt-space-md pb-space-md lg:group-data-[collapsed=true]/sidebar:px-space-sm', footer: 'transition-[padding-inline] duration-(--duration-sidebar) ease-sidebar motion-reduce:transition-none flex-col items-stretch gap-space-md px-space-md pt-space-lg pb-space-md lg:group-data-[collapsed=true]/sidebar:px-space-sm', content: 'max-w-sidebar' }"
  >
    <template #header="{ collapsed: isCollapsed }">
      <ApplicationBrand
        size="lg"
        :compact="isCollapsed"
        :class="isCollapsed ? 'w-sidebar-item shrink-none justify-center' : 'w-full'"
      />
    </template>
    <template #default="{ collapsed: isCollapsed }">
      <UNavigationMenu
        :items="navigation"
        orientation="vertical"
        color="neutral"
        :collapsed="isCollapsed"
        :class="isCollapsed ? 'w-sidebar-item' : undefined"
        tooltip
        :ui="{ list: 'gap-space-xs', link: ['gap-space-sm py-space-sm font-medium text-default before:rounded-navigation aria-[current=page]:text-inverted aria-[current=page]:before:bg-primary', isCollapsed && 'mx-auto w-fit justify-center'], linkLeadingIcon: ['text-current', isCollapsed ? 'size-icon-md' : 'size-icon-sm'] }"
      />
    </template>
    <template #footer="{ collapsed: isCollapsed }">
      <div
        class="flex flex-col gap-space-xs"
        :class="isCollapsed ? 'w-sidebar-item' : undefined"
      >
        <UTooltip
          :text="appearanceLabel"
          :disabled="!isCollapsed"
        >
          <UColorModeButton
            :label="isCollapsed ? undefined : appearanceLabel"
            :size="isCollapsed ? 'md' : 'sm'"
            color="neutral"
            variant="ghost"
            aria-label="Change appearance"
            :square="isCollapsed"
            :class="isCollapsed ? 'mx-auto' : 'w-full justify-start font-medium'"
          />
        </UTooltip>
        <UTooltip
          text="Documentation"
          :disabled="!isCollapsed"
        >
          <UButton
            to="/docs"
            external
            target="_blank"
            rel="noopener noreferrer"
            icon="i-lucide-book-open"
            aria-label="Documentation"
            :label="isCollapsed ? undefined : 'Documentation'"
            :size="isCollapsed ? 'md' : 'sm'"
            color="neutral"
            variant="ghost"
            :square="isCollapsed"
            :class="isCollapsed ? 'mx-auto' : 'w-full justify-start font-medium'"
          />
        </UTooltip>
      </div>
      <AccountMenu :collapsed="isCollapsed" />
    </template>
  </UDashboardSidebar>
</template>
