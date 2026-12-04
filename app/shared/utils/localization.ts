import messageKeys from '~~/i18n/message-keys.json'

/** Resolve only catalogued application copy; unknown and user-authored text stays untouched. */
export function applicationMessageKey(message: string) {
  return Object.hasOwn(messageKeys, message)
    ? messageKeys[message as keyof typeof messageKeys]
    : undefined
}
