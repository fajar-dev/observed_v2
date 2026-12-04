<script setup lang="ts">
const { t } = useLocalization()

const { canWrite } = useAuthentication()
const props = defineProps<{
  importAction?: () => void
  disabled?: boolean
}>()
const items = [
  {
    get label() {
      return t('dashboards.createNew')
    },
    icon: 'i-lucide-plus',
    to: '/dashboards/new'
  },
  {
    get label() {
      return t('dashboards.importJson')
    },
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
      :label="t('dashboards.newDashboard')"
      :disabled="disabled"
      icon="i-lucide-plus"
      trailing-icon="i-lucide-chevron-down"
    />
  </UDropdownMenu>
</template>
