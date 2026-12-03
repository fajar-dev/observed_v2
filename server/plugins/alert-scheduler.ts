import { getApplicationLogger } from '~~/server/bootstrap/logging'
import { AlertScheduler } from '~~/server/features/alerts/application/alert-scheduler'
import { closeApplication, getApplication } from '~~/server/bootstrap/application'

export default defineNitroPlugin((app) => {
  const logger = getApplicationLogger()
  const scheduler = new AlertScheduler(
    () => getApplication().alerts.evaluateDueAlerts(),
    (error) => {
      logger.write('error', 'alert.scheduler_failed', { error })
      console.error('Alert evaluation failed')
    }
  )
  scheduler.start()
  logger.write('info', 'alert.scheduler_started')
  app.hooks.hook('close', async () => {
    try {
      await scheduler.stop()
      await closeApplication()
    } catch (error) {
      logger.write('error', 'application.shutdown_failed', { error })

      throw error
    } finally {
      logger.write('info', 'application.stopped')
      await logger.close()
    }
  })
})
