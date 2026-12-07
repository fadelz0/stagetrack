import { useState, type FormEvent } from 'react'
import { STATUSES, STATUS_LABEL, WORK_MODES, WORK_MODE_LABEL, type Application, type ApplicationInput } from '../types'

interface Props {
  initial?: Application
  onSubmit(input: ApplicationInput): Promise<void>
  onCancel(): void
  formatError(e: unknown): Record<string, string[]>
}

export function ApplicationForm({ initial, onSubmit, onCancel, formatError }: Props) {
  const [form, setForm] = useState<ApplicationInput>({
    company: initial?.company ?? '',
    position: initial?.position ?? '',
    location: initial?.location ?? '',
    workMode: initial?.workMode ?? 'OnSite',
    status: initial?.status ?? 'Wishlist',
    source: initial?.source ?? '',
    postingUrl: initial?.postingUrl ?? '',
    notes: initial?.notes ?? '',
    appliedOn: initial?.appliedOn ?? '',
    deadline: initial?.deadline ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState(false)

  const set = <K extends keyof ApplicationInput>(k: K, v: ApplicationInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const err = (k: string) => errors[k]?.[0]

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const payload: ApplicationInput = {
        ...form,
        appliedOn: form.appliedOn || null,
        deadline: form.deadline || null,
        postingUrl: form.postingUrl?.trim() || null,
      }
      if (initial) delete payload.status // status changes go through the board
      await onSubmit(payload)
    } catch (ex) {
      setErrors(formatError(ex))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="overlay" onClick={onCancel}>
      <form className="modal" onSubmit={submit} onClick={(e) => e.stopPropagation()} noValidate>
        <h2>{initial ? 'Edit application' : 'New application'}</h2>
        <div className="grid">
          <label>
            Company *
            <input value={form.company} onChange={(e) => set('company', e.target.value)} autoFocus />
            {err('Company') && <small className="error">{err('Company')}</small>}
          </label>
          <label>
            Position *
            <input value={form.position} onChange={(e) => set('position', e.target.value)} />
            {err('Position') && <small className="error">{err('Position')}</small>}
          </label>
          <label>
            Location
            <input value={form.location ?? ''} onChange={(e) => set('location', e.target.value)} placeholder="Québec, QC" />
          </label>
          <label>
            Work mode
            <select value={form.workMode} onChange={(e) => set('workMode', e.target.value as ApplicationInput['workMode'])}>
              {WORK_MODES.map((m) => <option key={m} value={m}>{WORK_MODE_LABEL[m]}</option>)}
            </select>
          </label>
          {!initial && (
            <label>
              Stage
              <select value={form.status} onChange={(e) => set('status', e.target.value as ApplicationInput['status'])}>
                {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </label>
          )}
          <label>
            Source
            <input value={form.source ?? ''} onChange={(e) => set('source', e.target.value)} placeholder="LinkedIn, referral…" />
          </label>
          <label>
            Applied on
            <input type="date" value={form.appliedOn ?? ''} onChange={(e) => set('appliedOn', e.target.value)} />
          </label>
          <label>
            Deadline
            <input type="date" value={form.deadline ?? ''} onChange={(e) => set('deadline', e.target.value)} />
          </label>
          <label className="wide">
            Posting URL
            <input value={form.postingUrl ?? ''} onChange={(e) => set('postingUrl', e.target.value)} placeholder="https://…" />
            {err('PostingUrl') && <small className="error">{err('PostingUrl')}</small>}
          </label>
          <label className="wide">
            Notes
            <textarea rows={4} value={form.notes ?? ''} onChange={(e) => set('notes', e.target.value)} />
          </label>
        </div>
        {err('_') && <p className="error">{err('_')}</p>}
        <div className="panel-actions">
          <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
          <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  )
}
