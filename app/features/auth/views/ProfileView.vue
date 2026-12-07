<script setup lang="ts">
import { profileFormSchema } from '#shared/domain/auth'

const localizedSchema = useLocalizedSchema()
const { t } = useLocalization()

usePageSeo(
  () => t('auth.profile'),
  () => t('auth.manageYourObservedAccountSignInMethodsAndActiveSessions')
)

const {
  auth,
  route,
  configuration,
  linked,
  sessions,
  sessionsPage,
  sessionsTotal,
  busy,
  error,
  loadError,
  form,
  state,
  save,
  revoke,
  preferencesBusy,
  setRealtimeAlertToasts,
  sessionsStatus
} = useProfile()
useErrorToast(
  () => loadError.value || error.value,
  () => t('auth.accountActionFailed')
)

useNotice(() =>
  route.query.error === 'oauth'
    ? {
        get title() {
          return t('auth.theSignInProviderCouldNotBeConnected')
        },
        get description() {
          return t('auth.tryAgainOrAskAnAdministratorToCheckTheConfigurationAnIdentityAlready')
        },
        color: 'error'
      }
    : route.query.linked === '1'
      ? {
          get title() {
            return t('auth.signInProviderConnected')
          },
          get description() {
            return t('auth.youCanNowUseThisProviderToSignIn')
          },
          color: 'success'
        }
      : undefined
)
</script>

<template>
  <ApplicationPage
    :title="t('auth.profile')"
    :description="t('auth.yourAccountSignInMethodsAndActiveSessions')"
    icon="i-lucide-user"
  >
    <div class="space-y-space-lg">
      <ContentPanel :title="t('auth.account')">
        <UForm
          novalidate
          :schema="localizedSchema(profileFormSchema)"
          :state="state"
          class="space-y-space-lg p-space-lg"
          @submit="save"
        >
          <div class="grid gap-space-lg sm:grid-cols-pair">
            <UFormField :label="t('auth.email')">
              <UInput
                :placeholder="t('auth.yourEmailAddress')"
                :model-value="auth.user.value?.email"
                disabled
                class="w-full"
              />
            </UFormField>
            <UFormField
              name="name"
              :label="t('auth.name')"
              required
            >
              <UInput
                v-model="form.name"
                :placeholder="t('auth.yourFullName')"
                autocomplete="name"
                class="w-full"
              />
            </UFormField>
          </div>
          <div
            v-if="auth.user.value?.hasPassword"
            class="grid items-start gap-space-lg md:grid-cols-trio"
          >
            <UFormField
              name="currentPassword"
              :label="t('auth.currentPassword')"
            >
              <PasswordInput
                v-model="form.currentPassword"
                visibility-label="current password"
                :placeholder="t('auth.enterYourCurrentPassword')"
                autocomplete="current-password"
                class="w-full"
              />
            </UFormField>
            <UFormField
              name="password"
              :label="t('auth.newPassword')"
              help="Changing your password signs out all sessions."
            >
              <PasswordInput
                v-model="form.password"
                visibility-label="new password"
                :placeholder="t('auth.atLeast12Characters')"
                autocomplete="new-password"
                class="w-full"
              />
            </UFormField>
            <UFormField
              name="repeatPassword"
              :label="t('auth.repeatNewPassword')"
            >
              <PasswordInput
                v-model="form.repeatPassword"
                visibility-label="repeat new password"
                :placeholder="t('auth.reEnterYourNewPassword')"
                autocomplete="new-password"
                class="w-full"
              />
            </UFormField>
          </div>
          <UButton
            type="submit"
            :label="t('auth.saveChanges')"
            size="sm"
            :loading="busy"
            :disabled="preferencesBusy"
          />
        </UForm>
      </ContentPanel>
      <ProfileMfa />
      <div
        class="grid gap-space-lg"
        :class="configuration?.providers.length ? 'lg:grid-cols-pair' : undefined"
      >
        <ContentPanel :title="t('auth.notifications')">
          <div class="p-space-lg">
            <USwitch
              :model-value="auth.user.value?.realtimeAlertToasts !== false"
              :disabled="busy || preferencesBusy"
              :label="t('auth.alertPopUps')"
              :description="t('auth.showAlertUpdatesOnScreenYourInboxStaysActive')"
              @update:model-value="setRealtimeAlertToasts"
            />
          </div>
        </ContentPanel>
        <ContentPanel
          v-if="configuration?.providers.length"
          :title="t('auth.signInMethods')"
        >
          <div class="space-y-space-md p-space-lg">
            <div
              v-for="provider in configuration.providers"
              :key="provider"
              class="flex items-center justify-between gap-space-md"
            >
              <span class="text-sm capitalize">{{ provider }}</span>
              <UBadge
                v-if="linked.includes(provider)"
                :label="t('auth.linked')"
                color="success"
                variant="soft"
              />
              <UButton
                v-else
                :href="'/api/auth/oauth/' + provider + '?link=1'"
                external
                :label="provider === 'google' ? t('auth.linkGoogle') : t('auth.linkMicrosoft')"
                color="neutral"
                variant="ghost"
                size="sm"
              />
            </div>
          </div>
        </ContentPanel>
      </div>
      <ProfileSessions
        v-model:page="sessionsPage"
        :total="sessionsTotal"
        :sessions="sessions"
        :busy="busy"
        :loading="sessionsStatus === 'pending'"
        @revoke="revoke"
      />
    </div>
  </ApplicationPage>
</template>
