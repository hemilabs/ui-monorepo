// The subgraphs reject larger `first` and `skip` values
export const maxLimit = 1000
export const maxSkip = 5000

export const isInteger = (string: string) => /^\d+$/.test(string)

export const isChainId = (string: string) => /^[1-9]\d*$/.test(string)

export const isLimitInRange = (limit: number) => limit >= 1 && limit <= maxLimit
