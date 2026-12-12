const sensitive =
  /api[-_]?key|password|secret|token|authorization|cookie|credential|recovery|otp|qr|query|sql|body|payload|headers|email|mfa.*code|^code$/i

function cleanText(value: string) {
  return value
    .replace(/([a-z][a-z\d+.-]*:\/\/)[^\s/@]+:[^\s/@]+@/gi, '$1[REDACTED]@')
    .replace(/\bBearer\s+[^\s,;]+/gi, 'Bearer [REDACTED]')
    .replace(
      /\b((?:app[-_])?(?:x[-_])?api[-_]?key|password|secret|token|authorization|cookie|credential|code)\s*[:=]\s*[^\s,;]+/gi,
      '$1=[REDACTED]'
    )
    .slice(0, 1024)
}

/** Never serialize Error messages/causes: upstream errors can contain credentials or query text. */
export function sanitizeLogData(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  try {
    if (depth > 5) {
      return '[Truncated]'
    }

    if (value instanceof Error) {
      const code = (value as Error & { code?: unknown }).code

      const stack = value.stack || ''
      const messageOffset = value.message ? stack.indexOf(value.message) : -1
      const frames = stack.slice(
        messageOffset >= 0 ? messageOffset + value.message.length : stack.indexOf('\n') + 1
      )

      return {
        type: value.name.replace(/[^a-z0-9_.-]/gi, '').slice(0, 100),
        ...(typeof code === 'string' && /^[A-Z0-9_]{2,64}$/.test(code) ? { code } : {}),
        frames: frames
          .split('\n')
          .filter(line => /^\s+at /.test(line))
          .slice(0, 8)
          .map(cleanText)
      }
    }

    if (typeof value === 'string') {
      return cleanText(value)
    }

    if (typeof value === 'bigint') {
      return value.toString()
    }

    if (value === null || typeof value === 'number' || typeof value === 'boolean') {
      return value
    }

    if (typeof value !== 'object') {
      return undefined
    }

    if (seen.has(value)) {
      return '[Circular]'
    }

    seen.add(value)

    if (Array.isArray(value)) {
      return value.slice(0, 30).map(item => sanitizeLogData(item, depth + 1, seen))
    }

    if (
      Object.getPrototypeOf(value) !== Object.prototype
      && Object.getPrototypeOf(value) !== null
    ) {
      return '[Object]'
    }

    return Object.fromEntries(
      Object.entries(value)
        .slice(0, 40)
        .map(([key, item]) => [
          key.slice(0, 100),
          sensitive.test(key) ? '[REDACTED]' : sanitizeLogData(item, depth + 1, seen)
        ])
    )
  } catch {
    return '[Unserializable]'
  }
}
