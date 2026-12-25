import { addDays, startOf } from './schedule.js'
import type { Day } from './types.js'

const DATE = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

/** "Sunday, January 3" */
export const dayName = (day: Day) => DATE.format(startOf(day))

/** "tomorrow" or "on Sunday, January 3" */
export function formatDay(day: Day, today: Day): string {
  return day === addDays(today, 1) ? 'tomorrow' : `on ${dayName(day)}`
}
