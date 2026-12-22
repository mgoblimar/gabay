import { parseLinks } from '../../lib/links'

/** Card text with `code` shown as code. Links become their words: following one
    in the middle of a question would give the answer away. */
export function CardText({ text }: { text: string }) {
  return parseLinks(text).map((part, index) => {
    if (part.kind === 'code') return <code key={index}>{part.text}</code>
    return part.kind === 'link' ? part.label : part.text
  })
}
