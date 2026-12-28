import { expect } from 'claude-code/testing'

import type { Doing } from '../types'
import { actForTool } from './acts'
import { cells } from './cells'
import { actOf, AT_FIRST, doingOf, hear as takeIn } from './mind'
import type { Given, Mind } from './mind'
import { begin, betweenOf, dropOf, FRAMES_PER_TICK, hear, idleOf, move, seatOf, stillOf, stillTimeOf, tick, timeOf } from './motion'
import type { Live } from './motion'
import { isLetter, opens } from './mail'
import { MOUSE, mouseRest, movedTo, seatFor } from './mouse'
import type { News } from './news'
import { test } from './patient'
import { CLAY, HAND, INK, paint } from './pixels'
import { deliver } from './post'
import { tickOnly } from './repertoire'
import { computerAt, COMPUTERS, frame, HEIGHT, WIDTH } from './scenes'
import type { Part } from './scenes'

// Claude uses the mouse and the keyboard: a small desktop, a mouse in his hand, or the pointer itself.

const at = (now: Partial<Doing> = {}): Doing => ({ act: 'mouse', task: 'mouse', computer: 2, helpers: [], born: 0, mouse: 0, ...now })
const [DESKTOP, IN_HAND, POINTER] = [0, 1, 2] as const
const WAYS = [DESKTOP, IN_HAND, POINTER] as const
const drawn = (live: Live, isStill = false): Part[] =>
  frame(live.scene, isStill ? stillTimeOf(live) : timeOf(live), live.computer, isStill && live.shown !== undefined ? { ...live.shown, t: 18 } : live.shown, { helpers: live.helpers, room: 0 }, dropOf(live), isStill ? undefined : idleOf(live), false, isStill ? stillOf(live) : betweenOf(live))
const play = (live: Live, frames: number, see?: (parts: Part[], i: number) => void, isStill = false): Part[] => {
  for (let i = 1; i <= frames; i++) {
    if (i % FRAMES_PER_TICK === 0) tick(live, false)
    deliver(live, 0, isStill)
    move(live, 0, isStill)
    if (see !== undefined) see(drawn(live, isStill), i)
  }
  return drawn(live, isStill)
}
const still = (way: number, computer: number, t: number): Part[] => frame('mouse', t, computer, { act: 'mouse', t, way }, undefined, 0, undefined, false, { beat: 0, mouse: seatFor(way) })

test('the tools for it are told by their names, and those of a browser stay the web', () => {
  const all: [string, Doing['act'] | undefined][] = [
    ['mcp__computer-use__left_click', 'mouse'], ['mcp__computer-use__screenshot', 'mouse'], ['mcp__computer-use__type', 'mouse'], ['mcp__computer-use__computer_batch', 'mouse'], ['mcp__computer-use__request_access', 'mouse'],
    ['mcp__remote-devices__computer_left_click', 'mouse'], ['request_computer', 'mouse'], ['computer', 'mouse'],
    ['mcp__Claude_Browser__computer', 'web'], ['mcp__claude-in-chrome__computer', 'web'], ['mcp__chrome-devtools__click', 'web'], ['mcp__remote-devices__Claude_Browser__computer', 'web'],
    ['mcp__inventory__list_computers', 'read'], ['mcp__shop__add_computer', 'command'],
  ]
  expect(all.map(([tool]) => [tool, actForTool(tool)])).toEqual(all)
})

const GIVEN: Given = { chosen: {}, random: Math.random }
const from = (mind: Mind, given: Given, ...all: News[]): Mind => all.reduce((now, news) => takeIn(now, news, given), mind)
const asked: News = { is: 'asked', by: 'person', over: [], isOngoing: false, isMeanwhile: false }
const CLICKS: News[] = [{ is: 'asks' }, { is: 'writes', act: 'mouse', id: 'a' }, { is: 'asks' }, { is: 'thinks' }, { is: 'writes', act: 'mouse', id: 'b' }]

