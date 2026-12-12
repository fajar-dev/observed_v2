import { documentationMetadataPlugin } from './tooling/docs/metadata-plugin'
import { assertClientChunkBudget } from './tooling/release/client-chunk-budget'
import { readFileSync } from 'node:fs'
import { product } from './shared/config/product'

const bundledLicenses = [
  {
    name: 'echarts',
    files: ['LICENSE', 'NOTICE']
  },
  {
    name: 'zrender',
    files: ['LICENSE']
  },
  {
    name: 'html-to-image',
    files: ['LICENSE']
  },
  {
    name: 'leaflet',
    files: ['LICENSE']
  },
  {
    name: '@vue-leaflet/vue-leaflet',
    files: ['LICENSE']
  },
  {
    name: 'swagger-ui-dist',
    files: ['LICENSE', 'NOTICE', 'swagger-ui-bundle.js.LICENSE.txt']
  }
].map(({ name, files }) => ({
  module: `/${name}/`,
  comment: `/*! ${name}\n${files
    .map(file => readFileSync(new URL(`./node_modules/${name}/${file}`, import.meta.url), 'utf8'))
    .join('\n')
    .replaceAll('*/', '* /')
    .trim()}\n*/\n`
}))

function licenseComments(moduleIds: string[]) {
  return bundledLicenses
    .filter(license => moduleIds.some(id => id.includes(license.module)))
    .map(license => license.comment)
    .join('')
}

// Teach Nuxt UI's class merger the same semantic scales that Tailwind compiles.
const semanticTheme: Record<string, string[]> = {}

for (const [, namespace, name] of readFileSync(
  new URL('./app/assets/styles/tokens.css', import.meta.url),
  'utf8'
).matchAll(/--(spacing|text|radius|shadow|font|leading|container|blur|ease)-([\w-]+):/g)) {
  const scale = (semanticTheme[namespace!] ??= [])
  scale.push(name!)
}

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@comark/vue', '@nuxt/eslint', '@nuxt/ui', '@nuxtjs/i18n', '@nuxtjs/leaflet'],
  ssr: false,

  components: [
    {
      path: '~/shared/components',
      pathPrefix: false
    },
    {
      path: '~/features',
      pattern: '**/*.vue',
      pathPrefix: false
    }
  ],
  imports: { dirs: ['shared/composables', 'shared/utils', 'features/**/composables'] },

  devtools: {
    enabled: false
  },
  app: {
    head: {
      title: product.title,
      htmlAttrs: { lang: product.language },
      meta: [
        {
          name: 'description',
          content: product.description
        },
        {
          name: 'application-name',
          content: product.name
        },
        {
          name: 'apple-mobile-web-app-title',
          content: product.name
        },
        {
          name: 'theme-color',
          content: product.themeColor
        },
        {
          name: 'robots',
          content: 'noindex, nofollow'
        },
        {
          property: 'og:site_name',
          content: product.name
        },
        {
          property: 'og:type',
          content: 'website'
        },
        {
          property: 'og:title',
          content: product.title
        },
        {
          property: 'og:description',
          content: product.description
        },
        {
          property: 'og:locale',
          content: product.locale
        },
        {
          name: 'twitter:card',
          content: 'summary'
        },
        {
          name: 'twitter:title',
          content: product.title
        },
        {
          name: 'twitter:description',
          content: product.description
        }
      ],
      link: [
        {
          rel: 'icon',
          href: '/favicon.ico'
        },
        {
          rel: 'apple-touch-icon',
          href: '/icons/icon_192x192.png'
        },
        {
          rel: 'manifest',
          href: '/site.webmanifest'
        }
      ]
    }
  },

  css: ['~/assets/css/main.css'],
  colorMode: {
    preference: 'system',
    fallback: 'light'
  },
  appConfig: {
    ui: {
      tv: { twMergeConfig: { extend: { theme: semanticTheme } } }
    }
  },
  sourcemap: {
    server: false,
    client: false
  },

  compatibilityDate: '2026-06-30',

  nitro: {
    errorHandler: '~~/server/http/error-handler.ts',
    preset: 'bun',
    externals: {
      inline: [
        'devalue',
        '@node-saml/node-saml',
        'xml-crypto',
        'xml-encryption',
        'xml2js',
        'xmlbuilder',
        'xpath',
        '@xmldom/xmldom',
        '@xmldom/is-dom-node',
        'sax'
      ]
    },
    minify: true,
    sourceMap: false
  },
  vite: {
    plugins: [
      documentationMetadataPlugin(),
      {
        name: 'observed-client-chunk-budgets',
        enforce: 'post',
        apply: 'build',
        generateBundle(_options, bundle) {
          for (const chunk of Object.values(bundle)) {
            if (chunk.type === 'chunk') {
              assertClientChunkBudget(chunk.fileName, chunk.code, Object.keys(chunk.modules))
            }
          }
        }
      },
      {
        name: 'preserve-bundled-licenses',
        augmentChunkHash(chunk) {
          return licenseComments(chunk.moduleIds)
        },
        generateBundle(_options, bundle) {
          for (const chunk of Object.values(bundle)) {
            if (chunk.type === 'chunk') {
              chunk.code = licenseComments(chunk.moduleIds) + chunk.code
            }
          }
        }
      }
    ],
    optimizeDeps: {
      include: [
        '@codemirror/lang-json',
        '@codemirror/lang-sql',
        '@codemirror/language',
        '@codemirror/state',
        '@codemirror/view',
        '@lezer/highlight',
        'codemirror',
        'echarts/charts',
        'echarts/components',
        'echarts/core',
        'protobufjs/minimal.js',
        'echarts/renderers',
        'gridstack',
        'html-to-image',
        'zod',
        'leaflet',
        '@vue-leaflet/vue-leaflet',
        'swagger-ui-dist/swagger-ui-bundle.js',
        'beautiful-mermaid > elkjs/lib/elk.bundled.js'
      ]
    },
    build: {
      chunkSizeWarningLimit: 2000,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'documentation-reference-content',
                test: /\/docs\/(reference|development)\/.*\?raw/,
                priority: 100
              },
              {
                name: 'chart-canvas-vendor',
                test: /node_modules\/zrender\//,
                priority: 100
              },
              {
                name: 'chart-engine-vendor',
                test: /node_modules\/echarts\//,
                priority: 90
              },
              {
                name: 'ui-selection-vendor',
                test: /node_modules\/reka-ui\/dist\/(Combobox|Listbox|Select)\//,
                priority: 50
              },
              {
                name: 'documentation-layout-vendor',
                test: /node_modules\/elkjs\//,
                priority: 100
              },
              {
                name: 'swagger-ui-vendor',
                test: /node_modules\/swagger-ui-dist\//,
                priority: 100
              }
            ]
          }
        }
      },
      minify: true,
      sourcemap: false
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },
  i18n: {
    defaultLocale: 'en',
    strategy: 'no_prefix',
    detectBrowserLanguage: false,
    locales: [
      {
        code: 'en',
        language: 'en',
        name: 'English',
        file: 'en.json'
      },
      {
        code: 'id',
        language: 'id',
        name: 'Bahasa Indonesia',
        file: 'id.json'
      }
    ]
  },
  icon: {
    provider: 'server',
    serverBundle: { collections: ['lucide'] },
    fallbackToApi: false
  }
})
