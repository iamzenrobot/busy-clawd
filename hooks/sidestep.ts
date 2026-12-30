import type { ClientSurface } from 'claude-code'

import type { Spot } from './stand'
import { ease } from './pixels'

/**
 * How he makes way in the app. In the center its round button to the latest message comes up, and it is never drawn over: the app
 * cuts him out there instead. It does say where the button is, and only while it can be seen. So he steps aside for it, and back
 * once it is gone. The same goes for whatever else of the app's comes up right where he stands.
 */

/** How many columns he may go to either side of his place. His drawing is that much wider, as it only hears of what is within it. */
export type Aside = { left: number; right: number }

/** What of the app's comes up there is at most about this wide, in columns: that button, when it says `12 new replies`. */
const WIDEST = 20
/** How much is kept free between it and him. */
const GAP = 0.5
/** Less than this of something, across or down, is only the edge of what is next to him. */
const SLIVER = 0.25

/**
 * How far he may go from a spot in the center or on the left. `words` is what is kept free at the left end, where the app says how
 * many agents are at work. On the left he may go there as well, as he sees it if something is there. At the right end he stays put.
 */
export const asideOf = ({ right, room, isOnRight }: Spot, { columns, his, mini, least, words }: { columns: number; his: number; mini: number; least: number; words: number }): Aside => {
  const wide = his + room * mini
  const most = wide + WIDEST
  const far = (free: number): number => Math.max(0, Math.floor(Math.min(free, most)))

  return { left: far(columns - right - wide - (isOnRight ? 0 : words)), right: far(right - least) }
}

type Around = ClientSurface['beneath'] | undefined
/** What of the app's is in his way there, from its left side to its right. What Claude writes is not: he has always stood in front of that. */
const inTheWay = (beneath: Around): [from: number, to: number][] =>
  (beneath ?? []).filter(({ kind, columns, rows }) => kind === 'interface' && columns > SLIVER && rows > SLIVER).map(({ x, columns }) => [x, x + columns])

/**
 * How far to the right he does best to go, or to the left if it is below zero: no further than he has to. `from` and `to` are his
 * two sides in his place, with the minis he has. Where there is no way around it he stays, and an older app doesn't say what is there.
 */
export const bestAside = (beneath: Around, { from, to }: { from: number; to: number }, { left, right }: Aside): number => {
  const things = inTheWay(beneath)
  const isFree = (by: number): boolean => things.every(([start, end]) => end <= from + by || start >= to + by)
  if (isFree(0)) return 0
  const ways = things.flatMap(([start, end]) => [start - GAP - to, end + GAP - from]).filter(by => by >= -left && by <= right && isFree(by))

  return ways.reduce((best, by) => (Math.abs(by) < Math.abs(best) ? by : best), ways[0] ?? 0)
}
/** How many minis fit to his right before the first thing that is in the way there, if his right side is at `from`. */
export const fitBefore = (beneath: Around, from: number, mini: number, room: number): number =>
  inTheWay(beneath).reduce((fit, [start, end]) => (end <= from ? fit : Math.max(0, Math.min(fit, Math.floor((start - from) / mini)))), room)

/** How far aside he is, on his way from one place to another, and for how long there has been nothing in the way. All in drawings. */
export type Sidestep = { by: number; from: number; to: number; age: number; idle: number }
/** How long it takes him, and how long he stays there once he needn't, as the button comes and goes while somebody scrolls. */
const STEPS = 12
const STAYS = 30
export const steppedAside = (by: number): Sidestep => ({ by, from: by, to: by, age: STEPS, idle: 0 })
/** The next drawing: a little further to where he does best to be. */
export const sidestep = (step: Sidestep, best: number, isStill: boolean): void => {
  step.idle = best === 0 ? step.idle + 1 : 0
  if (best !== step.to && (best !== 0 || step.idle > STAYS)) Object.assign(step, { from: step.by, to: best, age: 0 })
  step.age = Math.min(STEPS, step.age + 1)
  step.by = isStill ? step.to : step.from + (step.to - step.from) * ease(step.age, 0, STEPS)
}
