import handler from '@tanstack/react-start/server-entry'

import { paraglideMiddleware } from './paraglide/server.js'

/* Each request runs in the locale of its cookie, so server rendering and the browser use the same language. */
export default {
  fetch(request: Request): Promise<Response> {
    return paraglideMiddleware(request, () => handler.fetch(request))
  },
}
