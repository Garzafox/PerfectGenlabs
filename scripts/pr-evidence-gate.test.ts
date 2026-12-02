import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  evidenceGate,
  FLOW_WAIVER,
  isBackendPath,
  isUiPath,
  renderedText,
  showsDiagram,
  showsImage,
  UI_WAIVER,
  waiverReason,
} from './pr-evidence-gate.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SHOT = '![after](https://github.com/Garzafox/PerfectGenlabs/blob/0123abc/after.png?raw=true)'
const DIAGRAM = '```mermaid\nflowchart LR\n  a --> b\n```'
const ui = ['apps/web/src/sections/Hero.tsx', 'apps/web/src/lib/cart.test.ts']
const backend = ['apps/social-media/convex/posts.ts', 'apps/social-media/convex/_generated/api.d.ts']

describe('isUiPath', () => {
  for (const path of [
    'apps/web/src/sections/Hero.tsx',
    'apps/social-media/src/routes/index.tsx',
    'apps/web/src/styles.css',
    'apps/social-media/messages/es.json',
    'apps/web/public/og.png',
    'apps/social-media/public/logo.svg',
  ]) {
    it(`${path} decides what a screen shows`, () => assert.equal(isUiPath(path), true))
  }

  for (const path of [
    'apps/web/src/lib/cart.ts',
    'apps/web/src/routeTree.gen.ts',
    'apps/social-media/convex/posts.ts',
    'apps/web/public/robots.txt',
    'docs/typed-env.md',
    '.github/workflows/ci.yml',
    'package.json',
  ]) {
    it(`${path} does not`, () => assert.equal(isUiPath(path), false))
  }
})

describe('isBackendPath', () => {
  for (const path of ['apps/social-media/convex/posts.ts', 'apps/social-media/convex/lib/auth.ts']) {
    it(`${path} holds logic of the app`, () => assert.equal(isBackendPath(path), true))
  }

  for (const path of [
    'apps/social-media/convex/_generated/api.d.ts',
    'apps/social-media/convex/posts.test.ts',
    'apps/social-media/convex/tsconfig.json',
    'apps/web/src/lib/cart.ts',
  ]) {
    it(`${path} does not`, () => assert.equal(isBackendPath(path), false))
  }
})

describe('showsDiagram', () => {
  it('counts a mermaid block with content', () => {
    assert.equal(showsDiagram(`## Summary\n\n${DIAGRAM}\n`), true)
    assert.equal(showsDiagram('~~~mermaid\nflowchart LR\n  a --> b\n~~~'), true)
  })

  it('refuses an empty block, another language, a comment and the bare word', () => {
    assert.equal(showsDiagram('```mermaid\n```'), false)
    assert.equal(showsDiagram('```text\nsubmit\n```'), false)
    assert.equal(showsDiagram(`<!--\n${DIAGRAM}\n-->`), false)
    assert.equal(showsDiagram('A mermaid diagram comes later.'), false)
  })
})

describe('showsImage', () => {
  it('counts a Markdown image, an img tag and an uploaded file', () => {
    assert.equal(showsImage(SHOT), true)
    assert.equal(showsImage('<img alt="a" src="https://github.com/user-attachments/assets/1b2c3d4e-0000-4000-8000-123456789abc">'), true)
    assert.equal(showsImage('https://github.com/user-attachments/assets/1b2c3d4e-0000-4000-8000-123456789abc'), true)
  })

  it('refuses text, a plain link, an empty image, a comment and code', () => {
    assert.equal(showsImage('## Test evidence\n\nSeen in the browser.'), false)
    assert.equal(showsImage('[shot](https://example.com/after.png)'), false)
    assert.equal(showsImage('![after]()'), false)
    assert.equal(showsImage(`<!-- ${SHOT} -->`), false)
    assert.equal(showsImage(`\`\`\`markdown\n${SHOT}\n\`\`\``), false)
    assert.equal(showsImage(`Write \`${SHOT}\` here.`), false)
  })
})

describe('waiverReason', () => {
  it('gives the reason of a waiver line', () => {
    assert.equal(waiverReason('no-visual-change: props renamed\n', UI_WAIVER), 'props renamed')
    assert.equal(waiverReason('No-Flow-Change: adds an index', FLOW_WAIVER), 'adds an index')
  })

  it('refuses a line with no reason, inside text, in code or in a comment', () => {
    assert.equal(waiverReason('no-visual-change:', UI_WAIVER), null)
    assert.equal(waiverReason('This is a no-visual-change: refactor', UI_WAIVER), null)
    assert.equal(waiverReason('Write `no-visual-change: <reason>` here.', UI_WAIVER), null)
    assert.equal(waiverReason('<!-- no-visual-change: x -->', UI_WAIVER), null)
  })

  it('answers for its own rule only', () => {
    assert.equal(waiverReason('no-flow-change: x', UI_WAIVER), null)
  })
})

describe('renderedText', () => {
  it('drops comments and code', () => {
    assert.equal(renderedText('a <!-- b\nc --> d\n```ts\ne\n```\nf `g` h'), 'a  d\n\nf  h')
  })
})

describe('evidenceGate', () => {
  it('fails a UI change with no image and says how to fix it', () => {
    const out = evidenceGate({ author: 'gggfox', files: ui, body: '## Test evidence\n\nNot seen.' })
    assert.equal(out.pass, false)
    assert.match(out.message, /changes 1 UI file\(s\)/)
    assert.match(out.message, /apps\/web\/src\/sections\/Hero\.tsx/)
    assert.match(out.message, /no-visual-change: <reason>/)
  })

  it('passes a UI change with an image or with a waiver', () => {
    assert.equal(evidenceGate({ author: 'gggfox', files: ui, body: SHOT }).pass, true)
    assert.equal(evidenceGate({ author: 'gggfox', files: ui, body: 'no-visual-change: props renamed' }).pass, true)
  })

  it('fails a backend change with no diagram and no image', () => {
    const out = evidenceGate({ author: 'gggfox', files: backend, body: '## Summary\n\nText only.' })
    assert.equal(out.pass, false)
    assert.match(out.message, /changes 1 backend file\(s\)/)
  })

  it('passes a backend change with a diagram, an image or a waiver', () => {
    assert.equal(evidenceGate({ author: 'gggfox', files: backend, body: DIAGRAM }).pass, true)
    assert.equal(evidenceGate({ author: 'gggfox', files: backend, body: SHOT }).pass, true)
    assert.equal(evidenceGate({ author: 'gggfox', files: backend, body: 'no-flow-change: adds an index' }).pass, true)
  })

  it('a waiver of one rule does not pass the other rule', () => {
    const out = evidenceGate({ author: 'gggfox', files: [...ui, ...backend], body: 'no-visual-change: none' })
    assert.equal(out.pass, false)
  })

  it('passes a change with no UI file and no backend file', () => {
    assert.equal(evidenceGate({ author: 'gggfox', files: ['README.md'], body: '' }).pass, true)
  })

  it('passes a bot', () => {
    assert.equal(evidenceGate({ author: 'dependabot[bot]', files: ui, body: '' }).pass, true)
  })
})

describe('the pull request template', () => {
  const template = readFileSync(join(root, '.github/pull_request_template.md'), 'utf8')

  it('does not pass a UI change by itself', () => {
    assert.equal(evidenceGate({ author: 'gggfox', files: ui, body: template }).pass, false)
  })

  it('does not pass a backend change by itself', () => {
    assert.equal(evidenceGate({ author: 'gggfox', files: backend, body: template }).pass, false)
  })

  it('passes a change that adds the image', () => {
    assert.equal(evidenceGate({ author: 'gggfox', files: ui, body: `${template}\n${SHOT}\n` }).pass, true)
  })
})

describe('the command line', () => {
  const script = join(root, 'scripts/pr-evidence-gate.ts')
  const run = (body: string, ...files: string[]) => {
    const file = join(mkdtempSync(join(tmpdir(), 'evidence-')), 'body.md')
    writeFileSync(file, body)
    return spawnSync('node', [script, '--body', file, ...files], { encoding: 'utf8' })
  }

  it('exits 1 when evidence is missing', () => {
    assert.equal(run('Text only.', ...ui).status, 1)
  })

  it('exits 0 when evidence is present', () => {
    assert.equal(run(SHOT, ...ui).status, 0)
  })
})
