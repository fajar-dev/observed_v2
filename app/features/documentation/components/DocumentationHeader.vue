<script setup lang="ts">
const { t } = useLocalization()

const props = withDefaults(defineProps<{ api?: boolean }>(), { api: false })
const open = ref(false)
</script>

<template>
  <UHeader
    v-model:open="open"
    :title="props.api ? t('documentation.observedSwagger') : t('documentation.observedDocumentation')"
    :to="props.api ? '/swagger' : '/docs'"
    mode="slideover"
    toggle-side="left"
    :toggle="false"
    :menu="{ side: 'left', title: t('documentation.documentation'), description: t('documentation.browseObservedGuidesAndReferences') }"
    :ui="{ root: 'bg-default', container: 'gap-space-lg', left: 'gap-space-md', center: 'min-w-none', right: 'gap-space-sm' }"
  >
    <template #left>
      <NuxtLink
        :to="props.api ? '/swagger' : '/docs'"
        :aria-label="props.api ? t('documentation.observedSwagger') : t('documentation.observedDocumentation')"
        class="flex items-center gap-space-md rounded-md focus-visible:outline-primary"
      >
        <img
          src="/logo-full.png"
          alt="AMTI"
          class="h-logo-height w-logo object-contain dark:hidden"
        >
        <img
          src="/logo-full-light.png"
          alt="AMTI"
          class="hidden h-logo-height w-logo object-contain dark:block"
        >
        <span
          class="hidden font-heading text-heading font-semibold text-highlighted sm:inline"
        >{{ props.api ? t('documentation.swagger') : t('documentation.docs') }}</span>
      </NuxtLink>
    </template>
    <template #toggle="{ toggle }">
      <UButton
        icon="i-lucide-menu"
        color="neutral"
        variant="ghost"
        :aria-label="t('documentation.openDocumentationNavigation')"
        class="lg:hidden"
        @click="toggle"
      />
    </template>
    <template #right>
      <UButton
        :to="props.api ? '/docs' : '/swagger'"
        :icon="props.api ? 'i-lucide-book-open' : 'i-lucide-braces'"
        :aria-label="props.api ? t('documentation.docs') : t('documentation.swagger')"
        color="neutral"
        variant="ghost"
        size="sm"
      >
        <span
          class="hidden sm:inline"
        >{{ props.api ? t('documentation.docs') : t('documentation.swagger') }}</span>
      </UButton>
      <AppearanceMenu />
      <LanguageMenu />
      <UButton
        to="/"
        :label="t('documentation.openObserved')"
        trailing-icon="i-lucide-arrow-up-right"
        color="neutral"
        variant="soft"
        size="sm"
        class="hidden sm:inline-flex"
      />
      <UButton
        to="/"
        icon="i-lucide-arrow-up-right"
        :aria-label="t('documentation.openObserved')"
        color="neutral"
        variant="ghost"
        size="sm"
        class="sm:hidden"
      />
    </template>
    <template #content>
      <div class="flex h-full flex-col gap-space-lg p-space-lg">
        <div class="flex items-center justify-between">
          <span
            class="font-heading text-heading font-semibold"
          >{{ t('documentation.documentation') }}</span>
          <UButton
            icon="i-lucide-x"
            :aria-label="t('documentation.closeDocumentationNavigation')"
            color="neutral"
            variant="ghost"
            @click="open = false"
          />
        </div>
        <div class="min-h-none flex-fill overflow-y-auto">
          <DocumentationNavigation @navigate="open = false" />
        </div>
      </div>
    </template>
  </UHeader>
</template>
