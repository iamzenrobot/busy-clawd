import { expect } from 'claude-code/testing'

import { filmOf, MOST, stillOf } from './film'
import type { Reel, View } from './film'
import { actFrom, ownId } from './format'
import type { Act } from './format'
import { test } from './patient'
import { CLAY } from './pixels'
import type { Part } from './pixels'
import { teach } from './puppet'
import { SHELVES } from './reels'
import type { Shelf } from './reels'

// The pictures of the Animations tab: that they play all of it, and just as he is drawn, that nothing of it is cut off, and that they stay small.

/** What there is to be seen in a picture, read back from its text: a color for each half of his pixels, at every stop on the way. */
type Seen = readonly string[]
const seenIn = (source: string): { lasts: number; stops: readonly { at: number; seen: Seen }[]; stands?: Seen } => {
  const [across = 0, down = 0] = (/viewBox="0 0 (\d+) (\d+)"/.exec(source) ?? []).slice(1).map(Number)
  const style = /<style>(.*)<\/style>/.exec(source)?.[1] ?? ''
  const [under = '', strip = ''] = source.replace(`<style>${style}</style>`, '').split('<g>')
  type Piece = readonly [x: number, y: number, w: number, h: number, color: string]
  const piecesOf = (paths: string): Piece[] =>
    [...paths.matchAll(/<path fill="([^"]+)" d="M0 0([^"]+)"\/>/g)].flatMap(([, color = '', d = '']) => {
      let [x, y] = [0, 0]
      return [...d.matchAll(/m(-?\d+) ?(-?\d+)h(\d+)v(\d+)h-\3/g)].map(([, dx, dy, long, high]) => {
        const piece = [(x += Number(dx)), y + Number(dy), Number(long), Number(high), color] as const
        y = piece[1] + piece[3]
        return piece
      })
    })
  const [low, high] = [piecesOf(under), piecesOf(strip)]
  const known = new Map<number, Seen>()
  const from = (top: number): Seen => {
    const before = known.get(top)
    if (before !== undefined) return before
    const dots = Array<string>(across * down).fill('')
    for (const [pieces, off] of [[low, 0], [high, top]] as const) {
      for (const [x, y, w, h, color] of pieces) for (let j = Math.max(0, y - off); j < Math.min(down, y - off + h); j++) dots.fill(color, j * across + x, j * across + Math.min(across, x + w))
    }
    known.set(top, dots)
    return dots
  }
  const [frames = '', rule = ''] = style.split(/(?=g\{animation)/)
  const still = /reduce\)\{g\{animation:none;transform:translateY\((-?\d+)px\)\}\}$/.exec(rule)

  return {
    lasts: Number(/animation:a ([\d.]+)s step-end infinite/.exec(rule)?.[1]),
    stops: [...frames.matchAll(/([\d.]+)%\{transform:translateY\((-?\d+)px\)\}/g)].map(([, at, top]) => ({ at: Number(at) / 100, seen: from(-Number(top)) })),
    ...(still !== null && { stands: from(-Number(still[1])) }),
  }
}
/** The same of what he draws. */
const drawnAs = (parts: readonly Part[], [left, top, wide, high]: View): Seen => {
  const dots = Array<string>(wide * high * 4).fill('')
  for (const [x, y, w, h, color] of parts) {
    for (let j = Math.max(0, (y - top) * 2); j < Math.min(high, y - top + h) * 2; j++) dots.fill(color, j * wide * 2 + Math.max(0, (x - left) * 2), j * wide * 2 + Math.min(wide, x - left + w) * 2)
  }
  return dots
}
const differs = (one: Seen, other: Seen): number => one.reduce((sum, color, i) => sum + (color === other[i] ? 0 : 1), 0)
const isSeen = (seen: Seen): boolean => seen.filter(color => color === CLAY).length > 100
/** Every animation there is, with its film. */
const all = (shelf: Shelf) => shelf.kind.turns.map((turn, which) => ({ name: `${shelf.kind.id} ${turn.id}`, which, reel: shelf.reel(which), film: filmOf(t => shelf.draw(which, t), shelf.reel(which), shelf.view) }))
/** The app takes this and no more. */
const TAKES = 131_072

