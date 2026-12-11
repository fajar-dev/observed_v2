<script setup lang="ts">
const { t } = useLocalization()

const page = defineModel<number>('page', { required: true })
const limit = defineModel<number>('limit', { required: true })
const props = defineProps<{ total: number }>()
const first = computed(() => (props.total ? (page.value - 1) * limit.value + 1 : 0))
const last = computed(() => Math.min(page.value * limit.value, props.total))
</script>

<template>
  <nav
    v-if="total > 0"
    :aria-label="t('common.listPagination')"
    class="flex flex-wrap items-center justify-between gap-space-md py-space-sm"
  >
    <div
      class="flex w-full flex-wrap items-center justify-between gap-space-md sm:w-auto sm:justify-start sm:gap-space-lg"
    >
      <p class="text-xs text-muted tabular-nums">
        {{ t('common.recordRange', { first, last, total }) }}
      </p>
      <div class="flex items-center gap-space-sm">
        <span class="whitespace-nowrap text-xs text-muted">{{ t('common.rowsPerPage') }}</span>
        <USelect
          v-model="limit"
          :placeholder="t('common.selectFieldValue', { field: t('common.rowsPerPage') })"
          :items="[10, 25, 50, 100]"
          :aria-label="t('common.rowsPerPage')"
          size="xs"
        />
      </div>
    </div>
    <UPagination
      v-model:page="page"
      class="w-full sm:w-auto"
      :ui="{ list: 'justify-center sm:justify-end' }"
      variant="ghost"
      active-variant="solid"
      :total="total"
      :items-per-page="limit"
      :sibling-count="0"
      size="xs"
      :show-edges="false"
    />
  </nav>
</template>
