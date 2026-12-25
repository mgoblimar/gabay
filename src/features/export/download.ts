import { cleanTitle } from '../../lib/titles'
import { localDay } from '../../lib/schedule'

/** "Gabay Data Structures 2027-01-19.zip". The date tells a newer copy from an older one. */
export const exportName = (what: string, ending: 'zip' | 'txt' | 'json', now: Date) => `Gabay ${cleanTitle(what)} ${localDay(now)}.${ending}`

/** Long enough for slow phones to start saving before the address stops working. */
const KEEP_ADDRESS_MS = 60_000

/** The file is made in the browser, so there is no server address to download it from. */
export function download(file: Blob, name: string): void {
  const address = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = address
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(address), KEEP_ADDRESS_MS)
}
