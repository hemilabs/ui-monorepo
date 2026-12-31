export const getPortalContainer = () =>
  typeof document !== 'undefined'
    ? document.getElementById('app-layout-container') || document.body
    : null

export const getDrawerPortalContainer = () =>
  typeof document !== 'undefined' ? document.body : null
