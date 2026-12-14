# Private wedding draft assets

venue-directions.webp is a lossless raster rendering of the single-page hotel
directions PDF supplied by the user, “2604 더링크호텔 약도 오시는길 (1).pdf”.
The hotel artwork and directions are retained without rewriting or cropping.
Rendered with scripts/render-venue.swift to preserve embedded Korean text, then
converted with scripts/prepare-directions.mjs. The original PDF is not published.

venue-naver-map.png is the unmodified PNG saved using Naver Map's official
Download button on 2026-09-25, for the search “더링크호텔” at zoom 15.
Source: https://map.naver.com/p/search/%EB%8D%94%EB%A7%81%ED%81%AC%ED%98%B8%ED%85%94
Official export instructions: https://help.naver.com/service/5637/contents/18762?osType=PC
Map content belongs to NAVER and its data providers; it is not an original project
asset or a freely licensed map. The draft retains explicit NAVER attribution and
links to the source. Refresh from the source if roads or venue information change.

intro-*.webp, main-*.webp and gallery/01-*.webp through gallery/25-*.webp
(including 21-1 and 21-2) are AI-generated illustrations based on the user's photos,
using the approved smooth-line illustration style with detailed dress folds.
Generated with built-in image_gen. The scene names, order and thumbnail/viewer
variants are retained. EXIF/GPS and source image metadata are stripped.
The original 27 gallery JPEGs and two cover JPEGs remain only in ignored images/.
Approved illustration masters remain in ignored images/illustrations/.
prepare-draft.mjs and prepare-gallery.mjs only read those illustration masters.
Gallery 5 and intro share the same source; gallery 10 and main also share a source.
The same approved illustration is used for each identical pair.

black-rush-outlines.json contains Latin lettering outlines for the personal,
non-profit wedding draft editor, rendered as SVG paths, not an embedded font file.
Black Rush by Basni.std: https://www.dafont.com/blackrush.font
The source lists personal, non-profit use as permitted. No original font binary
is published. These outlines are not licensed for general template distribution
or commercial reuse. SVG conversion does not change the source license.

Regenerate images with node scripts/prepare-draft.mjs. To regenerate lettering,
provide a locally obtained Blackrush.ttf path as the optional first argument.

2026-12-14: The customer supplied the currently published venue-directions.webp (1600 × 1007); it is displayed without stretching. The customer also supplied the real wedding photo used for the three share cards. Share cards are prepared at 1200 × 600 using the top of the original image, without changing faces or applying generative edits.