for (const shelf of SHELVES) {
  const { kind, draw, view } = shelf
  test(`${kind.id}: each of them plays from beginning to end just as he does it, with nothing cut off, and stays small`, async () => {
    for (const { name, which, reel, film } of all(shelf)) {
      const { moments, rests, pace = 10 } = reel
      const { lasts, stops } = seenIn(film.plays)
      const long = moments.length + rests
      expect([name, moments.length > 5, Math.abs(lasts - long / pace) < 0.001, lasts > 2 && lasts < 13]).toEqual([name, true, true, true])
      const wrong = moments.filter((moment, i) => {
        const parts = draw(which, moment)
        const isCut = parts.some(([x, y, w, h]) => x < view[0] || y < view[1] || x + w > view[0] + view[2] || y + h > view[1] + view[3])
        const now = stops.filter(({ at }) => at <= (i + 0.5) / long).at(-1)?.seen ?? []
        return isCut || differs(now, drawnAs(parts, view)) > 0
      })
      expect([name, wrong]).toEqual([name, []])
      // Only shapes and the one rule that moves them, and enough of him to know him by.
      expect([name, film.plays.replace(/<style>[^<>]*<\/style>/, '').replace(/<path fill="#[0-9a-f]{6}" d="M0 0(m-?\d+[ -]\d+h\d+v\d+h-\d+)+"\/>/g, '')]).toEqual([
        name,
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${view[2] * 2} ${view[3] * 2}" shape-rendering="crispEdges"><g></g></svg>`,
      ])
      expect([name, stops.filter(({ seen }) => isSeen(seen)).length >= stops.length / 2, stops.length > 1]).toEqual([name, true, true])
      expect([name, film.plays.length <= MOST, film.always.length < film.plays.length]).toEqual([name, true, true])
    }
  })

  test(`${kind.id}: each goes round without a jump, and less motion has it stand still at a moment that says what it is`, async () => {
    for (const { name, which, reel, film } of all(shelf)) {
      const { stops, stands } = seenIn(film.plays)
      const [first, last] = [stops[0]?.seen ?? [], stops.at(-1)?.seen ?? []]
      if (kind.id === 'arrive') {
        // Nobody is there before he comes, and then he just stands there.
        expect([name, isSeen(first), isSeen(last)]).toEqual([name, false, true])
      } else {
        // From its end to its beginning is no further than from any picture to the next.
        const steps = stops.slice(1).map(({ seen }, i) => differs(seen, stops[i]?.seen ?? []))
        expect([name, differs(last, first) <= Math.max(...steps)]).toEqual([name, true])
      }
      const still = drawnAs(draw(which, reel.still), view)
      expect([name, differs(stands ?? [], still), isSeen(still)]).toEqual([name, 0, true])
      expect([name, seenIn(film.always).stands, film.always.includes('@media')]).toEqual([name, undefined, false])
    }
  })
}

test('what is most common comes first, and a swarm and what is only being tried out come last', () => {
  expect(SHELVES.map(({ kind }) => kind.id)).toEqual(['computer', 'silly', 'done', 'idle', 'arrive', 'message', 'letter', 'mouse', 'spent', 'swarm', 'trial'])
})

test('on a folded row there is one of the kind itself, at a moment at which there is something of it to see', () => {
  for (const { kind, draw, reel, row } of SHELVES) {
    const which = kind.turns.findIndex(({ id }) => id === row.id)
    expect([kind.id, which >= 0]).toEqual([kind.id, true])
    const parts = draw(which, row.at ?? reel(which).still)
    const [x, y, w, h] = row.view
    expect([kind.id, isSeen(drawnAs(parts, row.view)), parts.every(([a, b, c, d]) => a >= x && b >= y && a + c <= x + w && b + d <= y + h)]).toEqual([kind.id, true, true])
    expect(stillOf(parts, row.view)).not.toContain('<style>')
  }
})

// ---- People's own ----

