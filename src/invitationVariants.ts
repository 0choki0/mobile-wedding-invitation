import { copyDefaults } from './draftCopy.ts'

export type InvitationVariant = 'main' | 'a' | 'b'

export function invitationCopy(_variant: InvitationVariant) {
  return { ...copyDefaults }
}
