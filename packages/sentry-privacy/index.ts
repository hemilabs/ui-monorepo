import type { Event, Options } from '@sentry/core'

import { scrubIdentifiers } from './scrubIdentifiers.ts'

export { scrubIdentifiers } from './scrubIdentifiers.ts'

const removeCulture = function <T extends Event>(event: T) {
  if (!event.contexts?.culture) {
    return event
  }
  const { culture: _culture, ...contexts } = event.contexts
  return { ...event, contexts }
}

const removeUserAgent = function <T extends Event>(event: T) {
  const trace = event.contexts?.trace
  if (!trace?.data) {
    return event
  }
  const { 'user_agent.original': _userAgent, ...data } = trace.data
  return {
    ...event,
    contexts: { ...event.contexts, trace: { ...trace, data } },
  }
}

export const sentryPrivacyOptions = {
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
    return scrubIdentifiers(removeCulture(rest))
  },
  beforeSendLog: log => scrubIdentifiers(log),
  beforeSendMetric: metric => scrubIdentifiers(metric),
  beforeSendSpan(span) {
    // The Cloudflare SDK adds these even if dataCollection is off
    const {
      'culture.timezone': _timezone,
      'user_agent.original': _userAgent,
      ...attributes
    } = span.attributes ?? {}
    return scrubIdentifiers({ ...span, attributes })
  },
  beforeSendTransaction: event =>
    scrubIdentifiers(removeUserAgent(removeCulture(event))),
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
