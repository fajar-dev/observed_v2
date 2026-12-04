# Localization

Observed supports English (`en`, the default) and Indonesian (`id`) using `@nuxtjs/i18n`. Nuxt UI follows the selected module locale automatically through `UApp`, including built-in component labels and calendar behavior. Routes use `no_prefix`: changing language never changes resource URLs, route identifiers, or API contracts.

The shared Language menu appears beside Appearance in the desktop sidebar footer, mobile header and documentation/Swagger header. Authentication has no preference controls and continues to use the last saved language and appearance. It offers English and Bahasa Indonesia. Browser storage under `observed-language` remembers the last choice across reloads, sign-out, and later visits. Fresh browsers always start in English, independent of their device language. An unsupported stored value falls back to English.

## Catalogs and application code

- [English JSON](../../i18n/locales/en.json) and [Indonesian JSON](../../i18n/locales/id.json) contain matching feature sections and message keys.
- [Module configuration](../../i18n/i18n.config.ts) defines the English fallback.
- [Initialization](../../app/plugins/localization.ts) restores the preference and synchronizes browser storage, client validation, and display formatting.
- [useLocalization](../../app/shared/composables/useLocalization.ts) exposes the module translator and locale switcher. Its static-option adapters translate only application-owned label catalogs while retaining their values.
- Shared form validation translates feedback at the presentation boundary; shared/backend validation rules remain unchanged.

Use semantic message keys and named interpolation parameters. Translate complete messages rather than assembling language-specific word order from fragments. Keep both catalogs aligned when adding copy, then run `bun run localization:generate` to refresh the generated source-message lookup. It is separate from the compiled locale files because Nuxt I18n transforms those into message functions. The catalog tests verify identical keys, non-empty translations, and matching interpolation parameters.

User-authored names, descriptions, query text, identifiers, units, and saved resource definitions are preserved. Technical documentation articles, Swagger's generated specification, server API diagnostics, and email templates remain in English; their surrounding application controls are localized. The selected UI language does not change the configured application time zone or SQL schema.

See the official [Nuxt UI i18n integration](https://ui.nuxt.com/docs/getting-started/integrations/i18n/nuxt) and [Nuxt I18n options](https://i18n.nuxtjs.org/docs/api/options/) for framework behavior.
