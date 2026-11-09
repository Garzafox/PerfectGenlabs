/* A loading bone: variant F "Manchas" from tokens-a.css (issue #61). */
export function Skeleton({ width = '100%', height = 14 }: { width?: number | string; height?: number }) {
  return <span className="skeleton" style={{ display: 'block', width, height }} aria-hidden="true" />
}
