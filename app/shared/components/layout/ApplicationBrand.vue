<script setup lang="ts">
const { t } = useLocalization()

const props = withDefaults(
  defineProps<{
    compact?: boolean
    size?: 'sm' | 'lg'
  }>(),
  {
    compact: false,
    size: 'sm'
  }
)

const dimensions = computed(() => {
  if (props.compact) {
    return props.size === 'lg' ? 'size-control-md' : 'size-control-sm'
  }

  return props.size === 'lg'
    ? 'h-sidebar-logo-height w-sidebar-logo'
    : 'h-control-sm w-control-sm lg:h-logo-height lg:w-logo'
})
</script>

<template>
  <NuxtLink
    to="/"
    class="flex min-w-none shrink-none items-center gap-space-md rounded-md focus-visible:outline-medium focus-visible:outline-primary"
    :aria-label="t('common.observedOverview')"
  >
    <picture
      class="block shrink-none dark:hidden"
      :class="dimensions"
    >
      <source
        v-if="!props.compact"
        media="(min-width: 64rem)"
        srcset="/logo-full.png"
      >
      <img
        src="/logo.png"
        alt="AMTI"
        class="size-full object-contain object-left"
      >
    </picture>
    <picture
      class="hidden shrink-none dark:block"
      :class="dimensions"
    >
      <source
        v-if="!props.compact"
        media="(min-width: 64rem)"
        srcset="/logo-full-light.png"
      >
      <img
        src="/logo-light.png"
        alt="AMTI"
        class="size-full object-contain object-left"
      >
    </picture>
  </NuxtLink>
</template>
