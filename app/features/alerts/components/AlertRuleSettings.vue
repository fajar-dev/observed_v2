<script setup lang="ts">
const { t, localizeChoices } = useLocalization()

const { form, smtpAccountOptions } = useAlertRules()

function setAccount(value: string) {
  form.smtpAccountId = value === '@none' ? null : value

  if (!form.smtpAccountId) {
    form.emailRecipients = []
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
            :placeholder="t('alerts.responseTimeAboveThreshold')"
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
          {{ t('alerts.inAppAlertsAreAutomaticEmailIsOptional') }}
        </p>
        <UFormField
          name="smtpAccountId"
          :label="t('alerts.smtpAccount')"
        >
          <USelect
            :model-value="form.smtpAccountId ?? '@none'"
            :items="[{ label: t('alerts.inAppOnly'), value: '@none' }, ...smtpAccountOptions]"
            :placeholder="t('common.selectAnSmtpAccount')"
            class="w-full"
            @update:model-value="setAccount($event)"
          />
        </UFormField>
        <UFormField
          v-if="form.smtpAccountId"
          name="emailRecipients"
          :label="t('alerts.recipients')"
          help="Add up to 50 email addresses. Each recipient receives a separate email."
        >
          <UInputTags
            v-model="form.emailRecipients"
            placeholder="alerts@example.com"
            :aria-label="t('alerts.emailRecipients')"
            class="w-full"
            :max="50"
            add-on-blur
            add-on-paste
            :delimiter="/[,;\s]+/"
          />
        </UFormField>
      </section>
    </div>
  </aside>
</template>
