<script setup lang="ts">
import type { DashboardDefinition } from '#shared/domain/dashboard'
import { resolveDashboardDesign } from '../utils/design-style'
import { designThemes } from '#shared/domain/design-catalog'

const { t, translate } = useLocalization()
const dashboard = defineModel<DashboardDefinition>({ required: true })
dashboard.value.appearance ??= {}
dashboard.value.appearance.surface ??= {}
const design = computed(() => dashboard.value.appearance!)
const expanded = ref<string[]>([])
const resolved = computed(() => resolveDashboardDesign(design.value))

function theme(id: (typeof designThemes)[number]['id']) {
  dashboard.value.appearance = {
    theme: id,
    surface: {}
  }
}
</script>

<template>
  <div class="space-y-space-lg">
    <p class="text-sm text-muted">
      {{ translate('Choose a theme for the whole dashboard. Panel overrides stay independent.') }}
    </p>
    <div class="grid grid-cols-pair gap-space-sm">
      <UButton
        v-for="item in designThemes"
        :key="item.id"
        color="neutral"
        variant="soft"
        class="h-auto min-w-none flex-col items-stretch gap-space-sm p-space-sm"
        :class="(design.theme ?? 'auto') === item.id ? 'ring ring-primary' : ''"
        :aria-pressed="(design.theme ?? 'auto') === item.id"
        @click="theme(item.id)"
      >
        <span
          class="flex h-control-lg items-center gap-space-xs rounded-sm p-space-xs"
          :style="{ backgroundColor: item.background ?? 'var(--ui-bg-muted)' }"
          aria-hidden="true"
        ><span
          v-for="index in 3"
          :key="index"
          class="h-full flex-fill rounded-sm"
          :style="{ backgroundColor: item.surface?.background ?? 'var(--ui-bg)', borderTop: '2px solid '+item.accent }"
        /></span>
        <span class="text-left text-xs">{{ translate(item.name) }}</span>
      </UButton>
    </div>
    <UAccordion
      v-model="expanded"
      :items="[{ label: translate('Dashboard background'), value: 'background', slot: 'background' }, { label: translate('Default panel appearance'), value: 'surface', slot: 'surface' }, { label: t('panels.dashboardPalette'), value: 'palette', slot: 'palette' }]"
      type="multiple"
    >
      <template #background-body>
        <div class="space-y-space-md">
          <FormFieldGrid class="grid-cols-pair gap-space-md">
            <UFormField :label="translate('Background color')">
              <ColorField
                :label="translate('Background color')"
                :model-value="design.background ?? resolved.background ?? '#ffffff'"
                @update:model-value="design.background=$event"
              />
            </UFormField>
            <UFormField :label="translate('Text color')">
              <ColorField
                :label="translate('Text color')"
                :model-value="design.foreground ?? resolved.foreground ?? '#0f172a'"
                @update:model-value="design.foreground=$event"
              />
            </UFormField>
            <UFormField :label="translate('Accent color')">
              <ColorField
                :label="translate('Accent color')"
                :model-value="design.accent ?? resolved.accent"
                @update:model-value="design.accent=$event"
              />
            </UFormField>
          </FormFieldGrid>
          <UFormField :label="translate('Background pattern')">
            <USelect
              v-model="design.pattern"
              :items="['none', 'grid', 'dots', 'blueprint'].map(value => ({ value, label: translate(value[0]!.toUpperCase()+value.slice(1)) }))"
              :placeholder="translate('None')"
              class="w-full"
            />
          </UFormField>
          <DashboardBackgroundImage v-model="design.image" />
          <PanelNumberField
            v-model="design.imageOpacity"
            :label="translate('Image opacity')"
            :min="0"
            :max="100"
            placeholder="15"
          />
        </div>
      </template>
      <template #surface-body>
        <SurfaceOptions
          v-model="design.surface!"
          :inherited="resolved.surface"
        />
      </template>
      <template #palette-body>
        <div class="flex items-center gap-space-sm text-sm text-muted">
          <span>{{ t('panels.dashboardPalette') }}</span><FieldHelp
            :text="t('panels.dashboardPaletteHelp')"
          />
        </div>
        <DesignPalettePicker v-model="design.palette" />
      </template>
    </UAccordion>
    <UButton
      :label="translate('Reset dashboard design')"
      color="neutral"
      variant="ghost"
      icon="i-lucide-rotate-ccw"
      @click="dashboard.appearance = { theme: 'auto', surface: {} }"
    />
  </div>
</template>
