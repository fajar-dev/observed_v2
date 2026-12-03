<script setup lang="ts">
const { canCreateDashboard: canWrite } = useAccessPermissions()
const props = defineProps<{
  importAction?: () => void
  disabled?: boolean
}>()
const items = [
  {
    label: 'Create new',
    icon: 'i-lucide-plus',
    to: '/dashboards/new'
  },
  {
    label: 'Import JSON',
    icon: 'i-lucide-upload',
    onSelect: () => {
      if (props.importAction) {
        props.importAction()
      } else {
        void navigateTo('/dashboards?import=1')
      }
    }
  }
]
</script>

<template>
  <UDropdownMenu
    v-if="canWrite"
    :items="items"
  >
    <UButton
      size="sm"
      label="New dashboard"
      :disabled="disabled"
      icon="i-lucide-plus"
      trailing-icon="i-lucide-chevron-down"
    />
  </UDropdownMenu>
</template>
