import { Token } from 'types/token'
import { type Chain, zeroAddress } from 'viem'

import { isNativeAddress } from './nativeToken'
import { queryStringObjectToString } from './url'

const stargateEthereumAddress = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE'

const getJumperAddress = (address: Token['address']) =>
  isNativeAddress(address) ? zeroAddress : address

export const getInterportUrl = ({
  fromChainId,
  toChainId,
}: {
  fromChainId: Chain['id']
  toChainId: Chain['id']
}) => `https://app.interport.fi/bridge/${fromChainId}/${toChainId}`

export const getJumperUrl = ({
  fromToken,
  toToken,
}: {
  fromToken: Pick<Token, 'address' | 'chainId'>
  toToken: Pick<Token, 'address' | 'chainId'>
}) =>
  `https://jumper.xyz/${queryStringObjectToString({
    fromChain: fromToken.chainId.toString(),
    fromToken: getJumperAddress(fromToken.address),
    toChain: toToken.chainId.toString(),
    toToken: getJumperAddress(toToken.address),
  })}`

export const getStargateUrl = function ({
  fromChain,
  fromToken,
  toChain,
  toToken,
}: {
  fromChain: Pick<Chain, 'name'>
  fromToken: Pick<Token, 'address' | 'extensions'>
  toChain: Pick<Chain, 'name'>
  toToken: Pick<Token, 'address'>
}) {
  const dstTokenAddress =
    fromToken.extensions?.tunnelDstAddress ?? toToken.address

  return `https://stargate.finance/bridge${queryStringObjectToString({
    dstChain: toChain.name.toLowerCase(),
    dstToken: isNativeAddress(toToken.address)
      ? stargateEthereumAddress
      : dstTokenAddress,
    srcChain: fromChain.name.toLowerCase(),
    srcToken: isNativeAddress(fromToken.address)
      ? stargateEthereumAddress
      : fromToken.address,
  })}`
}
