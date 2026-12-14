import { useEffect, useRef, useState } from 'react'
import DraftRouteImage from './DraftRouteImage'
export default function DraftDirections() {
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    if (!element || !open) return
    element.showModal()
    return () => element.close()
  }, [open])
  return <><button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>약도</button>
    <dialog ref={dialog} className="draft-shuttle-modal is-map" aria-label="예식장 약도" onCancel={() => setOpen(false)} onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) setOpen(false) }}>
      <button type="button" className="draft-directions-close" aria-label="안내 모달 닫기" onClick={() => setOpen(false)}>×</button>
      {open && <DraftRouteImage />}
    </dialog></>
}
