import { expect } from 'claude-code/testing'

import { test } from './patient'
import { finder, sorted } from './search'

// What somebody types to find something in his wardrobe.

const finds = (typed: string, ...texts: (string | undefined)[]): boolean | undefined => finder(typed)?.(...texts)

test('every word that is typed has to begin a word of it, in any order, and marks don’t matter', () => {
  for (const [typed, text] of [['hat', 'Top hat'], ['ha to', 'Top hat'], ['TOP', 'Top hat'], ['chefs hat', 'Chef’s hat'], ['chef s', 'Chef’s hat'], ['hivis', 'Hi-vis vest'], ['hi-vis', 'Hi-vis vest'], ['bees', 'Beehive'], ['hats', 'hat'], ['cafe', 'Café'], ['café', 'Cafe'], ['pirates 3', 'Pirates 3'], ['虎', '虎の衣装'], ['ガ', 'ガンダム']] as const)
    expect([typed, text, finds(typed, text)]).toEqual([typed, text, true])
  for (const [typed, text] of [['at', 'Top hat'], ['top cap', 'Top hat'], ['escape', 'Cap'], ['is', 'i'], ['xy', '']] as const) expect([typed, text, finds(typed, text)]).toEqual([typed, text, false])
  // All that is said about something counts, and what isn't said doesn't.
  expect([finds('pirate basic', 'Pirates 1', undefined, 'Basic'), finds('pirate extra', 'Pirates 1', undefined, 'Basic')]).toEqual([true, false])
})

test('nothing to look for is nothing, and whatever is typed does no harm', () => {
  for (const typed of ['', '   ', '?!', '’', '\n', '.*', 'a', ' H ', '7']) expect(finder(typed)).toBeUndefined()
  expect([finds('(top', 'Top hat'), finds('top\\', 'Top hat'), finds('constructor', 'Top hat'), finds('t'.repeat(5000), 'Top hat')]).toEqual([true, true, false, false])
  expect(sorted(['a team of hats', 'Hat', 'no', 'Hats'], one => one.startsWith('Hat'))).toEqual(['Hat', 'Hats', 'a team of hats', 'no'])
})
