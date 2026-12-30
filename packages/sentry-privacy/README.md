# Sentry privacy

Shared address, ENS name and transaction hash redaction for Sentry events.
Import `scrubIdentifiers` for browser hooks, or spread `sentryPrivacyOptions`
into a Node or Cloudflare Worker Sentry initialization to disable automatic data
collection and scrub events, breadcrumbs, logs, metrics, spans and transactions.
Build with `pnpm build` for the `compiled` export.
