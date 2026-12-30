import type { ConsoleLevel } from '@sentry/core'
import { consoleLoggingIntegration, init } from '@sentry/node'
import { sentryPrivacyOptions } from 'sentry-privacy'

import { config } from './config.ts'

const { dsn, loggingLevels } = config.get('sentry')

if (dsn) {
  init({
    ...sentryPrivacyOptions,
    dsn,
    environment: process.env.NODE_ENV || 'development',
    integrations: [
      consoleLoggingIntegration({ levels: loggingLevels as ConsoleLevel[] }),
    ],
  })
}
