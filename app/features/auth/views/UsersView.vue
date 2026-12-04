<script setup lang="ts">
import { formatDateTime } from '~/shared/utils/date-time'

import type { TableColumn } from '@nuxt/ui'
import type { AuthUser } from '#shared/domain/auth'
import { userInputSchema } from '#shared/domain/auth'

const { t } = useLocalization()

usePageSeo(
  () => t('auth.users'),
  () => t('auth.manageUserAccountsAndRolesInObserved')
)

const {
  current,
  users,
  status,
  loadError,
  busy,
  error,
  search,
  open,
  deleting,
  selected,
  form,
  password,
  filtered,
  edit,
  save,
  menu,
  remove
} = useUsers()
const { page, limit, total, items: pageItems } = useListPagination(filtered, [search])
const columns: TableColumn<AuthUser>[] = [
  {
    accessorKey: 'name',
    get header() {
      return t('auth.user')
    }
  },
  {
    accessorKey: 'role',
    get header() {
      return t('auth.role')
    }
  },
  {
    accessorKey: 'enabled',
    get header() {
      return t('auth.status')
    }
  },
  {
    accessorKey: 'mfaEnabled',
    header: 'MFA'
  },
  {
    accessorKey: 'lastSignInAt',
    get header() {
      return t('auth.lastSignIn')
    }
  },
  {
    id: 'actions',
    get header() {
      return t('auth.actions')
    },
    meta: {
      class: {
        th: 'w-compact text-right',
        td: 'w-compact text-right'
      }
    }
  }
]
const roleOptions = [
  {
    get label() {
      return t('auth.admin')
    },
    value: 'admin'
  },
  {
    get label() {
      return t('auth.editor')
    },
    value: 'editor'
  },
  {
    get label() {
      return t('auth.viewer')
    },
    value: 'viewer'
  }
]
useErrorToast(() => loadError.value || (!deleting.value ? error.value : ''))
</script>

<template>
  <ApplicationPage
    :title="t('auth.users')"
    :description="t('auth.manageUserAccountsAndRoles')"
    icon="i-lucide-users"
  >
    <template #actions>
      <UButton
        :label="t('auth.addUser')"
        size="sm"
        icon="i-lucide-plus"
        @click="edit()"
      />
    </template>
    <div class="flex min-w-none flex-wrap items-center gap-space-sm">
      <UInput
        v-model="search"
        :placeholder="t('auth.searchUsers')"
        :aria-label="t('auth.searchUsers')"
        icon="i-lucide-search"
        size="sm"
        class="w-full sm:max-w-search"
      />
    </div>
    <USkeleton
      v-if="status === 'pending' && !users.length"
      class="h-compact"
    />
    <UEmpty
      v-else-if="!users.length && !loadError"
      variant="naked"
      icon="i-lucide-users"
      :title="t('auth.noUsers')"
      role="region"
      :aria-label="t('auth.noUsers')"
      :description="t('auth.addUsersToManageAccessToYourMonitoringData')"
      class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
      size="sm"
      :actions="[{ label: 'Add user', icon: 'i-lucide-plus', size: 'sm', onClick: () => edit() }]"
    />
    <ContentPanel v-else>
      <UTable
        :data="pageItems"
        :columns="columns"
      >
        <template #name-cell="{ row }">
          <button
            class="text-left"
            @click="edit(row.original)"
          >
            <span class="font-medium text-highlighted">{{ row.original.name }}{{ row.original.id === current?.id ? ' (you)' : '' }}</span>
            <span class="mt-space-xs block text-xs text-muted">{{ row.original.email }}</span>
          </button>
        </template>
        <template #role-cell="{ row }">
          <span class="capitalize">{{ row.original.role }}</span>
        </template>
        <template #mfaEnabled-cell="{ row }">
          <UBadge
            :label="row.original.mfaEnabled ? t('auth.enabled') : t('auth.notEnabled')"
            :color="row.original.mfaEnabled ? 'success' : 'neutral'"
            variant="soft"
          />
        </template>
        <template #enabled-cell="{ row }">
          <UBadge
            :label="row.original.enabled ? t('auth.active') : t('auth.disabled')"
            :color="row.original.enabled ? 'success' : 'neutral'"
            variant="soft"
          />
        </template>
        <template #lastSignInAt-cell="{ row }">
          <span
            class="whitespace-nowrap text-xs text-muted"
          >{{ row.original.lastSignInAt ? formatDateTime(row.original.lastSignInAt) : t('auth.never') }}</span>
        </template>
        <template #actions-cell="{ row }">
          <UDropdownMenu
            :items="menu(row.original)"
            :content="{ align: 'end' }"
          >
            <UButton
              icon="i-lucide-ellipsis-vertical"
              :aria-label="t('auth.userActions')"
              size="sm"
              color="neutral"
              variant="ghost"
            />
          </UDropdownMenu>
        </template>
      </UTable>
    </ContentPanel>
    <ListPagination
      v-model:page="page"
      v-model:limit="limit"
      :total="total"
    />
    <FormDialog
      v-model:open="open"
      :title="selected ? t('auth.editUser') : t('auth.addUser')"
      :state="form"
      :schema="userInputSchema"
      :busy="busy"
      :save-label="t('common.saveUser')"
      @save="save"
    >
      <UFormField
        name="name"
        :label="t('auth.name')"
        required
      >
        <UInput
          v-model="form.name"
          :placeholder="t('auth.fullName')"
          autocomplete="name"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="email"
        :label="t('auth.email')"
        required
      >
        <UInput
          v-model="form.email"
          placeholder="you@company.com"
          type="email"
          autocomplete="username"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="role"
        :label="t('auth.role')"
        required
      >
        <USelect
          v-model="form.role"
          :placeholder="t('common.selectARole')"
          :items="roleOptions"
          :disabled="selected?.id === current?.id"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="password"
        :label="selected ? t('auth.newPassword') : t('auth.password')"
        :help="selected ? 'Password changes sign out all sessions.' : undefined"
        :required="!selected"
      >
        <PasswordInput
          v-model="password"
          :placeholder="selected ? t('auth.leaveBlankToKeepCurrentPassword') : t('auth.atLeast12Characters')"
          autocomplete="new-password"
          class="w-full"
        />
      </UFormField>
      <USwitch
        v-model="form.enabled"
        :label="t('auth.activeAccount')"
        :disabled="selected?.id === current?.id"
      />
    </FormDialog>
    <ConfirmDeleteDialog
      v-model:open="deleting"
      resource="user"
      :label="selected?.name || 'user'"
      :loading="busy"
      :error="error"
      @confirm="remove"
    />
  </ApplicationPage>
</template>
