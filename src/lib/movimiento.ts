import { useSyncExternalStore } from 'react'

/** Client-only checks (call from effects or event handlers, never during render: the server can't know them). */
export const menosMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const punteroFino = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches
export const tactil = () => window.matchMedia('(pointer: coarse)').matches

/** A media query as render state: false on the server and during hydration, then the real answer, kept in sync. */
export function useMedia(consulta: string) {
  return useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia(consulta)
      m.addEventListener('change', avisar)
      return () => m.removeEventListener('change', avisar)
    },
    () => window.matchMedia(consulta).matches,
    () => false,
  )
}
