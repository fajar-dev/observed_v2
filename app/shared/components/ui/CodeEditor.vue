<script setup lang="ts">
import { basicSetup } from 'codemirror'
import { Compartment, EditorState, Prec } from '@codemirror/state'
import { EditorView, keymap, placeholder as editorPlaceholder } from '@codemirror/view'
import { codeLanguage } from '~/shared/utils/code-editor-languages'
import type { CodeLanguage } from '~/shared/utils/code-editor-languages'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'

const { t, locale } = useLocalization()
const props = defineProps<{
  label: string
  placeholder?: string
  disabled?: boolean
  language?: CodeLanguage
  compact?: boolean
  runOnModEnter?: boolean
}>()
const value = defineModel<string>({ required: true })
const container = useTemplateRef('container')
const configuration = new Compartment()
const languageConfiguration = new Compartment()
const emit = defineEmits<{ run: [] }>()
let view: EditorView | undefined

function settings() {
  return [
    EditorState.readOnly.of(!!props.disabled),
    EditorView.editable.of(!props.disabled),
    EditorView.contentAttributes.of({
      'role': 'textbox',
      'aria-label': props.label,
      'aria-multiline': 'true',
      'aria-readonly': String(!!props.disabled),
      'spellcheck': 'false'
    }),
    editorPlaceholder(
      props.disabled
        ? ''
        : (props.placeholder ?? t('common.enterFieldValue', { field: props.label }))
    )
  ]
}

onMounted(() => {
  view = new EditorView({
    parent: container.value!,
    doc: value.value,
    extensions: [
      basicSetup,
      languageConfiguration.of(codeLanguage(props.language ?? 'json')),
      Prec.highest(
        keymap.of(
          ['Ctrl-Enter', 'Meta-Enter'].map(key => ({
            key,
            run: () => {
              if (!props.runOnModEnter || props.disabled) {
                return false
              }

              emit('run')

              return true
            }
          }))
        )
      ),
      EditorView.lineWrapping,
      configuration.of(settings()),
      syntaxHighlighting(
        HighlightStyle.define([
          {
            tag: tags.name,
            color: 'var(--ui-text-highlighted)'
          },
          {
            tag: [tags.comment, tags.meta],
            color: 'var(--ui-text-dimmed)'
          },
          {
            tag: tags.special(tags.variableName),
            color: 'var(--ui-info)'
          },
          {
            tag: [
              tags.propertyName,
              tags.keyword,
              tags.operator,
              tags.function(tags.variableName),
              tags.standard(tags.name)
            ],
            color: 'var(--ui-primary)'
          },
          {
            tag: [tags.string, tags.regexp],
            color: 'var(--ui-success)'
          },
          {
            tag: [tags.number, tags.bool, tags.null],
            color: 'var(--ui-warning)'
          }
        ])
      ),
      EditorView.theme({
        '&': {
          height: '100%',
          backgroundColor: 'var(--ui-bg-muted)',
          color: 'var(--ui-text-highlighted)'
        },
        '&.cm-focused': { outline: 'none' },
        '.cm-scroller': {
          overflow: 'auto',
          fontFamily: 'inherit'
        },
        '.cm-content': { padding: 'var(--spacing-space-sm) 0' },
        '.cm-gutters': {
          backgroundColor: 'var(--ui-bg-muted)',
          color: 'var(--ui-text-dimmed)',
          borderColor: 'var(--ui-border)'
        },
        '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--ui-bg-accented)' },
        '.cm-cursor': { borderLeftColor: 'var(--ui-text)' },
        '.cm-placeholder': { color: 'var(--ui-text-dimmed)' },
        '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
          backgroundColor: 'var(--ui-bg-accented)'
        }
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && update.state.doc.toString() !== value.value) {
          value.value = update.state.doc.toString()
        }
      })
    ]
  })
})
watch(value, (text) => {
  if (view && view.state.doc.toString() !== text) {
    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: text
      }
    })
  }
})
watch(
  () => [props.label, props.placeholder, props.disabled, locale.value],
  () => {
    view?.dispatch({ effects: configuration.reconfigure(settings()) })
  }
)
watch(
  () => props.language,
  (value) => {
    view?.dispatch({ effects: languageConfiguration.reconfigure(codeLanguage(value ?? 'json')) })
  }
)
onBeforeUnmount(() => view?.destroy())
</script>

<template>
  <div
    ref="container"
    :class="compact ? 'h-field' : 'h-placeholder'"
    class="min-w-none overflow-hidden rounded-md border border-default font-mono text-sm focus-within:ring focus-within:ring-primary"
  />
</template>