test('it is one of them for a whole answer, and another for the next', () => {
  let mind = AT_FIRST
  const ways: number[] = []
  for (let i = 0; i < 40; i++) {
    mind = from(mind, GIVEN, asked, { is: 'begins', at: i * 1e6 })
    const seen = new Set<number | undefined>()
    for (const news of [...CLICKS, { is: 'tool', id: 'x', act: 'command' } as const, ...CLICKS]) {
      mind = takeIn(mind, news, GIVEN)
      if (actOf(mind) === 'mouse') seen.add(doingOf(mind).mouse)
    }
    expect(seen.size).toBe(1)
    ways.push(doingOf(mind).mouse ?? -1)
    mind = from(mind, GIVEN, { is: 'ends', how: 'answer' }, { is: 'endedAt', at: i * 1e6 + 1000 })
  }
  expect(ways.every((way, i) => way !== ways[i - 1])).toBe(true)
  expect(new Set(ways).size).toBe(3)
  // Loaded afresh and in another conversation he still knows which it was.
  expect([doingOf(from(AT_FIRST, GIVEN, { is: 'reloaded', last: doingOf(mind) })).mouse, doingOf(from(mind, GIVEN, { is: 'startsOver' })).mouse]).toEqual([ways.at(-1), ways.at(-1)])
  // Without any of it there is nothing to tell.
  expect('mouse' in doingOf(from(AT_FIRST, GIVEN, asked, { is: 'begins', at: 1 }, { is: 'writes', act: 'command' }))).toBe(false)
})

test('only what is ticked, and in a terminal only what can be made out there', () => {
  const uses = (given: Given): number | undefined => doingOf(from(AT_FIRST, given, asked, { is: 'begins', at: 1 }, ...CLICKS)).mouse
  for (const way of WAYS) {
    const chosen = tickOnly(MOUSE, MOUSE.turns[way] ?? { id: '', name: '' }, {})
    for (let i = 0; i < 10; i++) expect([way, uses({ ...GIVEN, chosen }), uses({ ...GIVEN, chosen, isInTerminal: true })]).toEqual([way, way, DESKTOP])
  }
})

/** The pieces of his hands. */
const hands = (parts: readonly Part[]): Part[] => parts.filter(([, , w, , color]) => color === HAND && w === 4)
const touches = ([x, y, w, h]: Part, [a, b, c, d]: Part, by = 0): boolean => x <= a + c + by && a <= x + w + by && y <= b + d + by && b <= y + h + by

test('at each of his computers it all stays in his space, and his hand is on his arm and on what it holds', () => {
  for (const way of WAYS) {
    const { round = 0 } = MOUSE.turns[way] ?? {}
    for (let computer = 0; computer < COMPUTERS; computer++) {
      for (let t = 0; t < round; t += 0.5) {
        const parts = still(way, computer, t)
        expect([way, computer, t, parts.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= WIDTH && y + h <= HEIGHT)]).toEqual([way, computer, t, true])
        // He is the box he always is, and no less high than he sits there otherwise by more than he gives as he types.
        const body = parts.find(([, , w, , color]) => color === CLAY && w === 24)
        expect([way, computer, t, body !== undefined]).toEqual([way, computer, t, true])
        if (way === DESKTOP) continue
        const arms = parts.filter(([, , w, h, color]) => color === CLAY && w === 5 && h === 4)
        // Behind the laptop his arms are out of sight, and riding on the mouse his hands are free.
        const holding = hands(parts)
        if (way === POINTER) expect([computer, t, holding.some(hand => arms.some(arm => touches(hand, arm)))]).toEqual([computer, t, true])
        else if (computer === 0 || computer === 2 || computer === 3) expect([computer, t, holding.every(hand => arms.some(arm => touches(hand, arm, 1)) || computer === 3)]).toEqual([computer, t, true])
      }
    }
  }
})

test('the pointer in his hand is the one everyone knows: its tip at the top left, and he has it by its lower corner', () => {
  for (let computer = 0; computer < COMPUTERS; computer++) {
    const parts = still(POINTER, computer, 0)
    const { glass } = computerAt(computer).place
    // Black inside, row by row: straight down on its left, and wider and wider.
    const rows = parts.filter(([x, , w, h, color]) => color === INK && h === 1 && x > 12 + glass[0] && w <= 9)
    const [first, ...rest] = rows.slice(0, 9)
    expect([computer, rest.every(([x, , w], i) => x === first?.[0] && w === i + 2)]).toEqual([computer, true])
    const lowest = Math.max(...rows.map(([, y]) => y))
    const holds = hands(parts).find(([x]) => x > 12 + glass[0] - 4)
    expect([computer, holds !== undefined && holds[1] > (first?.[1] ?? 0) + 6 && holds[1] < lowest]).toEqual([computer, true])
    // And he is right beside the screen, no further than his arm.
    expect(movedTo(POINTER, computer, glass) > 0).toBe(true)
  }
})

