import type { CopyKey } from './draftCopy'

export const exampleAccount = '000-0000-0000'
export const accountNumberKeys = ['groomAccountNumber', 'groomFamily1Number', 'groomFamily2Number', 'brideAccountNumber', 'brideFamily1Number', 'brideFamily2Number'] as const satisfies readonly CopyKey[]
