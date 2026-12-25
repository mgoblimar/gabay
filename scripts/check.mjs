/** Everything that must pass before a commit, run side by side: npm run check */
import { runTool } from './tools.mjs'

const results = await Promise.all([
  runTool('typecheck', ['--noEmit']),
  runTool('lint', ['.', '--max-warnings', '0']),
  runTool('tests', ['run']),
])

for (const { name, passed, output } of results) {
  const counts = output.split('\n').filter((line) => /^\s*Tests\s/.test(line)).join('').trim()
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${counts && `  ${counts}`}`)
  if (!passed) console.log(output)
}
process.exitCode = results.every(({ passed }) => passed) ? 0 : 1
