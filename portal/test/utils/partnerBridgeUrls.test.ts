import {
  getInterportUrl,
  getJumperUrl,
  getStargateUrl,
} from 'utils/partnerBridgeUrls'
import { zeroAddress } from 'viem'
import { describe, expect, it } from 'vitest'

const stargateEth = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE'
const ethereumUsdc = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
const hemiUsdc = '0xad11a8BEb98bbf61dbb1aa0F6d6F2ECD87b35afA'
const hemiStargateUsdc = '0x1111111111111111111111111111111111111111'

const ethereumEth = { address: zeroAddress, chainId: 1 }
const hemiEth = { address: zeroAddress, chainId: 43111 }

describe('utils/partnerBridgeUrls', function () {
  describe('getInterportUrl', function () {
    it('should put both chain ids in the path', function () {
      expect(getInterportUrl({ fromChainId: 1, toChainId: 43111 })).toBe(
        'https://app.interport.fi/bridge/1/43111',
      )
    })
  })

  describe('getJumperUrl', function () {
    it('should use the zero address for native tokens', function () {
      expect(
        getJumperUrl({
          fromToken: { address: 'ETH', chainId: 1 },
          toToken: hemiEth,
        }),
      ).toBe(
        `https://jumper.xyz/?fromChain=1&fromToken=${zeroAddress}&toChain=43111&toToken=${zeroAddress}`,
      )
    })

    it('should use the token addresses for other tokens', function () {
      expect(
        getJumperUrl({
          fromToken: { address: ethereumUsdc, chainId: 1 },
          toToken: { address: hemiUsdc, chainId: 43111 },
        }),
      ).toBe(
        `https://jumper.xyz/?fromChain=1&fromToken=${ethereumUsdc}&toChain=43111&toToken=${hemiUsdc}`,
      )
    })
  })

  describe('getStargateUrl', function () {
    const chains = {
      fromChain: { name: 'Ethereum' },
      toChain: { name: 'Hemi' },
    }

    it('should use the lowercase chain names and the Stargate ETH address for native tokens', function () {
      expect(
        getStargateUrl({
          ...chains,
          fromToken: ethereumEth,
          toToken: hemiEth,
        }),
      ).toBe(
        `https://stargate.finance/bridge?dstChain=hemi&dstToken=${stargateEth}&srcChain=ethereum&srcToken=${stargateEth}`,
      )
    })

    it('should use the token addresses for other tokens', function () {
      expect(
        getStargateUrl({
          ...chains,
          fromToken: { address: ethereumUsdc },
          toToken: { address: hemiUsdc },
        }),
      ).toBe(
        `https://stargate.finance/bridge?dstChain=hemi&dstToken=${hemiUsdc}&srcChain=ethereum&srcToken=${ethereumUsdc}`,
      )
    })

    it('should prefer the destination address set on the source token', function () {
      expect(
        getStargateUrl({
          ...chains,
          fromToken: {
            address: ethereumUsdc,
            extensions: { tunnelDstAddress: hemiStargateUsdc },
          },
          toToken: { address: hemiUsdc },
        }),
      ).toBe(
        `https://stargate.finance/bridge?dstChain=hemi&dstToken=${hemiStargateUsdc}&srcChain=ethereum&srcToken=${ethereumUsdc}`,
      )
    })
  })
})
