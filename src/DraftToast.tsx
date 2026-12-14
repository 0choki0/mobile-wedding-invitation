import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DraftToastContext } from './useDraftToast'

export function DraftToastProvider({ children }: { children: ReactNode }) {
  const anchor = useRef<HTMLSpanElement>(null)
  const [toast, setToast] = useState({ message:'', target:null as Element | null, style:{} as CSSProperties, id:0 })
  const notify = useCallback((message: string) => {
    const theme = anchor.current ? getComputedStyle(anchor.current) : null
    const style = {
      '--draft-paper':theme?.getPropertyValue('--draft-paper') || '#FFF9EA',
      '--draft-blue':theme?.getPropertyValue('--draft-blue') || '#274d85',
      fontSize:anchor.current?.closest('.is-large-type') ? '15px' : '12px',
    } as CSSProperties
    // Escape account containers and their transforms; modals require their top layer.
    const target = document.querySelector('dialog[open]') || document.body
    setToast(previous => ({ message, target, style, id:previous.id + 1 }))
  }, [])
  useEffect(() => {
    if (!toast.message) return
    const timer = window.setTimeout(() => setToast(previous => ({ ...previous, message:'' })), 4500)
    return () => window.clearTimeout(timer)
  }, [toast.message, toast.id])

  const feedback = <p key={toast.id} className="draft-toast draft-share-status" style={toast.style} role="status" aria-atomic="true">{toast.message}</p>
  return <DraftToastContext.Provider value={notify}>
    <span ref={anchor} hidden aria-hidden="true" />
    {children}
    {createPortal(feedback, toast.target?.isConnected ? toast.target : document.body)}
  </DraftToastContext.Provider>
}
