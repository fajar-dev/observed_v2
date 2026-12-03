import { identitySchema } from './schema/identity'
import { resourcesSchema } from './schema/resources'
import { notificationsSchema } from './schema/notifications'

/** Complete current model, used by the baseline migration. */
export const applicationSchema = `${identitySchema}${resourcesSchema}${notificationsSchema}`
