#!/usr/bin/env node
// Instagram API spike (issue #62).
// Publish an image, a carousel, a reel and a story to one Channel. Then read the insights.
// Use the Instagram API with Unified login (host graph.facebook.com, system-user token).
// New Meta apps cannot use Instagram Login (dashboard notice, 2026-11-10).
//
// Secrets come from the environment. Start the script with sops:
//   sops exec-env apps/social-media/secrets.sops.env 'pnpm --filter @perfect-genlabs/social-media graph:spike -- --dry-run'
//
// Env: INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_USER_ID (the Instagram account ID). graph:connect writes both.
// Media URLs: flags or env. The URLs must be public.
//   --image-url / SPIKE_IMAGE_URL            one JPEG
//   --carousel-urls / SPIKE_CAROUSEL_URLS    2 or 3 JPEG URLs, separated by commas
//   --reel-url / SPIKE_REEL_URL              one MP4
//   --story-url / SPIKE_STORY_URL            one JPEG, or one MP4
// Other flags:
//   --dry-run          check the token and the permissions. Publish nothing.
//   --only a,b         run only these steps: image, carousel, reel, story
//   --no-ai-label      do not send is_ai_generated=true
//   --api-version v27.0
//   --host graph.facebook.com
//   --poll-interval 30 --poll-max 10   seconds between checks, and number of checks
//   --insights-wait 0  seconds to wait before the insights calls

import { parseArgs } from 'node:util'

const { values: flags } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    'image-url': { type: 'string' },
    'carousel-urls': { type: 'string' },
    'reel-url': { type: 'string' },
    'story-url': { type: 'string' },
    only: { type: 'string' },
    'no-ai-label': { type: 'boolean', default: false },
    'api-version': { type: 'string', default: 'v27.0' },
    host: { type: 'string', default: 'graph.facebook.com' },
    'poll-interval': { type: 'string', default: '30' },
    'poll-max': { type: 'string', default: '10' },
    'insights-wait': { type: 'string', default: '0' },
  },
  allowPositionals: false,
})

const token = process.env.INSTAGRAM_ACCESS_TOKEN
const userId = process.env.INSTAGRAM_USER_ID
if (!token || !userId) {
  console.error('INSTAGRAM_ACCESS_TOKEN and INSTAGRAM_USER_ID are not set.')
  console.error('Start the script with sops. See apps/social-media/docs/research/instagram-graph-api.md.')
  process.exit(2)
}

const base = `https://${flags.host}/${flags['api-version']}`
const pollIntervalMs = Number(flags['poll-interval']) * 1000
const pollMax = Number(flags['poll-max'])
const insightsWaitMs = Number(flags['insights-wait']) * 1000
const aiLabel = !flags['no-ai-label']

const urls = {
  image: flags['image-url'] ?? process.env.SPIKE_IMAGE_URL,
  carousel: (flags['carousel-urls'] ?? process.env.SPIKE_CAROUSEL_URLS ?? '')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean),
  reel: flags['reel-url'] ?? process.env.SPIKE_REEL_URL,
  story: flags['story-url'] ?? process.env.SPIKE_STORY_URL,
}
const only = flags.only ? new Set(flags.only.split(',').map((name) => name.trim())) : null

