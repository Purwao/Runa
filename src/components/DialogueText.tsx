import type { ReactNode } from 'react'

function inline(text: string, lineKey: string): ReactNode[] {
  const parts: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|https?:\/\/[^\s]+)/g
  let cursor = 0
  let match: RegExpExecArray | null
  let index = 0
  while ((match = pattern.exec(text))) {
    if (match.index > cursor) parts.push(text.slice(cursor, match.index))
    const token = match[0]
    if (token.startsWith('**')) parts.push(<strong key={`${lineKey}-${index}`}>{token.slice(2, -2)}</strong>)
    else if (token.startsWith('*')) parts.push(<em key={`${lineKey}-${index}`}>{token.slice(1, -1)}</em>)
    else if (token.startsWith('`')) parts.push(<code key={`${lineKey}-${index}`}>{token.slice(1, -1)}</code>)
    else parts.push(<a key={`${lineKey}-${index}`} href={token} target="_blank" rel="noreferrer">{token}</a>)
    cursor = match.index + token.length
    index++
  }
  if (cursor < text.length) parts.push(text.slice(cursor))
  return parts
}

export function DialogueText({ text }: { text: string }) {
  const lines = text.split('\n')
  return <div className="dialogue-markdown">
    {lines.map((line, index) => {
      if (!line.trim()) return <div key={index} className="dialogue-line-space" />
      if (/^\s*[-*•]\s+/.test(line)) return <div key={index} className="dialogue-list-item">{inline(line.replace(/^\s*[-*•]\s+/, ''), String(index))}</div>
      if (/^\s*\d+[.)]\s+/.test(line)) return <div key={index} className="dialogue-list-item dialogue-numbered-item">{inline(line.replace(/^\s*\d+[.)]\s+/, ''), String(index))}</div>
      return <p key={index}>{inline(line, String(index))}</p>
    })}
  </div>
}
