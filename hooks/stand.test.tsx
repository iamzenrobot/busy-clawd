import type { On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { columnsFor } from './cells'
import { test } from './patient'
import { standFrom, standTyped, spotOf } from './stand'
import type { Spot } from './stand'
import { NO_PLACE, SENT_AWAY, STANDS } from './terminal'

// Where along the message box he stands: at the right end unless something else was picked, and never outside of it.

const place = (surface: 'desktop' | 'terminal', floatColumns: number) =>
  ({ plugin: 'busy-clawd', component: 'BesidePrompt', requestId: 'site:beside-prompt', props: { maxColumns: surface === 'desktop' ? 12 : 50, floatRows: surface === 'desktop' ? 14 : 8, floatColumns, isWorking: false, view: {} }, surface }) as const
const band = { plugin: 'busy-clawd', component: 'AbovePrompt', requestId: 'site:above-prompt', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 30, bodyColumns: 95, scroll: { offset: 0, bodyRows: 30 }, view: {} }, surface: 'terminal', viewport: { columns: 100, rows: 30, isFullscreen: false } } as const
const wardrobe = { plugin: 'busy-clawd', component: 'Pane', requestId: 'wardrobe', props: { title: 'Clawd’s wardrobe', isFocused: true, bodyColumns: 38, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} }, surface: 'terminal' } as const

const engine = (on: On, kept = new Map<string, unknown>()): Map<string, unknown> => {
  mock.clock(on, { now: 1_000_000 })
  mock.env(on, { TERM: 'xterm-ghostty' })
  on('agent.list', () => ({ value: [] }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('store.get', (_, e) => ({ value: kept.get(e.key) }))
  on('store.set', (_, e) => {
    kept.set(e.key, e.value)
    return { value: undefined }
  })

  return kept
}
const start = ($: Engine, surface: 'desktop' | 'terminal' = 'terminal') => $.session.start({ cwd: '/', surface, isInteractive: true })
const type = async ($: Engine, args: string, isFullscreen = true): Promise<string | undefined> => (await $.command.run({ command: 'clawd', args, origin: { kind: 'composer' }, presentation: { isFullscreen, columns: 120 } })).text
type Mounted = { findAll: (query: { type: 'Box' }) => Promise<readonly { props: Record<string, unknown> }[]>; find: (query: { type: 'Client' }) => Promise<{ props: Record<string, unknown> } | undefined> }
/** How far he is from the right end, and for how many minis there is room. */
const spot = async (ui: Mounted): Promise<unknown[]> => [
  (await ui.findAll({ type: 'Box' })).find(({ props }) => props.position === 'absolute')?.props.right,
  ((await ui.find({ type: 'Client' }))?.props.props as { room?: number } | undefined)?.room,
]

test('whatever nonsense is kept or typed, he stays at the right end', () => {
  expect(['left', 'center', 'right', undefined, null, 'LEFT', 3, {}].map(standFrom)).toEqual(['left', 'center', 'right', 'right', 'right', 'right', 'right', 'right'])
  expect(['left', ' Center ', 'RIGHT', '', 'on', 'left a bit'].map(standTyped)).toEqual(['left', 'center', 'right', undefined, undefined, undefined])
})

test('at every width he and his minis are within the message box and clear of its words, and left is never right of center', () => {
  for (const words of [0, 30])
    for (let columns = 24; columns < 300; columns++) {
      const at = (side: 'left' | 'center' | 'right'): Spot => spotOf(side, { columns, his: 24, mini: 9.5, room: 5, least: 0, words })
      const [left, center, right] = [at('left'), at('center'), at('right')]
      expect([columns, right]).toEqual([columns, { right: 0, room: 5 }])
      expect([columns, left.right >= center.right, center.right >= right.right, left.room]).toEqual([columns, true, true, 0])
      if (columns >= 24 + words) for (const one of [left, center]) expect([columns, one.right + 24 + one.room * 9.5 <= columns - words]).toEqual([columns, true])
    }
})

for (const [surface, columns, spots] of [
  ['terminal', 40, { right: [3, 1], center: [8, 0], left: [16, 0] }],
  ['terminal', 27, { right: [3, 0], center: [3, 0], left: [3, 0] }],
  ['desktop', 150, { right: [3, 5], center: [53, 3], left: [75, 0] }],
  ['desktop', 60, { right: [3, 0], center: [3, 0], left: [3, 0] }],
] as const)
  test(`kept from before, he is there from the first drawing (${surface}, ${columns} columns)`, async ($, on) => {
    const kept = engine(on)
    await start($, surface)
    for (const side of ['left', 'center', 'right'] as const) {
      kept.set('stand', side)
      await $.turn.start({ text: 'hi', turnId: side })
      const ui = await $.ui.mount(place(surface, columns))
      expect([side, await spot(ui)]).toEqual([side, [...spots[side]]])
      await ui.unmount()
    }
  })

test('in the app a larger or smaller him stays clear of the words as well', async ($, on) => {
  for (const size of [0.75, 1.5]) {
    const { right, room } = spotOf('left', { columns: 123, his: 18 * size, mini: 7.125 * size, room: 5, least: 3, words: 30 })
    expect([right + 18 * size <= 93, right + 18 * size > 92, room]).toEqual([true, true, 0])
  }
  engine(on, new Map([['stand', 'center']]))
  await start($, 'desktop')
  const ui = await $.ui.mount(place('desktop', 150))
  expect(await spot(ui)).toEqual([53, 3])
  await ui.unmount()
})

test('picked in his wardrobe or typed, he moves at once, and it is kept', async ($, on) => {
  const kept = engine(on)
  await start($)
  const him = await $.ui.mount(place('terminal', 40))
  expect(await spot(him)).toEqual([3, 1])
  const ui = await $.ui.mount(wardrobe)
  await ui.press({ key: 'side-settings' })
  await ui.press({ key: 'stand-left' })
  expect([await spot(him), kept.get('stand')]).toEqual([[16, 0], 'left'])
  expect(await type($, 'center')).toBe(STANDS.center)
  expect([await spot(him), kept.get('stand')]).toEqual([[8, 0], 'center'])
  expect(await type($, 'right')).toBe(STANDS.right)
  expect([await spot(him), kept.get('stand')]).toEqual([[3, 1], 'right'])
  await ui.unmount()
  await him.unmount()
  await type($, 'off')
  expect(await type($, 'left')).toBe(`${STANDS.left} ${SENT_AWAY}`)
})

test('in the classic layout he goes all the way, and where he doesn’t come it says so', async ($, on) => {
  engine(on, new Map([['classic', 'on']]))
  await start($)
  const ui = await $.ui.mount(band)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const at = async (): Promise<unknown[]> => [(await ui.findAll({ type: 'Box' })).find(({ props }) => props.width === 95)?.props.paddingRight, (await ui.find({ type: 'Client' }))?.props.width]
  expect(await at()).toEqual([0, columnsFor(5)])
  expect(await type($, 'left', false)).toBe(STANDS.left)
  expect(await at()).toEqual([95 - columnsFor(0), columnsFor(0)])
  expect(await type($, 'center', false)).toBe(STANDS.center)
  expect(await at()).toEqual([36, columnsFor(3)])
  await type($, 'off', false)
  expect(await type($, 'left', false)).toBe(`${STANDS.left} ${NO_PLACE}`)
  await ui.unmount()
})
