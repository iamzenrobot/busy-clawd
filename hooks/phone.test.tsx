import type { On } from 'claude-code'
import { expect } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import type { Doing } from '../types'
import { begin, betweenOf, dropOf, FRAMES_PER_TICK, hear, idleOf, move, stillOf, stillTimeOf, tick, timeOf } from './motion'
import type { Live } from './motion'
import { test } from './patient'
import { LANDS, PHONE_LASTS } from './phone'
import { paint, PALE } from './pixels'
import { frame, HEIGHT, WIDTH } from './scenes'
import type { Part } from './scenes'

// The person writes from their phone: it comes up beside him, and the message hops out of it and is his thought.

const at = (now: Partial<Doing> = {}): Doing => ({ act: 'idle', task: 'reply', computer: 2, helpers: [], born: 0, ...now })
const SCREEN = '#2d4a63'
const isHere = (parts: readonly Part[]): boolean => parts.some(([, , , , color]) => color === SCREEN)
const drawn = (live: Live, isStill = false): Part[] =>
  frame(live.scene, isStill ? stillTimeOf(live) : timeOf(live), live.computer, live.shown, { helpers: live.helpers, room: 0 }, dropOf(live), isStill ? undefined : idleOf(live), false, isStill ? stillOf(live) : betweenOf(live))
const play = (live: Live, frames: number, see?: (parts: Part[], i: number) => void, isStill = false): Part[] => {
  for (let i = 1; i <= frames; i++) {
    if (i % FRAMES_PER_TICK === 0) tick(live, false)
    move(live, 0, isStill)
    if (see !== undefined) see(drawn(live, isStill), i)
  }
  return drawn(live, isStill)
}
const writes = (live: Live, more: Partial<Doing> = {}): void => {
  hear(live, { ...live.doing, pings: (live.doing.pings ?? 0) + 1 })
  hear(live, { ...live.doing, ...more, act: more.act ?? 'ponder' })
}
/** The widest thing as pale as his thought, but for the feet of what stands beside him. */
const bubble = (parts: readonly Part[]): Part | undefined => parts.filter(([, y, , h, color]) => color === PALE && y + h < 44).sort(([, , a], [, , b]) => b - a)[0]

test('it takes a second and a half until it is his thought, awake or asleep, and nothing jumps', () => {
  for (const isAsleep of [false, true]) {
    const live = begin(at())
    if (isAsleep) Object.assign(live, { scene: 'sleep', wanted: 'sleep', aloft: 6, since: 100 })
    play(live, 30)
    writes(live)
    let [last, lands, gone] = [undefined as Part | undefined, 0, 0]
    play(live, 90, (parts, i) => {
      const now = bubble(parts)
      if (last !== undefined && now !== undefined) expect([isAsleep, i, Math.abs(now[0] - last[0]) <= 4 && Math.abs(now[1] - last[1]) <= 4 && Math.abs(now[2] - last[2]) <= 4]).toEqual([isAsleep, i, true])
      // Once it is there it stays.
      if (last !== undefined) expect(now).not.toBe(undefined)
      last = now
      if (lands === 0 && live.aloft === 6) lands = i
      if (isHere(parts)) gone = i
      expect(parts.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= WIDTH && y + h <= HEIGHT)).toBe(true)
    })
    expect([isAsleep, Math.abs(lands - LANDS * FRAMES_PER_TICK) <= 2, gone <= PHONE_LASTS * FRAMES_PER_TICK, live.phone, live.scene]).toEqual([isAsleep, true, true, undefined, 'ponder'])
    // It is no other thought than any.
    expect(last).toEqual(bubble(frame('ponder', 0, 0)))
  }
})

test('it never comes near what he left running beside him', () => {
  for (const left of [{ shell: 'running' }, { watch: 'running' }] as const) {
    const live = begin(at(left))
    const before = JSON.stringify(play(live, 30).filter(([x]) => x >= 60).map(([, , ...rest]) => rest[2]))
    writes(live)
    play(live, 60, parts => {
      const own = parts.filter(([, , , , color]) => color === SCREEN || color === PALE)
      expect([left, own.every(([x, y, w]) => x + w <= 46 || (x >= 60 && y > 20))]).toEqual([left, true])
    })
    expect(before.length > 0).toBe(true)
    expect(live.leftOn?.ducked).toBe(0)
  }
})

