// Adapted from shadcn/ui's Embla Carousel for the invitation's plain CSS.
import { createContext, useContext, useEffect, useState } from 'react'
import type { ComponentProps } from 'react'
import useEmblaCarousel from 'embla-carousel-react'

export type CarouselApi = NonNullable<ReturnType<typeof useEmblaCarousel>[1]>
type CarouselProps = ComponentProps<'div'> & {
  opts?: Parameters<typeof useEmblaCarousel>[0]
  setApi?: (api: CarouselApi) => void
}

const CarouselContext = createContext<{
  carouselRef: ReturnType<typeof useEmblaCarousel>[0]
  api: CarouselApi | undefined
  canScrollPrev: boolean
  canScrollNext: boolean
} | null>(null)

function useCarousel() {
  const context = useContext(CarouselContext)
  if (!context) throw new Error('Carousel parts must be nested inside Carousel')
  return context
}

export function Carousel({ opts, setApi, onKeyDown, ...props }: CarouselProps) {
  const [carouselRef, api] = useEmblaCarousel(opts)
  const [navigation, setNavigation] = useState({ canScrollPrev: false, canScrollNext: false })

  useEffect(() => {
    if (!api) return
    setApi?.(api)
    const sync = () => setNavigation({ canScrollPrev: api.canScrollPrev(), canScrollNext: api.canScrollNext() })
    sync()
    api.on('select', sync).on('reInit', sync)
    return () => { api.off('select', sync).off('reInit', sync) }
  }, [api, setApi])

  return <CarouselContext.Provider value={{ carouselRef, api, ...navigation }}>
    <div tabIndex={-1} {...props} data-slot="carousel" role="region" aria-roledescription="캐러셀" onKeyDown={event => {
      onKeyDown?.(event)
      if (event.defaultPrevented || !api || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
      event.preventDefault()
      if ((event.target as HTMLElement).closest('[data-slot="carousel-item"]')) {
        event.currentTarget.focus({ preventScroll:true })
      }
      if (event.key === 'ArrowLeft') api.scrollPrev()
      else api.scrollNext()
    }} />
  </CarouselContext.Provider>
}

export function CarouselContent(props: ComponentProps<'div'>) {
  const { carouselRef } = useCarousel()
  return <div ref={carouselRef} data-slot="carousel-content"><div {...props} /></div>
}

export function CarouselItem(props: ComponentProps<'div'>) {
  return <div {...props} data-slot="carousel-item" role="group" aria-roledescription="슬라이드" />
}

type ArrowProps = Pick<ComponentProps<'button'>, 'className' | 'aria-label'>

export function CarouselPrevious(props: ArrowProps) {
  const { api, canScrollPrev } = useCarousel()
  return <button {...props} type="button" data-slot="carousel-previous" disabled={!canScrollPrev} onClick={() => api?.scrollPrev()}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5m7-7-7 7 7 7" /></svg>
  </button>
}

export function CarouselNext(props: ArrowProps) {
  const { api, canScrollNext } = useCarousel()
  return <button {...props} type="button" data-slot="carousel-next" disabled={!canScrollNext} onClick={() => api?.scrollNext()}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m-7-7 7 7-7 7" /></svg>
  </button>
}
