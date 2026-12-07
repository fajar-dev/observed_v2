<script setup lang="ts">
import { product } from '#shared/config/product'

const { t } = useLocalization()
defineProps<{ collapsed: boolean }>()
</script>

<template>
  <UTooltip
    v-if="collapsed"
    :text="t('common.contactSupport')"
  >
    <UButton
      :to="product.supportUrl"
      external
      target="_blank"
      rel="noopener noreferrer"
      icon="i-lucide-life-buoy"
      :aria-label="t('common.contactSupport')"
      color="primary"
      variant="soft"
      size="md"
      square
      class="mx-auto"
    />
  </UTooltip>
  <UCard
    v-else
    :ui="{ root: 'bg-primary/5 ring-none shadow-none', body: 'p-space-lg sm:p-space-lg' }"
  >
    <div class="flex items-center gap-space-sm text-primary">
      <UIcon
        name="i-lucide-headset"
        class="size-icon-lg shrink-none"
      />
      <p class="text-sm font-semibold">
        {{ t('common.needHelp') }}
      </p>
    </div>
    <p class="mt-space-sm text-xs leading-relaxed text-toned">
      {{ t('common.monitoringSupportDescription') }}
    </p>
    <UButton
      :to="product.supportUrl"
      external
      target="_blank"
      rel="noopener noreferrer"
      :label="t('common.contactSupport')"
      trailing-icon="i-lucide-arrow-up-right"
      color="primary"
      variant="soft"
      size="sm"
      block
      class="mt-space-lg"
    />
  </UCard>
</template>
