/** How the page looks for this student. Kept in localStorage instead of the
    database, because it has to be known before the first page is drawn. */
export interface Display {
  isEasier: boolean
  textSize: TextSize
}

export const TEXT_SIZES = ['normal', 'large', 'largest'] as const
export type TextSize = (typeof TEXT_SIZES)[number]

export const NORMAL_DISPLAY: Display = { isEasier: false, textSize: 'normal' }

const STORAGE_KEY = 'gabay-display'

const sizeFrom = (value: unknown): TextSize => TEXT_SIZES.find((size) => size === value) ?? 'normal'

export function loadDisplay(): Display {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, unknown> | null
    return { isEasier: saved?.isEasier === true, textSize: sizeFrom(saved?.textSize) }
  } catch (cause) {
    console.error('The display choice could not be read', cause)
    return NORMAL_DISPLAY
  }
}

/** If storage is blocked, the choice still works until the page is closed. */
export function saveDisplay(display: Display): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(display))
  } catch (cause) {
    console.error('The display choice could not be saved', cause)
  }
}

/** display.css does the rest, from these two attributes on <html>. */
export function applyDisplay(page: HTMLElement, { isEasier, textSize }: Display): void {
  page.dataset.easierToRead = String(isEasier)
  page.dataset.textSize = textSize
}

export const readDisplay = (page: HTMLElement): Display => ({
  isEasier: page.dataset.easierToRead === 'true',
  textSize: sizeFrom(page.dataset.textSize),
})
