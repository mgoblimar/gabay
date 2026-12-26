/** Whether every number in `text` is also in `original`. Used to catch numbers the AI made up. */
export function usesOnlyNumbersFrom(original: string, text: string): boolean {
  const allowed = new Set([...numbersIn(original), ...numberWordsIn(original)])
  return numbersIn(text).every((number) => allowed.has(number))
}

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const NUMBER_WORDS: Record<string, string> = {
  one: '1', once: '1', two: '2', twice: '2', three: '3', four: '4', five: '5', six: '6',
  seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12',
}

/** n² counts as n^2, and 1,000 as 1000. */
function numbersIn(text: string): string[] {
  const plainDigits = text.replace(/[⁰¹²³⁴-⁹]/g, (digit) => String(SUPERSCRIPTS.indexOf(digit))).replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
  return plainDigits.match(/\d+(?:\.\d+)?/g) ?? []
}

/** "every two hours" may become "every 2 hours". */
const numberWordsIn = (text: string): string[] => (text.toLowerCase().match(/[a-z]+/g) ?? []).flatMap((word) => NUMBER_WORDS[word] ?? [])
