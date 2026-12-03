<script setup lang="ts">
const route = useRoute()
const query = useDocumentationSearch()
watch(
  () => route.path,
  () => {
    query.value = ''
  }
)
</script>

<template>
  <div class="documentation-shell min-h-dvh bg-default text-default">
    <DocumentationHeader />
    <UContainer>
      <UPage :ui="{ root: 'lg:gap-space-xxl', center: 'min-w-none' }">
        <template #left>
          <UPageAside :ui="{ root: 'py-space-xl' }">
            <DocumentationNavigation />
          </UPageAside>
        </template>
        <slot />
      </UPage>
    </UContainer>
  </div>
</template>
