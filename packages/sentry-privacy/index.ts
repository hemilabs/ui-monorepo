import type { Options } from '@sentry/core'

import { scrubIdentifiers } from './scrubIdentifiers.ts'

export { scrubIdentifiers } from './scrubIdentifiers.ts'

export const nodeSentryOptions = {
  beforeBreadcrumb: breadcrumb => scrubIdentifiers(breadcrumb),
  beforeSend(event) {
    const { user: _user, ...rest } = event
    if (rest.request) {
      const {
        cookies: _cookies,
        data: _data,
        headers: _headers,
        query_string: _query,
        ...request
      } = rest.request
      if (request.url) {
        request.url = request.url.split('?')[0]
      }
      rest.request = request
    }
    return scrubIdentifiers(rest)
  },
  beforeSendLog: log => scrubIdentifiers(log),
  beforeSendMetric: metric => scrubIdentifiers(metric),
  beforeSendSpan: span => scrubIdentifiers(span),
  beforeSendTransaction: event => scrubIdentifiers(event),
  dataCollection: {
    cookies: false,
    databaseQueryData: false,
    genAI: { inputs: false, outputs: false },
    graphQL: { document: false, variables: false },
    httpBodies: [],
    httpHeaders: { request: false, response: false },
    mcp: { inputs: false, outputs: false },
    queues: false,
    stackFrameVariables: false,
    urlQueryParams: false,
    userInfo: false,
  },
} satisfies Partial<Options>
