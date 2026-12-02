import { useEffect, useRef } from 'react'

import { m } from '#/paraglide/messages'
import { Page } from '#/shell/PageHeader'
import { Button } from '#/ui/Button'
import { Chip } from '#/ui/Chip'
import { Panel } from '#/ui/Panel'

import styles from './LiveBrowser.module.css'
import { SignUpPanel } from './SignUpPanel'
import { heldModifiers, shouldForwardKey, toFramePoint, toMouseButton, type ControlMode, type StudioMessage } from './protocol'
import { useLiveBrowser, type Connection } from './useLiveBrowser'

const CONNECTION_TEXT: Record<Connection, () => string> = {
  connecting: m.live_connecting,
  open: m.live_connected,
  closed: m.live_closed,
}

/* Sends canvas input to the helper. Only active when the person has control. */
function useCanvasInput(canvas: React.RefObject<HTMLCanvasElement | null>, isActive: boolean, send: Send) {
  useEffect(() => {
    const target = canvas.current
    if (!target || !isActive) return
    const point = (event: MouseEvent) => toFramePoint(event.clientX, event.clientY, target.getBoundingClientRect())
    const mouse = (action: 'move' | 'down' | 'up') => (event: MouseEvent) => {
      if (action === 'down') target.focus()
      event.preventDefault()
      send({ type: 'mouse', action, ...point(event), button: toMouseButton(event.button), clickCount: Math.max(1, event.detail) })
    }
    const key = (action: 'down' | 'up') => (event: KeyboardEvent) => {
      if (!shouldForwardKey(event)) return
      event.preventDefault()
      send({ type: 'key', action, key: event.key, modifiers: heldModifiers(event) })
    }
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      send({ type: 'wheel', ...point(event), deltaX: event.deltaX, deltaY: event.deltaY })
    }
    const paste = (event: ClipboardEvent) => {
      const text = event.clipboardData?.getData('text/plain')
      event.preventDefault()
      if (text) send({ type: 'text', text })
    }
    const noMenu = (event: Event) => event.preventDefault()

    let frame = 0
    const move = mouse('move')
    const throttledMove = (event: MouseEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => move(event))
    }
    const mouseDown = mouse('down')
    const mouseUp = mouse('up')
    const keyDown = key('down')
    const keyUp = key('up')
    const options = { passive: false }
    target.addEventListener('mousemove', throttledMove, options)
    target.addEventListener('mousedown', mouseDown, options)
    target.addEventListener('mouseup', mouseUp, options)
    target.addEventListener('keydown', keyDown, options)
    target.addEventListener('keyup', keyUp, options)
    target.addEventListener('wheel', wheel, options)
    target.addEventListener('paste', paste, options)
    target.addEventListener('contextmenu', noMenu, options)
    return () => {
      cancelAnimationFrame(frame)
      target.removeEventListener('mousemove', throttledMove)
      target.removeEventListener('mousedown', mouseDown)
      target.removeEventListener('mouseup', mouseUp)
      target.removeEventListener('keydown', keyDown)
      target.removeEventListener('keyup', keyUp)
      target.removeEventListener('wheel', wheel)
      target.removeEventListener('paste', paste)
      target.removeEventListener('contextmenu', noMenu)
    }
  }, [canvas, isActive, send])
}

type Send = (message: StudioMessage) => void

function ControlButton({ isPerson, isOpen, send }: { isPerson: boolean; isOpen: boolean; send: Send }) {
  if (isPerson) {
    return (
      <Button variant="secondary" onPress={() => send({ type: 'control', mode: 'script' })}>
        {m.live_give_back()}
      </Button>
    )
  }
  return (
    <Button variant="primary" isDisabled={!isOpen} onPress={() => send({ type: 'control', mode: 'person' })}>
      {m.live_take_over()}
    </Button>
  )
}

function StatusChips({ connection, mode }: { connection: Connection; mode?: ControlMode | undefined }) {
  return (
    <span className={styles.chips}>
      <Chip tone={connection === 'open' ? 'ok' : 'neutral'} dot>
        {CONNECTION_TEXT[connection]()}
      </Chip>
      {mode && (
        <Chip tone={mode === 'person' ? 'accent' : 'neutral'}>{mode === 'person' ? m.live_mode_person() : m.live_mode_script()}</Chip>
      )}
    </span>
  )
}

function EmptyStage({ isOpen }: { isOpen: boolean }) {
  return (
    <div className={styles.empty}>
      <p>{isOpen ? m.live_waiting_frame() : m.live_not_running()}</p>
      {!isOpen && <code className={styles.command}>pnpm --filter @perfect-genlabs/social-media live:browser</code>}
    </div>
  )
}

type StageProps = { canvas: React.RefObject<HTMLCanvasElement | null>; isPerson: boolean; isOpen: boolean; hasFrame: boolean }

/* A yellow outline shows that the person has control. */
function Stage({ canvas, isPerson, isOpen, hasFrame }: StageProps) {
  return (
    <div className={`${styles.stage} ${isPerson ? styles.active : ''}`}>
      <canvas ref={canvas} className={styles.canvas} tabIndex={isPerson ? 0 : -1} aria-label={m.live_canvas()} hidden={!hasFrame} />
      {(!hasFrame || !isOpen) && <EmptyStage isOpen={isOpen} />}
    </div>
  )
}

/* The live view of the local browser helper (issue #84). The person watches the script and takes control when needed. */
export function LiveBrowserPage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { connection, status, hasFrame, signUp, send } = useLiveBrowser(canvas)
  const isOpen = connection === 'open'
  const isPerson = isOpen && status?.mode === 'person'
  useCanvasInput(canvas, isPerson, send)

  return (
    <Page title={m.live_title()} sub={m.live_lead()} actions={<ControlButton isPerson={isPerson} isOpen={isOpen} send={send} />}>
      <div className={styles.layout}>
        <Panel title={status?.step ?? m.live_title()} aside={<StatusChips connection={connection} mode={status?.mode} />} flush>
          {status?.url && <p className={styles.url}>{status.url}</p>}
          <Stage canvas={canvas} isPerson={isPerson} isOpen={isOpen} hasFrame={hasFrame} />
        </Panel>
        <SignUpPanel canFill={isOpen} signUp={signUp} send={send} />
      </div>
    </Page>
  )
}
