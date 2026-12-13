import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type PointerEvent, type WheelEvent } from 'react'
import { Grip, Link2, Plus, Search, UserRound, X } from 'lucide-react'
import './PeopleBoard.css'

type Person = {
  id: string
  name: string
  title: string
  group: string
  note: string
  photo: string
  x: number
  y: number
}

type Relationship = { id: string; from: string; to: string; label: string }
type BoardSize = { width: number; height: number }

const STORAGE_KEY = 'runa.people-board.v3'
const CARD_WIDTH = 214
const CARD_HEIGHT = 242
const MAP_WIDTH = 2200
const MAP_HEIGHT = 1400

const initialPeople: Person[] = [
  { id: 'you', name: 'You', title: 'At the center of your map', group: 'My circle', note: '', photo: '', x: 0.12, y: 0.49 },
  { id: 'dina', name: 'Dina', title: 'Friend', group: 'My circle', note: '', photo: '', x: 0.39, y: 0.68 },
  { id: 'cyla', name: 'Cyla', title: 'Department head', group: 'Runa Studio', note: '', photo: '', x: 0.64, y: 0.42 },
  { id: 'rafi', name: 'Rafi', title: 'Design lead', group: 'Runa Studio', note: '', photo: '', x: 0.82, y: 0.25 },
  { id: 'maya', name: 'Maya', title: 'Researcher', group: 'Runa Studio', note: '', photo: '', x: 0.82, y: 0.72 },
]

const initialRelationships: Relationship[] = [
  { id: 'rel-1', from: 'you', to: 'cyla', label: 'works with' },
  { id: 'rel-2', from: 'you', to: 'dina', label: 'friends with' },
  { id: 'rel-3', from: 'cyla', to: 'rafi', label: 'leads' },
  { id: 'rel-4', from: 'cyla', to: 'maya', label: 'works with' },
]

function readBoard(): { people: Person[]; relationships: Relationship[] } | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return null
    const value = JSON.parse(saved)
    if (Array.isArray(value.people) && Array.isArray(value.relationships)) return value
  } catch {
    // Invalid local data falls back to the sample board.
  }
  return null
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase() ?? '').join('') || '?'
}

function cardCenter(person: Person, size: BoardSize, cardWidth: number, cardHeight: number) {
  return {
    x: Math.max(cardWidth / 2 + 10, Math.min(size.width - cardWidth / 2 - 10, person.x * size.width)),
    y: Math.max(cardHeight / 2 + 12, Math.min(size.height - cardHeight / 2 - 12, person.y * size.height)),
  }
}

function isInsideCategoryHexagon(pointX: number, pointY: number, x: number, y: number, width: number, height: number) {
  const relativeX = (pointX - x) / width
  const relativeY = (pointY - y) / height
  if (relativeX < 0 || relativeX > 1 || relativeY < 0 || relativeY > 1) return false
  const leftEdge = relativeY <= 0.5 ? 0.25 - relativeY * 0.5 : (relativeY - 0.5) * 0.5
  return relativeX >= leftEdge && relativeX <= 1 - leftEdge
}

function makePhotoPreview(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 640 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const context = canvas.getContext('2d')
      if (!context) {
        URL.revokeObjectURL(url)
        reject(new Error('Could not read this photo.'))
        return
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.78))
    }
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this photo.')) }
    image.src = url
  })
}

