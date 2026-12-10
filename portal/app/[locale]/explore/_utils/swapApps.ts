import { type EventWithoutData } from 'app/analyticsEvents'

import brownFiLogo from '../_images/brownFi.svg'
import dodoLogo from '../_images/dodo.png'
import dzapLogo from '../_images/dzap.png'
import eisenLogo from '../_images/eisen.png'
import izumiLogo from '../_images/izumi.png'
import jumperLogo from '../_images/jumper.svg'
import lunarFiLogo from '../_images/lunarFi.svg'
import okuLogo from '../_images/oku.png'
import oneDeltaLogo from '../_images/oneDelta.png'
import sushiLogo from '../_images/sushi.png'

type SwapApp = {
  category: 'aggregator' | 'dex' | 'dex-uniswap'
  event: EventWithoutData
  href: string
  logo: string
  name: string
}

export const swapApps: SwapApp[] = [
  {
    category: 'aggregator',
    event: 'nav - jumper',
    href: 'https://jumper.xyz/?fromChain=43111&toChain=43111',
    logo: jumperLogo,
    name: 'Jumper',
  },
  {
    category: 'aggregator',
    event: 'nav - dzap',
    href: 'https://app.dzap.io/trade',
    logo: dzapLogo,
    name: 'Dzap',
  },
  {
    category: 'aggregator',
    event: 'nav - 1delta',
    href: 'https://app.1delta.io/swap?chain=hemi',
    logo: oneDeltaLogo,
    name: '1delta',
  },
  {
    category: 'aggregator',
    event: 'nav - eisen',
    href: 'https://eisenfinance.com',
    logo: eisenLogo,
    name: 'Eisen',
  },
  {
    category: 'aggregator',
    event: 'nav - lunarfi',
    href: 'https://lunarfinance.io/',
    logo: lunarFiLogo,
    name: 'LunarFi',
  },
  {
    category: 'dex',
    event: 'nav - sushi',
    href: 'https://www.sushi.com/hemi/swap',
    logo: sushiLogo,
    name: 'Sushi',
  },
  {
    category: 'dex',
    event: 'nav - brownfi',
    href: 'https://app.brownfi.io/clamm/swap',
    logo: brownFiLogo,
    name: 'BrownFi',
  },
  {
    category: 'dex-uniswap',
    event: 'nav - oku',
    href: 'https://oku.trade?inputChain=hemi',
    logo: okuLogo,
    name: 'Oku',
  },
  {
    category: 'dex',
    event: 'nav - izumi',
    href: 'https://izumi.finance/trade/swap',
    logo: izumiLogo,
    name: 'Izumi',
  },
  {
    category: 'dex',
    event: 'nav - dodo',
    href: 'https://app.dodoex.io/swap/network/hemi',
    logo: dodoLogo,
    name: 'Dodo',
  },
]
