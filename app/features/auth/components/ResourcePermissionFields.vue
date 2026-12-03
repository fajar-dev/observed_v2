<script setup lang="ts">
import type { UserPermissions } from '#shared/domain/permissions'

const props = defineProps<{
  label: string
  resources: {
    id: string
    name: string
  }[]
  editable: boolean
}>()
const model = defineModel<UserPermissions['dashboards']>({ required: true })
const scopes = [
  {
    label: 'No access',
    value: 'none'
  },
  {
    label: 'Selected resources',
    value: 'selected'
  },
  {
    label: 'All resources',
    value: 'all'
  }
]
const levels = computed(() => [
  {
    label: 'View',
    value: 'view' as const
  },
  ...(props.editable
    ? [
        {
          label: 'Edit',
          value: 'edit' as const
        }
      ]
    : [])
])
const search = ref('')
const choices = computed(() => [
  ...props.resources,
  ...model.value.grants
    .filter(grant => !props.resources.some(resource => resource.id === grant.id))
    .map(grant => ({
      id: grant.id,
      name: 'Unavailable resource (' + grant.id + ')'
    }))
])
const filtered = computed(() => {
  const term = search.value.trim().toLocaleLowerCase('en')

  return choices.value.filter(resource => resource.name.toLocaleLowerCase('en').includes(term))
})

function grantFor(id: string) {
  return model.value.grants.find(grant => grant.id === id)
}

function toggle(id: string, checked: boolean | 'indeterminate') {
  if (checked === true && !grantFor(id)) {
    model.value.grants.push({
      id,
      access: model.value.scope === 'all' ? model.value.access : 'view'
    })
  } else if (checked === false) {
    model.value.grants = model.value.grants.filter(grant => grant.id !== id)
  }
}

watch(
  () => model.value.scope,
  () => {
    search.value = ''
  }
)
</script>

<template>
  <section class="space-y-space-md">
    <UFormField :label="label">
      <URadioGroup
        v-model="model.scope"
        :items="scopes"
        orientation="horizontal"
        :ui="{ fieldset: 'flex-wrap gap-space-md' }"
        size="sm"
        :aria-label="label + ' access'"
      />
    </UFormField>
    <UFormField
      v-if="model.scope === 'all' && editable"
      label="Default permission"
    >
      <USelect
        v-model="model.access"
        placeholder="Select permission"
        :items="levels"
        :aria-label="label + ' permission'"
        class="w-full"
      />
    </UFormField>
    <template v-if="model.scope === 'selected' || (model.scope === 'all' && editable)">
      <p
        v-if="model.scope === 'all'"
        class="text-xs text-muted"
      >
        All resources use the default permission. Check a resource to customize it.
      </p>
      <UInput
        v-if="choices.length > 8"
        v-model="search"
        icon="i-lucide-search"
        :placeholder="'Search ' + label.toLowerCase()"
        :aria-label="'Search ' + label.toLowerCase()"
        class="w-full"
      />
      <div
        v-if="filtered.length"
        class="divide-y divide-default rounded-md border border-default"
        role="group"
        :aria-label="label + ' checklist'"
      >
        <div
          v-for="resource in filtered"
          :key="resource.id"
          class="flex min-w-none items-center gap-space-md p-space-md"
        >
          <UCheckbox
            :model-value="!!grantFor(resource.id)"
            :label="resource.name"
            :ui="{ label: 'break-words' }"
            class="min-w-none flex-fill"
            @update:model-value="toggle(resource.id, $event)"
          />
          <USelect
            v-if="editable && grantFor(resource.id)"
            :model-value="grantFor(resource.id)!.access"
            placeholder="Select permission"
            :items="levels"
            :aria-label="'Permission for ' + resource.name"
            size="sm"
            class="shrink-none"
            @update:model-value="grantFor(resource.id)!.access = $event"
          />
        </div>
      </div>
      <p
        v-else
        class="text-sm text-muted"
      >
        {{ search.trim() ? 'No matching resources.' : 'No ' + label.toLowerCase() + ' available.' }}
      </p>
    </template>
  </section>
</template>
