import { STATUSES, STATUS_LABEL, type Stats } from '../types'

const pct = (x: number) => `${Math.round(x * 100)} %`

export function StatsBar({ stats, onOpen }: { stats: Stats; onOpen(id: number): void }) {
  const max = Math.max(1, ...STATUSES.map((s) => stats.byStatus[s]))
  return (
    <section className="stats" aria-label="Dashboard">
      <div className="kpi">
        <span className="kpi-value">{stats.total}</span>
        <span className="kpi-label">applications tracked</span>
      </div>
      <div className="kpi">
        <span className="kpi-value">{stats.sent}</span>
        <span className="kpi-label">sent</span>
      </div>
      <div className="kpi">
        <span className="kpi-value">{pct(stats.responseRate)}</span>
        <span className="kpi-label">response rate</span>
      </div>
      <div className="kpi">
        <span className="kpi-value">{pct(stats.interviewRate)}</span>
        <span className="kpi-label">reached interview</span>
      </div>

      <div className="funnel" aria-label="Applications per stage">
        {STATUSES.map((s) => (
          <div key={s} className="funnel-row">
            <span className="funnel-label">{STATUS_LABEL[s]}</span>
            <span className={`funnel-bar col-${s.toLowerCase()}`} style={{ width: `${(stats.byStatus[s] / max) * 100}%` }} />
            <span className="funnel-n">{stats.byStatus[s]}</span>
          </div>
        ))}
      </div>

      <div className="deadlines">
        <h3>Deadlines · next 14 days</h3>
        {stats.upcomingDeadlines.length === 0 && <p className="muted">Nothing due soon 🎉</p>}
        <ul>
          {stats.upcomingDeadlines.map((d) => (
            <li key={d.id}>
              <button className="link" onClick={() => onOpen(d.id)}>
                <strong>{d.company}</strong> — {d.position}
              </button>
              <span className={`chip ${d.daysLeft <= 7 ? 'urgent' : ''}`}>{d.daysLeft === 0 ? 'today' : `${d.daysLeft} d`}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
