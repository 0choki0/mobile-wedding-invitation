import { invitationCopy, type InvitationVariant } from './invitationVariants'

const site = import.meta.env?.VITE_PUBLIC_SITE_URL || (typeof window !== 'undefined' ? new URL(import.meta.env?.BASE_URL, window.location.origin).href : 'http://localhost:5173/mobile-wedding-invitation/')

// Share only the invitation root or the selected edition, without editor paths or query parameters.
export function invitationShare(variant: InvitationVariant = 'main') {
  const url = `${site}${variant === 'main' ? '' : `invitation-${variant}/`}`
  const copy = invitationCopy(variant)
  const title = `${copy.groom} ♥ ${copy.bride} 결혼합니다`
  const text = `${copy.dateText.replace(/\n/g, ' ')} · ${copy.venueName} ${copy.venueHall}`
  return {
    url, title, text,
    // Share only the URL; receiving apps may generate their own link preview.
    native: { url },
    kakao: {
      objectType: 'feed' as const,
      content: {
        title, description: text,
        imageUrl: `${site}images/share/wedding-${variant}.jpg?v=illustration-20261125`,
        imageWidth: 1200, imageHeight: 630,
        link: { mobileWebUrl: url, webUrl: url },
      },
      buttons: [{ title: '청첩장 보기', link: { mobileWebUrl: url, webUrl: url } }],
    },
  }
}
