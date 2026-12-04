<script setup lang="ts">
import type { AlertDelivery } from '#shared/domain/alert-hook'

const { t, localizeChoices } = useLocalization()
const { form, hookOptions } = useAlertRules()

function setDelivery(method: AlertDelivery['method']) {
  const previous = form.delivery
  const emailHookId = 'emailHookId' in previous ? previous.emailHookId : ''
  const telegramHookId = 'telegramHookId' in previous ? previous.telegramHookId : ''

  if (method === 'in-app') {
    form.delivery = { method }
  } else if (method === 'email') {
    form.delivery = {
      method,
      emailHookId
    }
  } else if (method === 'telegram') {
    form.delivery = {
      method,
      telegramHookId
    }
  } else {
    form.delivery = {
      method,
      emailHookId,
      telegramHookId
    }
  }
}
</script>

<template>
  <aside class="min-w-none border-l border-default bg-default">
    <div class="space-y-space-lg p-space-lg">
      <section class="space-y-space-md">
        <h2 class="text-sm font-semibold text-highlighted">
          {{ t('alerts.ruleSettings') }}
        </h2>
        <UFormField
          name="name"
          :label="t('alerts.ruleName')"
          required
        >
          <UInput
            v-model="form.name"
            :placeholder="t('alerts.displacementLimitExample')"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="summary"
          :label="t('alerts.summary')"
        >
          <UTextarea
            v-model="form.summary"
            :rows="3"
            :placeholder="t('alerts.describeTheConditionAndWhatToCheck')"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="severity"
          :label="t('alerts.severity')"
        >
          <USelect
            v-model="form.severity"
            :placeholder="t('common.selectSeverity')"
            :items="localizeChoices(['critical', 'warning', 'info'])"
            class="w-full"
          />
        </UFormField>
      </section>
      <section class="space-y-space-md border-t border-default pt-space-lg">
        <h2 class="text-sm font-semibold text-highlighted">
          {{ t('alerts.evaluation') }}
        </h2>
        <UFormField
          name="interval"
          :label="t('alerts.evaluateEverySeconds')"
        >
          <UInput
            v-model.number="form.interval"
            placeholder="60"
            type="number"
            :min="30"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="pendingFor"
          :label="t('alerts.pendingPeriodSeconds')"
          help="Use 0 to fire immediately."
        >
          <UInput
            v-model.number="form.pendingFor"
            placeholder="0"
            type="number"
            :min="0"
            class="w-full"
          />
        </UFormField>
        <USwitch
          v-model="form.enabled"
          :label="t('alerts.enableScheduledEvaluation')"
        />
      </section>
      <section class="space-y-space-md border-t border-default pt-space-lg">
        <h2 class="text-sm font-semibold text-highlighted">
          {{ t('alerts.notifications') }}
        </h2>
        <p class="text-xs text-muted">
          {{ t('alerts.hookDeliveryHelp') }}
        </p>
        <UFormField
          name="delivery.method"
          :label="t('alerts.deliveryMethod')"
        >
          <USelect
            :model-value="form.delivery.method"
            :items="[{ label: t('alerts.inAppOnly'), value: 'in-app' }, { label: 'Email', value: 'email' }, { label: 'Telegram', value: 'telegram' }, { label: 'Email + Telegram', value: 'both' }]"
            class="w-full"
            @update:model-value="setDelivery($event as AlertDelivery['method'])"
          />
        </UFormField>
        <UFormField
          v-if="'emailHookId' in form.delivery"
          name="delivery.emailHookId"
          :label="t('alerts.emailHook')"
          required
        >
          <USelect
            v-model="form.delivery.emailHookId"
            :items="hookOptions('email')"
            :placeholder="t('alerts.selectEmailHook')"
            class="w-full"
          />
        </UFormField>
        <UFormField
          v-if="'telegramHookId' in form.delivery"
          name="delivery.telegramHookId"
          :label="t('alerts.telegramHook')"
          required
        >
          <USelect
            v-model="form.delivery.telegramHookId"
            :items="hookOptions('telegram')"
            :placeholder="t('alerts.selectTelegramHook')"
            class="w-full"
          />
        </UFormField>
        <p
          v-if="form.delivery.method !== 'in-app'"
          class="text-xs text-muted"
        >
          {{ t('alerts.manageHookRecipients') }}
        </p>
      </section>
    </div>
  </aside>
</template>
