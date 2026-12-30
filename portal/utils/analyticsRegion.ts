export const analyticsAllowedMetaName = 'analytics-allowed'

// Analytics stays off in these places. Check with Legal before changing the list.
const excludedCountries = new Set([
  // EU
  'AT',
  'BE',
  'BG',
  'CY',
  'CZ',
  'DE',
  'DK',
  'EE',
  'ES',
  'FI',
  'FR',
  'GR',
  'HR',
  'HU',
  'IE',
  'IT',
  'LT',
  'LU',
  'LV',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SE',
  'SI',
  'SK',
  // EU territories with their own country code
  'AX',
  'GF',
  'GP',
  'MF',
  'MQ',
  'RE',
  'YT',
  // Rest of the EEA, Switzerland, the UK and its nearby territories
  'CH',
  'GB',
  'GG',
  'GI',
  'IM',
  'IS',
  'JE',
  'LI',
  'NO',
  'SJ',
])

// Cloudflare sends XX for an unknown location and T1 for Tor.
const unknownCountries = new Set(['T1', 'XX'])

export const isAnalyticsAllowed = function (
  cf: { country?: string } | undefined,
) {
  const country = cf?.country?.toUpperCase()
  return (
    !!country &&
    !excludedCountries.has(country) &&
    !unknownCountries.has(country)
  )
}
