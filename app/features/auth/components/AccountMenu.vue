<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    collapsed?: boolean
    variant?: 'soft' | 'ghost'
    side?: 'top' | 'right' | 'bottom'
  }>(),
  {
    collapsed: false,
    variant: 'soft'
  }
)
const { user, signOut } = useAuthentication()
const { busy, error, perform } = useAsyncAction()
const toast = useNotifications()

async function leave() {
  await perform(signOut)

  if (error.value) {
    toast.add({
      title: 'Sign out failed',
      description: error.value,
      color: 'error'
    })
  }
}

const items = computed(() => [
  {
    label: 'Profile',
    icon: 'i-lucide-circle-user-round',
    to: '/profile'
  },
  {
    label: 'Sign out',
    icon: 'i-lucide-log-out',
    color: 'error' as const,
    onSelect: leave,
    disabled: busy.value
  }
])
</script>

<template>
  <UDropdownMenu
    :items="items"
    :ui="{ content: 'w-sidebar rounded-navigation', item: 'px-space-md py-space-md gap-space-md', itemLeadingIcon: 'size-icon-md' }"
    :content="{ align: 'end', side: props.side || (props.collapsed ? 'right' : 'top') }"
  >
    <UButton
      class="min-w-none rounded-navigation"
      :class="props.collapsed ? 'w-sidebar-item justify-center p-space-xs' : 'w-full h-auto min-h-control-xl justify-start gap-space-md p-space-md'"
      aria-label="Account menu"
      color="neutral"
      :variant="props.variant"
      :square="props.collapsed"
    >
      <UAvatar
        :alt="user?.name || 'Account'"
        :size="props.collapsed ? 'xs' : 'sm'"
        :ui="{ root: 'bg-primary-soft text-primary' }"
        class="shrink-none"
      />
      <span
        v-if="!props.collapsed"
        class="min-w-none flex-fill truncate text-left text-sm font-medium text-highlighted"
      >{{ user?.name || 'Account' }}</span>
      <UIcon
        v-if="!props.collapsed"
        name="i-lucide-chevrons-up-down"
        class="size-icon-sm shrink-none"
      />
    </UButton>
    <template #content-top>
      <div class="flex min-w-none items-center gap-space-md border-b border-muted p-space-lg">
        <UAvatar
          :alt="user?.name || 'Account'"
          size="md"
          :ui="{ root: 'bg-primary-soft text-primary' }"
          class="shrink-none"
        />
        <div class="min-w-none">
          <p class="truncate text-sm font-semibold text-highlighted">
            {{ user?.name || 'Account' }}
          </p>
          <p class="truncate text-xs text-muted">
            {{ user?.email }}
          </p>
        </div>
      </div>
    </template>
  </UDropdownMenu>
</template>
