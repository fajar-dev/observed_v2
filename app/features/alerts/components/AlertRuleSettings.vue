<script setup lang="ts">
const { form, smtpAccountOptions } = useAlertRules()
const { isAdmin } = useAuthentication()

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
          Rule settings
        </h2>
        <UFormField
          name="name"
          label="Rule name"
          required
        >
          <UInput
            v-model="form.name"
            placeholder="Response time above threshold"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="summary"
          label="Summary"
        >
          <UTextarea
            v-model="form.summary"
            :rows="3"
            placeholder="Describe the condition and what to check."
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="severity"
          label="Severity"
        >
          <USelect
            v-model="form.severity"
            placeholder="Select severity"
            :items="['critical', 'warning', 'info']"
            class="w-full"
          />
        </UFormField>
      </section>
      <section class="space-y-space-md border-t border-default pt-space-lg">
        <h2 class="text-sm font-semibold text-highlighted">
          Evaluation
        </h2>
        <UFormField
          name="interval"
          label="Evaluate every (seconds)"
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
          label="Pending period (seconds)"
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
          label="Enable scheduled evaluation"
        />
      </section>
      <section class="space-y-space-md border-t border-default pt-space-lg">
        <h2 class="text-sm font-semibold text-highlighted">
          Notifications
        </h2>
        <p class="text-xs text-muted">
          In-app alerts are automatic. Email is optional.
        </p>
        <UFormField
          name="smtpAccountId"
          label="SMTP account"
        >
          <USelect
            :model-value="form.smtpAccountId ?? '@none'"
            :items="[{ label: 'In-app only', value: '@none' }, ...smtpAccountOptions]"
            placeholder="Select an SMTP account"
            class="w-full"
            @update:model-value="setAccount($event)"
          />
        </UFormField>
        <UFormField
          v-if="form.smtpAccountId"
          name="emailRecipients"
          label="Recipients"
          help="Add up to 50 email addresses. Each recipient receives a separate email."
        >
          <UInputTags
            v-model="form.emailRecipients"
            placeholder="alerts@example.com"
            aria-label="Email recipients"
            class="w-full"
            :max="50"
            add-on-blur
            add-on-paste
            :delimiter="/[,;\s]+/"
          />
        </UFormField>
        <UButton
          v-if="isAdmin"
          size="sm"
          label="Manage SMTP accounts"
          icon="i-lucide-settings"
          to="/configuration?section=smtp-accounts"
          color="neutral"
          variant="link"
        />
      </section>
    </div>
  </aside>
</template>
