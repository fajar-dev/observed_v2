import type { ExpiringAuthStore } from '~~/server/features/auth-providers/domain/auth-provider.ports'

export class MemoryAuthStore implements ExpiringAuthStore {
  entries = new Map<
    string,
    {
      value: string
      expiresAt: Date
    }
  >()

  async put(key: string, value: string, expiresAt: Date) {
    const existing = this.entries.get(key)

    if (existing && existing.expiresAt.getTime() > Date.now()) {
      return false
    }

    this.entries.set(key, {
      value,
      expiresAt
    })

    return true
  }

  async get(key: string) {
    const entry = this.entries.get(key)

    return entry && entry.expiresAt.getTime() > Date.now() ? entry.value : null
  }

  async consume(key: string) {
    const entry = this.entries.get(key)
    this.entries.delete(key)

    return entry && entry.expiresAt.getTime() > Date.now() ? entry.value : null
  }

  async remove(key: string) {
    return this.consume(key)
  }
}
