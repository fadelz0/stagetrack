import { useState, type FormEvent } from 'react'
import type { SyncApi } from '../api'

interface Props {
  sync: SyncApi
  onClose(): void
  onSynced(): void
}

/**
 * Connects the in-browser board to a JSON file in a private GitHub repository.
 * The token never leaves the browser: it is only sent to api.github.com.
 */
export function SyncDialog({ sync, onClose, onSynced }: Props) {
  const state = sync.state()
  const [repo, setRepo] = useState(state.config?.repo ?? '')
  const [path, setPath] = useState(state.config?.path ?? 'applications.json')
  const [token, setToken] = useState(state.config?.token ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await sync.connect({ repo, path, token })
      onSynced()
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : String(ex))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <form className="modal" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <h2>Use my own data</h2>
        <p className="muted small">
          Load your applications from a JSON file in a <strong>private</strong> GitHub repository. Create a{' '}
          <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">fine-grained token</a>{' '}
          limited to that repository with <em>Contents: Read-only</em>. The token stays in this browser and is only sent to
          api.github.com. Changes you make here are local; the next sync replaces them with the file.
        </p>
        <div className="grid">
          <label>
            Repository (owner/name)
            <input value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="your-name/stagetrack-data" required />
          </label>
          <label>
            File
            <input value={path} onChange={(e) => setPath(e.target.value)} required />
          </label>
          <label className="wide">
            Token
            <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" required autoComplete="off" />
          </label>
        </div>
        {error && <p className="error">{error}</p>}
        <div className="panel-actions">
          {state.config && (
            <button type="button" className="btn danger" onClick={() => { sync.disconnect(); onSynced() }}>
              Disconnect
            </button>
          )}
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Connecting…' : 'Connect & sync'}</button>
        </div>
      </form>
    </div>
  )
}
