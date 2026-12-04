import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler(() => getApplication().alertHooks.options())
