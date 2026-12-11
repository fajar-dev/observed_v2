// @ts-check
import semanticUi from './tooling/eslint/semantic-ui.mjs'
import withNuxt from './.nuxt/eslint.config.mjs'
import betterTailwindcss from 'eslint-plugin-better-tailwindcss'
import { getDefaultAttributes } from 'eslint-plugin-better-tailwindcss/api/defaults'

export default withNuxt(
  betterTailwindcss.configs['correctness-error'],
  {
    files: ['app/**/*.vue', 'app/**/*.ts'],
    plugins: { 'semantic-ui': semanticUi },
    rules: { 'semantic-ui/semantic-sizes': 'error' }
  },
  {
    rules: {
      'curly': ['error', 'all'],
      '@stylistic/operator-linebreak': ['error', 'before', { overrides: { '=': 'after' } }],
      'one-var': ['error', 'never'],
      '@stylistic/member-delimiter-style': [
        'error',
        {
          multiline: { delimiter: 'none' },
          singleline: { delimiter: 'semi' }
        }
      ],
      '@stylistic/lines-between-class-members': ['error', 'always'],
      '@stylistic/object-curly-newline': [
        'error',
        {
          ObjectExpression: {
            minProperties: 2,
            multiline: true,
            consistent: true
          },
          ObjectPattern: {
            minProperties: 5,
            multiline: true,
            consistent: true
          },
          ImportDeclaration: {
            minProperties: 5,
            multiline: true,
            consistent: true
          },
          ExportDeclaration: {
            minProperties: 5,
            multiline: true,
            consistent: true
          },
          TSTypeLiteral: {
            minProperties: 2,
            multiline: true,
            consistent: true
          },
          TSInterfaceBody: 'always'
        }
      ],
      '@stylistic/object-property-newline': ['error', { allowAllPropertiesOnSameLine: false }],
      '@stylistic/padding-line-between-statements': [
        'error',
        {
          blankLine: 'always',
          prev: '*',
          next: ['return', 'throw', 'if', 'for', 'while', 'switch', 'try', 'function', 'class']
        },
        {
          blankLine: 'always',
          prev: 'block-like',
          next: '*'
        },
        {
          blankLine: 'always',
          prev: 'import',
          next: '*'
        },
        {
          blankLine: 'any',
          prev: 'import',
          next: 'import'
        }
      ],
      'better-tailwindcss/no-unknown-classes': [
        'error',
        {
          ignore: [
            '^(panel-surface|panel-heading|panel-body|panel-drag-handle|panel-menu|metric-value|stat-label|query-chart|chart-plot|chart-legend|query-visualization|visualization-table|stat-grid|gauge-grid)$',
            '^documentation-(article|shell)$',
            '^grid-stack(?:-item|-item-content)?$',
            '^auth-(layout|brand|theme|story|story-content|headline|story-description|sensor-charts|signal-plot|chart-note|entry|form-container|form-content|form|form-setup|field-password|submit|providers|providers-grid|provider-separator|provider-prefix|form-heading|form-title|form-description)$'
          ]
        }
      ]
    },
    settings: {
      'better-tailwindcss': {
        entryPoint: 'app/assets/css/main.css',
        attributes: [...getDefaultAttributes(), ['^v-bind:ui$', [{ match: 'objectValues' }]]]
      }
    }
  }
)