const WAITS = SHELVES.find(({ kind }) => kind.id === 'idle') as Shelf
const CHEERS = SHELVES.find(({ kind }) => kind.id === 'done') as Shelf
const made = (all: object): Act => {
  const found = actFrom(JSON.stringify(all))
  if ('wrong' in found) throw new Error(found.wrong)
  return found.is
}
test('one that somebody made plays as well, as far as anything of it may go, and the finest there can be still fits', () => {
  const row = (n: number, wide: number): string => Array.from({ length: wide }, (_, i) => 'rgbo.'[(i * 7 + n * 3 + ((i * n) % 4)) % 5]).join('')
  const fine = { picture: Array.from({ length: 9 }, (_, i) => row(i, 10)), comes: 'above' }
  const far = made({ name: 'Far', when: 'waiting', things: { kite: { picture: ['rr', 'rr'] } }, steps: [{ takes: 8, walk: -12, arms: [9, 9], move: { kite: [-24, 0] } }, { takes: 20, walk: 12, jump: 12, move: { kite: [48, 40, 20] } }] })
  const steps = Array.from({ length: 50 }, (_, i) => ({ takes: 2, walk: i % 2 === 0 ? 12 : -12, move: { one: [i % 2 === 0 ? -24 : 40, (i * 3) % 30], two: [i % 2 === 0 ? 40 : -20, (i * 5) % 30] } }))
  const finest = made({ name: 'Finest', when: 'waiting', things: { one: fine, two: { ...fine, picture: fine.picture.slice(0, 5) } }, steps })
  const cheer = made({ name: 'Cheer', when: 'finished', things: { flag: { picture: ['rrr', 'rrr'] } }, steps: [{ takes: 8, jump: 12, move: { flag: [40, 20] } }] })
  teach({ [ownId('far')]: far, [ownId('finest')]: finest, [ownId('cheer')]: cheer })
  try {
    for (const [shelf, id] of [[WAITS, 'far'], [WAITS, 'finest'], [CHEERS, 'cheer']] as const) {
      const which = shelf.kind.turns.findIndex(turn => turn.id === ownId(id))
      const reel = shelf.reel(which)
      const { plays } = filmOf(t => shelf.draw(which, t), reel, shelf.view)
      const [x, y, w, h] = shelf.view
      const isWhole = reel.moments.every(t => shelf.draw(which, t).every(([a, b, c, d]) => a >= x && b >= y && a + c <= x + w && b + d <= y + h))
      const { lasts, stops } = seenIn(plays)
      expect([id, isWhole, plays.length <= MOST, Math.abs(lasts - (reel.moments.length + reel.rests) / (reel.pace ?? 10)) < 0.2, stops.length > 5]).toEqual([id, true, true, true, true])
    }
  } finally {
    teach({})
  }
})

test('one that would be too long has fewer pictures, and takes just as long', () => {
  const noise = (t: number): Part[] => Array.from({ length: 1500 }, (_, i) => [(i * 13 + t * 7) % 76, ((i * i * i + t * 11) % 96) / 2, 1, 0.5, ['#111111', '#222222', '#333333'][(i + t) % 3] ?? ''] as const)
  const reel: Reel = { moments: Array.from({ length: 96 }, (_, i) => i), rests: 8, still: 3 }
  const { plays } = filmOf(noise, reel, [0, 0, 76, 48])
  const { lasts, stops, stands } = seenIn(plays)
  expect([plays.length <= MOST, stops.length < 96, stops.length > 5, lasts]).toEqual([true, true, true, 10.4])
  expect(differs(stands ?? [], drawnAs(noise(3), [0, 0, 76, 48]))).toBe(0)
  // What the app takes is well above that, also with the word that has it dimmed.
  expect(MOST + 100 < TAKES).toBe(true)
})

test('something that never moves is a film as well, and whatever is under the rest is only there once', () => {
  const [wall, dot] = [[0, 0, 40, 40, '#445566'] as const, (t: number) => [t, 10, 2, 2, '#ffffff'] as const]
  const reel: Reel = { moments: [0, 1, 2, 3], rests: 1, still: 0 }
  expect(seenIn(filmOf(() => [wall], reel, [0, 0, 40, 40]).plays).stops.length).toBe(1)
  const { plays } = filmOf(t => [wall, dot(t)], reel, [0, 0, 40, 40])
  expect(plays.split('h80v').length - 1).toBe(1)
  expect(seenIn(plays).stops.map(({ seen }, i) => differs(seen, drawnAs([wall, dot(i)], [0, 0, 40, 40])))).toEqual([0, 0, 0, 0])
})