function PersonCard({
  person,
  width,
  left,
  top,
  connecting,
  chosen,
  onActivate,
  onDragStart,
  onDragMove,
  onDragEnd,
}: {
  person: Person
  width: number
  left: number
  top: number
  connecting: boolean
  chosen: boolean
  onActivate: () => void
  onDragStart: (event: PointerEvent<HTMLElement>, id: string) => void
  onDragMove: (event: PointerEvent<HTMLElement>) => void
  onDragEnd: (event: PointerEvent<HTMLElement>) => void
}) {
  return (
    <article
      className={`people-person-card${connecting ? ' is-connecting' : ''}${chosen ? ' is-connection-start' : ''}`}
      style={{ left, top, width, transform: 'translate(-50%, -50%)' }}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest('button')) return
        onDragStart(event, person.id)
      }}
      onPointerMove={onDragMove}
      onPointerUp={onDragEnd}
      onPointerCancel={onDragEnd}
      onClick={onActivate}
    >
      <div className="people-card-topline">
        <span className="people-card-category-name">{person.group}</span>
        <span className="people-drag-handle" title="Drag to arrange" onClick={(event) => event.stopPropagation()}><Grip size={15} /></span>
      </div>
      <div className="people-photo-preview">
        {person.photo
          ? <img src={person.photo} alt={person.name} draggable={false} />
          : <div className="people-photo-placeholder"><UserRound size={25} strokeWidth={1.2} /><b>{initials(person.name)}</b></div>}
        <span className="people-photo-mark">PERSON</span>
      </div>
      <div className="people-person-copy">
        <span className="people-person-name">{person.name}</span>
        <span className="people-person-title">{person.title || 'Title not set'}</span>
      </div>
      <div className="people-card-bottom">
        <span className="people-card-hex"><svg viewBox="0 0 100 88" aria-hidden="true"><polygon points="25,2 75,2 98,44 75,86 25,86 2,44" /></svg>{person.group}</span>
        <button className="people-edit-person" onClick={(event) => { event.stopPropagation(); onActivate() }}>Edit</button>
      </div>
    </article>
  )
}

