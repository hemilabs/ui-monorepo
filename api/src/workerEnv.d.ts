declare namespace Cloudflare {
  interface Env {
    CACHE_KV: KVNamespace
    COIN_MARKET_CAP_API_KEY?: string
    ORIGINS: string
    RPC_URL_HEMI?: string
    SENTRY_DSN?: string
    SLACK_MENTION?: string
    SLACK_WEBHOOK_URL?: string
    SUBGRAPH_API_KEY?: string
    SUBGRAPH_HEMI_SUPPLY_API_KEY?: string
    SUBGRAPH_HEMI_SUPPLY_API_URL?: string
  }
}

type Env = Cloudflare.Env
