import { STATUSES, type Application, type Stats, type Status } from './types'

const DAY = 24 * 60 * 60 * 1000

/** yyyy-mm-dd → whole days since epoch (timezone-proof). */
export function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / DAY)
}

export function todayIso(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Same rules as the API's StatsCalculator so the demo mode shows identical numbers.
 * "Sent" = everything that left the wishlist.
 */
export function computeStats(apps: Application[], today: string, windowDays = 14): Stats {
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>
  for (const a of apps) byStatus[a.status]++

  const sent = apps.filter((a) => a.status !== 'Wishlist')
  const responded = sent.filter((a) => a.status === 'Interview' || a.status === 'Offer' || a.status === 'Rejected').length
  const interviewed = sent.filter(
    (a) => a.status === 'Interview' || a.status === 'Offer' || a.history.some((h) => h.to === 'Interview'),
  ).length

  const t = dayNumber(today)
  const upcomingDeadlines = apps
    .filter((a) => a.status === 'Wishlist' && a.deadline)
    .map((a) => ({ id: a.id, company: a.company, position: a.position, deadline: a.deadline!, daysLeft: dayNumber(a.deadline!) - t }))
    .filter((d) => d.daysLeft >= 0 && d.daysLeft <= windowDays)
    .sort((x, y) => x.daysLeft - y.daysLeft)

  const round = (x: number) => Math.round(x * 1000) / 1000
  return {
    total: apps.length,
    byStatus,
    sent: sent.length,
    responseRate: sent.length ? round(responded / sent.length) : 0,
    interviewRate: sent.length ? round(interviewed / sent.length) : 0,
    upcomingDeadlines,
  }
}
