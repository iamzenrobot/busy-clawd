import type { On } from 'claude-code'
import { expect } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import type { Doing, Shell } from '../types'
import { HOPS, showsEnd } from './cases'
import { cells } from './cells'
import { IDLES } from './idles'
import { begin, betweenOf, dropOf, DUCK, FRAMES_PER_TICK, hear, idleOf, move, seatOf, stillOf, stillTimeOf, tick, timeOf } from './motion'
import type { Live } from './motion'
import { test } from './patient'
import { CLAY, paint, RED } from './pixels'
import { frame, HEIGHT, WIDTH } from './scenes'
import type { Part } from './scenes'

// A watch goes on in the background: a monitor stands beside him, with a small, coarse him in it who types on a laptop.

const at = (now: Partial<Doing> = {}): Doing => ({ act: 'idle', task: 'reply', computer: 2, helpers: [], born: 0, ...now })
const WATCH: Partial<Doing> = { watch: 'running' }
const SCREEN = '#1d2a33'
const TICK = '#5fd38a'
/** Where it stands, from its left side on. */
const LEFT = 66
const isHere = (parts: readonly Part[]): boolean => parts.some(([, , , , color]) => color === SCREEN)
/** The little terminal's screen is 19 wide, and nothing else is. */
const hasTerminal = (parts: readonly Part[]): boolean => parts.some(([, , w, , color]) => w === 19 && color === '#0c0c0c')
const its = (parts: readonly Part[]): Part[] => parts.filter(([x]) => x >= LEFT)
const isInside = (parts: readonly Part[]): boolean => parts.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= WIDTH && y + h <= HEIGHT)
const drawn = (live: Live, isStill = false): Part[] =>
  frame(live.scene, isStill ? stillTimeOf(live) : timeOf(live), live.computer, live.shown, { helpers: live.helpers, room: 0 }, dropOf(live), isStill ? undefined : idleOf(live), false, isStill ? stillOf(live) : betweenOf(live))
/** Plays so many frames, and shows each as it is drawn for real. */
const play = (live: Live, frames: number, see?: (parts: Part[], i: number) => void, isStill = false): Part[] => {
  for (let i = 1; i <= frames; i++) {
    if (i % FRAMES_PER_TICK === 0) tick(live, !isStill)
    move(live, 0, isStill)
    if (see !== undefined) see(drawn(live, isStill), i)
  }
  return drawn(live, isStill)
}
const isAtDesk = ({ scene }: Live): boolean => seatOf(scene, 0) !== -1

test('it slides up once he is up from his desk, stays through whatever he does there, and is never beside his own computer', () => {
  const live = begin(at({ ...WATCH, act: 'reply' }))
  play(live, 90, parts => expect(isHere(parts)).toBe(false))
  hear(live, at({ ...WATCH, act: 'done' }))
  let before = 0
  const tops: number[] = []
  play(live, 3600, parts => {
    expect(isInside(parts)).toBe(true)
    if (isHere(parts)) expect(isAtDesk(live)).toBe(false)
    const top = parts.find(([, , w, , color]) => w === 30 && color === '#7f958a')?.[1] ?? HEIGHT
    // It never just appears.
    if (before === HEIGHT && top < HEIGHT) expect(top > 30).toBe(true)
    before = top
    tops.push(top)
  })
  expect([live.scene, Math.min(...tops) >= 16, tops.at(-1)]).toEqual(['idle', true, 20])
  // Asleep beside it, and back to work.
  play(live, 9000)
  expect([live.scene, isHere(play(live, 1))]).toEqual(['sleep', true])
  hear(live, at({ ...WATCH, act: 'command' }))
  play(live, 60)
  expect([live.scene, live.leftOn]).toEqual(['command', undefined])
})

