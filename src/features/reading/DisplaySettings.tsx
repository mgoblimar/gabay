import { useState } from 'react'
import { applyDisplay, readDisplay, saveDisplay, TEXT_SIZES, type Display, type TextSize } from '../../lib/reading/display'
import './reading.css'

const SIZE_NAMES: Record<TextSize, string> = { normal: 'Normal', large: 'Large', largest: 'Largest' }

/** How the whole app looks for this student. Folded, so it stays near the top
    of the menu without pushing the topics away. */
export function DisplaySettings() {
  const [display, setDisplay] = useState(() => readDisplay(document.documentElement))

  function choose(change: Partial<Display>): void {
    const next = { ...display, ...change }
    applyDisplay(document.documentElement, next)
    saveDisplay(next)
    setDisplay(next)
  }

  return (
    <details className="display">
      <summary>Display</summary>
      <label className="display-easier">
        <input
          type="checkbox"
          role="switch"
          aria-describedby="display-hint"
          checked={display.isEasier}
          onChange={(event) => choose({ isEasier: event.target.checked })}
        />
        Easier to read
      </label>
      <p id="display-hint">Cream page, more space between letters and lines, no italics.</p>
      <fieldset>
        <legend>Text size</legend>
        {TEXT_SIZES.map((size) => (
          <label key={size}>
            <input type="radio" name="text-size" checked={display.textSize === size} onChange={() => choose({ textSize: size })} />
            {SIZE_NAMES[size]}
          </label>
        ))}
      </fieldset>
    </details>
  )
}
