import type { ClientSurface, EngineInterface, On } from 'claude-code'
import { expect } from 'claude-code/testing'

import type { Doing } from '../types'
import { cells } from './cells'
import Clawd from './clawd'
import { CREWS } from './crews'
import { AT_FIRST, doingOf, hear as takeIn } from './mind'
import type { Given, Mind } from './mind'
import { begin, betweenOf, dropOf, FRAMES_PER_TICK, hear, isSwarming, move, stillOf, stillTimeOf, tick, timeOf } from './motion'
import type { Live } from './motion'
import type { News } from './news'
import { test } from './patient'
import { GREEN, MOST_HELPERS, MOST_PARTS, paint, PAPER } from './pixels'
import { deliver } from './post'
import { register } from './register'
import { tick as flip, tickOnly } from './repertoire'
import { computerAt, COMPUTERS, frame, HELPER_WIDTH, WIDTH } from './scenes'
import type { Part } from './scenes'
import { manyFor, SWARM, swarmOf } from './swarm'

// A workflow with more agents than fit beside him: his screen counts how many are done, with as many dots round the number.

const [RIBBON, VORTEX] = [0, 1] as const
const WAYS = [RIBBON, VORTEX] as const
/** The dots that are right in front, and all the colors there are. */
const NEAR = '#9df0c8'
const DOTS = ['#1f3d31', '#2f6b52', '#4fae84', NEAR]
const BAR = '#3a4742'

const at = (done: number, more: Partial<Doing> = {}, way = 0): Doing => ({ act: 'team', task: 'reply', computer: 2, helpers: [0, 1, 2, 3, 4, 5], born: 50, swarm: { run: 1, done, way }, ...more })
const step = (live: Live, i: number, isStill = false, room = 0): Part[] => {
  if (i % FRAMES_PER_TICK === 0) tick(live, false, room)
  deliver(live, room, isStill)
  move(live, room, isStill)

  return frame(live.scene, isStill ? stillTimeOf(live) : timeOf(live), live.computer, live.shown, { helpers: live.helpers, room, swarm: live.swarm }, dropOf(live), undefined, false, isStill ? stillOf(live) : betweenOf(live))
}
const play = (live: Live, frames: number, see: (parts: Part[], i: number) => void = () => undefined, isStill = false): void => {
  for (let i = 1; i <= frames; i++) see(step(live, i, isStill), i)
}
/** What is on the glass of his screen, and nothing that sticks out of it. */
const glassOf = (computer: number): readonly [number, number, number, number] => {
  const [x, y, w, h] = computerAt(computer).place.glass

  return [x + 12, y, w, h]
}
const isDot = ([, , w, h, color]: Part): boolean => DOTS.includes(color) && w <= 1 && h <= 1
const near = (parts: readonly Part[]): Part[] => parts.filter(part => isDot(part) && part[4] === NEAR)

// ---- Up to ten ----

test('up to ten there is one dot for each that is done, always to be seen, and never on the number', () => {
  for (const way of WAYS) {
    for (let done = 1; done <= 10; done++) {
      const computer = done % COMPUTERS
      const live = begin(at(0, { computer }, way))
      play(live, 6)
      hear(live, at(done, { computer }, way))
      const [x, y, w, h] = glassOf(computer)
      const wrong = new Set<string>()
      play(live, 1200, (parts, i) => {
        // They come in one after the other.
        if (i < 75) return
        const dots = near(parts)
        if (dots.length !== done) wrong.add(`${dots.length} of them`)
        if (dots.some(([a, b, c, d]) => a < x || b < y || a + c > x + w || b + d > y + h)) wrong.add('outside')
        const wide = String(done).length * 7.5 - 1.5
        if (dots.some(([a, b, c, d]) => a + c > x + (w - wide) / 2 + 0.5 && a < x + (w + wide) / 2 - 0.5 && b + d > y + h / 2 - 4.5 && b < y + h / 2 + 4.5)) wrong.add('on the number')
      })
      expect([way, done, computer, [...wrong]]).toEqual([way, done, computer, []])
    }
  }
})

