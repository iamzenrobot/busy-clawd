import type { RenderElement } from 'claude-code'

import { marked } from './playbill'
import type { Drawn, Lent, Plain } from './playbill'
import type { Press, Setting, Settings } from './settings'

/**
 * How the Settings side of his wardrobe is drawn, with pictures and as a list. Each setting is a row: what it is on the left, and on
 * the right, all in one column, what there is to choose or a − and a + around what it is set to. What there is to set is in
 * `settings.ts`.
 */

/** All there is to set, or only what was looked for, and then without the button that has all of it back as it came. */
type Some = Pick<Settings, 'groups'> & Partial<Pick<Settings, 'back'>>
/** How wide a row is at most, so that its right side isn't far from its left. */
const WIDEST = 64

// ---- As a list ----

/**
 * How much room there is for what something is set to, so that nothing moves as that changes, and for the two buttons beside it.
 * All the words there are to choose from go on one line in so much, where there is that.
 */
const [ROOM, SIGNS, WORDS] = [16, 6, 30] as const
type Where = { columns: number; isTerminal: boolean; isShort: boolean; isOld: boolean }
/**
 * The whole of it. In a terminal there is more to say by some of them, and `isShort` leaves out what is under them. An old Claude
 * Code (`isOld`) has buttons that hold nothing but their label, so there a − and a + say in words what they do.
 */
export const listSettings = ({ Box, Button, Text }: Plain, { groups, back }: Some, { columns, isTerminal, isShort, isOld }: Where) => {
  const width = Math.min(WIDEST, columns)
  const beside = width >= WORDS * 2 ? WORDS : ROOM + SIGNS
  const button = ({ key, label, press, isIdle }: Press, sign?: string) => (
    <Button key={key} plain dimColor={isIdle} label={label} onPress={press}>
      {sign === undefined ? undefined : ` ${sign} `}
    </Button>
  )
  /** A name on the left, and on the right whatever goes with it. */
  const line = (name: string, right: RenderElement[], wraps = false) => (
    <Box>
      <Box flexGrow={1} flexShrink={1} minWidth={0}>
        <Text>{name}</Text>
      </Box>
      <Box width={beside} flexShrink={0} {...(wraps && { flexWrap: 'wrap', columnGap: 2 })}>
        {right}
      </Box>
    </Box>
  )
  const row = (setting: Setting) => {
    const { title, aside, isChanged } = setting
    const name = isTerminal && aside !== undefined ? `${title} ${aside}` : title
    if ('choices' in setting) return line(name, setting.choices.map(({ key, name, isChosen, choose }) => <Button key={key} plain label={marked(name, isChosen)} onPress={choose} />), true)
    const { says, less, more } = setting
    const value = <Text {...(isChanged ? { color: 'claude' } : { dimColor: true })}>{says}</Text>
    if (!isOld) return line(name, [button(less, '-'), <Box width={ROOM} justifyContent="center">{value}</Box>, button(more, '+')])

    return (
      <Box flexDirection="column">
        <Text>
          {name}: {value}
        </Text>
        {button(less)}
        {button(more)}
      </Box>
    )
  }

  return (
    <Box flexDirection="column" width={width}>
      {groups.map(({ title, settings }, i) => (
        <Box flexDirection="column" marginTop={i === 0 ? 0 : 1}>
          <Text weight="bold">{title}</Text>
          {settings.map(setting => [row(setting), !isShort && setting.hint !== undefined && <Text dimColor>{setting.hint}</Text>])}
        </Box>
      ))}
      {back !== undefined && <Box marginTop={1}>{button(back)}</Box>}
    </Box>
  )
}

// ---- With pictures ----

/** The same here, and how much room there is for a title at least. With less than that it goes above the rest. */
const [WIDE, BUTTONS, LEAST] = [14, 10, 18] as const

export const drawSettings = ({ Box, Button, Text }: Pick<Drawn, 'Box' | 'Button' | 'Text'>, { groups, back }: Some, { columns, isNarrow }: Pick<Lent, 'columns' | 'isNarrow'>) => {
  const isStacked = columns < LEAST + BUTTONS + WIDE
  const room = Math.min(WIDE, columns - BUTTONS)
  const button = ({ key, label, press, isIdle }: Press, sign: string) => (
    <Button key={key} label={label} onPress={press}>
      <Text dimColor={isIdle}>{sign}</Text>
    </Button>
  )
  const right = (setting: Setting) => {
    const { title, isChanged } = setting
    if ('choices' in setting) {
      return setting.choices.map(({ key, name, isChosen, choose }) => (
        <Button key={key} plain label={`${title}: ${name}${isChosen ? ', chosen' : ''}`} onPress={choose}>
          <Text size="footnote" dimColor={!isChosen} weight={isChosen ? 'medium' : 'regular'} {...(isChosen && isChanged && { color: 'claude' })}>
            {name}
          </Text>
        </Button>
      ))
    }

    return [
      button(setting.less, '−'),
      <Box width={room} justifyContent="center">
        <Text size="footnote" tabular {...(isChanged ? { color: 'claude', weight: 'medium' } : { dimColor: true })}>
          {setting.says}
        </Text>
      </Box>,
      button(setting.more, '+'),
    ]
  }

  return (
    <Box flexDirection="column" alignItems="center">
      <Box flexDirection="column" rowGap={1.6} width={Math.min(WIDEST, columns)}>
        {groups.map(({ title, settings }) => (
          <Box flexDirection="column" rowGap={isStacked ? 0.6 : 0.4}>
            <Text weight="medium">{title}</Text>
            {settings.map(setting => (
              <Box {...(isStacked ? { flexDirection: 'column', rowGap: 0.2 } : { alignItems: 'center', columnGap: 1 })}>
                <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
                  <Text size="footnote">{setting.title}</Text>
                  {!isNarrow && setting.hint !== undefined && (
                    <Text size="caption" dimColor>
                      {setting.hint}
                      {setting.rest}
                    </Text>
                  )}
                </Box>
                <Box width={room + BUTTONS} flexShrink={0} alignItems="center" justifyContent="space-between">
                  {right(setting)}
                </Box>
              </Box>
            ))}
          </Box>
        ))}
        {back !== undefined && (
          <Box>
            <Button key={back.key} label={`${back.label}${back.isIdle ? ', as it all is' : ''}`} onPress={back.press}>
              <Text size="footnote" dimColor={back.isIdle}>
                {back.label}
              </Text>
            </Button>
          </Box>
        )}
      </Box>
    </Box>
  )
}
