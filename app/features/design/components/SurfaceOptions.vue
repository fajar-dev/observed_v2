<script setup lang="ts">
import type { PanelSurface } from '#shared/domain/dashboard-design'
import { surfaceStyles } from '#shared/domain/dashboard-design'

const props = defineProps<{ inherited?: PanelSurface }>()
const { translate } = useLocalization()
const surface = defineModel<PanelSurface>({ required: true })
const choices = (values: string[]) =>
  values.map(value => ({
    value,
    label: translate(value[0]!.toUpperCase() + value.slice(1))
  }))
</script>

<template>
  <div class="space-y-space-md">
    <UFormField :label="translate('Panel style')">
      <USelect
        v-model="surface.style"
        :items="choices([...surfaceStyles])"
        :placeholder="translate('Default')"
        class="w-full"
      />
    </UFormField>
    <PanelNumberField
      v-model="surface.opacity"
      :label="translate('Background opacity')"
      :min="0"
      :max="100"
      placeholder="100"
    />
    <FormFieldGrid class="grid-cols-pair gap-space-md">
      <UFormField :label="translate('Background color')">
        <ColorField
          :label="translate('Background color')"
          :model-value="surface.background ?? props.inherited?.background ?? '#ffffff'"
          @update:model-value="surface.background = $event"
        />
      </UFormField>
      <UFormField :label="translate('Text color')">
        <ColorField
          :label="translate('Text color')"
          :model-value="surface.foreground ?? props.inherited?.foreground ?? '#0f172a'"
          @update:model-value="surface.foreground = $event"
        />
      </UFormField>
      <UFormField :label="translate('Accent color')">
        <ColorField
          :label="translate('Accent color')"
          :model-value="surface.accent ?? props.inherited?.accent ?? '#356f9f'"
          @update:model-value="surface.accent = $event"
        />
      </UFormField>
      <UFormField
        v-if="surface.style === 'gradient'"
        :label="translate('Gradient end')"
      >
        <ColorField
          :label="translate('Gradient end')"
          :model-value="surface.secondary ?? '#eef2ff'"
          @update:model-value="surface.secondary = $event"
        />
      </UFormField>
      <UFormField :label="translate('Border color')">
        <ColorField
          :label="translate('Border color')"
          :model-value="surface.border ?? props.inherited?.border ?? '#cbd5e1'"
          @update:model-value="surface.border=$event"
        />
      </UFormField>
    </FormFieldGrid>
    <FormFieldGrid class="grid-cols-pair gap-space-md">
      <UFormField :label="translate('Corners')">
        <USelect
          v-model="surface.radius"
          :items="choices(['square', 'subtle', 'rounded', 'pill'])"
          :placeholder="translate('Rounded')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="translate('Shadow')">
        <USelect
          v-model="surface.shadow"
          :items="choices(['none', 'soft', 'raised'])"
          :placeholder="translate('Soft')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="translate('Padding')">
        <USelect
          v-model="surface.padding"
          :items="choices(['compact', 'normal', 'spacious'])"
          :placeholder="translate('Normal')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="translate('Title size')">
        <USelect
          v-model="surface.titleSize"
          :items="choices(['small', 'normal', 'large'])"
          :placeholder="translate('Normal')"
          class="w-full"
        />
      </UFormField>
    </FormFieldGrid>
    <UFormField :label="translate('Title alignment')">
      <USelect
        v-model="surface.titleAlign"
        :items="choices(['left', 'center', 'right'])"
        :placeholder="translate('Left')"
        class="w-full"
      />
    </UFormField>
    <USwitch
      v-model="surface.hideTitle"
      :label="translate('Hide title in view mode')"
    />
    <UButton
      :label="translate('Use inherited appearance')"
      icon="i-lucide-rotate-ccw"
      color="neutral"
      variant="ghost"
      size="sm"
      @click="surface = {}"
    />
  </div>
</template>
