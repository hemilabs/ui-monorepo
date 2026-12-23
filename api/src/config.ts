export const config = {
  coinMarketCapIds: [
    'BTC:1',
    'FRXUSD:36039',
    'HEMI:38159',
    'USDC:3408',
    'USDT:825',
  ],
  coinMarketCapSlugs: [
    'aave',
    'bitcoin',
    'bnb',
    'chainlink',
    'coinbase-wrapped-btc',
    'compound',
    'ethereum',
    'frax',
    'frax-usd',
    'hemi',
    'layerzero',
    'lumerin',
    'maker',
    'merlin-chain-m-btc',
    'metronome',
    'multi-collateral-dai',
    'pumpbtc',
    'rocket-pool-eth',
    'sushiswap',
    'tbtc-token',
    'tether',
    'tether-gold',
    'uniswap',
    'usd-coin',
    'weth',
    'wrapped-bitcoin',
  ],
  maxBlocksBehind: 4,
  subgraph: {
    apiUrl: 'https://gateway.thegraph.com/api',
    origin: 'https://app.hemi.xyz',
    stake: {
      mainnet: '7qiewFZ7UyDpj3gyNaCDUk55NqHLdbjWQLduS5dcYfQ4',
      testnet: 'DNdeC2WA2bYLJx3qAv2VXG2qmW7AsgVT5byGnPjzAnY5',
    },
    tunnel: {
      btcDeposits: {
        mainnet: '7jyx9Ai7y9EYsbxesiPv9fNMaSGYih9NVjUH5UwunA6R',
        testnet: 'B1ekut9efcHoJvC5ve2KwU9uxi1FX5b2Qf7SoFkiKJkf',
      },
      deposits: {
        mainnet: '443cSh2tPs3qSCvNehnGd7hkya4MPoH7FEYdsDXQeYeY',
        testnet: '6UZDgKugh5wBXwPeJ7K5EfFmvaH8dvEv5s8XNwgWo934',
      },
      withdrawalProofs: {
        mainnet: '7B7h8up4FdvVAtBgzgG7rWQkW3kd8W6a73L89efr9o9k',
        testnet: '6aTMqKg6Et48FzbAL9uYu8GZGoCMwYE9qWWTXpXmwgDR',
      },
      withdrawals: {
        mainnet: '77x4fbDsVMm66pGUWBfVMzsUDec71eNSfHb1PeMhxKco',
        testnet: 'VNKvTQZiMR4awsoKuB7eRYJBrrQ1Aq3yvCKhW7N22a6',
      },
    },
    veHemi: {
      mainnet: '56TUB5qxv2zED5z1vhbCwgj9z2jXbYYwVAo2wmKznruZ',
      testnet: 'HFj92373tN3eEdEtYqsWmVftpwhshRGzfwgzg9eG3W7S',
    },
  },
  supply: {
    corrections: [
      {
        amount: '682839038000000000000000000',
        from: '2025-09-23',
        source:
          'Off-chain treasury 504,010,712 + Binance campaigns 178,828,326',
      },
      {
        amount: '562839038000000000000000000',
        from: '2026-09-14',
        source:
          'Off-chain treasury 384,010,712 + Binance campaigns 178,828,326',
      },
    ],
    merkleLocked: 50,
  },
}
