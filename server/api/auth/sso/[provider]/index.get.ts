import { defineApplicationHandler } from '~~/server/http/application-handler'
import { beginFederation } from '~~/server/http/federation'

export default defineApplicationHandler(event => beginFederation(event))
