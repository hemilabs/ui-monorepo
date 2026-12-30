import type { ConsoleLevel } from '@sentry/core'
import { consoleLoggingIntegration, init } from '@sentry/node'
import config from 'config'
import { sentryPrivacyOptions } from 'sentry-privacy'

const { dsn, loggingLevels } = config.get<{
  dsn?: string
  loggingLevels: ConsoleLevel[]
}>('sentry')

if (dsn) {
  init({
    ...sentryPrivacyOptions,
    dsn,
    environment: process.env.NODE_ENV || 'development',
    integrations: [consoleLoggingIntegration({ levels: loggingLevels })],
  })
}
