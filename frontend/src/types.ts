export const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected'] as const
export type Status = (typeof STATUSES)[number]

export const WORK_MODES = ['OnSite', 'Hybrid', 'Remote'] as const
export type WorkMode = (typeof WORK_MODES)[number]

export interface StatusChange {
  from: Status | null
  to: Status
  changedAt: string
}

export interface Application {
  id: number
  company: string
  position: string
  location: string | null
  workMode: WorkMode
  status: Status
  source: string | null
  postingUrl: string | null
  notes: string | null
  appliedOn: string | null // yyyy-mm-dd
  deadline: string | null // yyyy-mm-dd
  createdAt: string
  updatedAt: string
  history: StatusChange[]
}

export interface ApplicationInput {
  company: string
  position: string
  location?: string | null
  workMode: WorkMode
  status?: Status
  source?: string | null
  postingUrl?: string | null
  notes?: string | null
  appliedOn?: string | null
  deadline?: string | null
}

export interface UpcomingDeadline {
  id: number
  company: string
  position: string
  deadline: string
  daysLeft: number
}

export interface Stats {
  total: number
  byStatus: Record<Status, number>
  sent: number
  responseRate: number
  interviewRate: number
  upcomingDeadlines: UpcomingDeadline[]
}

export const STATUS_LABEL: Record<Status, string> = {
  Wishlist: 'Wishlist',
  Applied: 'Applied',
  Interview: 'Interview',
  Offer: 'Offer',
  Rejected: 'Rejected',
}

export const WORK_MODE_LABEL: Record<WorkMode, string> = {
  OnSite: 'On-site',
  Hybrid: 'Hybrid',
  Remote: 'Remote',
}
