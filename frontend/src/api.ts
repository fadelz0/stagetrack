import { computeStats, todayIso } from './stats'
import type { Application, ApplicationInput, Stats, Status } from './types'

export interface Api {
  readonly mode: 'live' | 'demo'
  list(search?: string): Promise<Application[]>
  create(input: ApplicationInput): Promise<Application>
  update(id: number, input: ApplicationInput): Promise<Application>
  changeStatus(id: number, status: Status): Promise<Application>
  remove(id: number): Promise<void>
  stats(): Promise<Stats>
  reset?(): void
  /** Demo mode only: personal data pulled from a (private) GitHub repository. */
  sync?: SyncApi
}

export interface SyncConfig {
  repo: string // owner/name
  path: string // file inside the repo
  token: string // fine-grained token, Contents: read-only
}

export interface SyncState {
  config: SyncConfig | null
  lastSync: string | null
}

export interface SyncApi {
  state(): SyncState
  connect(config: SyncConfig): Promise<number>
  pull(): Promise<number>
  disconnect(): void
}

export class ApiError extends Error {
  readonly status: number
  readonly details: Record<string, string[]>
  constructor(status: number, message: string, details: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.details = details
  }
}

// ------------------------------------------------------------------ live (ASP.NET Core API)
function httpApi(base: string): Api {
  async function call<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    })
    if (!res.ok) {
      let body: { title?: string; errors?: Record<string, string[]> } = {}
      try {
        body = await res.json()
      } catch {
        /* empty body */
      }
      throw new ApiError(res.status, body.title ?? res.statusText, body.errors ?? {})
    }
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
  }
  return {
    mode: 'live',
    list: (search) => call(`/api/applications${search ? `?q=${encodeURIComponent(search)}` : ''}`),
    create: (input) => call('/api/applications', { method: 'POST', body: JSON.stringify(input) }),
    update: (id, input) => call(`/api/applications/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    changeStatus: (id, status) => call(`/api/applications/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    remove: (id) => call(`/api/applications/${id}`, { method: 'DELETE' }),
    stats: () => call('/api/stats'),
  }
}

// ------------------------------------------------------------------ demo (runs fully in the browser)
const KEY = 'stagetrack-demo-v1'
const SYNC_KEY = 'stagetrack-sync-v1'

function seed(): Application[] {
  const now = new Date()
  const iso = (daysFromToday: number) => todayIso(new Date(now.getTime() + daysFromToday * 86400000))
  const ts = (daysFromToday: number) => new Date(now.getTime() + daysFromToday * 86400000).toISOString()
  let id = 0
  const make = (
    company: string, position: string, location: string, workMode: Application['workMode'],
    status: Status, source: string, daysAgo: number, deadlineIn?: number, notes?: string,
  ): Application => {
    const history: Application['history'] = [{ from: null, to: 'Wishlist', changedAt: ts(-daysAgo - 2) }]
    if (status !== 'Wishlist') history.push({ from: 'Wishlist', to: 'Applied', changedAt: ts(-daysAgo) })
    if (status === 'Interview' || status === 'Offer' || status === 'Rejected')
      history.push({ from: 'Applied', to: status === 'Offer' ? 'Interview' : status, changedAt: ts(-Math.floor(daysAgo / 2)) })
    if (status === 'Offer') history.push({ from: 'Interview', to: 'Offer', changedAt: ts(-1) })
    return {
      id: ++id, company, position, location, workMode, status, source,
      postingUrl: null, notes: notes ?? null,
      appliedOn: status === 'Wishlist' ? null : iso(-daysAgo),
      deadline: deadlineIn === undefined ? null : iso(deadlineIn),
      createdAt: ts(-daysAgo - 2), updatedAt: ts(-daysAgo), history,
    }
  }
  return [
    make('Northwind Systems', 'Software Developer Intern (C#/.NET)', 'Québec, QC', 'Hybrid', 'Interview', 'LinkedIn', 12, undefined, 'Technical interview: SQL + REST API design.'),
    make('Maple Cloud', 'Full-Stack Intern (React/Azure)', 'Montréal, QC', 'Hybrid', 'Applied', 'School job board', 5),
    make('Prairie Data Co.', 'Data Analytics Intern', 'Calgary, AB', 'OnSite', 'Applied', 'Outcome Campus Connect', 3),
    make('Harbour Robotics', 'Embedded C++ Intern', 'Halifax, NS', 'OnSite', 'Rejected', 'Company website', 20),
    make('Aurora Fintech', 'Backend Developer Intern', 'Toronto, ON', 'Remote', 'Offer', 'Referral', 25, undefined, 'Offer received, answer before Friday.'),
    make('Laurentide Games', 'Game Programmer Intern (Unity)', 'Québec, QC', 'OnSite', 'Wishlist', 'Indeed', 0, 6),
    make('Pacific Analytics', 'Machine Learning Intern', 'Vancouver, BC', 'Remote', 'Wishlist', 'LinkedIn', 0, 15),
  ]
}

