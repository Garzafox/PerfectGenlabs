/* The messages between the local browser helper (scripts/live-browser.ts) and the Studio live view (issues #83, #84).
   The helper sends frames and status. The Studio sends input and the control mode. */

export const LIVE_BROWSER_PORT = 4777
export const LIVE_BROWSER_URL = `ws://127.0.0.1:${LIVE_BROWSER_PORT}`

/* `script`: the script runs its steps and ignores Studio input. `person`: the script waits and Studio input goes to the page. */
export type ControlMode = 'script' | 'person'

export type MouseButton = 'left' | 'middle' | 'right'

export const MODIFIERS = ['Alt', 'Control', 'Meta', 'Shift'] as const
export type Modifier = (typeof MODIFIERS)[number]
export const isModifier = (key: string): key is Modifier => MODIFIERS.some((name) => name === key)

/* x and y are fractions of the frame (0 to 1), so the Studio does not need the page size. */
export type StudioMessage =
  | { type: 'control'; mode: ControlMode }
  | { type: 'mouse'; action: 'move' | 'down' | 'up'; x: number; y: number; button: MouseButton; clickCount: number }
  | { type: 'wheel'; x: number; y: number; deltaX: number; deltaY: number }
  | { type: 'key'; action: 'down' | 'up'; key: string; modifiers: Modifier[] }
  | { type: 'text'; text: string }
  /* Fills the birthday lists of the Instagram sign-up form. The person clicks for it; it is not part of the script. */
  | { type: 'fillBirthday'; birthday: string }
  /* Clicks Submit on the Instagram sign-up form. The person clicks for it. */
  | { type: 'submitSignUp' }

export type HelperStatus = { mode: ControlMode; step: string; url: string }

/* What the Instagram sign-up form holds now. The password value never leaves the page: only whether it is filled. Each
   birthday part is the shown text, or '' when it is not chosen. */
export type SignUpForm = {
  email: string
  name: string
  username: string
  hasPassword: boolean
  birthday: { month: string; day: string; year: string }
}

/* The step of the Instagram sign-up. form: the form is on the screen. sent: the form went away after a Submit (the terms
   step). code: Instagram asks for the confirmation code. done: the browser left the sign-up pages after the form. */
export type SignUpStage = 'none' | 'form' | 'sent' | 'code' | 'done'

export type SignUpState = { stage: SignUpStage; form: SignUpForm | null }

export type HelperMessage =
  | { type: 'frame'; data: string; width: number; height: number }
  | ({ type: 'status' } & HelperStatus)
  | ({ type: 'signup' } & SignUpState)

export type Rect = { left: number; top: number; width: number; height: number }

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/* A pointer position on the canvas, as fractions of the frame. */
export function toFramePoint(clientX: number, clientY: number, rect: Rect): { x: number; y: number } {
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 }
  return { x: clamp((clientX - rect.left) / rect.width), y: clamp((clientY - rect.top) / rect.height) }
}

/* A frame point in page pixels. */
export function toPagePoint(point: { x: number; y: number }, size: { width: number; height: number }): { x: number; y: number } {
  return { x: Math.round(clamp(point.x) * size.width), y: Math.round(clamp(point.y) * size.height) }
}

export function toMouseButton(button: number): MouseButton {
  if (button === 1) return 'middle'
  if (button === 2) return 'right'
  return 'left'
}

type KeyLike = { key: string; metaKey: boolean; ctrlKey: boolean; isComposing?: boolean }

type ModifierState = { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }

/* The modifiers held during a key event. The helper uses them to sync its own state, because a modifier can be down
   before the canvas has focus, and then the canvas never gets its key-down event. */
export function heldModifiers(event: ModifierState): Modifier[] {
  const flags: Record<Modifier, boolean> = { Alt: event.altKey, Control: event.ctrlKey, Meta: event.metaKey, Shift: event.shiftKey }
  return MODIFIERS.filter((name) => flags[name])
}

/* Paste must stay in the Studio: the browser fires the paste event only when the key event is not cancelled. The Studio
   then sends the clipboard text as a `text` message. Keys with no name (Dead, Unidentified, Process) cannot be replayed. */
export function shouldForwardKey(event: KeyLike): boolean {
  if (event.isComposing) return false
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'v') return false
  return !['Dead', 'Unidentified', 'Process'].includes(event.key)
}

export function parseHelperMessage(raw: string): HelperMessage | null {
  try {
    const message: HelperMessage = JSON.parse(raw)
    return ['frame', 'status', 'signup'].includes(message.type) ? message : null
  } catch {
    return null
  }
}
