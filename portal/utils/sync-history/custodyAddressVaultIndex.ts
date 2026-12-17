export function mapCustodyAddressToNewestVaultIndex(
  vaults: { bitcoinCustodyAddress: string; vaultIndex: number }[],
) {
  const newestVaultIndexByCustodyAddress = new Map<string, number>()

  for (const { bitcoinCustodyAddress, vaultIndex } of vaults) {
    const currentVaultIndex = newestVaultIndexByCustodyAddress.get(
      bitcoinCustodyAddress,
    )

    if (currentVaultIndex === undefined || vaultIndex > currentVaultIndex) {
      newestVaultIndexByCustodyAddress.set(bitcoinCustodyAddress, vaultIndex)
    }
  }

  return newestVaultIndexByCustodyAddress
}
