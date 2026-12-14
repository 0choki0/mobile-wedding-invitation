export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Continue with the legacy browser API when clipboard permissions are unavailable.
  }

  const field = document.createElement('textarea')
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  field.value = text
  field.readOnly = true
  field.tabIndex = -1
  field.setAttribute('aria-hidden', 'true')
  Object.assign(field.style, {
    position: 'fixed',
    left: '-9999px',
    top: '0',
    opacity: '0',
    fontSize: '16px',
  })
  document.body.appendChild(field)

  let copied = false
  try {
    field.focus()
    field.select()
    copied = document.execCommand('copy')
  } catch {
    copied = false
  } finally {
    field.remove()
    previousFocus?.focus({ preventScroll: true })
  }
  return copied
}
