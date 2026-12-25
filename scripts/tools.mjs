import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const ROOT = fileURLToPath(new URL('..', import.meta.url))

const BINS = {
  typecheck: 'node_modules/typescript/bin/tsc',
  lint: 'node_modules/eslint/bin/eslint.js',
  tests: 'node_modules/vitest/vitest.mjs',
}

/** Runs one of the project's own tools and collects what it prints. */
export function runTool(name, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BINS[name], ...args], { cwd: ROOT, env: { ...process.env, NO_COLOR: '1' } })
    const output = []
    child.stdout.on('data', (part) => output.push(part))
    child.stderr.on('data', (part) => output.push(part))
    child.on('error', reject)
    child.on('close', (code) => resolve({ name, passed: code === 0, output: Buffer.concat(output).toString().trim() }))
  })
}