test('it keeps him from nothing: with work to do he is at his desk just as soon', () => {
  const until = (after: number, isFromPhone: boolean): number => {
    const live = begin(at())
    play(live, 30)
    if (isFromPhone) writes(live)
    else hear(live, at({ act: 'ponder' }))
    play(live, after)
    hear(live, { ...live.doing, act: 'command' })
    let frames = 0
    play(live, 90, parts => {
      if (live.scene === 'command') expect(isHere(parts)).toBe(false)
      else frames += 1
    })
    expect(live.phone).toBe(undefined)
    return frames
  }
  for (let after = 3; after < 60; after += 3) expect([after, until(after, true) <= until(after, false)]).toEqual([after, true])
})

test('at his desk he gets up for it, and out of usage as well, but with other things to do it does not come', () => {
  const spent = { how: 'slump', isAtDesk: true, from: 0 }
  for (const [from, to, comes] of [[{ act: 'pause' }, { act: 'ponder' }, true], [{ act: 'spent', spent }, { act: 'ponder' }, true], [{ act: 'pause' }, { act: 'think' }, false], [{ act: 'compact' }, { act: 'compact' }, false]] as const) {
    const live = begin(at(from))
    play(live, 60)
    writes(live, to)
    let seen = 0
    play(live, 150, parts => {
      if (!isHere(parts)) return
      seen += 1
      expect(['ponder', 'idle'].includes(live.scene)).toBe(true)
    })
    expect([from.act, to.act, seen > 30, live.phone]).toEqual([from.act, to.act, comes, undefined])
  }
  // One from before he was drawn, and with less motion.
  const again = begin(at({ pings: 3 }))
  hear(again, at({ pings: 3, act: 'ponder' }))
  play(again, 60, parts => expect(isHere(parts)).toBe(false))
  const still = begin(at())
  writes(still)
  play(still, 60, parts => expect(isHere(parts)).toBe(false), true)
  expect(still.scene).toBe('ponder')
})

test('in a terminal the phone only ever covers whole characters', () => {
  for (let t = 0.3; t < PHONE_LASTS; t += 0.3) {
    paint.isCoarse = true
    const parts = frame('ponder', 0, 0, undefined, undefined, 0, undefined, false, { phone: { t, gone: 0 }, aloft: 0 })
    paint.isCoarse = false
    const own = parts.filter(([x, , w, , color]) => color === '#7f958a' && w === 12 && x < 12)
    expect([t, own.every(([x, y, , h]) => x % 4 === 0 && y % 8 === 0 && h % 8 === 0)]).toEqual([t, true])
  }
})

test('he hears it from Remote Control and from a chat, and never what it says', async ($: Engine, on: On) => {
  const seen: Doing[] = []
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.after', () => new Promise(() => undefined))
  on('state.get', { key: 'crew' }, () => ({ value: { value: seen.at(-1), version: seen.length } }))
  on('state.set', { key: 'crew' }, (_, e) => {
    seen.push(e.value as Doing)
    return { value: { isSet: true, version: seen.length } }
  })
  on('agent.list', () => ({ value: [] }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  const says = async (origin: object, turnId?: string): Promise<number> => {
    const done = await $.prompt.submit({ text: 'from the bus', origin, ...(turnId !== undefined && { turnId }) } as never)
    expect(done).toEqual({ text: 'from the bus' })
    for (let i = 0; i < 400; i++) await Promise.resolve()
    return seen.at(-1)?.pings ?? 0
  }
  expect([await says({ kind: 'sdk' }), await says({ kind: 'composer' }), await says({ kind: 'plugin', name: 'x' })]).toEqual([0, 0, 0])
  expect([await says({ kind: 'bridge' }), await says({ kind: 'slack-ping' }), await says({ kind: 'channel', server: 'x' })]).toEqual([1, 2, 3])
  // In the middle of a response he has his hands full.
  expect(await says({ kind: 'bridge' }, 't1')).toBe(3)
  expect(JSON.stringify(seen).includes('bus')).toBe(false)
})
