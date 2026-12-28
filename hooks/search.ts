/** Longer than anything there is to find. */
const LONGEST = 60
const wordsOf = (text: string): string[] => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word !== '')

/** Whether something is what was looked for, by all that is said about it. */
export type Finds = (...texts: readonly (string | undefined)[]) => boolean
/**
 * What somebody typed to find something, or nothing if there is no word in it yet: a single letter is how half of everything begins. Every word of it has to be how a word begins in what
 * is looked through, in any order. Marks don't matter, so `chefs` finds “Chef’s hat”, and `hivis` a “Hi-vis vest”, and neither does an s
 * at the end, so `bees` finds the “Beehive”.
 */
export const finder = (typed: string): Finds | undefined => {
  const wanted = wordsOf(typed.slice(0, LONGEST))
  if (/^[a-z\d]?$/.test(wanted.join(''))) return undefined

  return (...texts) => {
    const words = texts.flatMap(text => (text === undefined ? [] : [wordsOf(text)]))
    const runs = words.flatMap(all => all.map((_, i) => all.slice(i).join('')))

    return wanted.every(word => runs.some(run => run.startsWith(word) || (word.length > 3 && word.endsWith('s') && run.startsWith(word.slice(0, -1)))))
  }
}
/** What was found, with those first that are called that. The others only have something to do with it. */
export const sorted = <T,>(all: readonly T[], isCalledThat: (one: T) => boolean): T[] => [...all.filter(isCalledThat), ...all.filter(one => !isCalledThat(one))]