test('none of what he does to pass the time comes near it, but for a drop as he sneezes', () => {
  // Its screen, and its foot, which is narrower.
  const places = [[LEFT, 20, 30, 21], [76, 45, 10, 3]] as const
  IDLES.forEach(({ name, lasts }, which) => {
    let most = 0
    for (let t = 0; t < lasts; t += 0.5) {
      const parts = frame('idle', t, 0, undefined, undefined, 0, { which, t, free: 0 })
      const over = parts.flatMap(([x, y, w, h]) => places.map(([a, b, c, d]) => Math.max(0, Math.min(x + w, a + c) - Math.max(x, a)) * Math.max(0, Math.min(y + h, b + d) - Math.max(y, b))))
      most = Math.max(most, over.reduce((sum, one) => sum + one, 0))
    }
    expect([name, most <= (name === 'Sneezes' ? 1 : 0)]).toEqual([name, true])
  })
})

test('an hour of it is nearly all rest: a line now and then, and less and less of that', () => {
  const live = begin(at(WATCH))
  const changes: number[] = Array.from({ length: 60 }, () => 0)
  let last = ''
  for (let i = 1; i <= 60 * 60 * 30; i++) {
    if (i % FRAMES_PER_TICK === 0) tick(live)
    move(live, 0, false)
    if (i % FRAMES_PER_TICK !== 0) continue
    const now = JSON.stringify(frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { leftOn: betweenOf(live).leftOn }))
    const minute = Math.floor(i / 1800)
    if (last !== '' && now !== last) changes[minute] = (changes[minute] ?? 0) + 1
    last = now
  }
  const [first, rest] = [changes.slice(0, 4), changes.slice(4)]
  // Six hundred would be one with every tenth of a second. Some minutes have none at all.
  expect([Math.max(...first) <= 60, Math.max(...rest) <= 20, rest.filter(n => n === 0).length]).toEqual([true, true, 18])
})

test('when it has news the small one hops, he looks across, and he is at his desk little more than half a second later', () => {
  /** Frames until he is on his way to his desk, and how high the small one got. */
  const goes = (live: Live, news: number): { frames: number; hop: number; looks: boolean } => {
    const floor = Math.max(...its(drawn(live)).filter(([, , , , color]) => color === CLAY).map(([, y, , h]) => y + h))
    hear(live, at({ ...WATCH, news }))
    hear(live, at({ ...WATCH, news, act: 'think' }))
    let [frames, hop, looks] = [0, 0, false]
    play(live, 90, parts => {
      if (live.swap === undefined && !isAtDesk(live)) frames += 1
      else return
      const feet = its(parts).filter(([, , , , color]) => color === CLAY).map(([, y, , h]) => y + h)
      hop = Math.max(hop, floor - Math.max(...feet))
      // His eyes are open, and to his right.
      looks ||= parts.filter(([x, , w, h, color]) => color === '#1f1e1d' && w === 2 && h === 4 && x < LEFT).some(([x]) => x >= 44)
    })
    expect(live.scene).toBe('think')
    return { frames, hop, looks }
  }
  const awake = begin(at(WATCH))
  play(awake, 30)
  const asleep = begin(at(WATCH))
  Object.assign(asleep, { scene: 'sleep', wanted: 'sleep', aloft: 6, since: 100 })
  play(asleep, 30)
  for (const live of [awake, asleep]) {
    const { frames, hop, looks } = goes(live, 1)
    expect([frames <= HOPS * FRAMES_PER_TICK + 2, hop, looks]).toEqual([true, 3, true])
  }
  // At his desk there is nothing beside him, so he only carries on, and nor does it come afterwards.
  hear(awake, at({ ...WATCH, news: 2, act: 'think' }))
  play(awake, 30)
  hear(awake, at({ ...WATCH, news: 2 }))
  play(awake, 60, () => expect(awake.leftOn?.news).toBe(undefined))
  // Nor for news from before he was drawn.
  const again = begin(at({ ...WATCH, news: 7 }))
  hear(again, at({ ...WATCH, news: 7, task: null }))
  play(again, 60, () => expect(again.leftOn?.news).toBe(undefined))
})

