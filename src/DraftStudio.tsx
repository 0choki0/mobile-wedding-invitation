import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, SyntheticEvent } from 'react'
import DraftLettering from './DraftLettering'
import DraftMap from './DraftMap'
import DraftShare from './DraftShare'
import { DraftToastProvider } from './DraftToast'
import assetManifest from '../docs/illustration-assets.json'
import { galleryPhotos, galleryStartingAt } from './draftGallery'
import { deleteLocalGallery, readLocalGallery, saveLocalGallery } from './localGallery'
import type { LocalGalleryPhoto } from './localGallery'
import { coverMotion } from './coverMotion'
import { useReducedMotion } from './useReducedMotion'
import DraftCopyEditor from './DraftCopyEditor'
import DraftCalendar from './DraftCalendar'
import DraftMapLinks from './DraftMapLinks'
import { ceremonyLabel } from './draftDate'
import DraftAccounts from './DraftAccounts'
import GuestResponses, { responsesUrl } from './GuestResponses'
import DraftBgm from './DraftBgm'
import { DraftCalendarAdd, DraftCountdown, DraftEventFloat } from './DraftEventDetails'
import { draftMusicSrc } from './draftMusic'
import { invitationCopy } from './invitationVariants'
import type { InvitationVariant } from './invitationVariants'
import type { CopyKey } from './draftCopy'
import type { Outlines } from './DraftLettering'
import { clamp, defaults, isSupportedText, normalizeText, parseConfig, storageKey } from './draftModel'
import type { DraftConfig, Scene } from './draftModel'
import './DraftStudio.css'
import './PublishedInvitation.css'

const asset = (name: string) => `${import.meta.env.BASE_URL}images/draft/${name}`
const imageRevision = (name: string) => '?v=' + (assetManifest.assets as Record<string, string>)[`public/images/draft/${name}`]
const photo = (scene: Scene, width = 800) => asset(`${scene}-${width}.webp`) + imageRevision(`${scene}-${width}.webp`)
const sceneLabel = { intro: '인트로', main: '메인 커버' }
// Mix settings, outfits and framing; board slot and full-gallery photo ID are independent.
const galleryBoard = [1, 17, 6, 7, 18, 9, 20, 21, 23, 24]
const galleryPhoto = (id: number | string, width: 320 | 1200 = 320) => asset(`gallery/${String(id).padStart(2, '0')}-${width}.webp`) + imageRevision(`gallery/${String(id).padStart(2, '0')}-${width}.webp`)
// clientWidth rounds fractional CSS pixels: multiplying it drifts on later slides.
const gallerySlideLeft = (rail: HTMLDivElement, index: number) => {
  const slide = rail.children[index]
  return slide ? rail.scrollLeft + slide.getBoundingClientRect().left - rail.getBoundingClientRect().left : 0
}
const isPreviewUrl = () => new URLSearchParams(window.location.search).get('mode') === 'preview'
const isPublishedPreview = () => isPreviewUrl() && new URLSearchParams(window.location.search).get('source') === 'published'
const guestResponsesPreview = import.meta.env.VITE_GUEST_RESPONSES_PREVIEW === true
// A restrained, hand-drawn ichthys and cross replace the three star ornaments.
// SVG strokes stay consistent across fonts and devices.
const DraftIchthys = () => <svg className="draft-ichthys" viewBox="0 0 136 100" aria-hidden="true" focusable="false"><path d="M34 50C58 19 99 19 124 50C99 81 58 81 34 50ZM34 50 10 26M34 50 10 74" /><circle cx="99" cy="46" r="2.2" /></svg>
const DraftCross = () => <svg className="draft-cross" viewBox="0 0 60 80" aria-hidden="true" focusable="false"><path d="M30 9V71M11 31H49" /></svg>
// Discourage ordinary image saving without disabling selection in the editor.
const protectPhoto = (event: SyntheticEvent) => {
  if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable="true"]')) return
  event.preventDefault()
}

function readSaved() {
  if (isPublishedPreview()) return defaults
  try {
    const saved = localStorage.getItem(storageKey)
    if (!saved) return defaults
    const raw = JSON.parse(saved)
    const parsed = parseConfig(raw)
    // Purge real account numbers from legacy browser storage even in preview mode.
    localStorage.setItem(storageKey, JSON.stringify(parsed))
    // Upgrade only the old default ivory; keep custom colors and all edits.
    if (raw.intro.rotation === undefined && parsed.intro.color.toUpperCase() === '#FFF5DE') parsed.intro.color = defaults.intro.color
    return parsed
  } catch { return defaults }
}

