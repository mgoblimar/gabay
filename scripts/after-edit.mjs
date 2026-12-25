/** Claude Code runs this after each edit (.claude/settings.json). It prints
    nothing when all is well. Exit code 2 shows the problems to Claude. */
import { existsSync } from 'node:fs'
import { extname, isAbsolute, relative, resolve } from 'node:path'
import { ROOT, runTool } from './tools.mjs'

const CODE = ['.ts', '.tsx', '.js', '.mjs']
const MAX_CHARS = 3000 // a long list of errors would only use up tokens

const parts = []
for await (const part of process.stdin) parts.push(part)
const file = resolve(ROOT, JSON.parse(Buffer.concat(parts).toString()).tool_input?.file_path ?? '')
const path = relative(ROOT, file)
const isOurs = !path.startsWith('..') && !isAbsolute(path) && CODE.includes(extname(file)) && existsSync(file)

if (isOurs) {
  const results = await Promise.all([
    runTool('lint', ['--max-warnings', '0', '--no-warn-ignored', file]),
    runTool('typecheck', ['--noEmit', '--incremental', '--tsBuildInfoFile', 'node_modules/.cache/after-edit.tsbuildinfo']),
  ])
  const problems = results.filter(({ passed }) => !passed).map(({ name, output }) => `${name} failed\n${output}`)
  if (problems.length > 0) {
    console.error(problems.join('\n\n').slice(0, MAX_CHARS))
    process.exitCode = 2
  }
}