export function PeopleBoard() {
  const saved = useMemo(readBoard, [])
  const [people, setPeople] = useState<Person[]>(saved?.people ?? initialPeople)
  const [relationships, setRelationships] = useState<Relationship[]>(saved?.relationships ?? initialRelationships)
  const [query, setQuery] = useState('')
  const [groupFilter, setGroupFilter] = useState('All people')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [photoDraft, setPhotoDraft] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [connectMode, setConnectMode] = useState(false)
  const [connectionStart, setConnectionStart] = useState<string | null>(null)
  const [connectionLabel, setConnectionLabel] = useState('knows')
  const [boardSize, setBoardSize] = useState<BoardSize>({ width: MAP_WIDTH, height: MAP_HEIGHT })
  const [zoom, setZoom] = useState(0.8)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const dragMoved = useRef(false)
  const dragOrigin = useRef<{ id: string; pointerId: number; startX: number; startY: number } | null>(null)
  const panOrigin = useRef<{ pointerId: number; clientX: number; clientY: number; scrollLeft: number; scrollTop: number } | null>(null)
  const fitBoardRef = useRef<() => void>(() => {})
  const [panning, setPanning] = useState(false)

  useEffect(() => {
    const element = boardRef.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      setBoardSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ people, relationships })) } catch { /* Local storage is optional. */ }
    }, 180)
    return () => window.clearTimeout(timer)
  }, [people, relationships])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => fitBoardRef.current())
    return () => window.cancelAnimationFrame(frame)
  }, [])

  const groupNames = useMemo(() => [...new Set(people.map((person) => person.group.trim() || 'Unsorted'))], [people])
  const visiblePeople = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return people.filter((person) => (groupFilter === 'All people' || (person.group.trim() || 'Unsorted') === groupFilter)
      && (!needle || `${person.name} ${person.title} ${person.group}`.toLocaleLowerCase().includes(needle)))
  }, [people, query, groupFilter])
  const groupPolygons = useMemo(() => {
    const groups = [...new Set(visiblePeople.map((person) => person.group.trim() || 'Unsorted'))]
    const cardWidth = Math.min(CARD_WIDTH, Math.max(154, boardSize.width * 0.22))
    const cardHeight = CARD_HEIGHT
    return groups.map((group) => {
      const members = visiblePeople.filter((person) => (person.group.trim() || 'Unsorted') === group)
      const centers = members.map((person) => cardCenter(person, boardSize, cardWidth, cardHeight))
      const left = Math.min(...centers.map((center) => center.x - cardWidth / 2))
      const right = Math.max(...centers.map((center) => center.x + cardWidth / 2))
      const top = Math.min(...centers.map((center) => center.y - cardHeight / 2))
      const bottom = Math.max(...centers.map((center) => center.y + cardHeight / 2))
      const centerX = (left + right) / 2
      const centerY = (top + bottom) / 2
      const spanX = right - left
      const spanY = bottom - top
      let width = Math.max(500, spanX + Math.max(140, spanX * 0.23) * 2)
      let height = Math.max(460, spanY + Math.max(120, spanY * 0.25) * 2, width / 1.28)
      let x = centerX - width / 2
      let y = centerY - height / 2
      for (let attempt = 0; attempt < 48; attempt += 1) {
        const fits = centers.every((center) => {
          const inset = 7
          const corners = [
            [center.x - cardWidth / 2 - inset, center.y - cardHeight / 2 - inset],
            [center.x + cardWidth / 2 + inset, center.y - cardHeight / 2 - inset],
            [center.x - cardWidth / 2 - inset, center.y + cardHeight / 2 + inset],
            [center.x + cardWidth / 2 + inset, center.y + cardHeight / 2 + inset],
          ]
          return corners.every(([cornerX, cornerY]) => isInsideCategoryHexagon(cornerX, cornerY, x, y, width, height))
        })
        if (fits) break
        width += 32
        height = Math.max(height + 32, width / 1.28)
        x = centerX - width / 2
        y = centerY - height / 2
      }
      return { group, members, x, y, width, height, points: `${x + width * .25},${y} ${x + width * .75},${y} ${x + width},${y + height * .5} ${x + width * .75},${y + height} ${x + width * .25},${y + height} ${x},${y + height * .5}` }
    })
  }, [visiblePeople, boardSize])

  const visibleIds = useMemo(() => new Set(visiblePeople.map((person) => person.id)), [visiblePeople])
  const visibleRelationships = useMemo(() => relationships.filter((relationship) => visibleIds.has(relationship.from) && visibleIds.has(relationship.to)), [relationships, visibleIds])
  const editingPerson = people.find((person) => person.id === editingId)
  const cardWidth = Math.min(CARD_WIDTH, Math.max(154, boardSize.width * 0.22))
  const cardHeight = CARD_HEIGHT

  useEffect(() => {
    if (groupFilter !== 'All people' && !groupNames.includes(groupFilter)) setGroupFilter('All people')
  }, [groupFilter, groupNames])

  function openNewPerson() {
    setEditingId('new')
    setPhotoDraft('')
    setPhotoError('')
  }

  function openEditor(person: Person) {
    if (connectMode) {
      if (!connectionStart) setConnectionStart(person.id)
      else if (connectionStart === person.id) setConnectionStart(null)
      else {
        setRelationships((current) => [...current.filter((item) => !(item.from === connectionStart && item.to === person.id) && !(item.from === person.id && item.to === connectionStart)), {
          id: `relationship-${Date.now()}`, from: connectionStart, to: person.id, label: connectionLabel.trim() || 'knows',
        }])
        setConnectionStart(null)
        setConnectMode(false)
      }
      return
    }
    setEditingId(person.id)
    setPhotoDraft(person.photo)
    setPhotoError('')
  }

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    try { setPhotoDraft(await makePhotoPreview(file)); setPhotoError('') }
    catch { setPhotoError('That photo could not be opened. Try another image.') }
    event.target.value = ''
  }

  function savePerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    if (!name) return
    const id = editingId === 'new' ? `person-${Date.now()}` : editingId!
    const existing = people.find((person) => person.id === id)
    const group = String(form.get('group') ?? '').trim() || 'My circle'
    const members = people.filter((person) => person.group === group && person.id !== id)
    const tail = members[members.length - 1]
    const person: Person = {
      id,
      name,
      title: String(form.get('title') ?? '').trim(),
      group,
      note: String(form.get('note') ?? '').trim(),
      photo: photoDraft,
      x: existing?.x ?? Math.min(.86, Math.max(.14, (tail?.x ?? .5) + .07)),
      y: existing?.y ?? Math.min(.82, Math.max(.24, (tail?.y ?? .45) + .08)),
    }
    if (editingId === 'new') setPeople((current) => [...current, person])
    else setPeople((current) => current.map((item) => item.id === person.id ? person : item))
    setGroupFilter('All people')
    setQuery('')
    setEditingId(null)
  }

  const startDrag = useCallback((event: PointerEvent<HTMLElement>, id: string) => {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragOrigin.current = { id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY }
    dragMoved.current = false
    setDraggingId(id)
  }, [])

  const moveDrag = useCallback((event: PointerEvent<HTMLElement>) => {
    const drag = dragOrigin.current
    const board = boardRef.current
    if (!drag || drag.pointerId !== event.pointerId || !board) return
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 3) dragMoved.current = true
    if (!dragMoved.current) return
    const rect = board.getBoundingClientRect()
    const x = Math.max((cardWidth / 2 + 10) / rect.width, Math.min(1 - (cardWidth / 2 + 10) / rect.width, (event.clientX - rect.left) / rect.width))
    const y = Math.max((cardHeight / 2 + 12) / rect.height, Math.min(1 - (cardHeight / 2 + 12) / rect.height, (event.clientY - rect.top) / rect.height))
    setPeople((current) => current.map((person) => person.id === drag.id ? { ...person, x, y } : person))
  }, [cardWidth, cardHeight])

  const endDrag = useCallback((event: PointerEvent<HTMLElement>) => {
    if (dragOrigin.current?.pointerId !== event.pointerId) return
    dragOrigin.current = null
    setDraggingId(null)
    window.setTimeout(() => { dragMoved.current = false }, 0)
  }, [])

  function startPan(event: PointerEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || !viewportRef.current) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    panOrigin.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      scrollLeft: viewportRef.current.scrollLeft,
      scrollTop: viewportRef.current.scrollTop,
    }
    setPanning(true)
  }

  function moveCanvas(event: PointerEvent<HTMLDivElement>) {
    const pan = panOrigin.current
    const viewport = viewportRef.current
    if (pan && viewport && pan.pointerId === event.pointerId) {
      viewport.scrollLeft = pan.scrollLeft - (event.clientX - pan.clientX)
      viewport.scrollTop = pan.scrollTop - (event.clientY - pan.clientY)
      return
    }
    if (connectMode) {
      const rect = event.currentTarget.getBoundingClientRect()
      setConnectionCursor({ x: (event.clientX - rect.left) / zoom, y: (event.clientY - rect.top) / zoom })
    }
  }

  function endPan(event: PointerEvent<HTMLDivElement>) {
    if (panOrigin.current?.pointerId !== event.pointerId) return
    panOrigin.current = null
    setPanning(false)
  }

  function zoomAt(nextZoom: number, anchorX?: number, anchorY?: number) {
    const viewport = viewportRef.current
    if (!viewport) return
    const next = Math.min(1.6, Math.max(0.1, nextZoom))
    const x = anchorX ?? viewport.clientWidth / 2
    const y = anchorY ?? viewport.clientHeight / 2
    const ratio = next / zoom
    setZoom(next)
    requestAnimationFrame(() => {
      viewport.scrollLeft = (viewport.scrollLeft + x) * ratio - x
      viewport.scrollTop = (viewport.scrollTop + y) * ratio - y
    })
  }

  function handleBoardWheel(event: WheelEvent<HTMLDivElement>) {
    if (!event.ctrlKey && !event.metaKey) return
    event.preventDefault()
    const rect = event.currentTarget.getBoundingClientRect()
    zoomAt(zoom * (event.deltaY < 0 ? 1.1 : 0.9), event.clientX - rect.left, event.clientY - rect.top)
  }

  function fitBoard() {
    const viewport = viewportRef.current
    if (!viewport) return
    if (groupPolygons.length === 0) {
      zoomAt(0.8, 0, 0)
      requestAnimationFrame(() => { viewport.scrollLeft = 0; viewport.scrollTop = 0 })
      return
    }
    const left = Math.min(...groupPolygons.map((group) => group.x))
    const top = Math.min(...groupPolygons.map((group) => group.y))
    const right = Math.max(...groupPolygons.map((group) => group.x + group.width))
    const bottom = Math.max(...groupPolygons.map((group) => group.y + group.height))
    const width = right - left
    const height = bottom - top
    const nextZoom = Math.min(1.6, (viewport.clientWidth - 64) / width, (viewport.clientHeight - 64) / height)
    zoomAt(nextZoom, 0, 0)
    requestAnimationFrame(() => {
      viewport.scrollLeft = Math.max(0, (left + width / 2) * nextZoom - viewport.clientWidth / 2)
      viewport.scrollTop = Math.max(0, (top + height / 2) * nextZoom - viewport.clientHeight / 2)
    })
  }

  fitBoardRef.current = fitBoard

  const lineFor = useCallback((relationship: Relationship) => {
    const from = visiblePeople.find((person) => person.id === relationship.from)
    const to = visiblePeople.find((person) => person.id === relationship.to)
    if (!from || !to) return null
    const start = cardCenter(from, boardSize, cardWidth, cardHeight)
    const end = cardCenter(to, boardSize, cardWidth, cardHeight)
    const x1 = start.x
    const y1 = start.y
    const x2 = end.x
    const y2 = end.y
    const dx = x2 - x1
    const dy = y2 - y1
    const length = Math.max(1, Math.hypot(dx, dy))
    const ux = dx / length
    const uy = dy / length
    const xStart = x1 + ux * cardWidth * .48
    const yStart = y1 + uy * cardHeight * .42
    const xEnd = x2 - ux * cardWidth * .48
    const yEnd = y2 - uy * cardHeight * .42
    const curve = Math.min(90, Math.max(-90, dy * .22))
    const middleX = (xStart + xEnd) / 2
    const middleY = (yStart + yEnd) / 2 + curve * .45
    return { d: `M ${xStart} ${yStart} Q ${middleX} ${middleY} ${xEnd} ${yEnd}`, x: middleX, y: middleY, id: relationship.id }
  }, [visiblePeople, boardSize, cardWidth, cardHeight])

  const connectionAnchor = visiblePeople.find((person) => person.id === connectionStart)
  const connectionAnchorCenter = connectionAnchor ? cardCenter(connectionAnchor, boardSize, cardWidth, cardHeight) : null
  const [connectionCursor, setConnectionCursor] = useState({ x: 0, y: 0 })

  return (
    <section className="people-page">
      <header className="people-page-header task-page-header">
        <div><h1>People</h1><p>Keep track of the people and connections you care about.</p></div>
        <button className="task-add-button" onClick={openNewPerson}><Plus size={15} /> Add person</button>
      </header>

      <div className="people-toolbar">
        <div className="people-filter-pills" role="group" aria-label="Filter people by category">
          {['All people', ...groupNames].map((group) => <button key={group} className={groupFilter === group ? 'is-active' : ''} onClick={() => setGroupFilter(group)}>{group}</button>)}
        </div>
        <label className="people-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find someone" aria-label="Find someone" />{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={14} /></button>}</label>
        <button className={`people-connect-button${connectMode ? ' is-active' : ''}`} onClick={() => { setConnectMode((value) => !value); setConnectionStart(null) }}>
          <Link2 size={14} /> {connectMode ? 'Cancel connection' : 'Connect people'}
        </button>
        {connectMode && <input className="people-connection-label" aria-label="Connection label" value={connectionLabel} onChange={(event) => setConnectionLabel(event.target.value)} placeholder="Relationship" />}
      </div>

      {connectMode && <p className="people-board-hint">{connectionStart ? 'Now choose the second person.' : 'Choose two cards to draw a connection.'}</p>}
      <div className="people-board-viewport custom-scrollbar" ref={viewportRef} onWheel={handleBoardWheel}>
      <div className="people-board-zoom" onPointerDown={(event) => event.stopPropagation()} aria-label="Map zoom controls">
        <button onClick={() => zoomAt(zoom / 1.2)} aria-label="Zoom out" title="Zoom out">−</button>
        <span>{Math.round(zoom * 100)}%</span>
        <button onClick={() => zoomAt(zoom * 1.2)} aria-label="Zoom in" title="Zoom in">+</button>
        <i />
        <button className="people-fit-button" onClick={fitBoard} title="Fit map">Fit</button>
      </div>
      <div className="people-board" style={{ width: MAP_WIDTH * zoom, height: MAP_HEIGHT * zoom }}>
      <div className={`people-board-scene${panning ? ' is-panning' : ''}`} style={{ width: MAP_WIDTH, height: MAP_HEIGHT, transform: `scale(${zoom})` }} ref={boardRef} onPointerDown={startPan} onPointerMove={moveCanvas} onPointerUp={endPan} onPointerCancel={endPan}>
        <svg className="people-board-svg" width={boardSize.width} height={boardSize.height} viewBox={`0 0 ${boardSize.width} ${boardSize.height}`} aria-hidden="true">
          {groupPolygons.map(({ group, x, y, width, points, members }) => <g key={group} className="people-category-region">
            <polygon points={points} />
            <text className="people-category-name" x={x + width / 2} y={y + 29}>{group}</text>
            <text className="people-category-count" x={x + width / 2} y={y + 45}>{members.length} {members.length === 1 ? 'person' : 'people'}</text>
          </g>)}
          {visibleRelationships.map((relationship) => {
            const line = lineFor(relationship)
            return line ? <g className="people-relationship-line" key={line.id}>
              <path d={line.d} />
              <rect x={line.x - Math.max(30, relationship.label.length * 3.1)} y={line.y - 9} width={Math.max(60, relationship.label.length * 6.2)} height="18" rx="4" />
              <text x={line.x} y={line.y + 3.5}>{relationship.label}</text>
            </g> : null
          })}
          {connectMode && connectionAnchorCenter && <line className="people-connect-guide" x1={connectionAnchorCenter.x} y1={connectionAnchorCenter.y} x2={connectionCursor.x} y2={connectionCursor.y} />}
        </svg>

        {visiblePeople.map((person) => {
          const center = cardCenter(person, boardSize, cardWidth, cardHeight)
          return <PersonCard
          key={person.id}
          person={person}
          width={cardWidth}
          left={center.x}
          top={center.y}
          connecting={connectMode}
          chosen={connectionStart === person.id}
          onActivate={() => { if (!dragMoved.current) openEditor(person) }}
          onDragStart={startDrag}
          onDragMove={moveDrag}
          onDragEnd={endDrag}
        />})}
        {visiblePeople.length === 0 && <div className="people-empty">No people match that search.</div>}
        {draggingId && <div className="people-canvas-status">Move card to arrange</div>}
        <div className="people-canvas-hint">Drag a card to arrange · drag the empty canvas to pan · scroll to explore</div>
      </div>
      </div>
      </div>

      {editingId && <div className="person-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingId(null) }}>
        <form className="person-modal" onSubmit={savePerson}>
          <div className="person-modal-heading"><div><span>{editingId === 'new' ? 'ADD TO YOUR MAP' : 'PERSONAL DETAILS'}</span><h2>{editingId === 'new' ? 'New person' : `Edit ${editingPerson?.name ?? 'person'}`}</h2></div><button type="button" onClick={() => setEditingId(null)} aria-label="Close"><X size={17} /></button></div>
          <div className="people-photo-field">
            <span className="people-photo-small">{photoDraft ? <img src={photoDraft} alt="Selected preview" /> : <UserRound size={22} />}</span>
            <label>Photo preview<input type="file" accept="image/*" onChange={(event) => void selectPhoto(event)} /></label>
            {photoDraft && <button type="button" className="people-remove-photo" onClick={() => setPhotoDraft('')}>Remove</button>}
          </div>
          {photoError && <p className="people-photo-error" role="alert">{photoError}</p>}
          <label>Name<input name="name" autoFocus defaultValue={editingPerson?.name ?? ''} placeholder="e.g. Cyla" required /></label>
          <label>Title<input name="title" defaultValue={editingPerson?.title ?? ''} placeholder="e.g. Department head" /></label>
          <label>Category<input name="group" list="people-groups" defaultValue={editingPerson?.group ?? 'My circle'} /><datalist id="people-groups">{groupNames.map((group) => <option key={group} value={group} />)}</datalist></label>
          <label>Your notes<textarea name="note" defaultValue={editingPerson?.note ?? ''} placeholder="Details you want to remember" rows={3} /></label>
          <div className="person-modal-actions"><button type="button" className="people-cancel-button" onClick={() => setEditingId(null)}>Cancel</button><button type="submit" className="people-save-button">Save person</button></div>
        </form>
      </div>}
    </section>
  )
}
