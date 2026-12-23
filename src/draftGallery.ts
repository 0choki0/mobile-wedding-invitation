import assetManifest from '../docs/illustration-assets.json'

// Show up to 50 real photo pairs; missing files must not create broken slides.
const galleryAssets = assetManifest.assets as Record<string, string>
export const galleryPhotos = Object.keys(galleryAssets)
  .map(path => /^public\/images\/draft\/gallery\/(\d{2}(?:-\d+)?)-1200\.webp$/.exec(path)?.[1])
  .filter((id): id is string => !!id && !!galleryAssets[`public/images/draft/gallery/${id}-320.webp`])
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  .slice(0, 50)


// Rotate once when opening, not on navigation. The resulting rail has two ends.
export function galleryStartingAt(photo: string, photos: string[] = galleryPhotos) {
  const start = Math.max(0, photos.indexOf(photo))
  return [...photos.slice(start), ...photos.slice(0, start)]
}