test('each of them flies on without a jump, also as the swarm takes it along', () => {
  for (const way of WAYS) {
    const live = begin(at(0, {}, way))
    play(live, 6)
    let done = 0
    let before: Part[] = []
    let worst = 0
    let appeared = 0
    play(live, 1500, (parts, i) => {
      if (i % 40 === 0 && done < 30) hear(live, at(++done, {}, way))
      const dots = parts.filter(isDot)
      // Whatever is close to us, and hasn't just come in over the edge, was close by a moment ago.
      for (const [a, b] of near(parts).filter(([a, b]) => before.length > 0 && a >= 62 && a <= 90 && b >= 8 && b <= 29)) {
        const far = Math.min(...before.map(([c, d]) => Math.hypot(a - c, b - d)))
        if (done <= 10) worst = Math.max(worst, far)
        // From there on new ones grow in between the others.
        else if (far > 3) appeared += 1
      }
      before = dots
    })
    expect([way, worst < 3, appeared < 30]).toEqual([way, true, true])
  }
})

// ---- More and more ----

test('there are more dots the more are done, but never more than can be drawn, whatever everyone wears', () => {
  expect([1, 5, 10].map(done => manyFor(done, 200))).toEqual([1, 5, 10])
  for (let done = 1; done < 2000; done++) expect(manyFor(done + 1, 200) > manyFor(done, 200) || done > 1500).toBe(true)
  expect(manyFor(1e6, 200) <= 200).toBe(true)
  const helpers = Array.from({ length: 16 }, (_, id) => ({ id, age: 40, place: id }))
  for (const [name, { him, minis }] of Object.entries(CREWS)) {
    for (const way of WAYS) {
      let most = 0
      let longest = 0
      for (let t = 0; t < 120; t += 7.7) {
        const parts = frame('team', t, 4, undefined, { helpers: helpers.map((helper, i) => ({ ...helper, wears: minis[i % 5] ?? {} })), room: MOST_HELPERS, swarm: swarmOf(way, 9999, t) }, 0, undefined, false, { outfit: him })
        most = Math.max(most, parts.length)
        longest = Math.max(longest, JSON.stringify(parts).length)
      }
      expect([name, way, most <= MOST_PARTS, longest < 60_000]).toEqual([name, way, true, true])
    }
  }
})

test('any number fits on every screen, the app’s and a terminal’s', () => {
  for (const isCoarse of [false, true]) {
    for (let computer = 0; computer < COMPUTERS; computer++) {
      const [x, y, w, h] = glassOf(computer)
      const pictures = new Set<string>()
      for (const done of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 88, 100, 444, 1000, 4444]) {
        Object.assign(paint, { isCoarse, isCoarsest: isCoarse })
        const parts = frame('team', 0, computer, undefined, { helpers: [], room: 0, swarm: swarmOf(RIBBON, done) }, 0, undefined, false, { isResting: true })
        Object.assign(paint, { isCoarse: false, isCoarsest: false })
        const digits = parts.filter(([a, b, , , color]) => color === PAPER && a >= x && b >= y && a < x + w && b < y + h)
        expect([computer, done, digits.length > 0, digits.every(([a, b, c, d]) => a + c <= x + w && b + d <= y + h)]).toEqual([computer, done, true, true])
        pictures.add(JSON.stringify(isCoarse ? cells(parts, 0, 'quarters') : digits))
      }
      expect(pictures.size).toBe(16)
    }
  }
})

test('the number rolls on to the latest, however many are done at once', () => {
  const live = begin(at(0))
  play(live, 6)
  hear(live, at(1))
  play(live, 3)
  hear(live, at(2))
  play(live, 2)
  hear(live, at(40))
  play(live, 30)
  expect([live.swarm?.shown, live.swarm?.was]).toEqual([40, 1])
  // At something else in the meantime, he finds everything in place.
  hear(live, at(40, { act: 'command', task: 'command' }))
  play(live, 60)
  hear(live, at(70, { act: 'command', task: 'command' }))
  play(live, 10)
  hear(live, at(70))
  play(live, 60)
  expect([live.scene, live.swarm?.shown, live.swarm?.was, live.swarm?.born.length, live.swarm?.taken.length]).toEqual(['team', 70, 70, 10, 10])
})

