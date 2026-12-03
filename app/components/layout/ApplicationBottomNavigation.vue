<script setup lang="ts">
const navigation = useAppNavigation()
</script>

<template>
  <nav
    aria-label="Mobile navigation"
    class="mobile-bottom-navigation"
  >
    <NuxtLink
      v-for="item in navigation"
      :key="String(item.to)"
      :to="String(item.to)"
      :aria-current="item.active ? 'page' : undefined"
      class="mobile-navigation-link"
      :class="item.active ? 'text-primary bg-primary-soft' : 'text-muted'"
    >
      <UIcon
        :name="item.icon"
        class="size-icon-md"
      />
      <span>{{ item.label === 'Configuration' ? 'Settings' : item.label }}</span>
    </NuxtLink>
  </nav>
</template>
