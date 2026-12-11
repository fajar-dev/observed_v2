# Terms and concepts

Use this glossary when a control or guide refers to an unfamiliar term.

| Term | Meaning in Observed |
| --- | --- |
| SHMS | Structural Health Monitoring System; Observed visualizes sensor readings and evaluates configured monitoring conditions |
| Structure | The monitored structure identified by your dashboard names, source tags, or filters; not a separate managed resource in Observed |
| Sensor reading | A timestamped measurement supplied by your acquisition and ingestion system |
| Dashboard | A saved collection of panels, variables, and layout settings |
| Panel | One visualization or content block within a dashboard |
| Row | A collapsible group of panels with its own desktop width |
| Draft | Unsaved dashboard changes, including applied panel changes |
| Apply panel | Copy panel-editor changes into the dashboard draft |
| Save dashboard | Persist the complete draft |
| Revision / version | A saved configuration state used for conflict checks and restoration |
| Data source | A configured connection used to query readings |
| Measurement / field / tag | Source-side names identifying the measurement, value, and filtering attributes |
| Query | A request selecting readings from a source; one query may return several sensor series |
| Series label | A presentation name set in the query form, with optional sensor-tag templates |
| Palette | Coordinated series colors inherited from the dashboard unless a panel overrides them |
| Calculation / reducer | A summary such as latest value, mean, minimum, or maximum |
| Time range | The interval of readings requested by a dashboard, panel, or alert |
| Refresh interval | How frequently a visible dashboard repeats its queries |
| Variable | A reusable dashboard selection used by linked queries or sources |
| Legend | Labels identifying chart series, sometimes with summary calculations |
| Threshold | A numeric condition using >, ≥, < or ≤, shown as limits or value colors for the visualization. Rules may be scoped to panel/query/field/marker; alert conditions remain separate |
| Value mapping | Display text/color for an exact value, numeric range, or returned null |
| Null | A missing value in a returned result; different from an entirely empty result |
| Field override | Display settings applied to one field instead of inherited panel defaults |
| Alert rule | A saved query, numeric condition, evaluation schedule, and optional Email/Telegram delivery |
| Pending period | Time a true alert condition must persist before Firing |
| Firing | An alert condition that has triggered after its pending period |
| Recovery | A return to Normal after Firing, producing a recovery event |
| Pause | Stop a rule's scheduled evaluations |
| Mute | Continue evaluation while suppressing notification delivery during a period |
| Inbox | Shared firing/recovery history for all signed-in users |
| Alert pop-up / toast | An on-screen notification, separate from inbox history and email |
| Alert Hook | An administrator-managed Email/Telegram connection and reusable destination list |
| Role | Admin, Editor, or Viewer; defines the kinds of actions an account can perform |
| Role | Admin, Editor, or Viewer capabilities shared across all monitoring resources |
| MFA | Optional extra local sign-in verification using an authenticator |
| Recovery code | A single-use alternative to an authenticator code |
| Session | A signed-in browser/device entry that can be revoked |
| Kiosk | Dashboard presentation without the global application shell; still requires access |
| JSON export | A portable dashboard configuration, not a database backup |
| Truncated result | A response limited before all possible query rows could be included |

For complete workflows, see [getting started](getting-started.md), [examples](examples.md), and [troubleshooting](troubleshooting.md).
