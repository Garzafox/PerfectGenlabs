import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { countLines, parseRows } from './asvs-map.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

for (const line of countLines(parseRows(readFileSync(join(root, 'docs/asvs.md'), 'utf8')))) console.log(line)
