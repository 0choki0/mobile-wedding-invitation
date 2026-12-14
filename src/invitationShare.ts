import { invitationCopy, type InvitationVariant } from './invitationVariants'

const site = import.meta.env?.VITE_PUBLIC_SITE_URL || (typeof window !== 'undefined' ? new URL(import.meta.env?.BASE_URL, window.location.origin).href : 'http://localhost:5173/mobile-wedding-invitation/')

// Keep the original invitation URL; version only the image asset, never the page link.
export function invitationShare(variant: InvitationVariant = 'main') {
  const url = `${site}${variant === 'main' ? '' : `invitation-${variant}/`}`
  const copy = invitationCopy(variant)
  const title = `${copy.groom} ♥ ${copy.bride} 결혼합니다`
  const text = `${copy.dateText.replace(/\n/g, ' ')} · ${copy.venueName} ${copy.venueHall}`
  const [year, month, day] = copy.ceremonyDate.split('-')
  const kakaoDateTime = /^\d{4}$/.test(year ?? '') && /^\d{2}$/.test(month ?? '') && /^\d{2}$/.test(day ?? '') && /^([01]\d|2[0-3]):[0-5]\d$/.test(copy.ceremonyTime)
    ? `${year}. ${Number(month)}. ${Number(day)}. ${copy.ceremonyTime}`
    : copy.dateText.replace(/\n/g, ' ')
  const kakaoDescription = `${kakaoDateTime} · ${copy.venueName} ${copy.venueHall}`
  return {
    url, title, text,
    // Share only the URL; receiving apps may generate their own link preview.
    native: { url },
    kakao: {
      objectType: 'feed' as const,
      content: {
        title, description: kakaoDescription,
        imageUrl: site + "images/share-preview/wedding-31f082c03e16.jpg",
        imageWidth: 1200, imageHeight: 600,
        link: { mobileWebUrl: url, webUrl: url },
      },
      buttons: [{ title: '청첩장 보기', link: { mobileWebUrl: url, webUrl: url } }],
    },
  }
}
