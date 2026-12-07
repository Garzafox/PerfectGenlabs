import { defineApp } from 'convex/server'
import { v } from 'convex/values'

import betterAuth from './betterAuth/convex.config'

/* Env variables that the functions read. Read them through `config` in shared/builders.ts, not through process.env.
   They are optional here, so a deployment without a key still deploys. `config` fails with a clear message instead. */
const app = defineApp({
  env: {
    OPENROUTER_API_KEY: v.optional(v.string()),
    CHANNEL_SECRET_KEY: v.optional(v.string()),
    CHANNEL_SECRET_KEY_VERSION: v.optional(v.string()),
    CHANNEL_SECRET_PREVIOUS_KEY: v.optional(v.string()),
    META_APP_ID: v.optional(v.string()),
    META_CONFIG_ID: v.optional(v.string()),
    META_APP_SECRET: v.optional(v.string()),
    META_REDIRECT_URI: v.optional(v.string()),
    STALWART_API_KEY: v.optional(v.string()),
    POSTHOG_PROJECT_TOKEN: v.optional(v.string()),
  },
})
app.use(betterAuth)

export default app