// ---- The end of it ----

const isGreen = (parts: readonly Part[]): boolean => parts.some(([, , w, h, color]) => color === GREEN && w === 32 && h === 26)
const over = (done: number, how: 'done' | 'stopped', more: Partial<Doing>): Doing => at(done, { helpers: [], swarm: { run: 1, done, way: 0, over: how }, ...more })

test('once the last one is done his screen goes green, and only then he goes on', () => {
  for (const act of ['think', 'done', 'command', 'idle'] as const) {
    const live = begin(at(99))
    play(live, 60)
    hear(live, over(100, 'done', { act }))
    let [green, left] = [0, 0]
    play(live, 240, (parts, i) => {
      if (isGreen(parts)) green += 1
      if (left === 0 && live.scene !== 'team') left = i
    })
    expect([act, green > 20, left >= 60 && left < 100, live.swarm]).toEqual([act, true, true, undefined])
  }
})

test('the next part of the same workflow begins at once, and he stays with it', () => {
  const live = begin(at(24))
  play(live, 60)
  hear(live, over(25, 'done', { act: 'idle' }))
  play(live, 2)
  hear(live, at(25))
  const greens: boolean[] = []
  play(live, 120, parts => greens.push(isGreen(parts)))
  expect([live.scene, greens.includes(true), live.swarm?.over, live.swarm?.shown]).toEqual(['team', false, undefined, 25])
})

test('stopped there is nothing to see of it, and with others still at work their bars come back', () => {
  const live = begin(at(30))
  play(live, 60)
  hear(live, over(30, 'stopped', { act: 'pause' }))
  play(live, 90, parts => expect(isGreen(parts)).toBe(false))
  expect([live.scene, live.swarm]).toEqual(['pause', undefined])

  const busy = begin(at(30))
  play(busy, 60, parts => expect(parts.some(([, , , , color]) => color === BAR)).toBe(false))
  hear(busy, over(31, 'done', { act: 'team', helpers: [7, 8] }))
  let bars = 0
  play(busy, 120, parts => (bars = parts.filter(([, , , , color]) => color === '#33443c').length))
  expect([busy.scene, busy.swarm, bars]).toEqual(['team', undefined, 2])
  // One that was over before he ever turned up is no news.
  const late = begin(over(31, 'done', { act: 'team', helpers: [7, 8] }))
  play(late, 5)
  expect(late.swarm).toBe(undefined)
})

test('he sees the end only at his screen, not in the middle of something of his own', () => {
  const live = begin(at(99, { act: 'command', task: 'command' }))
  play(live, 60)
  hear(live, over(100, 'done', { act: 'command', task: 'command' }))
  play(live, 90, parts => expect(isGreen(parts)).toBe(false))
  hear(live, over(100, 'done', { act: 'done', task: 'command' }))
  play(live, 60)
  expect(live.scene).toBe('done')
})

test('with motion turned down nothing flies, and the number is on green for a moment at the end', () => {
  const live = begin(at(12))
  play(live, 10, undefined, true)
  const first = JSON.stringify(step(live, 1, true))
  play(live, 90, parts => expect(JSON.stringify(parts.filter(isDot))).toBe(JSON.stringify((JSON.parse(first) as Part[]).filter(isDot))), true)
  hear(live, at(13))
  step(live, 1, true)
  expect([live.swarm?.shown, live.swarm?.was]).toEqual([13, 13])
  hear(live, over(14, 'done', { act: 'idle' }))
  const seen: string[] = []
  play(live, 120, parts => seen.push(live.scene === 'team' ? (isGreen(parts) ? 'green' : parts.some(isDot) ? 'dots' : 'bars') : live.scene), true)
  expect(seen.filter((one, i) => one !== seen[i - 1])).toEqual(['green', 'idle'])
})

// ---- How often he is drawn ----

