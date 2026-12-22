/** Puts the answer in a random place. The AI nearly always writes it first. */
export function mixChoices(answer: string, wrong: string[]): string[] {
  const place = Math.floor(Math.random() * (wrong.length + 1))
  return [...wrong.slice(0, place), answer, ...wrong.slice(place)]
}
