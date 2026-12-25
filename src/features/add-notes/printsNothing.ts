const ASKS_ABOUT_PRINTING = /\b(?:print|output|display)/i

/** Python's // also matches, but only what comes after it on that line is lost. */
const COMMENTS = /\/\*[\s\S]*?\*\/|(?:#|\/\/).*/g

/** The usual ways to print in the languages students meet. "printer" and
    "sprintf" don't print. A SQL query shows its rows, and >>> shows each value. */
const PRINTS =
  /(?:\b|_)[fw]?print(?!er)|\b(?:puts|putchar|cout|cerr|echo|disp|alert)\b|\bconsole\.|\bWrite(?:Line)?\(|\bdocument\.write|\bselect\b|^\s*>>>/im

/** The AI sometimes asks "What does this print?" about code that never prints. */
export function printsNothing(question: string, code: string): boolean {
  return ASKS_ABOUT_PRINTING.test(question) && !PRINTS.test(code.replace(COMMENTS, ''))
}