test('it has all of its pictures only while somebody may be looking, and so do his pages of z', () => {
  const ASLEEP: Doing = { act: 'spent', task: 'code', computer: 2, helpers: [], born: 0, spent: { how: 'slump', isAtDesk: true, from: 0 } }
  const many = (isWindowFocused: boolean, style?: 'quarters', doing = at(60)): number => {
    let tock = (): void => undefined
    let drawn = 0
    const surface = {
      elements: { Box: 'Box', Text: 'Text' },
      isWindowFocused,
      isMotionReduced: false,
      state: undefined,
      every: (_: number, what: () => void) => (tock = what),
      onPointer: () => undefined,
      post: () => undefined,
      setState: () => (drawn += 1),
      beneath: undefined,
    }
    ;(Clawd as unknown as (props: object, surface: ClientSurface<never>) => unknown)({ ...doing, room: 0, most: 0, ...(style && { style }) }, surface as unknown as ClientSurface<never>)
    // Long enough for him to have settled, whatever he is at.
    for (let i = 0; i < 300; i++) tock()
    drawn = 0
    for (let i = 0; i < 300; i++) tock()

    return drawn
  }
  expect(many(true) > 290).toBe(true)
  expect(many(false) <= 100).toBe(true)
  expect(many(true, undefined, ASLEEP) > 270).toBe(true)
  expect(many(false, undefined, ASLEEP) <= 100).toBe(true)
  // A terminal only has the number.
  expect(many(true, 'quarters') < 60).toBe(true)
  Object.assign(paint, { isCoarse: false, isCoarsest: false })
})

// ---- The minis meanwhile ----

test('in a large workflow whoever is done before it had a place holds nobody up', () => {
  for (const isStill of [false, true]) {
    // Nine at a time, each at work for four to seven seconds.
    const over = new Map<number, number>()
    let born = 0
    const starts = (now: number): void => void over.set(born, now + 120 + ((born++ * 37) % 90))
    for (let i = 0; i < 9; i++) starts(0)
    const doing = (): Doing => ({ ...at(born - 9), helpers: [...over.keys()].sort((a, b) => a - b), born })
    const live = begin(doing())
    let [least, longest, waits, few] = [9, 0, 0, 0]
    for (let i = 1; i <= 2400; i++) {
      const done = [...over].filter(([, until]) => until <= i).map(([id]) => id)
      done.forEach(id => (over.delete(id), starts(i)))
      if (done.length > 0) hear(live, doing())
      step(live, i, isStill, MOST_HELPERS)
      const up = live.helpers.filter(({ isHidden }) => isHidden !== true).length
      least = i < 60 ? least : Math.min(least, up)
      waits = up < 3 ? waits + 1 : 0
      longest = Math.max(longest, waits)
      if (up < 3) few += 1
    }
    // When several leave at once, the one that is left first walks over to its new place.
    expect([isStill, least >= 1, longest < 45, few < 2400 * 0.15]).toEqual([isStill, true, true, true])
  }
})

// ---- Counting them ----

const GIVEN: Given = { chosen: {}, random: Math.random }
const from = (mind: Mind, ...all: News[]): Mind => all.reduce((now, news) => takeIn(now, news, GIVEN), mind)
const begins = (id: string, run = 'wf_1'): News[] => [{ is: 'agentBegan', id }, { is: 'inSwarm', id, run }]
const ends = (id: string, how?: 'failed' | 'stopped'): News => ({ is: 'agentEnded', id, how })
const all = (many: number, run = 'wf_1', first = 0): string[] => Array.from({ length: many }, (_, i) => `${run} ${first + i}`)

test('it is counted from the sixth agent on, and only those of a workflow', () => {
  let mind = from(AT_FIRST, ...all(5).flatMap(id => begins(id)))
  expect(doingOf(mind).swarm).toBe(undefined)
  mind = from(mind, ends('wf_1 0'), ends('wf_1 1'))
  expect(doingOf(mind).swarm).toBe(undefined)
  mind = from(mind, ...begins('wf_1 5'))
  const way = doingOf(mind).swarm?.way
  expect(doingOf(mind)).toMatchObject({ act: 'team', swarm: { run: 1, done: 2, way } })
  // One that came to nothing isn't done.
  mind = from(mind, ends('wf_1 2', 'failed'), ends('wf_1 3'))
  expect(doingOf(mind).swarm).toEqual({ run: 1, done: 3, way })
  // His own agents have nothing to do with it.
  mind = from(mind, { is: 'agentBegan', id: 'mine' }, ends('mine'), ends('wf_1 4'), ends('wf_1 5'))
  expect(doingOf(mind).swarm).toEqual({ run: 1, done: 5, way, over: 'done' })
  const own = from(AT_FIRST, ...all(12).map((id): News => ({ is: 'agentBegan', id })))
  expect(doingOf(own).swarm).toBe(undefined)
})

