/* Focus around a cajón, in one place: into the drawer when it opens, held there by Tab, Esc to close, repaired when the
   focused control disappears, and back to the opener (or a visible cart button) on close. The decisions are plain
   functions over whatever elements they are given, so they are tested without a DOM; Drawer.tsx and state/cajon.tsx
   only call `atraparFoco` and `devolverFoco`. */

const FOCUSABLE = 'a[href],button:not([disabled]),[tabindex="0"]'

/** Where Tab goes inside a drawer whose focusable controls are `f`, in order, with `activo` focused (`dentro`: in the
    drawer). Null lets the browser move focus itself. Focus that has slipped out comes back to the first (or, going back,
    the last) control; the ends wrap around. */
export function destinoTab<T>(f: readonly T[], activo: unknown, dentro: boolean, atras: boolean): T | null {
  if (!f.length) return null
  const first = f[0] ?? null
  const last = f.at(-1) ?? null
  if (!dentro) return atras ? last : first
  if (atras && activo === first) return last
  if (!atras && activo === last) return first
  return null
}

/** The first candidate that can take focus. */
export const primeroQue = <T>(candidatos: Iterable<T | null>, puede: (x: T) => boolean): T | undefined => {
  for (const x of candidatos) if (x != null && puede(x)) return x
  return undefined
}

const sigueEnPagina = (t: EventTarget): boolean => 'isConnected' in t && t.isConnected === true

/** Whether an element is on the page and shown (the toast's "Ver carrito" hides as the drawer opens, say). */
export const visible = (el: HTMLElement): boolean => el.isConnected && el.checkVisibility({ visibilityProperty: true })

/** On close, once the page is no longer inert: focus back to the opener, or, if it is gone or hidden, the first visible
    of `respaldo` (the cart buttons). */
export function devolverFoco(abridor: HTMLElement | null, respaldo: Iterable<HTMLElement>) {
  primeroQue([abridor, ...respaldo], visible)?.focus({ preventScroll: true })
}

/** Holds focus in an open drawer `d`: focuses `inicial` once the drawer has started sliding in, wraps Tab, closes on Esc,
    and, if the focused control disappears (the last unit of a line removed, say), moves focus to the first `[data-foco]`
    control, or the first button, so keyboard users don't fall to <body>. Returns the cleanup. */
export function atraparFoco(d: HTMLElement, inicial: () => HTMLElement | null, alEsc: () => void) {
  const t = window.setTimeout(() => inicial()?.focus(), 30)
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      alEsc()
      return
    }
    if (e.key !== 'Tab') return
    const f = [...d.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (x) => x.offsetParent !== null && x.getAttribute('aria-disabled') !== 'true',
    )
    const activo = document.activeElement
    const a = destinoTab(f, activo, d.contains(activo), e.shiftKey)
    if (!a) return
    e.preventDefault()
    a.focus()
  }
  let enfocado: EventTarget | null = null
  const onFocus = (e: FocusEvent) => (enfocado = e.target)
  const reparar = new MutationObserver(() => {
    if (!enfocado || sigueEnPagina(enfocado) || (document.activeElement && document.activeElement !== document.body)) return
    enfocado = null
    ;(d.querySelector<HTMLElement>('[data-foco]') ?? d.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true })
  })
  document.addEventListener('keydown', onKey)
  d.addEventListener('focusin', onFocus)
  reparar.observe(d, { childList: true, subtree: true })
  return () => {
    window.clearTimeout(t)
    document.removeEventListener('keydown', onKey)
    d.removeEventListener('focusin', onFocus)
    reparar.disconnect()
  }
}
