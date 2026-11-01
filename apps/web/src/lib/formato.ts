/* AVIF where the browser decodes it, else WebP: the choice <picture><source type="image/avif"> makes for the tub stills,
   so turntable frames and the drawer's still reuse the format the cards fetched. Probed once with an 8 × 8 AVIF when this
   module loads in the browser; it answers within a few ms, long before the first hover or drawer. */
import type { Formato } from '#/data/productos'

const AVIF_8 =
  'data:image/avif;base64,' +
  'AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAD5bWV0YQAAAAAAAAAvaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAFBpY3R1cm' +
  'VIYW5kbGVyAAAAAA5waXRtAAAAAAABAAAAHmlsb2MAAAAARAAAAQABAAAAAQAAASEAAAAdAAAAKGlpbmYAAAAAAAEAAAAaaW5mZQIAAAAAAQAA' +
  'YXYwMUNvbG9yAAAAAGppcHJwAAAAS2lwY28AAAAUaXNwZQAAAAAAAAAIAAAACAAAABBwaXhpAAAAAAMICAgAAAAMYXYxQ4EADAAAAAATY29scm' +
  '5jbHgAAgACAAIAAAAAF2lwbWEAAAAAAAAAAQABBAECgwQAAAAlbWRhdAoKAgAABUi/Gr5AEDIPEACXgBBAggAAEAD67cEp'

let avif = false
if (typeof Image !== 'undefined') {
  const im = new Image()
  im.onload = () => (avif = im.naturalWidth > 0)
  im.src = AVIF_8
}

/** The tub stills' format; 'webp' on the server and until the probe answers. */
export const formatoBote = (): Formato => (avif ? 'avif' : 'webp')
