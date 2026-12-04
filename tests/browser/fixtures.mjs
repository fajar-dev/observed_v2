import { randomUUID } from 'node:crypto'

const source = {
  id: randomUUID(),
  name: 'Metrics',
  url: 'http://influx.example.test:8086',
  queryLanguage: 'flux',
  organization: 'test',
  database: 'metrics',
  hasSecret: true
}
const first = {
  recipientCount: 1,
  type: 'email',
  recipients: ['analyst@example.test'],

  id: randomUUID(),
  name: 'Operations',
  host: 'smtp.example.test',
  port: 587,
  security: 'starttls',
  username: 'alerts@example.test',
  fromAddress: 'alerts@example.test',
  fromName: 'Observed',
  hasSecret: true
}
const second = {
  ...first,
  id: randomUUID(),
  name: 'On call'
}
const options = {
  unit: 'none',
  decimals: 2,
  color: '#356f9f',
  legend: true,
  fill: 15,
  lineWidth: 2,
  reducer: 'last',
  thresholds: [],
  hiddenFields: [],
  renameFields: {},
  fieldOrder: [],
  fieldUnits: {},
  rightAxisFields: [],
  text: ''
}
const dashboard = {
  id: randomUUID(),
  name: 'Infrastructure',
  description: '',
  range: '1h',
  refresh: 0,
  revision: 1,
  folder: 'Infrastructure',
  updatedAt: new Date().toISOString(),
  panels: [
    {
      id: randomUUID(),
      title: 'CPU',
      type: 'line',
      span: 12,
      height: 8,
      dataSourceId: source.id,
      query: 'cpu',
      additionalQueries: [],
      options
    }
  ]
}
const alert = {
  id: randomUUID(),
  name: 'CPU usage',
  dataSourceId: source.id,
  query: 'cpu',
  range: '5m',
  enabled: true,
  interval: 60,
  threshold: 80,
  operator: 'gt',
  reducer: 'last',
  field: '',
  delivery: {
    method: 'email',
    emailHookId: first.id
  }
}
export const state = {
  source,
  first,
  second,
  dashboard,
  alert
}