test('it shows how it went before he sits down: a tick, a cross, or only a dark screen', () => {
  for (const how of ['completed', 'failed', 'stopped'] as const) {
    const live = begin(at(WATCH))
    play(live, 90)
    hear(live, at({ watch: how }))
    hear(live, at({ watch: how, act: 'think' }))
    let [green, red, small, seen] = [0, 0, true, 0]
    play(live, 90, parts => {
      if (!isHere(parts) || live.leftOn === undefined || live.leftOn.ducked > 0) return
      seen += 1
      const count = (color: string): number => its(parts).filter(part => part[4] === color).reduce((sum, [, , w, h]) => sum + w * h, 0)
      green = Math.max(green, count(TICK))
      red = Math.max(red, count(RED))
      small &&= count(CLAY) > 0
    })
    expect([how, green > 8, red > 8, small]).toEqual([how, how === 'completed', how === 'failed', how !== 'stopped'])
    expect([how, Math.abs(seen - showsEnd(how) * FRAMES_PER_TICK) <= 3, live.scene, live.leftOn]).toEqual([how, true, 'think', undefined])
  }
})

test('it has the place before the little terminal, which comes once it is over', () => {
  const both = { ...WATCH, shell: 'running' } as const
  const live = begin(at(both))
  play(live, 60, parts => expect([isHere(parts), hasTerminal(parts)]).toEqual([true, false]))
  // A command that ends meanwhile, and another that starts, change nothing about that.
  for (const shell of ['failed', 'running'] as const) {
    hear(live, at({ ...both, shell }))
    play(live, 60, parts => expect([isHere(parts), hasTerminal(parts)]).toEqual([true, false]))
  }
  hear(live, at({ watch: 'completed', shell: 'running' }))
  const order: string[] = []
  const see = (parts: Part[]): void => {
    const now = [isHere(parts) && 'monitor', hasTerminal(parts) && 'terminal'].filter(Boolean).join(' and ')
    if (now !== order.at(-1)) order.push(now)
  }
  play(live, 150, see)
  expect(order.filter(one => one !== '')).toEqual(['monitor', 'terminal'])
  // And the other way round: the terminal goes down first.
  order.length = 0
  hear(live, at(both))
  play(live, 90, see)
  expect(order.filter(one => one !== '')).toEqual(['terminal', 'monitor'])
  // One that ended while he was at his desk is shown first, and then the command that still runs.
  const busy = begin(at({ ...both, act: 'reply' }))
  play(busy, 60)
  hear(busy, at({ ...both, act: 'reply', watch: 'failed' }))
  hear(busy, at({ act: 'done', watch: 'failed', shell: 'running' }))
  order.length = 0
  play(busy, 300, see)
  expect(order.filter(one => one !== '')).toEqual(['monitor', 'terminal'])
})

test('with less motion it is simply there, holds still, and goes without a hop', () => {
  const live = begin(at({ ...WATCH, act: 'reply' }))
  play(live, 30, undefined, true)
  hear(live, at(WATCH))
  play(live, 60, undefined, true)
  const before = JSON.stringify(drawn(live, true))
  expect(before.includes(SCREEN)).toBe(true)
  play(live, 3000, parts => expect(JSON.stringify(parts) === before).toBe(true), true)
  hear(live, at({ ...WATCH, news: 1 }))
  hear(live, at({ ...WATCH, news: 1, act: 'think' }))
  play(live, DUCK, parts => expect(isHere(parts) && JSON.stringify(parts) !== before).toBe(false), true)
  expect([live.scene, live.leftOn]).toEqual(['think', undefined])
})

test('in a terminal it is a screen with someone in it too, and each character keeps his colors', () => {
  for (const style of ['blocks', 'quarters'] as const) {
    for (const [name, more] of [['types', {}], ['news', { news: 2 }], ['well', { over: 6, how: 'completed' }], ['badly', { over: 6, how: 'failed' }]] as const) {
      Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
      const parts = frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { leftOn: { what: 'watch', t: 21, drop: 0, how: 'running', ...more } })
      Object.assign(paint, { isCoarse: false, isCoarsest: false })
      const rows = cells(parts, 0, style)
      /** What there is right of him, by its color. */
      const colors = new Set(rows.flatMap(row => {
        let column = 0
        return row.flatMap(({ text, color, backgroundColor }) => {
          const from = column
          column += [...text].length
          return from >= 16 ? [color, backgroundColor] : []
        })
      }))
      expect([style, name, isInside(parts), colors.has(CLAY), colors.has('#7f958a'), colors.has(TICK), colors.has(RED)]).toEqual([style, name, true, true, true, name === 'well', name === 'badly'])
    }
  }
})

