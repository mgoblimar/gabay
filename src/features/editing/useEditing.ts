import { useEffect, useRef, useState } from 'react'

/** Swaps something for its editor. Focus returns to the button after. */
export function useEditing() {
  const [isEditing, setIsEditing] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  useEffect(() => {
    if (wasEditing.current && !isEditing) button.current?.focus()
    wasEditing.current = isEditing
  }, [isEditing])
  return { isEditing, button, open: () => setIsEditing(true), close: () => setIsEditing(false) }
}
