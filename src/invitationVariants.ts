import { copyDefaults } from './draftCopy.ts'

export type InvitationVariant = 'main' | 'a' | 'b'

export function invitationCopy(variant: InvitationVariant) {
  const copy = { ...copyDefaults }
  if (variant === 'main') {
    copy.groomFamily1Name = copy.groomFamily1Bank = copy.groomFamily1Number = ''
    copy.groomFamily2Name = copy.groomFamily2Bank = copy.groomFamily2Number = ''
  }
  return copy
}
