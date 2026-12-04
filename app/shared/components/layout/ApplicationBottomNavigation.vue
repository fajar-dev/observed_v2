<script setup lang="ts">
const { t } = useLocalization()

const navigation = useAppNavigation()
</script>

<template>
  <nav
    :aria-label="t('common.mobileNavigation')"
    class="flex shrink-none border-t border-default bg-default px-space-sm pt-space-xs pb-safe lg:hidden"
  >
    <NuxtLink
      v-for="item in navigation"
      :key="String(item.to)"
      :to="String(item.to)"
      :aria-current="item.active ? 'page' : undefined"
      class="flex min-w-none flex-fill flex-col items-center justify-center gap-space-xs rounded-md px-space-xxs py-space-sm text-navigation font-medium leading-tight"
      :class="item.active ? 'text-inverted bg-primary' : 'text-muted'"
    >
      <UIcon
        :name="item.icon"
        class="size-icon-md"
      />
      <span
        class="block w-full truncate text-center"
        :title="item.to === '/configuration' ? t('common.settings') : item.label"
      >{{ item.to === '/configuration' ? t('common.settings') : item.label }}</span>
    </NuxtLink>
  </nav>
</template>
