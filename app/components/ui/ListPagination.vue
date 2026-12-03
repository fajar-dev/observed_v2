<script setup lang="ts">
const page = defineModel<number>('page', { required: true })
const limit = defineModel<number>('limit', { required: true })
const props = defineProps<{ total: number }>()
const first = computed(() => (props.total ? (page.value - 1) * limit.value + 1 : 0))
const last = computed(() => Math.min(page.value * limit.value, props.total))
</script>

<template>
  <nav
    v-if="total > 0"
    aria-label="List pagination"
    class="list-pagination"
  >
    <div class="list-pagination-summary">
      <p class="text-xs text-muted tabular-nums">
        Showing {{ first }}–{{ last }} of {{ total }} records
      </p>
      <div class="flex items-center gap-space-sm">
        <span class="whitespace-nowrap text-xs text-muted">Rows per page</span>
        <USelect
          v-model="limit"
          :items="[10, 25, 50, 100]"
          aria-label="Rows per page"
          size="sm"
        />
      </div>
    </div>
    <UPagination
      v-model:page="page"
      class="list-pagination-controls"
      :total="total"
      :items-per-page="limit"
      :sibling-count="0"
      size="sm"
      :show-edges="false"
    />
  </nav>
</template>
