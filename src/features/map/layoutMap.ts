import { forceCollide, forceLink, forceSimulation, forceX, forceY } from 'd3-force'
import { linkedTitles } from '../../lib/links'
import { sortNotes } from '../../lib/sortNotes'
import type { Note } from '../../lib/types'

/** Bubble size in pixels by priority. The smallest still holds an 11-letter word. */
const RADIUS = { 1: 56, 2: 64, 3: 72 } as const
/** Space around each bubble, so the lines between them can be seen. A phone has less to spare. */
const MARGIN = { phone: 7, wide: 16 } as const
const WIDE_FROM = 480
/** Room for a bubble's outline at the edge of the map. */
const EDGE = 2
const SMALLEST_GAP = 4
const STEPS = 300

export interface Bubble {
  note: Note
  radius: number
  x: number
  y: number
}

export interface MapLayout {
  bubbles: Bubble[]
  lines: { from: Bubble; to: Bubble }[]
  height: number
}

/** Pairs of note ids. Two notes that link to each other are one pair. */
export function findLinks(notes: Note[]): [string, string][] {
  const idOf = new Map(notes.map((note) => [note.title.toLowerCase(), note.id]))
  const pairs = new Map<string, [string, string]>()
  for (const note of notes) {
    for (const title of linkedTitles(note)) {
      const other = idOf.get(title.toLowerCase())
      if (!other || other === note.id) continue
      const pair: [string, string] = note.id < other ? [note.id, other] : [other, note.id]
      pairs.set(pair.join(' '), pair)
    }
  }
  return [...pairs.values()]
}

/** Places the bubbles for a given width. The simulation runs to its end before
    anything is drawn, so nothing moves on screen. d3-force uses no real randomness,
    and the notes are sorted first, so the same vault always gives the same map. */
export function layoutMap(notes: Note[], width: number): MapLayout {
  const bubbles: Bubble[] = sortNotes(notes).map((note, i) => ({ note, radius: RADIUS[note.priority], ...startAt(i, width) }))
  const margin = width < WIDE_FROM ? MARGIN.phone : MARGIN.wide
  const pairs = findLinks(sortNotes(notes))
  const links = pairs.map(([source, target]) => ({ source, target }))

  const simulation = forceSimulation(bubbles)
    .force('link', forceLink<Bubble, (typeof links)[number]>(links).id((bubble) => bubble.note.id).distance(150).strength(0.1))
    .force('collide', forceCollide<Bubble>((bubble) => bubble.radius + margin).iterations(4))
    // The stronger pull is up and down, so the map fills the width before it grows taller.
    .force('x', forceX(width / 2).strength(0.02))
    .force('y', forceY(0).strength(0.08))
    .stop()

  for (let step = 0; step < STEPS; step++) {
    simulation.tick()
    for (const bubble of bubbles) bubble.x = keepInside(bubble, width)
  }
  const placed = moveIntoView(pushApart(bubbles), width)
  const find = (id: string) => placed.bubbles.find((bubble) => bubble.note.id === id)!
  return { ...placed, lines: pairs.map(([from, to]) => ({ from: find(from), to: find(to) })) }
}

/** A loose zigzag, so the most important topics start at the top. */
const startAt = (i: number, width: number) => ({ x: (width * ((i % 3) + 1)) / 4, y: i * 40 })

const keepInside = ({ x, radius }: Bubble, width: number) => Math.min(Math.max(x, radius + EDGE), width - radius - EDGE)

/** With many topics the pulls can still press bubbles into each other. So, from the
    top, each bubble moves down until it is clear of the ones already placed. */
function pushApart(bubbles: Bubble[]): Bubble[] {
  return bubbles
    .toSorted((a, b) => a.y - b.y)
    .reduce<Bubble[]>((placed, bubble) => [...placed, { ...bubble, y: Math.max(bubble.y, ...placed.map((above) => clearOf(above, bubble))) }], [])
}

/** The highest y where `bubble` no longer touches the one above it (Pythagoras). */
function clearOf(above: Bubble, bubble: Bubble): number {
  const distance = above.radius + bubble.radius + SMALLEST_GAP
  const across = Math.abs(above.x - bubble.x)
  return across >= distance ? -Infinity : above.y + Math.sqrt(distance ** 2 - across ** 2)
}

/** Centers the bubbles and makes the map exactly as tall as they need. A narrow
    screen gets a taller map, never smaller text. */
function moveIntoView(bubbles: Bubble[], width: number) {
  const left = Math.min(...bubbles.map(({ x, radius }) => x - radius))
  const right = Math.max(...bubbles.map(({ x, radius }) => x + radius))
  const top = Math.min(...bubbles.map(({ y, radius }) => y - radius)) - EDGE
  const bottom = Math.max(...bubbles.map(({ y, radius }) => y + radius)) + EDGE
  const shift = (width - left - right) / 2
  return { bubbles: bubbles.map((bubble) => ({ note: bubble.note, radius: bubble.radius, x: bubble.x + shift, y: bubble.y - top })), height: bottom - top }
}
