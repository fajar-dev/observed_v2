export interface DocumentationSourceMetadata {
  title: string
  description: string
  markdown: boolean
}

function plainText(value: string) {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*_]/g, '')
    .trim()
}

export function parseDocumentationSource(file: string, source: string) {
  const markdown = file.endsWith('.md')
  const heading = markdown ? source.match(/^# (.+)\r?\n/) : undefined
  const title = heading ? plainText(heading[1]!) : file.split('/').at(-1)!
  const body = markdown
    ? source.slice(heading?.[0].length || 0).trim()
    : '````json\n' + source + '\n````'
  const paragraph = body.split(/\n\s*\n/).find(block => /^[A-Za-z]/.test(block))

  return {
    title,
    markdown,
    body,
    description: markdown && paragraph ? plainText(paragraph.replace(/\s+/g, ' ')) : '',
    searchable: plainText(title + ' ' + source).toLowerCase()
  }
}

export function documentationSourceMetadata(
  file: string,
  source: string
): DocumentationSourceMetadata {
  const { title, description, markdown } = parseDocumentationSource(file, source)

  return {
    title,
    description,
    markdown
  }
}
