/** Client-only checks (call from effects or event handlers, never during render: the server can't know them). */
export const menosMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const punteroFino = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches
export const tactil = () => window.matchMedia('(pointer: coarse)').matches
