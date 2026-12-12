import type { CopyKey } from './draftCopy'

export const exampleAccount = '000-0000-0000'
export const accountNumberKeys = ['groomAccountNumber', 'groomFamily1Number', 'groomFamily2Number', 'brideAccountNumber'] as const satisfies readonly CopyKey[]
