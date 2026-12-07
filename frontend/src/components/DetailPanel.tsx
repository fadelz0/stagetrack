import { STATUSES, STATUS_LABEL, WORK_MODE_LABEL, type Application, type Status } from '../types'

interface Props {
  app: Application
  onClose(): void
  onEdit(): void
  onDelete(): void
  onMove(status: Status): void
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' })

export function DetailPanel({ app, onClose, onEdit, onDelete, onMove }: Props) {
  return (
    <div className="overlay" onClick={onClose}>
      <aside className="panel" onClick={(e) => e.stopPropagation()} aria-label="Application details">
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <p className="eyebrow">{app.company}</p>
        <h2>{app.position}</h2>
        <p className="muted">
          {[app.location, WORK_MODE_LABEL[app.workMode], app.source].filter(Boolean).join(' · ')}
        </p>

        <div className="status-switch" role="group" aria-label="Move to">
          {STATUSES.map((s) => (
            <button key={s} className={`pill col-${s.toLowerCase()} ${s === app.status ? 'active' : ''}`} onClick={() => onMove(s)}>
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>

        <dl className="facts">
          <dt>Applied on</dt>
          <dd>{app.appliedOn ? fmt(app.appliedOn + 'T12:00:00') : '—'}</dd>
          <dt>Deadline</dt>
          <dd>{app.deadline ? fmt(app.deadline + 'T12:00:00') : '—'}</dd>
          <dt>Posting</dt>
          <dd>{app.postingUrl ? <a href={app.postingUrl} target="_blank" rel="noreferrer">Open link ↗</a> : '—'}</dd>
        </dl>

        {app.notes && (
          <>
            <h3>Notes</h3>
            <p className="notes">{app.notes}</p>
          </>
        )}

        <h3>Timeline</h3>
        <ol className="timeline">
          {[...app.history].reverse().map((h, i) => (
            <li key={i}>
              <span className={`dot col-${h.to.toLowerCase()}`} />
              <span>{h.from ? `${STATUS_LABEL[h.from]} → ${STATUS_LABEL[h.to]}` : `Added to ${STATUS_LABEL[h.to]}`}</span>
              <time>{fmt(h.changedAt)}</time>
            </li>
          ))}
        </ol>

        <div className="panel-actions">
          <button className="btn danger" onClick={onDelete}>Delete</button>
          <button className="btn primary" onClick={onEdit}>Edit</button>
        </div>
      </aside>
    </div>
  )
}
