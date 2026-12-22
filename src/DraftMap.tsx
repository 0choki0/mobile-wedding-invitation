import { useEffect, useState } from 'react'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from './components/ui/carousel'
import type { CarouselApi } from './components/ui/carousel'
import DraftRouteImage, { routeImageUrl } from './DraftRouteImage'
import venueImages from './draftVenueImages.json'
import './DraftMap.css'

const slides = [
  { src: routeImageUrl, alt: '예식장 찾아오는 길 약도' },
  ...venueImages.photos.map(photo => ({ src: import.meta.env.BASE_URL + photo.path, alt: photo.alt })),
]
const multiple = slides.length > 1
const carouselOptions = {
  loop: multiple,
  breakpoints: { '(prefers-reduced-motion: reduce)': { duration: 0 } },
  watchDrag: (_api: CarouselApi, event: MouseEvent | TouchEvent) => {
    const route = (event.target as HTMLElement | null)?.closest<HTMLElement>('.draft-route-image')
    return multiple && (!route || route.dataset.scale === '1')
  },
}

export default function DraftMap(_props: { address: string; venue?: string; transit?: string }) {
  const [api, setApi] = useState<CarouselApi>()
  const [index, setIndex] = useState(0)
  const [captionOpen, setCaptionOpen] = useState(false)
  const toggleCaption = () => setCaptionOpen(open => !open)

  useEffect(() => {
    if (!api) return
    const sync = () => setIndex(api.selectedScrollSnap())
    sync()
    api.on('select', sync).on('reInit', sync)
    return () => { api.off('select', sync).off('reInit', sync) }
  }, [api])

  return <div className="draft-location-map draft-location-route-map">
    <Carousel opts={carouselOptions} setApi={setApi} aria-label="약도 및 예식장 사진">
      <div className="draft-venue-frame">
        <CarouselContent className="draft-venue-track">
          {slides.map((slide, slideIndex) => {
            const active = index === slideIndex
            return <CarouselItem key={slide.src} className="draft-venue-slide"
              aria-label={`${slideIndex + 1} / ${slides.length}`} inert={!active}>
              {slideIndex === 0
                ? active
                  ? <DraftRouteImage inCarousel onCaptionToggle={toggleCaption} />
                  : <img className="draft-venue-map-still" src={slide.src} alt={slide.alt} draggable={false} />
                : <button className="draft-venue-photo" type="button" onClick={toggleCaption}
                    aria-label={slide.alt + ' 캡션'} aria-pressed={captionOpen}>
                    <img src={slide.src} alt={slide.alt} loading="lazy" draggable={false} />
                  </button>}
              <span className="draft-venue-caption" data-open={captionOpen} aria-hidden={!captionOpen}>{slide.alt}</span>
            </CarouselItem>
          })}
        </CarouselContent>
        {multiple && <>
          <CarouselPrevious className="draft-venue-arrow" aria-label="이전 이미지" />
          <CarouselNext className="draft-venue-arrow" aria-label="다음 이미지" />
        </>}
      </div>
      {multiple && <div className="draft-venue-dots" role="group" aria-label="이미지 선택">
        {slides.map((slide, slideIndex) => <button key={slide.src} type="button"
          aria-label={`${slideIndex + 1}번 이미지 · ${slide.alt}`}
          aria-current={index === slideIndex ? 'true' : undefined}
          onClick={() => api?.scrollTo(slideIndex)} />)}
      </div>}
    </Carousel>
  </div>
}
