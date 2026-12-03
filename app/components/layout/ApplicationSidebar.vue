<script setup lang="ts">
const collapsed = useState('application-sidebar-collapsed', () => true)
const navigation = useAppNavigation()
</script>

<template>
  <UDashboardSidebar
    id="observe-navigation"
    v-model:collapsed="collapsed"
    collapsible
    :toggle="false"
    :default-size="15"
    :collapsed-size="3.5"
    :ui="{ root: 'font-heading group/sidebar min-h-none min-w-sidebar-rail max-w-sidebar bg-default lg:data-[collapsed=false]:min-w-sidebar', header: 'hidden', body: 'px-space-sm py-space-sm lg:overflow-hidden', content: 'max-w-sidebar border-e border-default', footer: 'border-t border-default px-space-sm py-space-sm pb-safe' }"
  >
    <template #default="{ collapsed: isCollapsed }">
      <UNavigationMenu
        :items="navigation"
        orientation="vertical"
        color="neutral"
        :collapsed="isCollapsed"
        tooltip
        :ui="{ list: 'gap-space-sm', link: ['py-space-sm font-medium before:rounded-md aria-[current=page]:text-primary aria-[current=page]:before:bg-primary-soft', isCollapsed && 'mx-auto w-fit justify-center'], linkLeadingIcon: 'text-current size-icon-md' }"
      />
    </template>
    <template #footer="{ collapsed: isCollapsed }">
      <div class="flex w-full justify-center">
        <UDashboardSidebarCollapse
          :label="isCollapsed ? undefined : 'Collapse'"
          :square="isCollapsed"
          :class="isCollapsed ? undefined : 'w-full justify-start'"
          color="neutral"
          variant="ghost"
        />
      </div>
    </template>
  </UDashboardSidebar>
</template>
