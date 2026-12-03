#!/usr/bin/env node
/**
 * Diagnostic / dry-run tool for verifying runtime client composition against
 * the installed official `@deepseek-ai/dsh-experimental-client-ui-forge`.
 *
 * Since client bundles are now composed in memory at host startup (see
 * `index.js` and `client-patch.js`), you do NOT need to run this script to
 * ship or upgrade the plugin. Use it to verify strict anchor matching on a new
 * DSH release, or pass `--out <path>` to inspect the composed output.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { composeClientBundle } from '../client-patch.js'

const here = dirname(fileURLToPath(import.meta.url))

function shippedScope() {
  const candidates = []
  const managed = process.env.DSH_INSTALL_DIR
  if (typeof managed === 'string' && managed !== '') candidates.push(dirname(managed))
  if (typeof process.resourcesPath === 'string' && process.resourcesPath !== '') {
    candidates.push(join(process.resourcesPath, 'app.asar', 'dsh', 'node_modules', '@deepseek-ai'))
  }
  for (const scope of candidates) {
    if (existsSync(join(scope, 'dsh-experimental-client-ui-forge', 'package.json'))) return scope
  }
  throw new Error('cannot locate the shipped @deepseek-ai packages (set DSH_INSTALL_DIR)')
}

const source = join(shippedScope(), 'dsh-experimental-client-ui-forge', 'lib', 'client.js')
const officialSource = readFileSync(source, 'utf8')
const barSource = readFileSync(join(here, 'bar-component.mjs'), 'utf8')
const { code, applied } = composeClientBundle(officialSource, barSource, { strict: true })

const outIndex = process.argv.indexOf('--out')
if (outIndex !== -1) {
  const value = process.argv[outIndex + 1]
  if (!value || value.startsWith('-')) throw new Error('--out requires a file path')
  writeFileSync(value, code, 'utf8')
  console.log(`wrote composed client bundle to ${value} (${code.length} bytes)`)
} else {
  console.log(`verified strict client composition from ${source} (${code.length} bytes, applied=${JSON.stringify(applied)})`)
}