test('which workflow an agent belongs to may come before it begins, or after it is done', () => {
  const early = from(AT_FIRST, ...all(8).flatMap((id): News[] => [{ is: 'inSwarm', id, run: 'wf_1' }, { is: 'agentBegan', id }, ends(id)]))
  const late = from(AT_FIRST, ...all(8).flatMap((id): News[] => [{ is: 'agentBegan', id }, ends(id), { is: 'inSwarm', id, run: 'wf_1' }]))
  for (const mind of [early, late]) expect(doingOf(mind).swarm).toMatchObject({ run: 1, done: 8, over: 'done' })
  const failed = from(late, { is: 'agentBegan', id: 'x' }, ends('x', 'stopped'), { is: 'inSwarm', id: 'x', run: 'wf_1' })
  expect(doingOf(failed).swarm).toMatchObject({ run: 1, done: 8, over: 'stopped' })
  // Said twice it still counts once.
  const twice = from(AT_FIRST, ...all(6).flatMap(id => [...begins(id), { is: 'inSwarm' as const, id, run: 'wf_1' }]), ends('wf_1 0'))
  expect(doingOf(twice).swarm).toMatchObject({ done: 1 })
})

test('its next part goes on with the count, two at a time are one, and another begins anew and looks different', () => {
  let mind = from(AT_FIRST, ...all(10).flatMap(id => begins(id)), ...all(10).map(id => ends(id)))
  const first = doingOf(mind).swarm
  expect(first).toMatchObject({ run: 1, done: 10, over: 'done' })
  mind = from(mind, ...all(3, 'wf_1', 10).flatMap(id => begins(id)), ends('wf_1 10'))
  expect(doingOf(mind).swarm).toEqual({ run: 1, done: 11, way: first?.way })
  mind = from(mind, ...all(2, 'wf_2').flatMap(id => begins(id, 'wf_2')), ends('wf_2 0'))
  expect(doingOf(mind).swarm).toMatchObject({ run: 1, done: 12 })
  mind = from(mind, ...['wf_1 11', 'wf_1 12', 'wf_2 1'].map(id => ends(id)), ...all(6, 'wf_3').flatMap(id => begins(id, 'wf_3')), ends('wf_3 0'))
  expect(doingOf(mind).swarm).toEqual({ run: 2, done: 1, way: 1 - (first?.way ?? 0) })
  expect(SWARM.turns).toHaveLength(2)
})

test('with only one of them ticked it is always that one, and without any the first', () => {
  const [ribbon, vortex] = SWARM.turns
  if (ribbon === undefined || vortex === undefined) throw new Error('one is missing')
  for (const [chosen, way] of [[tickOnly(SWARM, vortex, {}), VORTEX], [flip(SWARM, vortex, {}), RIBBON]] as const) {
    let mind = AT_FIRST
    for (let i = 0; i < 6; i++) {
      for (const news of [...all(6, `wf_${i}`).flatMap(id => begins(id, `wf_${i}`)), ...all(6, `wf_${i}`).map(id => ends(id))]) mind = takeIn(mind, news, { ...GIVEN, chosen })
      expect(doingOf(mind).swarm?.way).toBe(way)
    }
  }
})

