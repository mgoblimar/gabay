/** Page numbers in order, like "2–4, 7". */
export function pageRanges(pages: number[]): string {
  const ranges = pages.reduce<[number, number][]>((all, page) => {
    const last = all.at(-1)
    return last && page === last[1] + 1 ? [...all.slice(0, -1), [last[0], page]] : [...all, [page, page]]
  }, [])
  return ranges.map(([first, last]) => (first === last ? `${first}` : `${first}–${last}`)).join(', ')
}
