<script setup lang="ts">
import { profileFormSchema } from '#shared/domain/auth'

const localizedSchema = useLocalizedSchema()
const { t } = useLocalization()
const { $notificationSound } = useNuxtApp()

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

async function setAlertPopups(enabled: boolean) {
  if (enabled) {
    void $notificationSound.unlock()
  }

  await setRealtimeAlertToasts(enabled)

  if (auth.user.value?.realtimeAlertToasts === false) {
    $notificationSound.dispose()
  }
}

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
          <FormFieldGrid class="gap-space-lg sm:grid-cols-pair">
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
          </FormFieldGrid>
          <FormFieldGrid
            v-if="auth.user.value?.hasPassword"
            class="gap-space-lg md:grid-cols-trio"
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
          </FormFieldGrid>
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
        class="grid items-start gap-space-lg"
        :class="configuration?.providers.length ? 'lg:grid-cols-pair' : undefined"
      >
        <ProfileNotificationSettings
          :enabled="auth.user.value?.realtimeAlertToasts !== false"
          :busy="busy || preferencesBusy"
          @update="setAlertPopups"
          @preview="$notificationSound.preview()"
        />
        <ProfileSignInMethods
          v-if="configuration?.providers.length"
          :providers="configuration.providers"
          :linked="linked"
        />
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