test('he stops where nothing is left half done, and goes on from there', () => {
  for (const way of WAYS) {
    const { round = 0, calm = [] } = MOUSE.turns[way] ?? {}
    for (let t = 0; t < round * 2; t++) {
      const rest = mouseRest(t, way)
      expect([way, t, rest >= t, calm.includes(rest % round), mouseRest(rest, way)]).toEqual([way, t, true, true, rest])
    }
    // It goes round without a jump: at the end of one it is all as at the beginning of the one after the next.
    expect(JSON.stringify(still(way, 2, round * 2)) === JSON.stringify(still(way, 2, 0)) || way === POINTER).toBe(true)
  }
})

test('he gets his mouse out of sight, keeps it while he thinks in between, and puts it away the same way', () => {
  for (const way of [IN_HAND, POINTER]) {
    for (let computer = 0; computer < COMPUTERS; computer++) {
      const live = begin(at({ act: 'command', task: 'command', computer, mouse: way }))
      play(live, 60)
      hear(live, at({ computer, mouse: way }))
      let ducks = 0
      const follow = (): void => {
        const was = live.mouse
        play(live, 1)
        if (was !== live.mouse) {
          ducks += 1
          expect([way, computer, dropOf(live)]).toEqual([way, computer, HEIGHT])
        }
        if (live.swap === undefined && live.scene === 'mouse') expect(live.mouse).toBe(way)
      }
      const go = (frames: number): void => {
        for (let i = 0; i < frames; i++) {
          if (i % FRAMES_PER_TICK === 0) tick(live, false)
          follow()
        }
      }
      go(90)
      expect([live.scene, live.mouse, ducks]).toEqual(['mouse', way, 1])
      hear(live, at({ act: 'think', computer, mouse: way }))
      go(60)
      expect([live.scene, live.mouse, ducks]).toEqual(['think', way, 1])
      hear(live, at({ computer, mouse: way }))
      go(60)
      hear(live, at({ act: 'read', task: 'read', computer, mouse: way }))
      go(90)
      expect([live.scene, live.mouse, ducks]).toEqual(['read', undefined, 2])
    }
  }
  // The small desktop is only one more screen, and comes down over the last as they all do.
  const live = begin(at({ act: 'command', task: 'command' }))
  play(live, 60)
  hear(live, at())
  play(live, 60, () => expect(live.swap).toBe(undefined))
  expect([live.scene, live.shown?.act, live.shown?.way]).toEqual(['mouse', 'mouse', DESKTOP])
  // In the next answer it is another way, and so is what is on his screen.
  hear(live, at({ mouse: POINTER }))
  play(live, 90)
  expect([live.shown?.way, live.mouse]).toEqual([POINTER, POINTER])
})

/** What becomes of a message: whether it was there, was put away before its end or dropped on its way, how long it was read, and for how many frames he then sat there without the mouse. */
type Fate = { isSeen: boolean; isCut: boolean; read: number; grins: boolean; lands: boolean; lacks: number }
/** Plays so many frames, with whatever he is told by the frame, and follows the message. */
const follow = (live: Live, frames: number, news: Readonly<Record<number, Partial<Doing>>>, room = 0): Fate => {
  const fate: Fate = { isSeen: false, isCut: false, read: 0, grins: false, lands: false, lacks: 0 }
  for (let i = 1; i <= frames; i++) {
    if (news[i] !== undefined) hear(live, { ...live.doing, ...news[i] })
    if (i % FRAMES_PER_TICK === 0) tick(live, false, room)
    deliver(live, room, false)
    move(live, room, false)
    const { show, planes, helpers, scene, mouse, doing } = live
    fate.isSeen ||= show !== undefined
    fate.isCut ||= show?.away !== undefined || planes.some(({ fallen }) => fallen !== undefined)
    fate.read = Math.max(fate.read, show?.read ?? 0)
    // It is open, and the other one is about to go.
    fate.grins ||= show !== undefined && isLetter(show) && show.age > opens(show) + 5
    fate.lands ||= helpers.some(({ reads }) => reads !== undefined && reads.how !== 'nod')
    if (fate.isSeen && show === undefined && planes.length === 0 && scene === 'mouse' && mouse !== seatFor(doing.mouse)) fate.lacks += 1
    // He is only ever at it at his keyboard.
    if (show !== undefined) expect(mouse).toBe(undefined)
  }
  return fate
}

