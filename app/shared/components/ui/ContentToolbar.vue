<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  icon?: string
  inline?: boolean
}>()
</script>

<template>
  <UPageHeader
    :as="{ root: 'header', title: 'div' }"
    data-content-toolbar
    :description="description"
    :ui="{
      root: 'border-none bg-default px-space-lg py-space-lg lg:px-space-xl',
      container: 'w-full',
      description: 'mt-space-sm font-sans text-sm font-normal tracking-normal text-muted',
      wrapper: ['flex flex-row flex-wrap items-center justify-between gap-space-md', inline && 'lg:flex-nowrap'],
      title: ['min-w-none max-w-full', inline && 'w-full lg:w-auto lg:flex-fill'],
      links: ['flex min-w-none flex-wrap items-center justify-start gap-space-sm sm:justify-end', inline && 'w-full min-w-none lg:w-auto lg:shrink-none lg:flex-nowrap']
    }"
  >
    <template #title>
      <div class="flex min-w-none items-center gap-space-md">
        <UIcon
          v-if="icon"
          :name="icon"
          class="size-icon-md shrink-none text-muted"
        />
        <div class="min-w-none flex-fill">
          <h1
            class="truncate font-heading text-title font-semibold text-highlighted"
            :title="title"
          >
            {{ title }}
          </h1>
        </div>
        <slot name="status" />
      </div>
    </template>
    <template #links>
      <div
        data-content-toolbar-actions
        class="flex min-w-none flex-wrap items-center gap-space-sm"
        :class="inline ? 'w-full lg:w-auto lg:flex-nowrap' : undefined"
      >
        <slot />
      </div>
    </template>
  </UPageHeader>
</template>
