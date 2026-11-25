import type { CopyKey, DraftCopy } from './draftCopy'

export const maskedAccount = '***-***-******'
export const accountNumberKeys = ['groomAccountNumber', 'groomFamily1Number', 'groomFamily2Number', 'brideAccountNumber'] as const satisfies readonly CopyKey[]
export const isAccountNumber = (key: CopyKey) => accountNumberKeys.some(accountKey => accountKey === key)
export const maskAccount = (value: string) => value.trim() ? maskedAccount : ''

// Also sanitize old browser drafts and imported JSON, before rendering or exporting.
export function maskAccounts(copy: DraftCopy): DraftCopy {
  const safe = { ...copy }
  for (const key of accountNumberKeys) safe[key] = maskAccount(copy[key])
  return safe
}
