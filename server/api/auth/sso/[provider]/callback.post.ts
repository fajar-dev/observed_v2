import { defineApplicationHandler } from '~~/server/http/application-handler'
import { completeFederation } from '~~/server/http/federation'

export default defineApplicationHandler(event => completeFederation(event, 'saml'))