test('in a terminal it is just as whole on its way up and down', () => {
  for (const style of ['blocks', 'quarters'] as const) {
    const rowsAt = (drop: number): string[] => {
      Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
      const parts = frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { leftOn: { what: 'watch', t: 60, drop, how: 'running' } })
      Object.assign(paint, { isCoarse: false, isCoarsest: false })
      return cells(its(parts.map(([x, ...rest]) => [x + 2, ...rest] as const)).map(([x, ...rest]) => [x - 2, ...rest] as const), 0, style).map(row => JSON.stringify(row))
    }
    const [whole, empty] = [rowsAt(0), rowsAt(48)[0] ?? '']
    // It goes a little too far as it comes up.
    for (let drop = -3; drop <= 32; drop += 0.5) {
      const down = Math.abs(Math.round(drop / 8))
      expect([style, drop, rowsAt(drop)]).toEqual([style, drop, [...Array.from({ length: down }, () => empty), ...whole.slice(0, whole.length - down)]])
    }
  }
})

// ---- What he hears of it ----

const settle = async (): Promise<void> => {
  for (let i = 0; i < 400; i++) await Promise.resolve()
}
const session = ($: Engine, on: On) => {
  const seen: Doing[] = []
  let answer: object = {}
  const waits: { at: number; ring: () => void }[] = []
  let now = 1_000_000
  on('clock.now', () => ({ value: now }))
  on('clock.after', async (_, e) => {
    await new Promise<void>(ring => waits.push({ at: now + e.ms, ring }))
    return { value: undefined } as never
  })
  on('state.get', { key: 'crew' }, () => ({ value: { value: seen.at(-1), version: seen.length } }))
  on('state.set', { key: 'crew' }, (_, e) => {
    seen.push(e.value as Doing)
    return { value: { isSet: true, version: seen.length } }
  })
  on('agent.list', () => ({ value: [] }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', () => ({ result: answer }) as never)
  on('classic.Stop', () => ({}))
  let turns = 0

  return {
    seen,
    watch: (): Shell | undefined => seen.at(-1)?.watch,
    begins: async (kind = 'sdk', text = 'hi'): Promise<void> => {
      await $.prompt.submit({ text, origin: { kind } } as never)
      await settle()
      await $.turn.start({ text: '', turnId: `t${(turns += 1)}` })
      await settle()
    },
    runs: async (tool: string, result: object, agentId?: string): Promise<unknown> => {
      answer = result
      const done = await $.tool.call({ tool, ...(agentId !== undefined && { agentId }) } as never)
      await settle()
      return (done as { result?: unknown }).result
    },
    /** The response is over, and this still runs. */
    ends: async (...ids: string[]): Promise<void> => {
      await $.classic.Stop({ stop_hook_active: false, background_tasks: ids.map(id => ({ id, type: id.startsWith('m') ? 'monitor' : 'shell', status: 'running', description: '' })) } as Parameters<typeof $.classic.Stop>[0])
      await $.turn.complete({ turnId: `t${turns}`, answer: '', durationMs: 1, reason: 'answer', isAborted: false } as never)
      await settle()
    },
    pass: async (ms: number): Promise<void> => {
      now += ms
      for (const one of waits.splice(0)) one.at <= now ? one.ring() : waits.push(one)
      await settle()
    },
  }
}
const started = (taskId: string, more: object = {}): object => ({ taskId, timeoutMs: 300_000, persistent: false, ...more })
const news = (id: string, line = 'tick'): string => `<task-notification>\n<task-id>${id}</task-id>\n<summary>Monitor event: "ticks"</summary>\n<event>${line}</event>\n</task-notification>`
const over = (id: string, status: string): string => `<task-notification>\n<task-id>${id}</task-id>\n<tool-use-id>toolu_1</tool-use-id>\n<output-file>C:\\x\\${id}.output</output-file>\n<status>${status}</status>\n<summary>Monitor "ticks" stream ended</summary>\n</task-notification>`

test('he hears when a monitor starts, has news and ends, and what it answers is passed on as it was', async ($, on) => {
  const { begins, runs, ends, watch, seen } = session($, on)
  await begins()
  expect(await runs('Monitor', started('m1'))).toEqual(started('m1'))
  expect(watch()).toBe('running')
  await ends('m1')
  for (const many of [1, 2]) {
    await begins('task-notification', news('m1'))
    expect([watch(), seen.at(-1)?.news, seen.at(-1)?.act]).toEqual(['running', many, 'think'])
    await ends('m1')
  }
  await begins('task-notification', over('m1', 'completed'))
  expect([watch(), seen.at(-1)?.news]).toEqual(['completed', 2])
  await ends()
  await begins()
  await runs('Monitor', started('m2'))
  await ends('m2')
  await begins('task-notification', over('m2', 'failed'))
  expect(watch()).toBe('failed')
  // Someone's own message that looks like news is none.
  await runs('Monitor', started('m3'))
  await ends('m3')
  await begins('sdk', news('m3'))
  expect(seen.at(-1)?.news).toBe(2)
  await runs('TaskStop', { message: '', task_id: 'm3', task_type: 'local_bash' })
  expect(watch()).toBe('stopped')
  expect(seen.some(({ shell }) => shell !== undefined)).toBe(false)
})

test('when its time is up it only has news once more, and then it is off the list', async ($, on) => {
  const { begins, runs, ends, watch, pass } = session($, on)
  await begins()
  await runs('Monitor', started('m1'))
  await ends('m1')
  await begins('task-notification', news('m1', '[Monitor expired after 5m with 0 events delivered. Re-arm it if you still need the watch.]'))
  expect(watch()).toBe('running')
  // Set up again in that response, it simply goes on.
  await runs('Monitor', started('m2'))
  await ends('m2')
  await pass(10_000)
  expect(watch()).toBe('running')
  await begins('task-notification', news('m2', '[Monitor expired after 5m with 0 events delivered. Re-arm it if you still need the watch.]'))
  await ends()
  await pass(10_000)
  expect(watch()).toBe('stopped')
})

test('one that is stopped by hand, which nobody tells him, is over for him once its time is up', async ($, on) => {
  const { begins, runs, ends, watch, pass } = session($, on)
  await begins()
  await runs('Monitor', started('m1'))
  await ends('m1')
  await pass(299_000)
  expect(watch()).toBe('running')
  await pass(12_000)
  expect(watch()).toBe('stopped')
  // The time of one that is over already changes nothing about the next, and one without a time goes on.
  await begins()
  await runs('Monitor', started('m2'))
  await runs('TaskStop', { message: '', task_id: 'm2', task_type: 'local_bash' })
  await runs('Monitor', started('m3', { timeoutMs: 0, persistent: true }))
  await ends('m3')
  await pass(60 * 60_000)
  expect(watch()).toBe('running')
})

test('a monitor of an agent is none of his, and one that nobody told him of is on the list', async ($, on) => {
  const { begins, runs, ends, watch, pass, seen } = session($, on)
  await begins()
  await runs('Monitor', started('m1'), 'a')
  // One that ends with the response anyway.
  await runs('Monitor', started('m2', { endsWithFinalResponse: true }))
  await ends('m1')
  expect(watch()).toBe(undefined)
  // After a reload he knows of none, and nor whose it is that has news.
  await begins('task-notification', news('m9'))
  expect(seen.at(-1)?.news).toBe(undefined)
  await ends('m1', 'm9')
  expect(watch()).toBe('running')
  // It may go on for a whole day without a word.
  await pass(23 * 60 * 60_000)
  expect(watch()).toBe('running')
  await pass(2 * 60 * 60_000)
  expect(watch()).toBe('stopped')
})
