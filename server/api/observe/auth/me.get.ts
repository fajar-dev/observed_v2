import { defineApplicationHandler } from '~~/server/http/application-handler'
import { requirePrincipal } from '~~/server/http/authentication'

export default defineApplicationHandler(event => requirePrincipal(event).user)