/** One line in the final report. */
const report = []
const record = (step, ok, detail) => {
  report.push({ step, ok, detail })
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${step}: ${detail}`)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const isVideo = (url) => /\.(mp4|mov)(\?|$)/i.test(url)

/** Remove the token from any text before it is printed. */
const clean = (text) => String(text).split(token).join('<token>')

/** Call the API. Return { ok, data, error }. The error text has the API message. */
async function api(method, path, params = {}) {
  const url = new URL(`${base}${path}`)
  const body = new URLSearchParams()
  if (method === 'GET') {
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value))
    url.searchParams.set('access_token', token)
  } else {
    for (const [key, value] of Object.entries(params)) body.set(key, String(value))
    body.set('access_token', token)
  }
  try {
    const response = await fetch(url, { method, body: method === 'GET' ? undefined : body })
    const text = await response.text()
    let data
    try {
      data = JSON.parse(text)
    } catch {
      data = { raw: text }
    }
    if (!response.ok || data.error) {
      const e = data.error ?? {}
      const message = e.message
        ? `HTTP ${response.status}, code ${e.code}${e.error_subcode ? `/${e.error_subcode}` : ''}: ${e.message}${e.error_user_msg ? ` (${e.error_user_msg})` : ''}`
        : `HTTP ${response.status}: ${text.slice(0, 300)}`
      return { ok: false, data, error: clean(message) }
    }
    return { ok: true, data }
  } catch (error) {
    return { ok: false, data: null, error: clean(`Network error: ${error.message}`) }
  }
}

// Step 0: check the token and the permissions.
async function checkToken() {
  // The token belongs to a system user of the business portfolio. It can cover several Instagram accounts.
  const assigned = await api('GET', '/me/assigned_instagram_accounts', { fields: 'id,username' })
  if (!assigned.ok) {
    record('token (/me/assigned_instagram_accounts)', false, assigned.error)
    return false
  }
  const accounts = assigned.data.data ?? []
  record('token (/me/assigned_instagram_accounts)', true, accounts.map((a) => `${a.id}=${a.username}`).join(', ') || 'none')
  if (!accounts.some((a) => String(a.id) === String(userId))) {
    record('user id', false, `INSTAGRAM_USER_ID ${userId} is not in the accounts of this token`)
  }

  const user = await api('GET', `/${userId}`, { fields: 'id,username,media_count,followers_count' })
  record(
    'permission instagram_basic (account)',
    user.ok,
    user.ok
      ? `username=${user.data.username} media_count=${user.data.media_count} followers=${user.data.followers_count}`
      : user.error,
  )

  const limit = await api('GET', `/${userId}/content_publishing_limit`, { fields: 'config,quota_usage' })
  record(
    'permission instagram_content_publish (publishing limit)',
    limit.ok,
    limit.ok ? JSON.stringify(limit.data.data ?? limit.data) : limit.error,
  )

  const insights = await api('GET', `/${userId}/insights`, { metric: 'reach', period: 'day', metric_type: 'total_value' })
  record(
    'permission instagram_manage_insights (account reach)',
    insights.ok,
    insights.ok ? 'works' : insights.error,
  )
  return true
}

/** Poll a container until it is FINISHED. */
async function waitForContainer(containerId) {
  let last = 'unknown'
  for (let attempt = 1; attempt <= pollMax; attempt += 1) {
    const status = await api('GET', `/${containerId}`, { fields: 'status_code,status' })
    if (!status.ok) return { ok: false, error: `status check failed: ${status.error}` }
    last = `${status.data.status_code}${status.data.status ? ` (${status.data.status})` : ''}`
    if (status.data.status_code === 'FINISHED') return { ok: true }
    if (status.data.status_code === 'ERROR' || status.data.status_code === 'EXPIRED') {
      return { ok: false, error: `container ${last}` }
    }
    console.log(`     container ${containerId}: ${last}, check ${attempt} of ${pollMax}`)
    await sleep(pollIntervalMs)
  }
  return { ok: false, error: `container not FINISHED after ${pollMax} checks, last state ${last}` }
}

/** Create a container, wait, then publish. Return the media id or null. */
async function publish(step, containerParams) {
  const created = await api('POST', `/${userId}/media`, containerParams)
  if (!created.ok) {
    record(`${step}: create container`, false, created.error)
    return null
  }
  const containerId = created.data.id
  record(`${step}: create container`, true, `id=${containerId}`)

  const ready = await waitForContainer(containerId)
  if (!ready.ok) {
    record(`${step}: container ready`, false, ready.error)
    return null
  }
  record(`${step}: container ready`, true, 'FINISHED')

  const published = await api('POST', `/${userId}/media_publish`, { creation_id: containerId })
  if (!published.ok) {
    record(`${step}: publish`, false, published.error)
    return null
  }
  const permalink = await api('GET', `/${published.data.id}`, { fields: 'permalink,media_product_type,media_type' })
  record(
    `${step}: publish`,
    true,
    `media_id=${published.data.id} ${permalink.ok ? JSON.stringify(permalink.data) : `(no permalink: ${permalink.error})`}`,
  )
  return published.data.id
}

const wants = (name) => !only || only.has(name)

/** Run the four publish steps. Return the published media. */
async function publishAll() {
  const published = []
  const aiParam = aiLabel ? { is_ai_generated: 'true' } : {}

  if (wants('image')) {
    if (!urls.image) record('image', false, 'skipped: no image URL')
    else {
      const id = await publish('image', { image_url: urls.image, caption: 'API spike: image', ...aiParam })
      if (id) published.push({ kind: 'image', id })
    }
  }

  if (wants('carousel')) {
    if (urls.carousel.length < 2 || urls.carousel.length > 3) {
      record('carousel', false, `skipped: give 2 or 3 image URLs, got ${urls.carousel.length}`)
    } else {
      const children = []
      for (const [index, url] of urls.carousel.entries()) {
        const child = await api('POST', `/${userId}/media`, { image_url: url, is_carousel_item: 'true' })
        if (!child.ok) {
          record(`carousel: create item ${index + 1}`, false, child.error)
          break
        }
        const ready = await waitForContainer(child.data.id)
        if (!ready.ok) {
          record(`carousel: item ${index + 1} ready`, false, ready.error)
          break
        }
        children.push(child.data.id)
      }
      if (children.length === urls.carousel.length) {
        record('carousel: create items', true, children.join(','))
        const id = await publish('carousel', {
          media_type: 'CAROUSEL',
          children: children.join(','),
          caption: 'API spike: carousel',
          ...aiParam,
        })
        if (id) published.push({ kind: 'carousel', id })
      }
    }
  }

  if (wants('reel')) {
    if (!urls.reel) record('reel', false, 'skipped: no reel URL')
    else {
      const id = await publish('reel', {
        media_type: 'REELS',
        video_url: urls.reel,
        caption: 'API spike: reel',
        ...aiParam,
      })
      if (id) published.push({ kind: 'reel', id })
    }
  }

  if (wants('story')) {
    if (!urls.story) record('story', false, 'skipped: no story URL')
    else {
      const mediaParam = isVideo(urls.story) ? { video_url: urls.story } : { image_url: urls.story }
      const id = await publish('story', { media_type: 'STORIES', ...mediaParam, ...aiParam })
      if (id) published.push({ kind: 'story', id })
    }
  }
  return published
}

// Metrics from the Meta docs, November 2026. See the research notes.
const POST_METRICS = {
  image: ['reach', 'saved', 'shares', 'views', 'likes', 'comments', 'reposts', 'follows', 'total_interactions'],
  carousel: ['reach', 'saved', 'shares', 'views', 'likes', 'comments', 'reposts', 'follows', 'total_interactions'],
  reel: ['reach', 'saved', 'shares', 'views', 'likes', 'comments', 'reposts', 'total_interactions', 'ig_reels_avg_watch_time'],
  story: ['reach', 'shares', 'views', 'replies', 'reposts', 'follows', 'total_interactions'],
}

/** Read each metric by itself, so one bad metric does not hide the others. */
async function readPostInsights({ kind, id }) {
  for (const metric of POST_METRICS[kind]) {
    const result = await api('GET', `/${id}/insights`, { metric })
    if (!result.ok) {
      record(`insights ${kind} ${metric}`, false, result.error)
      continue
    }
    const item = result.data.data?.[0]
    const value = item?.values?.[0]?.value ?? item?.total_value?.value
    record(
      `insights ${kind} ${metric}`,
      Boolean(item),
      item ? `value=${value}` : 'empty data (no value yet, Meta can be 48 hours late)',
    )
  }
}

/** Read the Channel metrics. */
async function readAccountInsights() {
  const totalValue = [
    'reach',
    'views',
    'accounts_engaged',
    'likes',
    'comments',
    'saves',
    'shares',
    'reposts',
    'replies',
    'total_interactions',
    'follows_and_unfollows',
    'profile_links_taps',
  ]
  const until = Math.floor(Date.now() / 1000)
  const since = until - 2 * 24 * 60 * 60
  for (const metric of totalValue) {
    const extra = metric === 'follows_and_unfollows' ? { breakdown: 'follow_type' } : {}
    const result = await api('GET', `/${userId}/insights`, {
      metric,
      period: 'day',
      metric_type: 'total_value',
      since,
      until,
      ...extra,
    })
    const item = result.ok ? result.data.data?.[0] : null
    record(
      `account insights ${metric}`,
      result.ok && Boolean(item),
      result.ok ? (item ? `total=${item.total_value?.value}` : 'empty data') : result.error,
    )
  }
  // Daily series. The docs name follower_count only in a limitation note. Test it.
  for (const metric of ['reach', 'follower_count']) {
    const result = await api('GET', `/${userId}/insights`, { metric, period: 'day', since, until })
    const item = result.ok ? result.data.data?.[0] : null
    record(
      `account insights daily ${metric}`,
      result.ok && Boolean(item),
      result.ok ? (item ? JSON.stringify(item.values) : 'empty data') : result.error,
    )
  }
}

async function main() {
  console.log(`Instagram API spike. Host ${flags.host}, version ${flags['api-version']}, user ${userId}.`)
  const tokenOk = await checkToken()
  if (flags['dry-run'] || !tokenOk) {
    if (!tokenOk) console.log('The token check failed. Fix it before you publish.')
    return finish()
  }

  const published = await publishAll()

  if (published.length > 0) {
    if (insightsWaitMs > 0) {
      console.log(`Wait ${flags['insights-wait']} seconds before the insights calls.`)
      await sleep(insightsWaitMs)
    }
    for (const media of published) await readPostInsights(media)
  } else {
    record('post insights', false, 'skipped: nothing was published')
  }
  await readAccountInsights()
  finish()
}

function finish() {
  const failed = report.filter((line) => !line.ok)
  console.log('\n===== REPORT =====')
  for (const line of report) console.log(`${line.ok ? 'OK  ' : 'FAIL'} ${line.step}: ${line.detail}`)
  console.log(`\n${report.length - failed.length} OK, ${failed.length} FAIL.`)
  process.exitCode = failed.length > 0 ? 1 : 0
}

main().catch((error) => {
  console.error(clean(`Script error: ${error.stack ?? error}`))
  process.exit(2)
})
