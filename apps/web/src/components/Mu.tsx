import { Fragment } from 'react'
import ui from './ui.module.css'

/** Renders text keeping "µ" lower-case when the surrounding text is upper-cased by CSS. */
export function Mu({ children }: { children: string }) {
  if (!children.includes('µ')) return <>{children}</>
  return (
    <>
      {children.split('µ').map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <span className={ui.mu}>µ</span>}
          {part}
        </Fragment>
      ))}
    </>
  )
}
