import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, ApiError } from './api'
import { ApplicationForm } from './components/ApplicationForm'
import { Board } from './components/Board'
import { DetailPanel } from './components/DetailPanel'
import { StatsBar } from './components/StatsBar'
import { SyncDialog } from './components/SyncDialog'
import type { Application, ApplicationInput, Stats, Status } from './types'

export default function App() {
  const [apps, setApps] = useState<Application[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Application | 'new' | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [syncOpen, setSyncOpen] = useState(false)
  const [syncInfo, setSyncInfo] = useState(() => api.sync?.state() ?? null)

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

  // Personal mode: refresh from the private repo once per page load.
  useEffect(() => {
    if (!api.sync?.state().config) return
    api.sync
      .pull()
      .then(() => { setSyncInfo(api.sync!.state()); return refresh() })
      .catch((e: Error) => setError(`Sync failed: ${e.message}`))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function pullNow() {
    try {
      await api.sync?.pull()
      setSyncInfo(api.sync?.state() ?? null)
      await refresh()
    } catch (e) {
      setError(`Sync failed: ${(e as Error).message}`)
    }
  }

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
          {api.mode === 'demo' && !syncInfo?.config && <span className="badge-demo" title="Data is stored in your browser">Demo mode</span>}
          {syncInfo?.config && (
            <span className="badge-sync" title={`Synced from ${syncInfo.config.repo}`}>
              ● My data{syncInfo.lastSync ? ` · ${new Date(syncInfo.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
            </span>
          )}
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
          {api.sync && syncInfo?.config && (
            <button className="btn ghost" onClick={() => void pullNow()} title="Reload from GitHub">⟳ Sync</button>
          )}
          {api.sync && (
            <button className="btn ghost" onClick={() => setSyncOpen(true)}>
              {syncInfo?.config ? 'Data source' : 'Use my data'}
            </button>
          )}
          {api.reset && !syncInfo?.config && (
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

      {syncOpen && api.sync && (
        <SyncDialog
          sync={api.sync}
          onClose={() => setSyncOpen(false)}
          onSynced={() => { setSyncOpen(false); setSyncInfo(api.sync!.state()); setError(null); void refresh() }}
        />
      )}

      <footer className="footer">
        ASP.NET Core 8 · EF Core · PostgreSQL · React · TypeScript ·{' '}
        <a href="https://github.com/fadelz0/stagetrack" target="_blank" rel="noreferrer">Source on GitHub</a>
      </footer>
    </div>
  )
}
