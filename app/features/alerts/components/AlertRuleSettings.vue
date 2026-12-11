<script setup lang="ts">
import type { AlertDelivery } from '#shared/domain/alert-hook'

const { t, localizeChoices } = useLocalization()
const { form } = useAlertRules()
const expanded = ref(['rule', 'evaluation', 'notifications'])
const sections = computed(() => [
  {
    label: t('alerts.ruleSettings'),
    value: 'rule',
    slot: 'rule'
  },
  {
    label: t('alerts.evaluation'),
    value: 'evaluation',
    slot: 'evaluation'
  },
  {
    label: t('alerts.notifications'),
    value: 'notifications',
    slot: 'notifications'
  }
])

defineExpose({
  reveal: () => {
    expanded.value = ['rule', 'evaluation', 'notifications']
  }
})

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
  <aside class="min-w-none bg-default lg:border-l lg:border-default">
    <div class="space-y-space-lg p-space-lg">
      <UAccordion
        v-model="expanded"
        :items="sections"
        type="multiple"
        :unmount-on-hide="false"
        :ui="{ trigger: 'py-space-md text-sm font-medium', body: 'pb-space-lg' }"
      >
        <template #rule-body>
          <div class="space-y-space-md">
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
          </div>
        </template>
        <template #evaluation-body>
          <div class="space-y-space-md">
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
          </div>
        </template>
        <template #notifications-body>
          <div class="space-y-space-md">
            <p class="text-xs text-muted">
              {{ t('alerts.hookDeliveryHelp') }}
            </p>
            <UFormField
              name="delivery.method"
              :label="t('alerts.deliveryMethod')"
            >
              <USelect
                :placeholder="t('common.selectFieldValue', { field: t('alerts.deliveryMethod') })"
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
              <ResourceSelect
                v-model="form.delivery.emailHookId"
                :aria-label="t('alerts.emailHook')"
                path="alert-hooks/options"
                :filters="{ type: 'email' }"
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
              <ResourceSelect
                v-model="form.delivery.telegramHookId"
                :aria-label="t('alerts.telegramHook')"
                path="alert-hooks/options"
                :filters="{ type: 'telegram' }"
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
          </div>
        </template>
      </UAccordion>
    </div>
  </aside>
</template>
