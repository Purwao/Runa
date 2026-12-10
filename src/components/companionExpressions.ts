import type { RunaExpression } from '../types/chat'

export type CompanionExpression = 'neutral' | 'happy' | 'concerned' | 'thinking' | 'focused' | 'playful'

export const expressionAssets: Record<CompanionExpression, string> = {
  neutral: '/runa/Neutral.png',
  happy: '/runa/Happy.png',
  concerned: '/runa/Frowns.png',
  thinking: '/runa/Thinking.png',
  focused: '/runa/Taking%20Notes.png',
  playful: '/runa/Waves.png',
}

const expressionAliases: Record<string, CompanionExpression> = {
  Neutral: 'neutral', Happy: 'happy', Frowns: 'concerned', Pouts: 'concerned',
  Thinking: 'thinking', 'Taking Notes': 'focused', Surprised: 'playful', Waves: 'playful', Yawns: 'neutral',
}

export function toCompanionExpression(expression?: RunaExpression | string | null): CompanionExpression {
  if (!expression) return 'neutral'
  if (expression in expressionAssets) return expression as CompanionExpression
  return expressionAliases[expression] ?? 'neutral'
}