test('for a letter he puts down the mouse or the pointer, reads it for as long as Claude thinks, and has them back', () => {
  for (const way of WAYS) {
    for (let computer = 0; computer < COMPUTERS; computer++) {
      for (const letter of ['jelly', 'walk']) {
        for (const [thinks, after] of [[90, 1], [90, 25], [240, 14], [900, 7]] as const) {
          const live = begin(at({ computer, mouse: way }))
          live.post.last.letter = letter === 'jelly' ? 'walk' : 'jelly'
          play(live, 60)
          // It comes as Claude begins to think, or a little later, and in the end there is the next click.
          const { isSeen, isCut, read, grins, lacks } = follow(live, after + thinks + 240, { 1: { act: 'think' }, [after + 1]: { mail: [{ id: 1, way: 'in' }] }, [after + thinks]: { act: 'mouse' } })
          const what = [way, computer, letter, thinks]
          expect([...what, isSeen, isCut, grins, live.scene, live.mouse]).toEqual([...what, true, false, true, 'mouse', seatFor(way)])
          // But for getting it out, unfolding it and, with the mouse in his hand, ducking first.
          expect([...what, read >= Math.max(10, thinks / FRAMES_PER_TICK - 30), lacks <= 30]).toEqual([...what, true, true])
        }
      }
    }
  }
})

test('nor is anything else lost that he sends: a letter, a plane or a call', () => {
  for (const way of WAYS) {
    for (let computer = 0; computer < COMPUTERS; computer++) {
      for (const [message, to] of [['plane', 0], ['call', 0], ['letter', undefined]] as const) {
        const isLetter = to === undefined
        const live = begin(at({ computer, mouse: way, ...(!isLetter && { helpers: [0], born: 1 }) }))
        live.post.last.message = message === 'plane' ? 'call' : 'plane'
        play(live, 60)
        // Claude writes it, thinks for a moment, and goes on clicking.
        const { isSeen, isCut, grins, lands } = follow(live, 400, { 1: { act: 'reply', task: 'reply' }, 20: { act: 'think', mail: [{ id: 1, way: 'out', ...(!isLetter && { to }) }] }, [isLetter ? 90 : 34]: { act: 'mouse', task: 'mouse' } }, 1)
        const what = [way, computer, message]
        expect([...what, isSeen, isCut, isLetter ? grins : lands, live.scene, live.mouse]).toEqual([...what, true, false, true, 'mouse', seatFor(way)])
      }
    }
  }
})

test('newly at his desk he has his keyboard, whatever he did before', () => {
  const live = begin(at({ act: 'idle', mouse: IN_HAND }))
  play(live, 30)
  hear(live, at({ act: 'think', mouse: IN_HAND }))
  play(live, 60)
  expect([live.scene, live.mouse, live.shown?.act, live.shown?.way]).toEqual(['think', undefined, 'mouse', IN_HAND])
  hear(live, at({ mouse: IN_HAND }))
  play(live, 90)
  expect(live.mouse).toBe(IN_HAND)
})

test('with less motion he sits there with it, and nothing moves', () => {
  for (const way of WAYS) {
    const live = begin(at({ act: 'command', task: 'command', mouse: way }))
    play(live, 30, undefined, true)
    hear(live, at({ mouse: way }))
    const last = JSON.stringify(play(live, 90, undefined, true))
    expect([live.scene, live.mouse]).toEqual(['mouse', seatFor(way)])
    play(live, 90, parts => expect(JSON.stringify(parts) === last).toBe(true), true)
    expect(seatOf(live.scene, live.computer)).toBe(2)
  }
})

test('in a terminal there is a desktop with a dark pointer on it, in either style', () => {
  for (const style of ['blocks', 'quarters'] as const) {
    for (let computer = 0; computer < COMPUTERS; computer++) {
      for (const t of [0, 20, 40]) {
        Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
        const parts = still(DESKTOP, computer, t)
        Object.assign(paint, { isCoarse: false, isCoarsest: false })
        const text = JSON.stringify(cells(parts, 0, style))
        expect([style, computer, t, text.includes('#3f70b8'), text.includes('#f2bd4b'), text.includes(INK), text.includes('#f4f1ea')]).toEqual([style, computer, t, true, true, true, t > 0])
      }
    }
  }
})
