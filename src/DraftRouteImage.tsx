import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { boundMapView, initialMapView, pinchMapView } from './draftMapZoom'
import type { MapPoint, MapView } from './draftMapZoom'
import venueImages from './draftVenueImages.json'

export const routeImageUrl = `${import.meta.env.BASE_URL}images/draft/venue-directions.webp?v=${venueImages.mapVersion}`

export default function DraftRouteImage({ inCarousel = false, onCaptionToggle }: { inCarousel?: boolean; onCaptionToggle?: () => void }) {
  const frame = useRef<HTMLDivElement>(null)
  const [view, setView] = useState(initialMapView)
  const current = useRef(view)
  const pointers = useRef(new Map<number, MapPoint>())
  const gesture = useRef<{ view: MapView; points: MapPoint[] } | null>(null)
  const tapOrigin = useRef<MapPoint | null>(null)
  const update = (next: MapView) => {
    const rect = frame.current?.getBoundingClientRect()
    if (!rect) return
    const bounded = boundMapView(next, rect.width, rect.height)
    current.current = bounded; setView(bounded)
  }
  const point = (event: { clientX: number; clientY: number }) => {
    const rect = frame.current!.getBoundingClientRect()
    return { x:event.clientX - rect.left - rect.width / 2, y:event.clientY - rect.top - rect.height / 2 }
  }
  const resetGesture = () => { gesture.current = pointers.current.size ? { view:current.current, points:[...pointers.current.values()] } : null }
  const release = (event: ReactPointerEvent) => {
    if (!pointers.current.delete(event.pointerId)) return
    resetGesture()
  }
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const resize = new ResizeObserver(() => {
      const rect = element.getBoundingClientRect()
      const bounded = boundMapView(current.current, rect.width, rect.height)
      current.current = bounded; setView(bounded)
      pointers.current.clear(); gesture.current = null
    })
    resize.observe(element)
    return () => resize.disconnect()
  }, [])
  return <div ref={frame} className="draft-route-image" data-scale={view.scale} tabIndex={0} role="region" aria-label="약도: 두 손가락으로 확대·축소, 확대한 뒤 밀어서 이동. 키보드는 더하기·빼기와 방향키 사용."
    onPointerDown={event => {
      if (event.button !== 0) return
      tapOrigin.current = event.isPrimary ? { x:event.clientX, y:event.clientY } : null
      pointers.current.set(event.pointerId, point(event)); resetGesture()
      event.currentTarget.setPointerCapture(event.pointerId)
    }} onPointerMove={event => {
      if (!pointers.current.has(event.pointerId) || !gesture.current) return
      const tap = tapOrigin.current
      if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 8) tapOrigin.current = null
      pointers.current.set(event.pointerId, point(event))
      update(pinchMapView(gesture.current.view, gesture.current.points, [...pointers.current.values()]))
    }} onPointerUp={release} onPointerCancel={event => { tapOrigin.current = null; release(event) }} onLostPointerCapture={release}
    onClick={() => { if (tapOrigin.current) onCaptionToggle?.() }}
    onDoubleClick={event => {
      event.preventDefault()
      const next = current.current.scale > 1 ? 1 : 2.5, anchor = point(event), ratio = next / current.current.scale
      update({ scale:next, x:anchor.x - (anchor.x - current.current.x) * ratio, y:anchor.y - (anchor.y - current.current.y) * ratio })
    }} onKeyDown={event => {
      if (onCaptionToggle && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault()
        onCaptionToggle()
        return
      }
      if (!['+','=','-','0','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) return
      if (inCarousel && current.current.scale === 1 && event.key.startsWith('Arrow')) return
      event.preventDefault()
      const next = { ...current.current }
      if (event.key === '0') { update(initialMapView); return }
      if (event.key === '+' || event.key === '=') next.scale += .5
      if (event.key === '-') next.scale -= .5
      if (event.key === 'ArrowLeft') next.x += 50
      if (event.key === 'ArrowRight') next.x -= 50
      if (event.key === 'ArrowUp') next.y += 50
      if (event.key === 'ArrowDown') next.y -= 50
      update(next)
    }}>
    <img onLoad={event => { const image = event.currentTarget; if (!inCarousel && frame.current) frame.current.style.aspectRatio = image.naturalWidth + ' / ' + image.naturalHeight }} src={routeImageUrl} draggable={false}
      style={{ transform:`translate(${view.x}px,${view.y}px) scale(${view.scale})` }}
      alt="예식장 찾아오는 길 약도" />
  </div>
}
