import { formatApiSuccess, formatApiFailure } from '../../../server/http/response-formatter.ts'

/** Model server paging in browser fixtures; production clients never accept legacy array responses. */
const recordsByContext = new WeakMap()
const collections = new Set([
  'dashboards',
  'alert-rules',
  'data-sources',
  'alert-hooks',
  'dashboard-folders',
  'users',
  'auth/sessions'
])

export function fixturePage(path, records, params) {
  let items = ['dashboards', 'alert-rules'].includes(path)
    ? records.filter(item =>
        params.get('lifecycle') === 'deleted' ? !!item.deletedAt : !item.deletedAt
      )
    : records
  const q = (params.get('q') || '').trim().toLowerCase()

  if (q) {
    items = items.filter(item =>
      [
        item.name,
        item.description,
        item.summary,
        item.email,
        item.role,
        item.url,
        item.type,
        item.userAgent,
        ...(item.recipients || []),
        ...(item.chatIds || [])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
  }

  if (params.has('folder')) {
    items = items.filter(item => (item.folder || '') === params.get('folder'))
  }

  if (params.has('type')) {
    items = items.filter(item => item.type === params.get('type'))
  }

  if (params.has('role')) {
    items = items.filter(item => item.role === params.get('role'))
  }

  if (params.has('enabled')) {
    items = items.filter(item => item.enabled === (params.get('enabled') === 'true'))
  }

  if (params.has('state')) {
    items = items.filter(
      item =>
        (!item.enabled ? 'paused' : item.evaluation?.state || 'unevaluated') === params.get('state')
    )
  }

  const sort = params.get('sort') || 'updated'
  const field = sort === 'name' ? 'name' : sort === 'created' ? 'createdAt' : 'updatedAt'
  items = [...items].sort(
    (a, b) =>
      (path === 'auth/sessions' ? Number(b.current) - Number(a.current) : 0)
      || (params.get('order') === 'asc' ? 1 : -1)
      * String(a[field] || '').localeCompare(String(b[field] || ''))
      || a.id.localeCompare(b.id)
  )
  const page = Number(params.get('page') || 1)
  const limit = Number(params.get('limit') || 10)
  const total = items.length
  items = items.slice((page - 1) * limit, page * limit).map((item) => {
    if (path === 'dashboards') {
      return {
        id: item.id,
        deletedAt: item.deletedAt ?? null,
        name: item.name,
        description: item.description || '',
        folder: item.folder || '',
        revision: item.revision || 1,
        updatedAt: item.updatedAt
      }
    }

    if (/\/versions$/.test(path)) {
      return {
        id: item.id,
        revision: item.snapshot.revision || 1,
        name: item.snapshot.name,
        updatedAt: item.updatedAt
      }
    }

    if (path === 'alert-rules') {
      const summary = Object.fromEntries(
        Object.entries(item).filter(
          ([key]) =>
            ![
              'query',
              'dataSourceId',
              'range',
              'from',
              'to',
              'variables',
              'field',
              'timestampField',
              'evaluationHistory'
            ].includes(key)
        )
      )

      return {
        ...summary,
        dataSource: {
          id: item.dataSourceId,
          name: item.sourceName || 'Metrics'
        }
      }
    }

    return item
  })

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  }
}

export function fulfillApi(route, options) {
  const fulfill = (value) => {
    if (value.response || (!('json' in value) && value.status !== 204)) {
      return route.fulfill(value)
    }

    const status = value.status === 204 ? 200 : value.status || 200
    const json =
      status >= 400
        ? formatApiFailure({
            statusCode: status,
            statusMessage: value.json?.statusMessage,
            data: value.json?.data
          })
        : formatApiSuccess(value.json ?? null, status)

    return route.fulfill({
      ...value,
      status,
      json
    })
  }

  const request = route.request()
  const url = new URL(request.url())

  // Vite dependency paths can also contain /api/; never mock development modules.
  if (url.pathname.startsWith('/_nuxt/') && !options.response) {
    return route.fallback()
  }

  const path = url.pathname.replace('/api/', '')

  if (path.startsWith('_nuxt_icon/')) {
    return options.response ? fulfill(options) : route.fallback()
  }

  if (
    request.method() !== 'GET'
    || !url.pathname.startsWith('/api/')
    || !Array.isArray(options.json)
    || (options.status && options.status >= 400)
  ) {
    return fulfill(options)
  }

  if (path.endsWith('/options')) {
    const optionsOnly = options.json.map(item =>
      path === 'data-sources/options'
        ? {
            id: item.id,
            name: item.name,
            queryLanguage: item.queryLanguage
          }
        : path === 'dashboard-folders/options'
          ? {
              id: item.id,
              name: item.name
            }
          : {
              id: item.id,
              name: item.name,
              type: item.type,
              recipientCount: item.recipientCount ?? (item.recipients ?? item.chatIds ?? []).length
            }
    )

    return fulfill({
      ...options,
      json: optionsOnly
    })
  }

  const context = request.frame().page().context()
  let records = recordsByContext.get(context)

  if (!records) {
    records = new Map()
    recordsByContext.set(context, records)
  }

  if (collections.has(path) || /^dashboards\/[^/]+\/versions$/.test(path)) {
    for (const item of options.json) {
      records.set(path + '/' + item.id, item)
    }

    return fulfill({
      ...options,
      json: fixturePage(path, options.json, url.searchParams)
    })
  }

  if (!options.json.length && records.has(path)) {
    return fulfill({
      ...options,
      json: records.get(path)
    })
  }

  return fulfill(options)
}
