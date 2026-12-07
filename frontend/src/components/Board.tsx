import { useState } from 'react'
import { dayNumber, todayIso } from '../stats'
import { STATUSES, STATUS_LABEL, WORK_MODE_LABEL, type Application, type Status } from '../types'

interface Props {
  apps: Application[]
  onMove(id: number, status: Status): void
  onOpen(app: Application): void
}

export function Board({ apps, onMove, onOpen }: Props) {
  const [over, setOver] = useState<Status | null>(null)

  return (
    <main className="board">
      {STATUSES.map((status) => {
        const items = apps.filter((a) => a.status === status)
        return (
          <section
            key={status}
            className={`column col-${status.toLowerCase()} ${over === status ? 'drop' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOver(status) }}
            onDragLeave={() => setOver((o) => (o === status ? null : o))}
            onDrop={(e) => {
              e.preventDefault()
              setOver(null)
              const id = Number(e.dataTransfer.getData('text/plain'))
              if (id) onMove(id, status)
            }}
            aria-label={`${STATUS_LABEL[status]} column`}
          >
            <h2>
              <span className="dot" /> {STATUS_LABEL[status]} <span className="count">{items.length}</span>
            </h2>
            <div className="cards">
              {items.map((a) => <Card key={a.id} app={a} onOpen={onOpen} />)}
              {items.length === 0 && <p className="placeholder">Drop a card here</p>}
            </div>
          </section>
        )
      })}
    </main>
  )
}

function Card({ app, onOpen }: { app: Application; onOpen(a: Application): void }) {
  const daysLeft = app.deadline ? dayNumber(app.deadline) - dayNumber(todayIso()) : null
  return (
    <article
      className="card"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', String(app.id))
        e.dataTransfer.effectAllowed = 'move'
      }}
      onClick={() => onOpen(app)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(app)}
      tabIndex={0}
    >
      <div className="company">
        <span className="avatar" aria-hidden>{app.company.slice(0, 1).toUpperCase()}</span>
        {app.company}
      </div>
      <div className="position">{app.position}</div>
      <div className="meta">
        {app.location && <span>{app.location}</span>}
        <span className={`chip mode-${app.workMode.toLowerCase()}`}>{WORK_MODE_LABEL[app.workMode]}</span>
        {app.status === 'Wishlist' && daysLeft !== null && daysLeft >= 0 && (
          <span className={`chip ${daysLeft <= 7 ? 'urgent' : ''}`}>⏳ {daysLeft === 0 ? 'today' : `${daysLeft} d`}</span>
        )}
      </div>
    </article>
  )
}
