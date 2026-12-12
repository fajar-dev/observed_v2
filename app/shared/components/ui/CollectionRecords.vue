<script setup lang="ts" generic="T extends { id: string }">
import type { TableColumn } from '@nuxt/ui'

const props = defineProps<{
  data: T[]
  columns: TableColumn<T>[]
  view: string
}>()
defineSlots<{
  [name: string]: (props: { row: { original: T } }) => unknown
}>()

const fields = computed(() =>
  props.columns
    .map((column) => {
      const id = column.id ?? ('accessorKey' in column ? String(column.accessorKey) : '')

      return {
        id,
        label: typeof column.header === 'string' ? column.header : id
      }
    })
    .filter(field => field.id && field.id !== 'actions')
)

function value(item: T, key: string) {
  const result: unknown = Reflect.get(item, key)

  return result === null || result === undefined ? '—' : String(result)
}
</script>

<template>
  <ContentPanel v-if="view === 'list' || !data.length">
    <UTable
      :data="data"
      :columns="columns"
    >
      <template
        v-for="(_, name) in $slots"
        #[name]="slotProps"
      >
        <slot
          :name="name"
          v-bind="slotProps"
        />
      </template>
    </UTable>
  </ContentPanel>
  <div
    v-else
    data-collection-grid
    class="grid min-w-none gap-space-md sm:grid-cols-pair xl:grid-cols-trio"
  >
    <UCard
      v-for="item in data"
      :key="item.id"
      :ui="{ root: 'min-w-none shadow-card', body: 'flex h-full min-w-none flex-col gap-space-lg' }"
    >
      <div class="flex min-w-none items-start justify-between gap-space-sm">
        <div
          v-if="fields[0]"
          class="min-w-none flex-fill break-words"
        >
          <slot
            :name="fields[0].id + '-cell'"
            :row="{ original: item }"
          >
            {{ value(item, fields[0].id) }}
          </slot>
        </div>
        <div
          v-if="$slots['actions-cell']"
          class="shrink-none"
        >
          <slot
            name="actions-cell"
            :row="{ original: item }"
          />
        </div>
      </div>
      <dl class="grid min-w-none gap-space-md">
        <div
          v-for="field in fields.slice(1)"
          :key="field.id"
          class="min-w-none"
        >
          <dt class="mb-space-xs text-xs text-muted">
            {{ field.label }}
          </dt>
          <dd class="min-w-none break-words text-sm text-highlighted">
            <slot
              :name="field.id + '-cell'"
              :row="{ original: item }"
            >
              {{ value(item, field.id) }}
            </slot>
          </dd>
        </div>
      </dl>
    </UCard>
  </div>
</template>
