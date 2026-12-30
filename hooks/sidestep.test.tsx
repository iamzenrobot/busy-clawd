import type { ClientSurface, On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'

import { FRAME_MS } from './motion'
import { test } from './patient'
import { HELPER_WIDTH, PER_COLUMN, WIDTH } from './scenes'
import { asideOf, bestAside, fitBefore, sidestep, steppedAside } from './sidestep'
import type { Sidestep } from './sidestep'
import { spotOf } from './stand'

// How he makes way in the app for its round button to the latest message, which comes up in the center of the message box.

type Around = ClientSurface['beneath']
type Shape = Around[number]
const thing = (x: number, columns: number, more: Partial<Shape> = {}): Shape => ({ x, y: 1, columns, rows: 2, kind: 'interface', ...more })
const [HIS, MINI] = [WIDTH / PER_COLUMN, HELPER_WIDTH / PER_COLUMN]

test('he goes no further than he has to, and only for what is in his way', () => {
  const him = { from: 30, to: 48 }
  const roomy = { left: 30, right: 30 }
  expect(bestAside([], him, roomy)).toBe(0)
  expect(bestAside([thing(10, 5), thing(60, 5)], him, roomy)).toBe(0)
  expect(bestAside([thing(44, 5)], him, roomy)).toBe(-4.5)
  expect(bestAside([thing(29, 5)], him, roomy)).toBe(4.5)
  // Where that would put him in front of something else he goes the other way, and where nothing helps he stays.
  expect(bestAside([thing(44, 5), thing(20, 8)], him, roomy)).toBe(19.5)
  expect(bestAside([thing(44, 5)], him, { left: 4, right: 4 })).toBe(0)
  expect(bestAside([thing(0, 100)], him, roomy)).toBe(0)
})

test('what Claude writes, the edge of something and an older app that says nothing are no reason to go', () => {
  const him = { from: 30, to: 48 }
  const roomy = { left: 30, right: 30 }
  expect(bestAside([thing(36, 5, { kind: 'conversation' })], him, roomy)).toBe(0)
  expect(bestAside([thing(0, 100, { rows: 0.1 }), thing(47.9, 0.2)], him, roomy)).toBe(0)
  expect(bestAside(undefined, him, roomy)).toBe(0)
})

test('at every width and size he gets out of the way of that button, and stays within the message box', () => {
  for (const size of [0.75, 1, 1.25, 1.5]) {
    const [his, mini] = [HIS * size, MINI * size]
    for (let columns = 60; columns < 260; columns++) {
      for (const pill of [5, 19]) {
        for (const side of ['center', 'left'] as const) {
          const sizes = { columns, his, mini, least: 3, words: 30 }
          const spot = spotOf(side, { ...sizes, room: 5 })
          const aside = asideOf(spot, sizes)
          const isLeft = spot.isOnRight === true
          // From the message box's left end, as everything in here.
          const begins = columns - spot.right - his - spot.room * mini - aside.left
          const start = aside.left + (isLeft ? 0 : spot.room * mini)
          const button = thing(columns / 2 - pill / 2 - begins, pill)
          const him = { from: isLeft ? start : start - spot.room * mini, to: start + his }
          const by = bestAside([button], him, aside)
          const isClear = button.x + pill <= him.from + by || button.x >= him.to + by
          const hasSpace = columns / 2 - pill / 2 - 4 >= his + (isLeft ? 0 : spot.room * mini)
          expect([size, columns, pill, side, isClear || !hasSpace]).toEqual([size, columns, pill, side, true])
          expect([columns, side, begins + him.from + by >= -0.001, begins + him.to + by <= columns - 3 + 0.001]).toEqual([columns, side, true, true])
        }
      }
    }
  }
})

test('at the right end he has nowhere to go', () => {
  const sizes = { columns: 106, his: HIS, mini: MINI, least: 3, words: 30 }
  expect(asideOf(spotOf('right', { ...sizes, room: 0 }), sizes).right).toBe(0)
})

test('on the left only the minis before that button are there while it is', () => {
  expect(fitBefore([], 18, 7, 5)).toBe(5)
  expect(fitBefore([thing(34, 5)], 18, 7, 5)).toBe(2)
  expect(fitBefore([thing(19, 5)], 18, 7, 5)).toBe(0)
  expect(fitBefore([thing(2, 5)], 18, 7, 5)).toBe(5)
})

const played = (step: Sidestep, bests: readonly number[], isStill = false): number[] =>
  bests.map(best => {
    sidestep(step, best, isStill)
    return step.by
  })
const during = (ms: number, best: number): number[] => Array.from({ length: Math.round(ms / FRAME_MS) }, () => best)

test('he is aside within half a second, and back a moment after it is gone', () => {
  const step = steppedAside(0)
  const seen = played(step, during(500, -12))
  expect(seen.at(-1)).toBe(-12)
  expect(seen.every((by, i) => by <= (seen[i - 1] ?? 0))).toBe(true)
  expect(new Set(played(step, during(900, 0)))).toEqual(new Set([-12]))
  expect(played(step, during(700, 0)).at(-1)).toBe(0)
})

test('while somebody scrolls and it comes and goes he stays aside, and holding still he is simply there', () => {
  const often = Array.from({ length: 10 }, () => [...during(400, -12), ...during(700, 0)]).flat()
  expect(new Set(played(steppedAside(-12), often))).toEqual(new Set([-12]))
  expect(played(steppedAside(0), [-12, -12], true)).toEqual([-12, -12])
})

const place = { plugin: 'busy-clawd', component: 'BesidePrompt', requestId: 'site:beside-prompt', props: { maxColumns: 12, floatRows: 14, floatColumns: 133, isWorking: false, view: {} }, surface: 'desktop' } as const
const quiet = (on: On, stand: string): ReturnType<typeof mock.clock> => {
  mock.env(on, {})
  on('agent.list', () => ({ value: [] }))
  on('store.get', (_, e) => ({ value: e.key === 'stand' ? stand : undefined }))
  on('store.set', () => ({ value: undefined }))

  return mock.clock(on, { now: 1_000_000 })
}

test('drawn in the center he goes aside for the button and comes back, and a click finds him wherever he is', async ($, on) => {
  const clock = quiet(on, 'center')
  const first = await $.ui.mount(place)
  await clock.advance(3000)
  await first.unmount()
  const ui = await $.ui.mount(place)
  const columns = Number((await ui.find({ type: 'Client' }))?.props.width)
  const aside = ((await ui.find({ type: 'Client' }))?.props.props as { aside: { left: number; right: number } }).aside
  await ui.resize({ columns: Math.ceil(columns), rows: 4 })
  const pass = async (ms: number): Promise<void> => {
    for (let at = 0; at < ms; at += FRAME_MS) await ui.advance(FRAME_MS)
  }
  const boxes = async (): Promise<readonly { props: Record<string, unknown> }[]> => (await ui.findAll({ type: 'Box', in: 'clawd-0' })) as never
  const left = async (): Promise<number> => Number((await boxes()).find(({ props }) => props.position === 'absolute')?.props.left)
  const looks = async (): Promise<string> => JSON.stringify((await boxes()).slice(2).map(({ props }) => props))
  await pass(1000)
  const home = await left()
  expect(home).toBe(aside.left)
  // Where the app has it: in the middle of the message box, and so in the middle of him.
  const room = ((await ui.find({ type: 'Client' }))?.props.props as { room: number }).room
  const middle = home + room * MINI + HIS / 2
  await ui.setBeneath([thing(middle - 2.5, 5)])
  await pass(700)
  const by = (await left()) - home
  expect(Math.abs(by) >= HIS / 2 + 2.5).toBe(true)
  expect(Math.abs(by) < HIS / 2 + 4).toBe(true)
  // Whoever clicks where he was gets no answer from him, and whoever clicks him does.
  const before = await looks()
  await ui.pointer({ type: 'down', x: Math.floor(middle), y: 3, button: 'left' })
  await pass(100)
  expect(await looks()).toBe(before)
  const body = (await boxes()).slice(2).map(({ props }) => props as { left: number; top: number; width: number; height: number }).reduce((most, one) => (one.width * one.height > most.width * most.height ? one : most))
  await ui.pointer({ type: 'down', x: Math.floor(home + by + body.left + body.width / 2), y: Math.floor(body.top + body.height / 2), button: 'left' })
  await pass(400)
  expect(await looks()).not.toBe(before)
  await ui.setBeneath([])
  await pass(700)
  expect((await left()) - home).toBe(by)
  await pass(1000)
  expect(await left()).toBe(home)
  await ui.unmount()
})

test('drawn at the right end he is as he always was, whatever comes up', async ($, on) => {
  quiet(on, 'right')
  const ui = await $.ui.mount(place)
  const client = await ui.find({ type: 'Client' })
  expect('aside' in (client?.props.props as object)).toBe(false)
  await ui.resize({ columns: Math.ceil(Number(client?.props.width)), rows: 4 })
  const outer = async (): Promise<unknown> => (await ui.findAll({ type: 'Box', in: 'clawd-0' }))[0]?.props.width
  await ui.advance(400)
  const was = await outer()
  await ui.setBeneath([thing(4, 5)])
  await ui.advance(700)
  expect(await outer()).toBe(was)
  await ui.unmount()
})
