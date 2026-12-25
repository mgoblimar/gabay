import { printsNothing } from './printsNothing'

const PRINTS = 'What does this print?'

test.each([
  ['the real card that slipped through', 'low = 0\nhigh = 4\nmid = (0 + 4) // 2\n# mid is 2, items[2] is 30\n# 40 == 40, return mid'],
  ['printing only in a # comment', 'x = 1\n# print(x)'],
  ['printing only in a // comment', 'int x = 1;\n// System.out.println(x);'],
  ['printing only in a block comment', 'int x = 1;\n/* printf("%d",\n x); */'],
  ['a name that only looks like printing', 'printer = Queue()\nprinter.enqueue("a")\nblueprint = 2'],
  ['text that is built but not printed', 'sprintf(buffer, "%d", x);'],
])('rejects %s', (_, code) => {
  expect(printsNothing(PRINTS, code)).toBe(true)
})

test.each([
  ['Python', 'print(7 // 2)'],
  ['Java', 'System.out.println(x);'],
  ['C', '#include <stdio.h>\nint main() { printf("%d", 3); }'],
  ['C++', 'std::cout << x;'],
  ['C#', 'Console.WriteLine(x);'],
  ['JavaScript', 'console.log(x)'],
  ['Go', 'fmt.Println(x)'],
  ['Rust', 'println!("{}", x);'],
  ['PHP', 'echo $x;'],
  ['Ruby', 'puts x'],
  ['SQL', 'SELECT name FROM students;'],
  ['the Python prompt', '>>> 7 // 2'],
])('keeps code that prints in %s', (_, code) => {
  expect(printsNothing(PRINTS, code)).toBe(false)
})

test('other ways to ask about printing count too', () => {
  expect(printsNothing('What is the output of this code?', 'x = 1')).toBe(true)
  expect(printsNothing('What will be displayed?', 'x = 1')).toBe(true)
})

test('a question about a value needs no printing', () => {
  expect(printsNothing('What is mid after this runs?', 'mid = (0 + 4) // 2')).toBe(false)
})