function demoApi(): Api {
  const load = (): Application[] => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) return JSON.parse(raw) as Application[]
    } catch {
      /* storage unavailable: fall back to fresh seed */
    }
    return seed()
  }
  let data = load()
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
    } catch {
      /* ignore */
    }
  }
  const find = (id: number) => {
    const a = data.find((x) => x.id === id)
    if (!a) throw new ApiError(404, 'Not found')
    return a
  }
  const clean = (s?: string | null) => (s && s.trim() ? s.trim() : null)
  const validate = (i: ApplicationInput) => {
    const errors: Record<string, string[]> = {}
    if (!i.company?.trim()) errors.Company = ['The Company field is required.']
    if (!i.position?.trim()) errors.Position = ['The Position field is required.']
    if (i.postingUrl && !/^https?:\/\/\S+$/i.test(i.postingUrl.trim())) errors.PostingUrl = ['The PostingUrl field is not a valid URL.']
    if (Object.keys(errors).length) throw new ApiError(400, 'One or more validation errors occurred.', errors)
  }
  const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 120))

  // ---- optional sync from a private GitHub repo (read-only)
  let syncState: SyncState = { config: null, lastSync: null }
  try {
    const raw = localStorage.getItem(SYNC_KEY)
    if (raw) syncState = JSON.parse(raw) as SyncState
  } catch {
    /* ignore */
  }
  const saveSync = () => {
    try {
      localStorage.setItem(SYNC_KEY, JSON.stringify(syncState))
    } catch {
      /* ignore */
    }
  }
  async function fetchRemote(cfg: SyncConfig): Promise<Application[]> {
    const url = `https://api.github.com/repos/${cfg.repo.trim()}/contents/${cfg.path.trim().replace(/^\/+/, '')}`
    const res = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github.raw+json',
        Authorization: `Bearer ${cfg.token.trim()}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      cache: 'no-store',
    })
    if (res.status === 401) throw new ApiError(401, 'GitHub refused the token (expired or wrong).')
    if (res.status === 404) throw new ApiError(404, 'Repository or file not found — check the name and that the token can read it.')
    if (!res.ok) throw new ApiError(res.status, `GitHub error ${res.status}`)
    const body = (await res.json()) as Application[] | { applications: Application[] }
    const list = Array.isArray(body) ? body : body.applications
    if (!Array.isArray(list)) throw new ApiError(422, 'The file does not contain an applications list.')
    return list.map((a) => ({ ...a, history: a.history ?? [] }))
  }
  const sync: SyncApi = {
    state: () => ({ ...syncState }),
    async connect(config) {
      const list = await fetchRemote(config)
      syncState = { config, lastSync: new Date().toISOString() }
      saveSync()
      data = list
      save()
      return list.length
    },
    async pull() {
      if (!syncState.config) throw new ApiError(400, 'Not connected')
      const list = await fetchRemote(syncState.config)
      syncState.lastSync = new Date().toISOString()
      saveSync()
      data = list
      save()
      return list.length
    },
    disconnect() {
      syncState = { config: null, lastSync: null }
      saveSync()
      data = seed()
      save()
    },
  }

  return {
    mode: 'demo',
    async list(search) {
      const term = search?.trim().toLowerCase()
      const items = term
        ? data.filter((a) => [a.company, a.position, a.location ?? ''].some((f) => f.toLowerCase().includes(term)))
        : data
      return delay([...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)))
    },
    async create(input) {
      validate(input)
      const now = new Date().toISOString()
      const status = input.status ?? 'Wishlist'
      const app: Application = {
        id: Math.max(0, ...data.map((a) => a.id)) + 1,
        company: input.company.trim(), position: input.position.trim(), location: clean(input.location),
        workMode: input.workMode, status, source: clean(input.source), postingUrl: clean(input.postingUrl),
        notes: clean(input.notes), appliedOn: input.appliedOn || (status !== 'Wishlist' ? todayIso() : null),
        deadline: input.deadline || null, createdAt: now, updatedAt: now,
        history: [{ from: null, to: status, changedAt: now }],
      }
      data = [app, ...data]
      save()
      return delay(app)
    },
    async update(id, input) {
      validate(input)
      const a = find(id)
      Object.assign(a, {
        company: input.company.trim(), position: input.position.trim(), location: clean(input.location),
        workMode: input.workMode, source: clean(input.source), postingUrl: clean(input.postingUrl),
        notes: clean(input.notes), appliedOn: input.appliedOn || null, deadline: input.deadline || null,
        updatedAt: new Date().toISOString(),
      })
      save()
      return delay(a)
    },
    async changeStatus(id, status) {
      const a = find(id)
      if (a.status !== status) {
        const now = new Date().toISOString()
        a.history.push({ from: a.status, to: status, changedAt: now })
        a.status = status
        if (status !== 'Wishlist' && !a.appliedOn) a.appliedOn = todayIso()
        a.updatedAt = now
        save()
      }
      return delay(a)
    },
    async remove(id) {
      find(id)
      data = data.filter((a) => a.id !== id)
      save()
      await delay(null)
    },
    async stats() {
      return delay(computeStats(data, todayIso()))
    },
    reset() {
      if (syncState.config) {
        void sync.pull()
        return
      }
      data = seed()
      save()
    },
    sync,
  }
}

export const api: Api = import.meta.env.VITE_DEMO === 'true' ? demoApi() : httpApi(import.meta.env.VITE_API_URL ?? '')
