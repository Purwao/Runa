import { useState } from 'react'
import { expressionAssets, toCompanionExpression } from './companionExpressions'

export function Companion({ expression, name = 'Runa', focusMode = false }: { expression?: string | null; name?: string; focusMode?: boolean }) {
  const [failedSource, setFailedSource] = useState<string | null>(null)
  const normalized = toCompanionExpression(expression)
  const source = expressionAssets[normalized]

  return (
    <div className={`companion-stage ${focusMode ? 'companion-stage-focus' : ''}`} aria-label={`${name}, ${normalized}`}>
      {failedSource !== source ? (
        <img key={source} src={source} alt={`${name} expression: ${normalized}`} onError={() => setFailedSource(source)} />
      ) : (
        <div className="companion-placeholder" aria-hidden="true">R</div>
      )}
    </div>
  )
}
