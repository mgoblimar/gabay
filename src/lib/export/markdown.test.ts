// @vitest-environment node
import { codeBlock, toMarkdown, toMarkdownLine } from './markdown.js'

test.each([
  ['# not a heading', '\\# not a heading'],
  ['- not a list', '\\- not a list'],
  ['+ not a list', '\\+ not a list'],
  ['> not a quote', '\\> not a quote'],
  ['1. not a list', '1\\. not a list'],
  ['12) not a list', '12\\) not a list'],
  ['Title\n---', 'Title\n\\---'],
  ['    not code', 'not code'],
  ['2 * 3 * 4 and snake_case_name', '2 \\* 3 \\* 4 and snake\\_case\\_name'],
  ['vector<int> costs $5 or $6', 'vector\\<int> costs \\$5 or \\$6'],
  ['a == b == c', 'a \\=\\= b \\=\\= c'],
  ['x = 5% of y', 'x = 5% of y'],
  ['a %% b %% c', 'a \\%\\% b \\%\\% c'],
  ['use #include and C# too', 'use \\#include and C# too'],
  ['a | b ~~c~~', 'a \\| b \\~\\~c\\~\\~'],
  ['C:\\*', 'C:\\\\\\*'],
  ['items[0](x) and a[^1]', 'items\\[0](x) and a\\[\\^1]'],
  ['ends like an id ^p1', 'ends like an id \\^p1'],
  ['write &lt; for <, and Q&A', 'write \\&lt; for \\<, and Q&A'],
  ['a lone ` mark', 'a lone \\` mark'],
])('%j stays as written', (text, expected) => {
  expect(toMarkdown(text)).toBe(expected)
})

test('a web address is not broken by backslashes', () => {
  expect(toMarkdown('See https://example.com/a_b_c for a_b')).toBe('See https://example.com/a_b_c for a\\_b')
})

test('code spans and links keep working, and unknown links become words', () => {
  const linkTo = (title: string, label: string) => (title === 'Stacks' ? `[[Stacks|${label}]]` : undefined)
  expect(toMarkdown('`a_b[[0]]` in [[Stacks|a stack]] or [[Heaps]]', linkTo)).toBe('`a_b[[0]]` in [[Stacks|a stack]] or Heaps')
  expect(toMarkdown('if [[ -f x ]]', linkTo)).toBe('if \\[\\[ -f x ]]')
  expect(toMarkdown('Wow![[Stacks]]', linkTo)).toBe('Wow\\![[Stacks|Stacks]]')
})

test('a paragraph stays one paragraph, and a list item one line', () => {
  expect(toMarkdown('one\n\n \ntwo')).toBe('one\ntwo')
  expect(toMarkdownLine('one\n- two')).toBe('one - two')
})

test('code that holds a fence gets a longer one', () => {
  expect(codeBlock('print(1)')).toBe('```\nprint(1)\n```')
  expect(codeBlock('```js\nx\n```')).toBe('````\n```js\nx\n```\n````')
})
