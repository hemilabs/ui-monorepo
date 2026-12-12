import type { Address } from 'viem'

export type PriceClass = 'BTC' | 'ETH' | 'HEMI' | 'Stablecoin'

type TvlToken = {
  address: Address
  decimals: number
  priceClass: PriceClass
  symbol: string
}

export const tvlTokens: TvlToken[] = [
  {
    address: '0x5B6d6D09F425da2a816D1cDBabd049449Ae8d8e6',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'BGBTC',
  },
  {
    address: '0x1596bE338B999E2376675C908168A7548C8B0525',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'cbBTC',
  },
  {
    address: '0x6c851F501a3F24E29A8E39a29591cddf09369080',
    decimals: 18,
    priceClass: 'Stablecoin',
    symbol: 'DAI',
  },
  {
    address: '0xc4a20a608616F18aA631316eEDa9Fb62d089361e',
    decimals: 18,
    priceClass: 'Stablecoin',
    symbol: 'FRAX',
  },
  {
    address: '0xfB2E53fAac872e875fbf2cf21ed9372f4422aa95',
    decimals: 18,
    priceClass: 'Stablecoin',
    symbol: 'mooStakeDao-VUSD-crvUSD',
  },
  {
    address: '0xe3C0FF176eF92FC225096C6d1788cCB818808b35',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'oBTC',
  },
  {
    address: '0xF469fBD2abcd6B9de8E169d128226C0Fc90a012e',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'pumpBTC',
  },
  {
    address: '0xB5686c4f60904Ec2BDA6277d6FE1F7cAa8D1b41a',
    decimals: 18,
    priceClass: 'ETH',
    symbol: 'rETH',
  },
  {
    address: '0xb4818BB69478730EF4e33Cc068dD94278e2766cB',
    decimals: 18,
    priceClass: 'Stablecoin',
    symbol: 'satUSD',
  },
  {
    address: '0xf6718b2701D4a6498eF77D7c152b2137Ab28b8A3',
    decimals: 18,
    priceClass: 'BTC',
    symbol: 'stBTC',
  },
  {
    address: '0xD8D63De3b64bd06d99F8F5AD8B78Ed2fE7525eC0',
    decimals: 18,
    priceClass: 'BTC',
    symbol: 'svetBTC',
  },
  {
    address: '0xfe875CC86cC6BC2E93ab330D6b2c408C3Cd79710',
    decimals: 18,
    priceClass: 'Stablecoin',
    symbol: 'sVUSD',
  },
  {
    address: '0x12B6e6FC45f81cDa81d2656B974E8190e4ab8D93',
    decimals: 18,
    priceClass: 'BTC',
    symbol: 'tBTC',
  },
  {
    address: '0x8970a6A9Eae065aA81a94E86ebCAF4F3d4dd6DA1',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'ynCoBTCk',
  },
  {
    address: '0xc3eACf0612346366Db554C991D7858716db09f58',
    decimals: 18,
    priceClass: 'ETH',
    symbol: 'rsETH',
  },
  {
    address: '0x78E26E8b953C7c78A58d69d8B9A91745C2BbB258',
    decimals: 18,
    priceClass: 'BTC',
    symbol: 'uBTC',
  },
  {
    address: '0x6A9A65B84843F5fD4aC9a0471C4fc11AFfFBce4a',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'enzoBTC',
  },
  {
    address: '0x8154Aaf094c2f03Ad550B6890E1d4264B5DdaD9A',
    decimals: 18,
    priceClass: 'BTC',
    symbol: 'iBTC',
  },
  {
    address: '0x93919784C523f39CACaa98Ee0a9d96c3F32b593e',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'brBTC',
  },
  {
    address: '0xe85411C030fB32A9D8b14Bbbc6CB19417391F711',
    decimals: 18,
    priceClass: 'BTC',
    symbol: 'suBTC',
  },
  {
    address: '0xF9775085d726E782E83585033B58606f7731AB18',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'uniBTC',
  },
  {
    address: '0x027a9d301FB747cd972CFB29A63f3BDA551DFc5c',
    decimals: 18,
    priceClass: 'ETH',
    symbol: 'egETH',
  },
  {
    address: '0xC93B7aae2802f57eb9D98E2B6a68217d75a0658c',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'nBTC',
  },
  {
    address: '0x9BFA177621119e64CecbEabE184ab9993E2ef727',
    decimals: 18,
    priceClass: 'BTC',
    symbol: 'M-BTC',
  },
  {
    address: '0x623F2774d9f27B59bc6b954544487532CE79d9DF',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'bfBTC',
  },
  {
    address: '0x0Af3EC6F9592C193196bEf220BC0Ce4D9311527D',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'mBTC',
  },
  {
    address: '0xAA40c0c7644e0b2B224509571e10ad20d9C4ef28',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'hemiBTC',
  },
  {
    address: '0x03C7054BCB39f7b2e5B2c7AcB37583e32D70Cfa3',
    decimals: 8,
    priceClass: 'BTC',
    symbol: 'WBTC',
  },
  {
    address: '0xad11a8BEb98bbf61dbb1aa0F6d6F2ECD87b35afA',
    decimals: 6,
    priceClass: 'Stablecoin',
    symbol: 'USDC',
  },
  {
    address: '0xbB0D083fb1be0A9f6157ec484b6C79E0A4e31C2e',
    decimals: 6,
    priceClass: 'Stablecoin',
    symbol: 'USDT',
  },
  {
    address: '0x7A06C4AeF988e7925575C50261297a946aD204A8',
    decimals: 18,
    priceClass: 'Stablecoin',
    symbol: 'VUSD',
  },
  {
    address: '0x99e3dE3817F6081B2568208337ef83295b7f591D',
    decimals: 18,
    priceClass: 'HEMI',
    symbol: 'HEMI',
  },
  {
    address: '0xaFB068838136358CFa6B54BEa580B86DF70BBA7f',
    decimals: 18,
    priceClass: 'BTC',
    symbol: 'esBTC',
  },
]
