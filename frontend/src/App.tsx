import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, ApiError } from './api'
import { ApplicationForm } from './components/ApplicationForm'
import { Board } from './components/Board'
import { DetailPanel } from './components/DetailPanel'
import { StatsBar } from './components/StatsBar'
import type { Application, ApplicationInput, Stats, Status } from './types'

export default function App() {
  const [apps, setApps] = useState<Application[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Application | 'new' | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const refresh = useCallback(async (q = search) => {
    try {
      const [list, s] = await Promise.all([api.list(q), api.stats()])
      setApps(list)
      setStats(s)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? `Could not reach the API (${e.message}).` : 'Could not reach the API.')
    } finally {
      setLoading(false)
    }
  }, [search])

  useEffect(() => {
    const t = setTimeout(() => void refresh(search), 200)
    return () => clearTimeout(t)
  }, [search, refresh])

  const selected = useMemo(() => apps.find((a) => a.id === selectedId) ?? null, [apps, selectedId])

  async function move(id: number, status: Status) {
    // optimistic update so the card lands instantly
    setApps((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)))
    try {
      await api.changeStatus(id, status)
    } finally {
      await refresh()
    }
  }

  async function save(input: ApplicationInput, existing?: Application) {
    if (existing) await api.update(existing.id, input)
    else await api.create(input)
    setEditing(null)
    await refresh()
  }

  async function remove(app: Application) {
    if (!window.confirm(`Delete the application to ${app.company}?`)) return
    await api.remove(app.id)
    setSelectedId(null)
    await refresh()
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>◆</span>
          <div>
            <h1>StageTrack</h1>
            <p className="tagline">Internship &amp; job application tracker</p>
          </div>
          {api.mode === 'demo' && <span className="badge-demo" title="Data is stored in your browser">Demo mode</span>}
        </div>
        <div className="actions">
          <input
            className="search"
            type="search"
            placeholder="Search company, role, city…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search applications"
          />
          {api.reset && (
            <button className="btn ghost" onClick={() => { api.reset?.(); void refresh() }}>
              Reset demo
            </button>
          )}
          <button className="btn primary" onClick={() => setEditing('new')}>+ New application</button>
        </div>
      </header>

      {error && <div className="alert">{error}</div>}
      {stats && <StatsBar stats={stats} onOpen={setSelectedId} />}

      {loading ? (
        <div className="empty">Loading…</div>
      ) : (
        <Board apps={apps} onMove={move} onOpen={(a) => setSelectedId(a.id)} />
      )}

      {selected && (
        <DetailPanel
          app={selected}
          onClose={() => setSelectedId(null)}
          onEdit={() => setEditing(selected)}
          onDelete={() => remove(selected)}
          onMove={(s) => move(selected.id, s)}
        />
      )}

      {editing && (
        <ApplicationForm
          initial={editing === 'new' ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSubmit={(input) => save(input, editing === 'new' ? undefined : editing)}
          formatError={(e) => (e instanceof ApiError ? e.details : { _: [String(e)] })}
        />
      )}

      <footer className="footer">
        ASP.NET Core 8 · EF Core · PostgreSQL · React · TypeScript ·{' '}
        <a href="https://github.com/fadelz0/stagetrack" target="_blank" rel="noreferrer">Source on GitHub</a>
      </footer>
    </div>
  )
}
