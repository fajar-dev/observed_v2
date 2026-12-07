import { json } from '@codemirror/lang-json'
import { styleTags, tags } from '@lezer/highlight'
import { SQLDialect } from '@codemirror/lang-sql'
import { fluxLanguage } from './flux-language'

export type CodeLanguage = 'json' | 'flux' | 'influxql'

const influxQL = SQLDialect.define({
  keywords: `all alter any as asc begin by create continuous database databases default delete desc
    destinations diagnostics distinct drop duration end every explain field for from future grant
    grants group groups in inf insert into key keys kill limit show measurement measurements name
    offset on order password past policy policies privileges queries query read replication resample
    retention revoke select series set shard shards slimit soffset stats subscription subscriptions
    tag to user users values where with write and or fill tz`.replace(/\s+/g, ' '),
  builtin: `now time count distinct integral mean median mode spread stddev sum first last min max
    bottom top percentile sample derivative non_negative_derivative difference non_negative_difference
    moving_average cumulative_sum elapsed holt_winters holt_winters_with_fit abs acos asin atan atan2
    ceil cos exp floor ln log log2 log10 pow round sin sqrt tan`.replace(/\s+/g, ' '),
  types: 'float integer unsigned string boolean',
  backslashEscapes: true,
  identifierQuotes: '"',
  specialVar: '$',
  slashComments: false
}).configureLanguage(
  {
    props: [
      styleTags({
        QuotedIdentifier: tags.propertyName,
        SpecialVar: tags.special(tags.variableName)
      })
    ]
  },
  'influxql'
)

export function codeLanguage(language: CodeLanguage) {
  if (language === 'flux') {
    return fluxLanguage
  }

  if (language === 'influxql') {
    return influxQL.language
  }

  return json()
}
