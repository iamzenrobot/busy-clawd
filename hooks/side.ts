import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Side } from '../types'
import { holds, keeper, oneOf } from './keeper'
import type { Access } from './keeper'

/** Where along the message box he stands, which is picked in his wardrobe or typed after `/clawd`. */
export const SIDES = [
  ['right', 'Right'],
  ['center', 'Center'],
  ['left', 'Left'],
] as const
const side = atom({ plugin: 'busy-clawd', key: 'side' } as const, null as Side | null)

/** Which it is, whatever was kept or sent: at the right end, unless it is one of the others. */
export const sideFrom: (kept: unknown) => Side = oneOf<Side>(SIDES)
const kept = keeper({ from: sideFrom })
function held($: EngineInterface): Access<Side> {
  return holds($, 'side', () => read($, side), latest => update($, side, latest))
}

/** Has him stand there from now on. */
export async function keepSide($: EngineInterface, which: Side): Promise<void> {
  await kept.keep(held($), sideFrom(which))
}
/** Which it is now. The store is waited for the first time, so that he doesn't turn up at one end and jump to the other. */
export async function sideNow($: EngineInterface): Promise<Side> {
  return kept.now(held($))
}
export async function lookAtSide($: EngineInterface): Promise<void> {
  await kept.lookAgain(held($))
}
/** The side that was typed after `/clawd`, if it was one. */
export const sideTyped = (typed: string): Side | undefined => SIDES.find(([is]) => is === typed.trim().toLowerCase())?.[0]

/** How far he is from the right end, and how many minis fit to his left. */
export type Spot = { right: number; room: number }
/**
 * Where that is in so many columns. `room` is how many minis fit when he is at the right end, `least` how far he stays away
 * from it, and `words` what is kept free at the left end. Minis sit to his left, so he is what is placed, not the drawing with
 * all of them: on the left there is no room for any. In a narrow window all three may well be the same place.
 */
export const spotOf = (side: Side, { columns, his, mini, room, least, words = 0 }: { columns: number; his: number; mini: number; room: number; least: number; words?: number }): Spot => {
  if (side === 'right') return { right: least, room }
  const furthest = Math.max(least, Math.floor(columns - words - his))
  if (side === 'left') return { right: furthest, room: 0 }
  const right = Math.max(least, Math.min(furthest, Math.round((columns - his) / 2)))

  return { right, room: Math.max(0, Math.min(room, Math.floor((columns - words - his - right) / mini))) }
}
