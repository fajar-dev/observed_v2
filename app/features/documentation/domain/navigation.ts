/** Reading order shared by desktop/mobile navigation and previous/next article links. */
export const documentationNavigation = [
  {
    section: 'Overview',
    files: ['introduction.md']
  },
  {
    section: 'User guides',
    files: [
      'guides/user-manual.md',
      'guides/getting-started.md',
      'guides/authentication.md',
      'guides/overview-and-library.md',
      'guides/daily-monitoring.md',
      'guides/dashboards.md',
      'guides/dashboard-design.md',
      'guides/panels-and-queries.md',
      'guides/panel-editor.md',
      'guides/variables.md',
      'guides/realtime-monitoring.md',
      'guides/json-import.md',
      'guides/alerts.md',
      'guides/notifications.md',
      'guides/users-and-roles.md',
      'guides/activity-log.md',
      'guides/examples.md',
      'guides/troubleshooting.md',
      'guides/glossary.md'
    ]
  },
  {
    section: 'Panel guides',
    files: [
      'guides/panels/index.md',
      'guides/panels/time-series.md',
      'guides/panels/area.md',
      'guides/panels/bar.md',
      'guides/panels/metric.md',
      'guides/panels/gauge.md',
      'guides/panels/bar-gauge.md',
      'guides/panels/table.md',
      'guides/panels/sensor-map-image.md',
      'guides/panels/sensor-map-openstreetmap.md',
      'guides/panels/text.md',
      'guides/panels/image.md'
    ]
  },
  {
    section: 'Settings',
    files: [
      'settings/data-sources.md',
      'settings/alert-hooks.md',
      'settings/authentication.md',
      'settings/authentication/google.md',
      'settings/authentication/microsoft.md',
      'settings/authentication/saml.md',
      'settings/authentication/oidc.md',
      'settings/environment.md'
    ]
  },
  {
    section: 'Installation',
    files: ['installation/local.md']
  },
  {
    section: 'Operations',
    files: [
      'operations/deployment.md',
      'operations/on-premises.md',
      'operations/performance-and-capacity.md',
      'operations/releases-and-upgrades.md',
      'operations/backup-and-recovery.md',
      'operations/logging.md',
      'operations/troubleshooting.md',
      'security.md',
      'CHANGELOG.md'
    ]
  },
  {
    section: 'Architecture',
    files: ['architecture/overview.md', 'architecture/runtime-flows.md', 'architecture/database.md']
  },
  {
    section: 'Development',
    files: [
      'development/contributing.md',
      'development/isolated-environments.md',
      'development/testing.md',
      'development/extension-guide.md',
      'development/localization.md',
      'development/documentation.md',
      'development/quality-audit.md',
      'development/security-review.md'
    ]
  },
  {
    section: 'Reference',
    files: [
      'reference/api.md',
      'reference/api-conventions.md',
      'reference/data-contracts.md',
      'reference/query-behavior.md',
      'reference/query-protocol.md',
      'reference/branding-and-ui.md'
    ]
  },
  {
    section: 'AI agents',
    files: [
      'ai/README.md',
      'ai/project-map.md',
      'ai/engineering-rules.md',
      'ai/implementation-playbooks.md',
      'ai/verification-and-debugging.md',
      'ai/handoff.md'
    ]
  }
]

export const documentationSections = documentationNavigation.map(group => group.section)

const entries = documentationNavigation.flatMap(group =>
  group.files.map(file => [file, group.section] as const)
)
const sectionByFile = new Map(entries)
const orderByFile = new Map(entries.map(([file], index) => [file, index]))

export function documentationSection(file: string) {
  return sectionByFile.get(file)
}

export function documentationOrder(file: string) {
  return orderByFile.get(file) ?? Number.MAX_SAFE_INTEGER
}
