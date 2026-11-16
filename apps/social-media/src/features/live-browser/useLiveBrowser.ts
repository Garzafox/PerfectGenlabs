import { useCallback, useEffect, useRef, useState } from 'react'

import { LIVE_BROWSER_URL, parseHelperMessage, type HelperStatus, type SignUpState, type StudioMessage } from './protocol'

export type Connection = 'connecting' | 'open' | 'closed'

const RETRY_MS = 2000

/* Connects to the local browser helper and connects again when it restarts. Frames go straight to the canvas, so a
   frame does not render React again. */
export function useLiveBrowser(canvas: React.RefObject<HTMLCanvasElement | null>) {
  const socket = useRef<WebSocket | null>(null)
  const [connection, setConnection] = useState<Connection>('connecting')
  const [status, setStatus] = useState<HelperStatus | null>(null)
  const [hasFrame, setHasFrame] = useState(false)
  const [signUp, setSignUp] = useState<SignUpState>({ stage: 'none', form: null })

  useEffect(() => {
    let stopped = false
    let retry: ReturnType<typeof setTimeout> | undefined

    const draw = (data: string) => {
      const image = new Image()
      image.onload = () => {
        const target = canvas.current
        if (!target) return
        if (target.width !== image.width) target.width = image.width
        if (target.height !== image.height) target.height = image.height
        target.getContext('2d')?.drawImage(image, 0, 0)
        setHasFrame(true)
      }
      image.src = `data:image/jpeg;base64,${data}`
    }

    const connect = () => {
      setConnection('connecting')
      const ws = new WebSocket(LIVE_BROWSER_URL)
      socket.current = ws
      ws.onopen = () => setConnection('open')
      ws.onmessage = (event) => {
        if (stopped) return
        const message = parseHelperMessage(String(event.data))
        if (message?.type === 'frame') draw(message.data)
        if (message?.type === 'status') setStatus({ mode: message.mode, step: message.step, url: message.url })
        if (message?.type === 'signup') setSignUp({ stage: message.stage, form: message.form })
      }
      // A socket from an earlier effect run can close late. It must not clear the current socket.
      ws.onclose = () => {
        if (stopped || socket.current !== ws) return
        socket.current = null
        setConnection('closed')
        setStatus(null)
        retry = setTimeout(connect, RETRY_MS)
      }
    }

    connect()
    return () => {
      stopped = true
      clearTimeout(retry)
      socket.current?.close()
    }
  }, [canvas])

  const send = useCallback((message: StudioMessage) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message))
  }, [])

  return { connection, status, hasFrame, signUp, send }
}
