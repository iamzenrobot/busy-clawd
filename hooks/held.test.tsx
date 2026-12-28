import { expect } from 'claude-code/testing'

import type { Look as Outfit } from '../types'
import { ACCESSORIES } from './costumes'
import { IDLES } from './idles'
import { test } from './patient'
import { HEIGHT, WIDTH } from './pixels'
import { COMPUTERS, frame } from './scenes'
import type { Part } from './scenes'
import { SILLIES } from './thoughts'

// What he holds falls over when he falls asleep or needs that hand, and what he wears stays on him.

const HELD = Object.keys(ACCESSORIES).filter(name => ACCESSORIES[name]?.isHeld === true)
/** Those that are longer than they are wide. */
const LONG = ['hammer', 'wrench', 'torch', 'sparkler']
const ALL = Array.from({ length: COMPUTERS }, (_, computer) => computer)
const CLOCK = { text: '20:38', gone: 0.5, up: 1 }
type Moment = (t: number, outfit: Outfit) => Part[]
const nap = (computer: number): Moment => (t, outfit) => frame('nap', t, computer, { act: 'zeds', t: -1 }, undefined, 0, undefined, false, { outfit, clock: CLOCK })
const idle = (id: string): Moment => {
  const which = IDLES.findIndex(one => one.id === id)
  return (t, outfit) => frame('idle', 0, 0, undefined, undefined, 0, { which, t }, false, { outfit, cap: 0 })
}
const juggle = SILLIES.findIndex(({ id }) => id === 'juggle')
const juggles = (computer?: number): Moment => (t, outfit) => frame(computer === undefined ? 'ponder' : 'think', t, computer ?? 0, undefined, undefined, 0, undefined, false, { outfit, cap: 0, silly: { which: juggle, t, into: 1 } })
/** A letter he takes in both hands. */
const letter = (computer: number, isGetting: boolean): Moment => (t, outfit) =>
  frame('think', t, computer, { act: 'code', t: 60 }, undefined, 0, undefined, false, { outfit, cap: 0, show: { way: 'walk', isGetting, age: t, t, over: 0 } })
/** Where he has to let go of it, and a moment at which it has long been down. */
const FALLS: readonly (readonly [string, Moment, number])[] = [
  ...ALL.map(computer => [`asleep at ${computer}`, nap(computer), 79] as const),
  ['asleep on the message box', (t, outfit) => frame('flop', t, 0, undefined, undefined, 0, undefined, false, { outfit, clock: CLOCK }), 79],
  ['asleep on his feet', (t, outfit) => frame('sleep', t, 0, undefined, undefined, 0, undefined, false, { outfit, cap: 0 }), 60],
  ['with a cocoa', (t, outfit) => frame('spent', t, 0, undefined, undefined, 0, undefined, false, { outfit, cap: 1, cocoa: Math.min(1, t / 10), clock: CLOCK }), 60],
  ['with a book', idle('book'), 50],
  ['fallen over', idle('trip'), 38],
  ['juggling on his feet', juggles(), 36],
  ...ALL.map(computer => [`juggling at ${computer}`, juggles(computer), 36] as const),
  ...ALL.flatMap(computer => [[`given a letter at ${computer}`, letter(computer, true), 19] as const, [`handing one over at ${computer}`, letter(computer, false), 7] as const]),
]
const BAR: Moment = (t, outfit) => frame('bar', t, 0, undefined, undefined, 0, undefined, false, { outfit, clock: CLOCK })

/** What there is to see, half a pixel at a time. */
const dots = (parts: readonly Part[]): string[] => {
  const grid = Array<string>(WIDTH * HEIGHT * 4).fill('')
  for (const [x, y, w, h, color] of parts) for (let j = Math.max(0, y * 2); j < Math.min(HEIGHT, y + h) * 2; j++) grid.fill(color, j * WIDTH * 2 + x * 2, j * WIDTH * 2 + Math.min(WIDTH, x + w) * 2)
  return grid
}
/** From where to where he looks any different with it: left, top, right, low. */
const around = (moment: Moment, t: number, accessory: string): [number, number, number, number] => {
  const [has, bare] = [dots(moment(t, { accessory })), dots(moment(t, {}))]
  const at = has.flatMap((color, i) => (color === bare[i] ? [] : [i]))
  const [xs, ys] = [at.map(i => (i % (WIDTH * 2)) / 2), at.map(i => Math.floor(i / (WIDTH * 2)) / 2)]
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 0.5, Math.max(...ys) + 0.5]
}

test('there are things he holds, and others he wears', () => {
  expect(HELD.sort()).toEqual(['clipboard', 'hammer', 'roller', 'sparkler', 'teddy', 'torch', 'wrench'])
})

test('it is on the floor once he has let go of it, and a long one lies on its side', () => {
  const wrong: unknown[] = []
  for (const [name, moment, t] of FALLS) {
    for (const thing of HELD) {
      const [left, top, right, low] = around(moment, t, thing)
      if (low !== HEIGHT || top < HEIGHT - 12 || (LONG.includes(thing) && right - left <= low - top)) wrong.push([name, thing, left, top, right, low])
    }
  }
  expect(wrong).toEqual([])
})

test('there is always one of it and never two, also on its way down, and all of it stays in sight', () => {
  // Nothing else there has the color of this handle.
  const STEEL = '#6d7286'
  const seen = (parts: readonly Part[]): number => dots(parts).filter(color => color === STEEL).length
  const whole = seen(frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { outfit: { accessory: 'torch' }, cap: 0 }))
  const wrong: unknown[] = []
  expect(whole > 0).toBe(true)
  for (const [name, moment] of [...FALLS, ['at the bar', BAR] as const]) {
    for (let t = 0; t < 110; t += 1) {
      // Tipped over at a slant it can be a few dots more or fewer, and at the bar he is in front of it.
      const n = seen(moment(t, { accessory: 'torch' }))
      if (n > whole * 1.5 || (n === 0 && name !== 'at the bar')) wrong.push([name, t, n, whole])
    }
    for (const thing of HELD) for (let t = 18; t < 32; t += 1) if (moment(t, { accessory: thing }).some(([x, y, w, h]) => x < 0 || y < 0 || x + w > WIDTH || y + h > HEIGHT)) wrong.push([name, t, thing])
  }
  expect(wrong).toEqual([])
})

test('what he wears stays on him as he sleeps', () => {
  for (const thing of ['bird', 'monocleGlass']) for (const computer of ALL) expect([thing, computer, around(nap(computer), 79, thing)[3] < HEIGHT - 1]).toEqual([thing, computer, true])
})

test('he has it in his hand again when he is done', () => {
  for (const id of ['book', 'trip']) {
    const lasts = IDLES.find(one => one.id === id)?.lasts ?? 0
    for (const thing of HELD) expect([id, thing, around(idle(id), lasts, thing)]).toEqual([id, thing, around(idle(id), 0, thing)])
  }
})