export default function DraftStudio({ variant }: { variant?: InvitationVariant }) {
  const published = variant !== undefined
  const largeType = variant === 'a' || variant === 'b'
  const reducedMotion = useReducedMotion()
  const motion = coverMotion(reducedMotion, largeType)
  const musicEnabled = !published || variant === 'main'
  const [config, setConfig] = useState<DraftConfig>(() => variant ? { ...defaults, copy: invitationCopy(variant) } : readSaved())
  const [scene, setScene] = useState<Scene>('intro')
  const [preview, setPreview] = useState(() => published || isPreviewUrl())
  const [phase, setPhase] = useState<'intro' | 'leaving' | 'main'>('intro')
  const [returnedIntro, setReturnedIntro] = useState(false)
  const [mainReady, setMainReady] = useState(false)
  const [mainLetteringReady, setMainLetteringReady] = useState(false)
  const finishMainLettering = useCallback(() => setMainLetteringReady(true), [])
  const [outlines, setOutlines] = useState<Outlines | null>(null)
  const [fontError, setFontError] = useState(false)
  const [notice, setNotice] = useState('')
  const [saveState, setSaveState] = useState('이 브라우저에 자동 저장')
  const [history, setHistory] = useState<DraftConfig[]>([])
  const [inline, setInline] = useState(false)
  const [typing, setTyping] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [galleryOrder, setGalleryOrder] = useState(galleryPhotos)
  const [localPhotos, setLocalPhotos] = useState<LocalGalleryPhoto[]>([])
  const [galleryBusy, setGalleryBusy] = useState(false)
  const [galleryNotice, setGalleryNotice] = useState('')
  const localUrls = useMemo(() => Object.fromEntries(localPhotos.map(item => [item.id, URL.createObjectURL(item.file)])) as Record<string, string>, [localPhotos])
  useEffect(() => () => { Object.values(localUrls).forEach(URL.revokeObjectURL) }, [localUrls])
  // Published pages can only display bundled files; local positions stay in this browser.
  const gallerySlots = useMemo(() => {
    const slots: (string | undefined)[] = Array.from({ length: 50 }, (_, index) => galleryPhotos[index])
    if (!published && !isPublishedPreview()) {
      for (const item of localPhotos) {
        const slot = item.slot !== undefined && Number.isInteger(item.slot) && item.slot >= galleryPhotos.length && item.slot < 50 && !slots[item.slot]
          ? item.slot : slots.findIndex((id, index) => index >= galleryPhotos.length && !id)
        if (slot >= 0) slots[slot] = item.id
      }
    }
    return slots
  }, [localPhotos, published])
  const allGalleryPhotos = gallerySlots.filter((id): id is string => !!id)
  // Keep the original board until the editor adds photos; then show the latest additions
  // there too, without removing any original from the full gallery/lightbox.
  const visibleBoard = localPhotos.length && !published && !isPublishedPreview()
    ? [...galleryBoard.slice(0, 10 - Math.min(10, localPhotos.length)).map(id => String(id).padStart(2, '0')), ...localPhotos.slice(-10).map(item => item.id)]
    : galleryBoard.map(id => String(id).padStart(2, '0'))
  const gallerySource = (id: string, width: 320 | 1200 = 320) => localUrls[id] ?? galleryPhoto(id, width)
  useEffect(() => {
    if (published || isPublishedPreview()) return
    let active = true
    readLocalGallery().then(photos => { if (active) setLocalPhotos(photos.slice(0, Math.max(0, 50 - galleryPhotos.length))) })
      .catch(() => { if (active) setGalleryNotice('이 브라우저에서 사진 저장소를 열 수 없어요.') })
    return () => { active = false }
  }, [published])
  const addGalleryPhotos = async (files: FileList | null, startSlot = galleryPhotos.length, exactSlot = false) => {
    if (!files?.length || galleryBusy) return
    setGalleryBusy(true)
    const available = gallerySlots.map((id, index) => !id && index >= startSlot && (!exactSlot || index === startSlot) ? index : -1).filter(index => index >= 0)
    let added = 0
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/') || file.size > 15 * 1024 * 1024) continue
        const slot = available.shift()
        if (slot === undefined) break
        const item = { id: `local-${crypto.randomUUID()}`, file, slot }
        await saveLocalGallery(item)
        setLocalPhotos(current => [...current, item])
        added++
      }
      setGalleryNotice(added ? `${added}장 추가했어요. 메모리 보드와 초안 미리보기에 표시됩니다. 공유·배포본에는 별도로 사진 파일을 반영해야 해요.` : '사진을 추가하지 못했어요. 빈 위치와 15MB 이하 이미지 파일인지 확인해주세요.')
    } catch { setGalleryNotice('사진을 저장하지 못했어요. 브라우저 저장 공간을 확인해주세요.') }
    finally { setGalleryBusy(false) }
  }
  const removeGalleryPhoto = async (id: string) => {
    try {
      await deleteLocalGallery(id)
      setLightbox(null)
      setLocalPhotos(current => current.filter(item => item.id !== id))
      setGalleryNotice('이 브라우저에서 사진을 삭제했어요.')
    } catch { setGalleryNotice('사진을 삭제하지 못했어요.') }
  }
  const [replay, setReplay] = useState(0)
  const stage = useRef<HTMLElement>(null)
  const dateCard = useRef<HTMLDivElement>(null)
  const selection = useRef<HTMLDivElement>(null)
  const inlineInput = useRef<HTMLTextAreaElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const photoRail = useRef<HTMLDivElement>(null)
  const currentSlide = useRef(lightbox)
  currentSlide.current = lightbox
  const importInput = useRef<HTMLInputElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; block: DraftConfig['intro']; w: number; h: number; bw: number; bh: number; mode: 'move' | 'resize' | 'rotate'; cx: number; cy: number; angle: number } | null>(null)
  const liveConfig = useRef(config)
  const constrainNextLayout = useRef(false)
  liveConfig.current = config
  const block = config[scene]
  const copy = config.copy
  const coverScrollLocked = preview && (phase !== 'main' || (motion.waitForMainLetters && !mainLetteringReady && !fontError))
  const introReady = mainReady && (!motion.waitForIntroLetters || !!outlines || fontError)
  const [ceremonyDay, ceremonyHour] = (ceremonyLabel(copy.ceremonyDate, copy.ceremonyTime) || copy.dateText).split('\n')
  useEffect(() => { document.title = published ? `${copy.groom} & ${copy.bride} 결혼합니다` : preview ? 'Our invitation — 미리보기' : 'Our invitation — 초안 스튜디오' }, [published, copy.groom, copy.bride, preview])

  useLayoutEffect(() => {
    if (!preview) return
    // Let Safari sample the photo canvas instead of the site's beige page canvas.
    // Native toolbar/status-bar compositing is still controlled by the browser.
    const root = document.documentElement
    const previousPhoto = root.style.getPropertyValue('--draft-edge-photo')
    const hadClass = root.classList.contains('draft-preview-page')
    const themes = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'))
    const previousMedia = themes.map(meta => meta.getAttribute('media'))
    root.classList.add('draft-preview-page')
    root.style.setProperty('--draft-edge-photo', `url("${photo(phase === 'main' && !returnedIntro ? 'main' : 'intro', 1400)}")`)
    themes.forEach(meta => meta.setAttribute('media', 'not all'))
    return () => {
      if (!hadClass) root.classList.remove('draft-preview-page')
      if (previousPhoto) root.style.setProperty('--draft-edge-photo', previousPhoto)
      else root.style.removeProperty('--draft-edge-photo')
      themes.forEach((meta, index) => {
        if (previousMedia[index] === null) meta.removeAttribute('media')
        else meta.setAttribute('media', previousMedia[index]!)
      })
    }
  }, [preview, phase, returnedIntro])

  useLayoutEffect(() => {
    // A reload must restore saved percentages, not overwrite them from a loading
    // placeholder or a different viewport. Constrain only deliberate edits.
    if (preview || inline || typing || !outlines || !constrainNextLayout.current || !stage.current || !selection.current) return
    const keepInFrame = () => {
      const frame = stage.current?.getBoundingClientRect()
      const text = selection.current?.getBoundingClientRect()
      if (!frame || !text) return
      const halfW = Math.min(49, text.width / frame.width * 50)
      const halfH = Math.min(49, text.height / frame.height * 50)
      setConfig(current => {
        const value = current[scene]
        const fit = Math.min(1, frame.width / text.width, frame.height / text.height)
        if (fit < .998 && value.width > 25) return { ...current, [scene]: { ...value, width: Math.max(25, value.width * fit * .98) } }
        const x = clamp(value.x, halfW, 100 - halfW), y = clamp(value.y, halfH, 100 - halfH)
        constrainNextLayout.current = false
        return Math.abs(x - value.x) < .01 && Math.abs(y - value.y) < .01 ? current : { ...current, [scene]: { ...value, x, y } }
      })
    }
    keepInFrame()
  }, [scene, preview, inline, typing, block.text, block.width, block.x, block.y, block.rotation, outlines])

  useEffect(() => {
    const abort = new AbortController()
    fetch(asset('black-rush-outlines.json'), { signal: abort.signal })
      .then(response => { if (!response.ok) throw new Error(); return response.json() })
      .then(setOutlines)
      .catch(error => { if (error.name !== 'AbortError') setFontError(true) })
    return () => abort.abort()
  }, [])

  const persist = useCallback((value: DraftConfig) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(parseConfig(value)))
      setSaveState(`이 브라우저에 저장됨 · ${new Date().toLocaleTimeString('ko-KR', { hour12: false })}`)
      return true
    } catch {
      setSaveState('저장하지 못했어요 · 설정 파일로 보관해주세요')
      return false
    }
  }, [])
  useLayoutEffect(() => { if (!preview) persist(config) }, [config, persist, preview])
  useEffect(() => {
    if (preview) return
    const flush = () => persist(liveConfig.current)
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [persist, preview])
  useEffect(() => {
    if (published) return
    const syncMode = () => { setConfig(readSaved()); setPreview(isPreviewUrl()); setPhase('intro'); setReturnedIntro(false); setMainReady(false); setMainLetteringReady(false); setInline(false) }
    window.addEventListener('popstate', syncMode)
    return () => window.removeEventListener('popstate', syncMode)
  }, [published])
  useEffect(() => {
    if (published || !preview || isPublishedPreview()) return
    const syncCopy = (event: StorageEvent) => {
      if (event.key === storageKey && event.newValue) {
        try { setConfig(parseConfig(JSON.parse(event.newValue))) } catch { /* Keep the last valid preview. */ }
      }
    }
    window.addEventListener('storage', syncCopy)
    return () => window.removeEventListener('storage', syncCopy)
  }, [preview, published])

  useEffect(() => {
    if (!preview || !introReady || phase !== 'intro') return
    const timer = window.setTimeout(() => setPhase('leaving'), motion.introHoldMs)
    return () => window.clearTimeout(timer)
  }, [preview, introReady, phase, replay, motion.introHoldMs])
  useEffect(() => {
    if (phase !== 'leaving') return
    const timer = window.setTimeout(() => setPhase('main'), motion.introFadeMs)
    return () => window.clearTimeout(timer)
  }, [phase, motion.introFadeMs])
  useEffect(() => {
    if (!preview || phase !== 'main') return
    let hasScrolledPastCover = false
    const syncCover = () => {
      const y = window.scrollY
      if (y >= (stage.current?.offsetHeight ?? window.innerHeight)) hasScrolledPastCover = true
      setReturnedIntro(current => current ? y <= 32 : hasScrolledPastCover && y <= 2)
    }
    window.addEventListener('scroll', syncCover, { passive:true })
    syncCover()
    return () => window.removeEventListener('scroll', syncCover)
  }, [preview, phase, replay])
  useLayoutEffect(() => {
    if (!coverScrollLocked) return
    const root = document.documentElement, body = document.body
    const original = { root:root.style.overflow, body:body.style.overflow, overscroll:root.style.overscrollBehavior }
    root.style.overflow = body.style.overflow = 'hidden'
    root.style.overscrollBehavior = 'none'
    window.scrollTo({ top:0, behavior:'instant' })
    const keepAtCover = () => { if (window.scrollY !== 0) window.scrollTo({ top:0, behavior:'instant' }) }
    const stopWheel = (event: WheelEvent) => { if (!event.ctrlKey) event.preventDefault() }
    const stopTouchScroll = (event: TouchEvent) => { if (event.touches.length === 1) event.preventDefault() }
    const stopKeys = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest('button,a,input,textarea,select,[contenteditable="true"]')) return
      if (['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key)) event.preventDefault()
    }
    window.addEventListener('wheel', stopWheel, { passive:false })
    window.addEventListener('touchmove', stopTouchScroll, { passive:false })
    window.addEventListener('keydown', stopKeys)
    window.addEventListener('scroll', keepAtCover, { passive:true })
    return () => {
      root.style.overflow = original.root; body.style.overflow = original.body; root.style.overscrollBehavior = original.overscroll
      window.removeEventListener('wheel', stopWheel)
      window.removeEventListener('touchmove', stopTouchScroll)
      window.removeEventListener('keydown', stopKeys)
      window.removeEventListener('scroll', keepAtCover)
    }
  }, [coverScrollLocked])
  useEffect(() => { if (inline) inlineInput.current?.focus() }, [inline])
  useLayoutEffect(() => {
    if (lightbox && dialog.current && !dialog.current.open) {
      dialog.current.showModal()
      // Set the selected photo only on opening; never snap back during a swipe.
      const rail = photoRail.current
      if (rail) rail.scrollLeft = gallerySlideLeft(rail, lightbox - 1)
    } else if (!lightbox) dialog.current?.close()
  }, [lightbox])
  const changePhoto = (direction: -1 | 1) => {
    const rail = photoRail.current
    if (!rail || lightbox === null) return
    const next = clamp(lightbox + direction, 1, galleryOrder.length)
    if (next === lightbox) return
    const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    rail.scrollTo({ left:gallerySlideLeft(rail, next - 1), behavior:instant ? 'instant' : 'smooth' })
  }
  const photoViewerOpen = lightbox !== null
  useEffect(() => {
    const rail = photoRail.current
    if (!photoViewerOpen || !rail) return
    let width = rail.getBoundingClientRect().width
    const observer = new ResizeObserver(() => {
      const nextWidth = rail.getBoundingClientRect().width
      if (Math.abs(nextWidth - width) < .01) return
      width = nextWidth
      if (currentSlide.current !== null) rail.scrollTo({ left:gallerySlideLeft(rail, currentSlide.current - 1), behavior:'instant' })
    })
    observer.observe(rail)
    return () => observer.disconnect()
  }, [photoViewerOpen])
  useEffect(() => {
    if (!photoViewerOpen) return
    const viewer = dialog.current
    if (!viewer) return
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const stopGesture = (event: Event) => event.preventDefault()
    const stopPinch = (event: TouchEvent) => { if (event.touches.length > 1) event.preventDefault() }
    viewer.addEventListener('gesturestart', stopGesture, { passive:false })
    viewer.addEventListener('gesturechange', stopGesture, { passive:false })
    viewer.addEventListener('touchstart', stopPinch, { passive:false })
    return () => {
      document.body.style.overflow = original
      viewer.removeEventListener('gesturestart', stopGesture)
      viewer.removeEventListener('gesturechange', stopGesture)
      viewer.removeEventListener('touchstart', stopPinch)
    }
  }, [photoViewerOpen])
  useEffect(() => {
    if (!preview) return
    const invitation = stage.current?.closest('.draft-invitation')
    if (!invitation) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const items = invitation.querySelectorAll('.draft-poster-section > :not(.draft-gallery-grid):not(.draft-copy-editor):not(dialog)')
    const footer = invitation.querySelector('.draft-poster-footer')
    const footerItems = invitation.querySelectorAll('.draft-poster-footer > :not(.draft-copy-editor)')
    const pins = invitation.querySelectorAll('.draft-photo-pin')
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in-view')
          observer.unobserve(entry.target)
        }
      }
    }, { threshold:0, rootMargin:'0px 0px -6% 0px' })
    // The last line cannot always reach the inset body trigger at scroll-end.
    // Reveal the footer's children together from its stable, untransformed box.
    const footerObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        for (const item of footerItems) item.classList.add('is-in-view')
        footerObserver.disconnect()
      }
    }, { threshold:0 })
    const pinObserver = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('is-pinned'); pinObserver.unobserve(entry.target) }
    }, { threshold: .18, rootMargin:'0px 0px -8% 0px' })
    const clear = () => {
      observer.disconnect(); pinObserver.disconnect(); footerObserver.disconnect()
      for (const item of [...items, ...footerItems]) item.classList.remove('draft-motion-item', 'is-in-view')
      for (const pin of pins) pin.classList.remove('will-pin', 'is-pinned')
    }
    const start = () => {
      clear()
      if (reduced.matches) return
      // Observe each item: a tall section must not play its lower content early.
      for (const item of items) { item.classList.add('draft-motion-item'); observer.observe(item) }
      for (const item of footerItems) item.classList.add('draft-motion-item')
      if (footer) footerObserver.observe(footer)
      // Observe stable photo wrappers, not their transformed flying images.
      for (const pin of pins) { pin.classList.add('will-pin'); pinObserver.observe(pin) }
    }
    start()
    reduced.addEventListener('change', start)
    return () => { clear(); reduced.removeEventListener('change', start) }
  }, [preview, replay])

  const remember = useCallback(() => setHistory(current => [...current.slice(-49), structuredClone(liveConfig.current)]), [])
  const update = (next: DraftConfig, record = true, fit = true) => { if (record) remember(); if (fit) constrainNextLayout.current = true; liveConfig.current = next; persist(next); setConfig(next) }
  const updateCopy = (key: CopyKey, value: string) => update({ ...liveConfig.current, copy: { ...liveConfig.current.copy, [key]: value } }, true, false)
  const editCopy = (group: string) => !preview && <DraftCopyEditor group={group} copy={copy} onChange={updateCopy} saveState={saveState} />
  const updateBlock = (patch: Partial<DraftConfig['intro']>, record = true) => {
    update({ ...liveConfig.current, [scene]: { ...liveConfig.current[scene], ...patch } }, record)
  }
  const updateText = (value: string) => {
    if (value.length > 100 || value.split('\n').length > 3) {
      setNotice('문구는 3줄, 100자까지 입력할 수 있어요.'); return
    }
    setNotice(isSupportedText(value) ? '' : 'Black Rush에 없는 한글·기호는 기본 글꼴로 표시합니다. 입력한 문구는 그대로 저장돼요.')
    updateBlock({ text: normalizeText(value) })
  }
  const undo = () => {
    const previous = history.at(-1)
    if (previous) { setConfig(previous); setHistory(history.slice(0, -1)) }
  }
  const startPreview = () => {
    if (!preview) { const url = new URL(window.location.href); url.searchParams.set('mode', 'preview'); window.history.pushState(null, '', url) }
    setInline(false); setPhase('intro'); setReturnedIntro(false); setMainReady(false); setMainLetteringReady(false); setReplay(value => value + 1); setPreview(true)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const chooseScene = (value: Scene) => {
    setScene(value); setInline(false); stage.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  const stopPreview = () => {
    const published = isPublishedPreview()
    const url = new URL(window.location.href); url.searchParams.delete('mode'); url.searchParams.delete('source'); window.history.pushState(null, '', url)
    if (published) setConfig(readSaved())
    setPreview(false); setInline(false); setToolsOpen(false); window.scrollTo({ top:0, behavior:'instant' })
  }

  const startDrag = (event: ReactPointerEvent<HTMLElement>, mode: 'move' | 'resize' | 'rotate' = 'move') => {
    if (preview || inline || event.button !== 0) return
    const rect = stage.current?.getBoundingClientRect()
    const letterRect = selection.current?.getBoundingClientRect()
    if (!rect || !letterRect) return
    event.preventDefault(); event.stopPropagation()
    event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId)
    remember()
    const cx = letterRect.x + letterRect.width / 2, cy = letterRect.y + letterRect.height / 2
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, block: { ...block }, w: rect.width, h: rect.height, bw: letterRect.width, bh: letterRect.height, mode, cx, cy, angle: Math.atan2(event.clientY - cy, event.clientX - cx) }
  }
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    const dx = (event.clientX - current.x) / current.w * 100
    const dy = (event.clientY - current.y) / current.h * 100
    if (current.mode === 'rotate') {
      const angle = Math.atan2(event.clientY - current.cy, event.clientX - current.cx)
      const degrees = current.block.rotation + (angle - current.angle) * 180 / Math.PI
      const rotation = (degrees + 540) % 360 - 180
      updateBlock({ rotation: event.shiftKey ? Math.round(rotation / 15) * 15 : Math.round(rotation) }, false)
    } else if (current.mode === 'resize') {
      const radians = current.block.rotation * Math.PI / 180
      const localDx = (event.clientX - current.x) * Math.cos(radians) + (event.clientY - current.y) * Math.sin(radians)
      updateBlock({ width: clamp(current.block.width + localDx / current.w * 200, 25, 94) }, false)
    }
    else {
      const halfW = Math.min(49, current.bw / current.w * 50)
      const halfH = Math.min(49, current.bh / current.h * 50)
      updateBlock({ x: clamp(current.block.x + dx, halfW, 100 - halfW), y: clamp(current.block.y + dy, halfH, 100 - halfH) }, false)
    }
  }

  const exportConfig = () => {
    try {
      parseConfig(config)
      const url = URL.createObjectURL(new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a'); link.href = url; link.download = 'wedding-draft.json'; link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice('설정을 내보냈어요. 다른 기기에서 불러오거나 최종 반영할 때 사용할 수 있습니다.')
    } catch { setNotice('설정값을 확인한 뒤 다시 내보내주세요.') }
  }

  const renderPhoto = (value: Scene, isMainPreview = false) => <img
    className="draft-photo" src={photo(value)} srcSet={`${photo(value)} 800w, ${photo(value, 1400)} 1400w`}
    sizes="(max-width: 600px) 100vw, 430px" alt={value === 'intro' ? '정원에서 비눗방울과 함께 웃고 있는 두 사람' : '파란 수트와 핑크 드레스를 입고 나란히 앉은 두 사람'}
    width="800" height="1200" fetchPriority={isMainPreview && !reducedMotion ? 'low' : 'high'} draggable={false}
    onLoad={() => { if (isMainPreview) setMainReady(true) }}
    onError={() => { if (isMainPreview) setMainReady(true); setNotice('사진을 불러오지 못했어요. 연결 상태를 확인하고 새로고침해주세요.') }}
  />
  const renderLetters = (value: Scene, animate: boolean) => {
    const content = config[value]
    return outlines ? <DraftLettering text={content.text || ' '} color={content.color} outlines={outlines} animate={animate} fast={largeType && value === 'main'} onComplete={value === 'main' && animate ? finishMainLettering : undefined} />
      : <span className="draft-loading">{fontError ? '레터링을 불러오지 못했어요. 새로고침해주세요.' : '레터링 준비 중…'}</span>
  }
  const position = (value: Scene): CSSProperties => ({ left: `${config[value].x}%`, top: `${config[value].y}%`, width: `${config[value].width}%`, transform: `translate(-50%, -50%) rotate(${config[value].rotation}deg)` })
  const renderCoverNames = (animate: boolean) => outlines && <div className="draft-cover-names" key={`names-${replay}`}>
    {([['groom', copy.coverGroomName], ['bride', copy.coverBrideName]] as const).map(([side, text]) => text.trim() && <div className={`draft-cover-name is-${side}`} key={side}>
      <DraftLettering text={text} color={config.main.color} outlines={outlines} animate={animate} fast={largeType} />
    </div>)}
  </div>

  return <main className={`draft-studio ${preview ? 'is-preview' : ''} ${published ? 'is-published' : ''} ${variant === 'a' || variant === 'b' ? 'is-large-type' : ''}`} data-invitation-variant={variant} style={{ '--draft-paper': config.palette.background, '--draft-blue': config.palette.blue, '--draft-pink': config.palette.pink } as CSSProperties}>
    <DraftToastProvider>
    {!preview && <>
      <header className="draft-header">
        <a href={`${import.meta.env.BASE_URL}design-lab/`}>← DESIGN LAB</a>
        <span>OUR INVITATION <i> / </i> DRAFT 01</span>
        <nav className="draft-mode-switch" aria-label="초안 모드"><span aria-current="page">편집 모드</span><button className="draft-primary" onClick={startPreview}>미리보기 ▶</button><a href="?mode=preview" target="_blank" rel="noopener noreferrer">새 창 ↗</a></nav>
      </header>
      <div className="draft-introduction"><div><p className="draft-eyebrow">A LITTLE SPACE FOR OUR DAY</p><h1>우리의 초대장, <em>만드는 중.</em></h1></div><p>사진 위 문구는 드래그해서, 본문은 각 구역의<br />‘문구 편집’에서 수정하세요. 미리보기에는 도구가 숨겨져요.</p></div>
    </>}

    <div className="draft-workspace">
      {!preview && <aside className={`draft-inspector ${toolsOpen ? 'is-open' : ''}`} aria-label="초안 편집 도구" id="draft-inspector">
        <div className="draft-panel-title"><span>EDIT YOUR INVITATION</span><small>01</small></div>
        <div className="draft-tabs" role="group" aria-label="편집할 장면">
          {(['intro', 'main'] as const).map(value => <button key={value} aria-pressed={scene === value} onClick={() => chooseScene(value)}>{sceneLabel[value]}</button>)}
        </div>
        <label className="draft-field"><span>사진 위 문구 <small>BLACK RUSH</small></span><textarea aria-label="사진 위 문구" value={block.text} rows={3} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={event => updateText(event.target.value)} /></label>
        <p className="draft-help">줄바꿈으로 행을 나눌 수 있어요. 사진 위 문구를 드래그해 이동하고, 더블클릭해 편집하세요.</p>
        <label className="draft-field"><span>글자 크기 <small>{Math.round(block.width)}%</small></span><input aria-label="글자 크기" type="range" min="25" max="94" value={block.width} onChange={event => updateBlock({ width: Number(event.target.value) })} /></label>
        <label className="draft-field"><span>회전 <small>{block.rotation}°</small></span><input aria-label="문구 회전" type="range" min="-180" max="180" step="1" value={block.rotation} onChange={event => updateBlock({ rotation: Number(event.target.value) })} /></label>
        <div className="draft-rotation-tools"><label>각도 <input aria-label="회전 각도" type="number" min="-180" max="180" value={block.rotation} onChange={event => updateBlock({ rotation: clamp(Number(event.target.value), -180, 180) })} />°</label><button onClick={() => updateBlock({ rotation: 0 })}>수평으로</button></div>
        <p className="draft-help">문구 위의 ↻ 핸들을 끌어 회전하세요. Shift를 누르면 15°씩 맞춰집니다.</p>
        <div className="draft-coordinate-fields">
          {(['x', 'y'] as const).map((axis, index) => <label key={axis}>{index ? '세로 위치' : '가로 위치'}<input aria-label={index ? '세로 위치' : '가로 위치'} type="number" min="0" max="100" step="1" value={Math.round(block[axis])} onChange={event => updateBlock({ [axis]: clamp(Number(event.target.value), 0, 100) })} /></label>)}
        </div>
        <label className="draft-color-field">레터링 색상 <span>{block.color}<input aria-label="레터링 색상" type="color" value={block.color} onChange={event => updateBlock({ color: event.target.value })} /></span></label>
        <div className="draft-small-actions"><button onClick={() => updateBlock({ x: 50 })}>가운데 정렬</button><button onClick={() => updateBlock(defaults[scene])}>이 장면 초기화</button></div>
        {editCopy('cover')}
        <div className="draft-palette-heading"><span>02 / PAPER & INK</span><h2>사진에서 이어지는 색</h2><p>따뜻한 아이보리와 에스프레소 브라운,<br />샴페인 브라운으로 본문을 꾸며보세요.</p></div>
        {(['background', 'blue', 'pink'] as const).map((key, index) => <label key={key} className="draft-color-field">{['본문 배경', '에스프레소 글자', '샴페인 포인트'][index]}<span>{config.palette[key]}<input aria-label={['본문 배경', '에스프레소 글자', '샴페인 포인트'][index]} type="color" value={config.palette[key]} onChange={event => update({ ...config, palette: { ...config.palette, [key]: event.target.value } })} /></span></label>)}
        <div className="draft-swatches">{[['웜 아이보리', '#F7F3EB'], ['샌드 베이지', '#E5DAC9'], ['라이트 샴페인', '#EEE5D7']].map(([label, color]) => <button key={color} aria-label={`${label} 배경`} title={label} onClick={() => update({ ...config, palette: { ...config.palette, background: color } })}><i style={{ background: color }} />{label}</button>)}</div>
        <button className="draft-body-link" onClick={() => { setToolsOpen(false); document.getElementById('draft-body')?.scrollIntoView({ behavior: 'smooth' }) }}>본문에서 색상 확인 ↓</button>
        <div className="draft-save-tools"><p role="status">● {saveState}</p><p>자동 저장은 이 기기에만 적용돼요.<br />설정 파일을 옮기면 다른 기기에서도 이어갈 수 있어요.</p><p><a href="?mode=preview&source=published" target="_blank" rel="noopener noreferrer">공유용 미리보기 ↗</a><br />기기별 편집값 대신 마지막 배포본을 표시합니다.</p><div><button onClick={() => { if (persist(liveConfig.current)) setNotice('문구·위치·회전을 저장했어요. 새로고침해도 유지됩니다.') }}>지금 저장</button><button onClick={undo} disabled={!history.length}>되돌리기</button><button onClick={exportConfig}>설정 내보내기</button><button onClick={() => importInput.current?.click()}>불러오기</button></div></div>
        <input ref={importInput} type="file" accept="application/json,.json" hidden onChange={async event => {
          const file = event.target.files?.[0]; event.target.value = ''; if (!file) return
          try { if (file.size > 200000) throw new Error('설정 파일이 너무 큽니다.'); update(parseConfig(JSON.parse(await file.text()))); setNotice('설정을 불러왔어요.') }
          catch (error) { setNotice(error instanceof Error ? error.message : '설정 파일을 확인해주세요.') }
        }} />
        {notice && <p className="draft-notice" role="status">{notice}</p>}
      </aside>}

      <div className="draft-preview-column">
        {!preview && <div className="draft-canvas-caption"><span>{scene === 'intro' ? '01 / THE PRELUDE' : '02 / THE COVER'}</span><span>드래그 · 더블클릭 · 방향키</span></div>}
        <article className="draft-invitation">
          <div className="draft-bgm-dock">
            {musicEnabled && <DraftBgm src={draftMusicSrc} autoStart={preview} />}
            <DraftEventFloat dateValue={copy.ceremonyDate} time={copy.ceremonyTime} venue={copy.venueName} hall={copy.venueHall} quietRegion={dateCard} enabled={!preview || (phase === 'main' && (mainLetteringReady || fontError))} />
          </div>
          <section ref={stage} className="draft-stage" onContextMenu={protectPhoto} onCopy={protectPhoto} onDragStart={protectPhoto} onDoubleClick={preview ? protectPhoto : undefined} aria-label={`${preview ? '청첩장' : sceneLabel[scene]} 화면`}>
            {preview ? <>
              <div className="draft-cover-layer" key={`cover-${replay}`}>
                {renderPhoto('main', true)}
                <div className="draft-scene-content"><div className="draft-letter-position" style={position('main')} key={`main-${replay}-${phase === 'main'}`}>{phase === 'main' && renderLetters('main', true)}</div>{phase === 'main' && renderCoverNames(true)}<span className="draft-scroll-note">{copy.coverCaption} <span>↓</span></span></div>
              </div>
              {phase === 'main' && returnedIntro && <div className="draft-intro-layer draft-returned-intro" aria-label="첫 화면">
                {renderPhoto('intro')}
                <div className="draft-scene-content"><div className="draft-letter-position" style={position('intro')}>{renderLetters('intro', false)}</div><span className="draft-intro-caption">{copy.introCaption}</span></div>
              </div>}
              {phase !== 'main' && <><div className={`draft-intro-layer ${phase === 'leaving' ? 'is-leaving' : ''}`} key={`intro-${replay}`}>
                {renderPhoto('intro')}
                <div className="draft-scene-content"><div className="draft-letter-position" style={position('intro')}>{renderLetters('intro', true)}</div><span className="draft-intro-caption">{copy.introCaption}</span></div>
              </div><div className="draft-cover-controls"><button className="draft-skip" disabled={phase === 'leaving'} onClick={() => setPhase('leaving')}>건너뛰기 →</button></div></>}
            </> : <>
              {renderPhoto(scene)}
              {scene === 'main' && renderCoverNames(false)}
              <button className="draft-edit-text-button" onClick={() => { setInline(value => !value); setToolsOpen(false) }}>{inline ? '편집 완료 ✓' : '문구 편집 ✎'}</button>
              <div ref={selection} className={`draft-letter-position draft-selection ${inline ? 'is-typing' : ''}`} style={position(scene)} tabIndex={0} role="group" aria-label="문구 이동 및 크기 조절"
                onPointerDown={event => startDrag(event)} onPointerMove={move} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} onLostPointerCapture={() => { drag.current = null }}
                onDoubleClick={() => setInline(true)} onKeyDown={event => {
                  if (inline) return
                  if (event.key === 'Enter') { event.preventDefault(); setInline(true) }
                  const delta = event.shiftKey ? 5 : 1
                  const offsets: Record<string, [number, number]> = { ArrowLeft: [-delta, 0], ArrowRight: [delta, 0], ArrowUp: [0, -delta], ArrowDown: [0, delta] }
                  if (offsets[event.key]) { event.preventDefault(); const [dx, dy] = offsets[event.key]; updateBlock({ x: clamp(block.x + dx, 0, 100), y: clamp(block.y + dy, 0, 100) }) }
                }}>
                {renderLetters(scene, false)}
                {inline && <textarea ref={inlineInput} className="draft-inline-input" aria-label="사진 위에서 문구 편집" value={block.text} onPointerDown={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()} onChange={event => updateText(event.target.value)} onKeyDown={event => { event.stopPropagation(); if (event.key === 'Escape' || (event.key === 'Enter' && (event.ctrlKey || event.metaKey))) setInline(false) }} />}
                {!inline && <><span className="draft-selection-label">BLACK RUSH · 이동</span>
                  <span className="draft-rotate-handle" role="slider" aria-label="문구 회전 핸들" aria-valuemin={-180} aria-valuemax={180} aria-valuenow={block.rotation} tabIndex={0} onDoubleClick={event => event.stopPropagation()} onPointerDown={event => startDrag(event, 'rotate')} onKeyDown={event => {
                    if (event.key.startsWith('Arrow')) { event.stopPropagation(); event.preventDefault(); const step = event.shiftKey ? 15 : 1; updateBlock({ rotation: clamp(block.rotation + (['ArrowRight', 'ArrowUp'].includes(event.key) ? step : -step), -180, 180) }) }
                  }}>↻</span>
                  <span className="draft-handle" role="slider" aria-label="문구 크기 핸들" aria-valuemin={25} aria-valuemax={94} aria-valuenow={Math.round(block.width)} tabIndex={0} onPointerDown={event => startDrag(event, 'resize')} onKeyDown={event => { if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.stopPropagation(); event.preventDefault(); updateBlock({ width: clamp(block.width + (event.key === 'ArrowRight' ? 1 : -1), 25, 94) }) } }} /></>}
              </div>
              {inline && notice && <p className="draft-inline-notice" role="status">{notice}</p>}
              <span className="draft-canvas-save" role="status">{saveState}</span>
              <span className="draft-stage-footnote">{scene === 'intro' ? '인트로 → 메인 커버로 부드럽게 전환' : '이 장면 아래로 초대장이 이어집니다'}</span>
            </>}
          </section>

          <div className="draft-poster-body" id="draft-body" inert={coverScrollLocked}>
            <div className="draft-ticker"><span>{copy.tickerLeft}</span><b><DraftIchthys /></b><span>{copy.tickerRight}</span><b><DraftCross /></b></div>
            <section className="draft-poster-section draft-greeting">
              <div className="draft-section-index">01 <DraftCross /><span>{copy.greetingLabel}</span></div><h2>{copy.greetingTitle}<em>{copy.greetingAccent}</em></h2>{(copy.scriptureKorean || copy.scriptureEnglish) && <div className="draft-scripture">{copy.scriptureKorean && <blockquote lang="ko"><p>{copy.scriptureKorean}</p><cite>에베소서 5:31–32 · 개역개정</cite></blockquote>}{copy.scriptureEnglish && <blockquote lang="en"><p>{copy.scriptureEnglish}</p><cite>Ephesians 5:31–32 · ESV</cite></blockquote>}</div>}{copy.greetingMessage && <p>{copy.greetingMessage}</p>}<p>{copy.greetingInvite}</p><div className="draft-couple"><span><small>{copy.groomParents}</small><strong>{copy.groom}</strong></span><i aria-hidden="true">&amp;</i><span><small>{copy.brideParents}</small><strong>{copy.bride}</strong></span></div>{editCopy('greeting')}
            </section>
            <section className="draft-poster-section draft-date">
              <div className="draft-section-index">02 <DraftCross /><span>{copy.dateLabel}</span></div>
              <div className="draft-date-heading"><h2>{copy.dateTitle}<em>{copy.dateAccent}</em></h2><DraftCountdown dateValue={copy.ceremonyDate} /></div>
              <div ref={dateCard} className="draft-date-card"><span className="draft-date-cross"><DraftCross /></span><DraftCalendar dateValue={copy.ceremonyDate} /><div className="draft-ceremony-details"><p className="draft-date-text"><time dateTime={copy.ceremonyDate && copy.ceremonyTime ? `${copy.ceremonyDate}T${copy.ceremonyTime}:00+09:00` : undefined}><span>{ceremonyDay}</span>{'\n'}<span className="draft-ceremony-hour">{ceremonyHour}</span></time></p><div className="draft-ceremony-venue"><span>{copy.venueName}</span>{' '}<span className="draft-ceremony-hall">{copy.venueHall}</span></div></div></div><DraftCalendarAdd copy={copy} variant={variant} />{editCopy('date')}
            </section>
            <section className="draft-poster-section draft-gallery">
              <div className="draft-section-index">03 <DraftCross /><span>{copy.galleryLabel}</span></div><h2>{copy.galleryTitle}<em>{copy.galleryAccent}</em></h2>{copy.galleryMessage && <p>{copy.galleryMessage}</p>}
              {!preview && <a className="draft-gallery-jump" href="#draft-gallery-slots-26">갤러리 사진 편집 · 26–50번 위치 바로가기 ↓</a>}
              <div className="draft-gallery-grid" role="group" aria-label="사진을 붙인 메모리 보드">
                  {visibleBoard.map((id, index) => {
                    return <div key={id} className={`draft-photo-pin pin-slot-${String(index + 1).padStart(2,'0')} frame-portrait`}>
                      <button className="draft-photo-print" onContextMenu={protectPhoto} onCopy={protectPhoto} onDragStart={protectPhoto} onDoubleClick={protectPhoto} onClick={() => { setGalleryOrder(galleryStartingAt(id, allGalleryPhotos)); setLightbox(1) }} aria-label={`${id.startsWith('local-') ? '추가한' : id + '번'} 사진 보기`}>
                        <img src={gallerySource(id)} width="320" height="480" loading="lazy" decoding="async" draggable={false} alt={`${id.startsWith('local-') ? '추가한' : id + '번째'} 웨딩 사진`} />
                      </button>
                    </div>
                  })}
              </div>
              <div className="draft-gallery-additions">
                {!published && !isPublishedPreview() && <p>갤러리 {allGalleryPhotos.length} / 50장 · 기존 사진은 그대로 유지돼요.</p>}
                {!preview && <><label className="draft-gallery-upload">사진 추가 (여러 장 선택)
                  <input type="file" accept="image/*" multiple disabled={galleryBusy || allGalleryPhotos.length >= 50} onChange={event => { void addGalleryPhotos(event.target.files); event.target.value = '' }} />
                </label><p className="draft-gallery-local-note">사진 위치는 01–50번까지입니다. 브라우저에서 추가한 사진은 초안에만 저장됩니다. 공유·배포본에는 사진 파일을 public/images/draft/gallery/에 320·1200px WebP 한 쌍으로 넣고 docs/illustration-assets.json에 각 파일의 SHA-256을 등록한 뒤 새 빌드를 배포해야 표시됩니다. 기존 사진은 교체하지 마세요.</p></>}
                <p className="draft-gallery-slots-heading">{preview ? `전체 사진 · ${allGalleryPhotos.length}장` : `전체 사진 위치 · ${allGalleryPhotos.length} / 50`} {!preview && <a href="#draft-gallery-slots-26">26–50번 위치 ↓</a>}</p>
                {[0, 25].filter(start => !preview || gallerySlots.slice(start, start + 25).some(Boolean)).map(start => <div key={start} className="draft-gallery-slot-group" id={start === 25 ? 'draft-gallery-slots-26' : undefined}>
                  <h3>{String(start + 1).padStart(2, '0')}–{start + 25}번 위치</h3>
                  <div className="draft-gallery-local-list" role="group" aria-label={`갤러리 사진 위치 ${start + 1}–${start + 25}`}>
                    {gallerySlots.slice(start, start + 25).map((id, offset) => {
                      const index = start + offset
                      const isLocal = id?.startsWith('local-')
                      if (preview && !id) return null
                      return <div key={id ?? `empty-${index}`} className="draft-gallery-local-item">
                        {id ? <button onClick={() => { setGalleryOrder(galleryStartingAt(id, allGalleryPhotos)); setLightbox(1) }} aria-label={`${index + 1}번 사진 보기`}><img src={gallerySource(id)} alt={`${index + 1}번 웨딩 사진`} loading="lazy" /><span>{String(index + 1).padStart(2, '0')}</span></button>
                          : !preview ? <label className="draft-gallery-empty draft-gallery-slot-upload">{String(index + 1).padStart(2, '0')}<span>사진 추가</span><input type="file" accept="image/*" disabled={galleryBusy} aria-label={`${index + 1}번 위치에 사진 추가`} onChange={event => { void addGalleryPhotos(event.target.files, index, true); event.target.value = '' }} /></label>
                            : <span className="draft-gallery-empty" aria-label={`${index + 1}번 빈 사진 위치`}>{String(index + 1).padStart(2, '0')}</span>}
                        {isLocal && !preview && <button className="draft-gallery-remove" disabled={galleryBusy} onClick={() => void removeGalleryPhoto(id!)} aria-label={`${index + 1}번 사진 삭제`}>삭제</button>}
                      </div>
                    })}
                  </div>
                </div>)}
                {galleryNotice && !preview && <p role="status" className="draft-gallery-local-note">{galleryNotice}</p>}
              </div>
              {editCopy('gallery')}
            </section>
            <section className="draft-poster-section draft-location">
              <div className="draft-section-index">04 <DraftCross /><span>{copy.locationLabel}</span></div><h2>{copy.locationTitle}</h2><div className="draft-location-card"><div className="draft-location-title"><strong>{copy.venueName}</strong><span className="draft-location-hall">{copy.venueHall}</span><span className="draft-location-arrow" aria-hidden="true">↗</span></div><address>{copy.venueAddress}{copy.transitStop && <span className="draft-transit-stop">({copy.transitStop})</span>}</address></div><DraftMap address={copy.venueAddress} venue={copy.venueName} transit={copy.transitStop} />
              <DraftMapLinks venue={copy.venueName} address={copy.venueAddress} />{copy.venuePhone && <a className="draft-venue-phone" href={'tel:' + copy.venuePhone.replace(/[^+\d]/g, '')}>예식장 문의 · {copy.venuePhone}</a>}{copy.transport && <p className="draft-transport">{copy.transport}</p>}{editCopy('location')}
            </section>
            <section className="draft-poster-section draft-accounts-section">
              <div className="draft-section-index">05 <DraftCross /><span>{copy.accountsLabel}</span></div><h2>{copy.accountsTitle}</h2><p>{copy.accountsMessage}</p><DraftAccounts copy={copy} familyFirst={variant === 'a' || variant === 'b'} />{editCopy('accounts')}
            </section>
            {(!published || responsesUrl || guestResponsesPreview) && <GuestResponses acceptSubmissions={published && !guestResponsesPreview} cross={<DraftCross />} scrollHeight={copy.blessingsScrollHeight} />}
            <DraftShare variant={variant} />
            <footer className="draft-poster-footer"><span className="draft-footer-verse">{copy.footerLabel}</span><span className="draft-footer-cross"><DraftCross /></span><strong>{copy.footerTitle}</strong><span>{copy.footerNote}</span>{editCopy('footer')}
            </footer>
          </div>
        </article>
        {!preview && <p className="draft-bottom-note">수정 사항은 이 브라우저에 자동 저장돼요. 미리보기 주소를 다른 기기에서 열면 기본 초안이 표시됩니다.<br />다른 기기로 옮길 때는 설정 내보내기·불러오기를 이용해주세요.</p>}
      </div>
    </div>
    {!preview && <button className="draft-mobile-tools" aria-controls="draft-inspector" aria-expanded={toolsOpen} onClick={() => setToolsOpen(value => !value)}>{toolsOpen ? '편집 도구 닫기 ×' : '문구 · 배경 편집 ✎'}</button>}
    {preview && !published && <nav className="draft-preview-controls" aria-label="미리보기 제어"><button onClick={stopPreview}>← 편집으로</button><button onClick={startPreview}>다시 재생 ↻</button></nav>}
    <dialog ref={dialog} className="draft-lightbox" aria-label="갤러리 사진 보기" onContextMenu={protectPhoto} onCopy={protectPhoto} onDragStart={protectPhoto} onDoubleClick={protectPhoto} onCancel={() => setLightbox(null)} onClick={event => { if (event.target === event.currentTarget) setLightbox(null) }} onKeyDown={event => { if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); changePhoto(event.key === 'ArrowRight' ? 1 : -1) } }}>
      <div className={`draft-lightbox-stage${lightbox !== null && galleryOrder[lightbox - 1] === '21-2' ? ' is-landscape' : ''}`}>
        <div ref={photoRail} className="draft-lightbox-rail" aria-label="좌우로 넘기는 사진" onScroll={event => {
          const rail = event.currentTarget
          if (dialog.current?.open && rail.children.length > 1) {
            const start = gallerySlideLeft(rail, 0)
            const step = gallerySlideLeft(rail, 1) - start
            if (step > 0) setLightbox(clamp(Math.round((rail.scrollLeft - start) / step) + 1, 1, galleryOrder.length))
          }
        }}>
          {lightbox !== null && galleryOrder.map((id, index) => <div className="draft-lightbox-slide" key={id} aria-hidden={lightbox !== index + 1}>
            <img src={gallerySource(id, Math.abs(index + 1 - lightbox) <= 1 ? 1200 : 320)} width="1200" height="1800" loading={Math.abs(index + 1 - lightbox) <= 1 ? 'eager' : 'lazy'} decoding="async" draggable={false} alt={`${id}번째 웨딩 사진`} />
          </div>)}
        </div>
        <button className="draft-lightbox-close" aria-label="사진 보기 닫기" autoFocus onClick={() => setLightbox(null)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
        {(['previous', 'next'] as const).filter(direction => lightbox !== null && (direction === 'previous' ? lightbox > 1 : lightbox < galleryOrder.length)).map(direction => <button key={direction} className={`draft-lightbox-arrow is-${direction}`} aria-label={direction === 'previous' ? '이전 사진' : '다음 사진'} style={{ backdropFilter:'blur(2px)', WebkitBackdropFilter:'blur(2px)' }} onClick={() => changePhoto(direction === 'previous' ? -1 : 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={direction === 'previous' ? 'm14 5-7 7 7 7' : 'm10 5 7 7-7 7'} /></svg></button>)}
      </div>
    </dialog>
    </DraftToastProvider>
  </main>
}
