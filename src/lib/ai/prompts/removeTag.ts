/** Takes a tag out of a student's text, so the text can't end its own block.
    It repeats, because removing one tag can leave a new one: </pa</page>ge>. */
export function removeTag(text: string, name: string): string {
  const without = text.replace(new RegExp(`</?${name}\\b[^>]*>`, 'gi'), '')
  return without === text ? text : removeTag(without, name)
}
