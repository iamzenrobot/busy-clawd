import type { Elements, EngineInterface, RenderSurface } from 'claude-code'

import { isOwn } from './format'
import { plain } from './json'
import { packNameOf } from './own'
import type { KindOfFile, Own } from './own'

/**
 * What the window says about what people made themselves: where the files go, with a button that makes that folder and copies its path, and
 * which of them can't be used, and why. The costumes and animations themselves are among all the others there.
 */
export { isOwn } from './format'

/** Names from a file are only ever shown as text, and marked with the pack they are from wherever they are among others. */
export const asYours = (id: string, name: string): string => (isOwn(id) ? `${name} (${packNameOf(id)})` : name)
/** What somebody has on whose file isn't there any more. It is as if there was nothing in that slot, so it had better be said. */
export const gone = (id: string): string => `${plain(id.slice(id.indexOf(':') + 1))}, whose file is gone`
/** What is one's own hangs in front, where it is found. */
export const yoursFirst = <T,>(all: readonly (readonly [id: string, T])[]): readonly (readonly [id: string, T])[] => [...all.filter(([id]) => isOwn(id)), ...all.filter(([id]) => !isOwn(id))]

type Stall = { says: string; path: string; broken: readonly string[]; press: () => Promise<void> }
/** Sentences of what is wrong that there is room for. */
const MOST_SHOWN = 4

/** What there is in a new folder, so that it isn't an empty one, and says what it is for. Nothing but `.json` is ever read. */
const HOW: Readonly<Record<KindOfFile, string>> = {
  costumes: `Put costumes for busy-clawd in this folder. Each is one file that ends in .json, and he has it within a few seconds.

The easiest way is to ask Claude Code: "make busy-clawd a costume of a beekeeper". To give one to a friend, send the file.
A folder in here is a pack, and goes by the folder's name in the wardrobe. A friend's pack goes in here just as it is.
By hand: a letter for each of his pixels, a dot for none. Save this as party.json, and it is under Hats:

{
  "name": "Paper hat",
  "hat": {
    "picture": [
      "......bb......",
      ".....bbbb.....",
      "....bbbbbb....",
      "...bbbwwbbb...",
      "..bbbbwwbbbb..",
      ".uuuuuuuuuuuu.",
      "uuuuuuuuuuuuuu"
    ]
  }
}
`,
  animations: `Put animations for busy-clawd in this folder. Each is one file that ends in .json, and he has it within a few seconds.

The easiest way is to ask Claude Code: "make busy-clawd an animation in which he flies a kite". To give one to a friend, send the file.
By hand: each step says how he is at its end, and "takes" how long he has for it, in tenths of a second. Save this as nod.json:

{
  "name": "Nods twice",
  "when": "waiting",
  "steps": [
    { "repeat": 2, "steps": [{ "takes": 3, "dip": 2, "eyes": [0, 1] }, { "takes": 3, "dip": 0, "eyes": [0, 0] }] }
  ]
}
`,
}
/** Makes the folder, if it isn't there, and copies where it is. A pack is there already, and nothing is put in it. */
async function copyPath($: EngineInterface, kind: KindOfFile, path: string, surface: RenderSurface, isPack: boolean): Promise<void> {
  const how = `${path}/how to.txt`
  const isThere = isPack || (await $.fs.exists(how).catch(() => true))
  if (!isThere) await $.fs.write(how, HOW[kind]).catch(() => undefined)
  const { isCopied } = await $.ui.copy({ text: path, surface }).catch(() => ({ isCopied: false }))
  $.ui.toast(isCopied ? 'The path of your folder is copied' : `Your folder is ${path}`)
}
/** What there is to say on this page, or nothing on one that has nothing to do with it. `shown` is the pack that is showing there, or `null` for what he comes with. */
export function stallFor($: EngineInterface, { folder, packs, costumes, teams, acts, broken }: Own, page: KindOfFile | 'teams' | undefined, shown: string | null, surface: RenderSurface): Stall | undefined {
  // Beside the teams there is nothing to say to whoever has none of their own.
  if (page === undefined || folder === '' || (page === 'teams' && Object.keys(teams).length === 0 && !broken.some(one => one.kind === 'costumes'))) return undefined
  const kind = page === 'teams' ? 'costumes' : page
  const pack = kind === 'costumes' ? packs.find(({ id }) => id === shown && id !== '') : undefined
  const path = [folder, kind, ...(pack === undefined ? [] : [pack.name])].join(folder.includes('\\') ? '\\' : '/')
  const its = broken.filter(one => one.kind === kind).map(({ file, says, isThere }) => (isThere === true ? `${file}: ${says}` : `${file} is left out: ${says}`))
  const isAny = Object.keys(kind === 'costumes' ? { ...costumes, ...teams } : acts).length > 0

  return {
    says: pack !== undefined ? 'This pack is in' : kind === 'costumes' && shown === null && packs.length > 0 ? 'Your packs are in' : isAny || its.length > 0 ? 'Yours are in' : `Make your own: ask Claude for ${kind === 'costumes' ? 'a costume' : 'an animation'} for busy-clawd, or put a file in`,
    path,
    broken: its.length > MOST_SHOWN ? [...its.slice(0, MOST_SHOWN - 1), `and ${its.length - MOST_SHOWN + 1} more`] : its,
    press: () => copyPath($, kind, path, surface, pack !== undefined),
  }
}

const COPIES = 'Copy path'
/** The same as a list, and beside pictures. */
export const listStall = ({ Box, Button, Text }: Pick<Elements['terminal'], 'Box' | 'Button' | 'Text'>, stall: Stall | undefined) =>
  stall !== undefined && (
    <Box flexDirection="column" marginTop={1}>
      {stall.broken.map(says => (
        <Text color="warning">{says}</Text>
      ))}
      <Text dimColor>{`${stall.says} ${stall.path}`}</Text>
      <Button key="own-path" plain dimColor label={COPIES} onPress={stall.press} />
    </Box>
  )
export const drawStall = ({ Box, Button, Text }: Pick<Elements['desktop'], 'Box' | 'Button' | 'Text'>, stall: Stall | undefined) =>
  stall !== undefined && (
    <Box flexDirection="column" alignItems="center" rowGap={0.3} marginBottom={1}>
      {stall.broken.map(says => (
        <Text size="footnote" color="warning">
          {says}
        </Text>
      ))}
      <Box flexWrap="wrap" justifyContent="center" columnGap={1}>
        <Text size="caption" dimColor>
          {`${stall.says} ${stall.path}`}
        </Text>
        <Button key="own-path" plain label={`${COPIES} of your folder`} onPress={stall.press}>
          <Text size="caption" color="claude">
            {COPIES}
          </Text>
        </Button>
      </Box>
    </Box>
  )
