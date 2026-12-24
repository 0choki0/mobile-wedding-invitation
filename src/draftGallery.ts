import assetManifest from '../docs/illustration-assets.json' with { type: 'json' }
import slots from './draftGallerySlots.json' with { type: 'json' }

export const galleryAssetPath = (id: string | number, width: 320 | 1200) =>
  `gallery/${String(id).padStart(2, '0')}-${width}.webp`

export function galleryPhotosWithAssets(assets: Record<string, string>) {
  return [...slots.existing, ...slots.additional]
    .filter(id => ([320, 1200] as const).every(width => assets[`public/images/draft/${galleryAssetPath(id, width)}`]))
    .map(id => id.replace(/^0/, ''))
}

export const galleryPhotos = galleryPhotosWithAssets(assetManifest.assets)

// Rotate once when opening, not on navigation. The resulting rail has two ends.
export function galleryStartingAt(photo: string) {
  const start = Math.max(0, galleryPhotos.indexOf(photo))
  return [...galleryPhotos.slice(start), ...galleryPhotos.slice(0, start)]
}
