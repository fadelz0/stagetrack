import { describe, expect, it } from 'vitest'
import { computeStats, dayNumber } from './stats'
import type { Application, Status } from './types'

const app = (status: Status, extra: Partial<Application> = {}): Application => ({
  id: Math.floor(Math.random() * 1e9),
  company: 'C',
  position: 'P',
  location: null,
  workMode: 'OnSite',
  status,
  source: null,
  postingUrl: null,
  notes: null,
  appliedOn: null,
  deadline: null,
  createdAt: '2027-01-01T00:00:00Z',
  updatedAt: '2027-01-01T00:00:00Z',
  history: [],
  ...extra,
})

describe('computeStats', () => {
  it('returns zeros for an empty board', () => {
    const s = computeStats([], '2027-01-15')
    expect(s.total).toBe(0)
    expect(s.responseRate).toBe(0)
    expect(Object.values(s.byStatus).every((n) => n === 0)).toBe(true)
  })

  it('computes rates on sent applications only (same rules as the API)', () => {
    const s = computeStats(
      [
        app('Wishlist'),
        app('Applied'),
        app('Applied'),
        app('Interview'),
        app('Rejected', { history: [{ from: 'Applied', to: 'Interview', changedAt: '' }] }),
      ],
      '2027-01-15',
    )
    expect(s.sent).toBe(4)
    expect(s.responseRate).toBe(0.5)
    expect(s.interviewRate).toBe(0.5)
    expect(s.byStatus.Applied).toBe(2)
  })

  it('keeps only wishlist deadlines inside the window, soonest first', () => {
    const s = computeStats(
      [
        app('Wishlist', { deadline: '2027-01-25' }),
        app('Wishlist', { deadline: '2027-01-17' }),
        app('Wishlist', { deadline: '2027-02-28' }),
        app('Wishlist', { deadline: '2027-01-10' }),
        app('Applied', { deadline: '2027-01-18' }),
      ],
      '2027-01-15',
    )
    expect(s.upcomingDeadlines.map((d) => d.daysLeft)).toEqual([2, 10])
  })
})

describe('dayNumber', () => {
  it('counts whole days across month boundaries', () => {
    expect(dayNumber('2027-03-01') - dayNumber('2027-02-27')).toBe(2)
  })
})