test('loaded afresh in the middle of it he goes on counting, and /clear ends it', () => {
  const mind = from(AT_FIRST, ...all(20).flatMap(id => begins(id)), ...all(12).map(id => ends(id)))
  const last = doingOf(mind)
  let again = from(AT_FIRST, { is: 'reloaded', last })
  expect(doingOf(again).swarm).toMatchObject({ run: 1, done: 12, over: 'stopped' })
  again = from(again, ...begins('wf_1 20'), ends('wf_1 20'), ...begins('wf_1 21'))
  expect(doingOf(again).swarm).toEqual({ run: 1, done: 13, way: last.swarm?.way })
  const ended = from(AT_FIRST, { is: 'reloaded', last: doingOf(from(mind, ...all(8, 'wf_1', 12).map(id => ends(id)))) }, ...all(6, 'wf_9').flatMap(id => begins(id, 'wf_9')))
  expect(doingOf(ended).swarm).toMatchObject({ run: 2, done: 0 })
  const cleared = from(mind, { is: 'startsOver' })
  expect(doingOf(cleared).swarm).toMatchObject({ over: 'stopped' })
  expect(doingOf(from(cleared, ...all(6).flatMap(id => begins(`new ${id}`)))).swarm).toMatchObject({ run: 2, done: 0 })
})

// ---- The whole of him ----

type Hook = ($: EngineInterface, e: object, next: (e: object) => unknown) => unknown

test('a workflow’s agents start just as they would without him, and he hears whose they are', async () => {
  const hooks = new Map<string, Hook>()
  register(((event: string, ...rest: unknown[]) => void hooks.set(event, rest.at(-1) as Hook)) as unknown as On, {} as never)
  const told: Doing[] = []
  const held = new Map<string, unknown>()
  const $ = {
    state: { get: async ({ key }: { key: string }) => ({ value: held.get(key), version: 0 }), set: async ({ key }: { key: string }, value: unknown) => (key === 'crew' && told.push(value as Doing), held.set(key, value), { isSet: true, version: 1 }) },
    clock: { now: async () => 1_000_000, after: () => ({ cancel: () => undefined }) },
    agent: { list: async () => [] },
    store: { get: async () => undefined, set: async () => undefined },
  } as unknown as EngineInterface
  const spawn = hooks.get('agent.spawn')
  if (spawn === undefined) throw new Error('nobody listens')
  await hooks.get('session.load')?.($, { door: 'clear' }, () => ({}))
  const started = async (e: object, answer: object): Promise<unknown> => {
    let seen: unknown
    const result = await spawn($, e, now => ((seen = now), Promise.resolve(answer)))
    // Nothing about it is changed, on the way in or out.
    expect([seen === e, result === answer]).toEqual([true, true])
    for (let i = 0; i < 50; i++) await Promise.resolve()
    return result
  }
  for (let i = 1; i <= 7; i++) {
    await hooks.get('turn.start')?.($, { turnId: `s${i}`, agentId: `s${i}`, text: '' }, () => ({}))
    await started({ prompt: 'secret', workflow: { runId: 'wf_a', agentIndex: i } }, { model: 'm', agentId: `s${i}` })
  }
  await hooks.get('turn.complete')?.($, { turnId: 's1', agentId: 's1', reason: 'answer', answer: '' }, () => ({}))
  for (let i = 0; i < 50; i++) await Promise.resolve()
  expect(told.at(-1)?.swarm).toMatchObject({ done: 1 })
  expect(JSON.stringify(told).includes('secret')).toBe(false)
  const before = told.length
  await started({ prompt: 'an ordinary one' }, { model: 'm', agentId: 'own' })
  await started({ prompt: 'x', workflow: { runId: 'wf_a', agentIndex: 8 } }, { deny: 'no' })
  expect(told.length).toBe(before)
  // What goes wrong with starting it is none of his business.
  await expect(Promise.resolve().then(() => spawn($, { workflow: { runId: 'wf_a', agentIndex: 9 } }, () => Promise.reject(new Error('broken'))))).rejects.toThrow('broken')
})

test('the window has both of them, each with its number', () => {
  for (const way of WAYS) {
    const parts = frame('team', 45, 2, undefined, { helpers: [], room: 0, swarm: swarmOf(way, 64) }, 0, undefined, false, { isResting: true })
    expect(parts.filter(isDot).length > 60 && parts.every(([x, , w]) => x >= 0 && x + w <= WIDTH + HELPER_WIDTH)).toBe(true)
  }
  expect(isSwarming(begin({ act: 'idle', task: null, computer: 0, helpers: [], born: 0 }))).toBe(false)
})
