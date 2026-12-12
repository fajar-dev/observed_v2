<script setup lang="ts">
import { NuxtLink } from '#components'

defineProps<{
  title: string
  description?: string
  to?: string
  clickable?: boolean
}>()
defineEmits<{ select: [] }>()
</script>

<template>
  <div class="min-w-field-sm max-w-full">
    <component
      :is="to ? NuxtLink : clickable ? 'button' : 'div'"
      :to="to"
      :type="clickable && !to ? 'button' : undefined"
      :aria-label="to || clickable ? title : undefined"
      :title="title"
      class="min-w-none max-w-full text-left text-highlighted"
      :class="to || clickable ? 'hover:text-primary' : ''"
      @click="clickable ? $emit('select') : undefined"
    >
      <span class="block max-w-summary truncate text-sm font-semibold">{{ title }}</span>
      <span
        v-if="description"
        :title="description"
        class="mt-space-xs block max-w-summary truncate text-xs text-muted"
      >{{ description }}</span>
      <slot name="metadata" />
    </component>
  </div>
</template>
