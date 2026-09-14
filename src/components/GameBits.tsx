import { QRCodeSVG } from 'qrcode.react'
import { EVENTS, EVENT_IDS, getEvent } from '../engine/events'
import type { EventChoice } from '../engine/types'
import type { TeamRow } from '../lib/api'
import type { EventOption } from '../lib/hostActions'

export function joinUrl(code: string): string {
  return `${window.location.origin}/j/${code}`
}

export function QrPanel({ code, size = 200 }: { code: string; size?: number }) {
  const url = joinUrl(code)
  return (
    <div className="qr">
      <div className="qr-box">
        <QRCodeSVG value={url} size={size} marginSize={0} />
      </div>
      <div className="code">{code}</div>
      <div className="muted mono small-text break">{url.replace(/^https?:\/\//, '')}</div>
    </div>
  )
}

export function EventBanner({ event, round }: { event: EventChoice | undefined; round: number }) {
  const ev = getEvent(event)
  return (
    <div className={`event ${ev ? '' : 'none'}`}>
      <div className="event-kicker">Evento do mês {round}</div>
      <div className="event-title">{ev ? ev.label : 'Sem evento'}</div>
      {ev && <div className="mono small-text">{ev.effects}</div>}
    </div>
  )
}

export function EventPicker({ value, onChange }: { value: EventOption; onChange: (value: EventOption) => void }) {
  const selected = value !== 'random' ? getEvent(value) : null
  return (
    <label className="field">
      <span className="field-label">Evento do próximo mês</span>
      <select value={value} onChange={(e) => onChange(e.target.value as EventOption)}>
        <option value="random">Sortear evento</option>
        <option value="none">Sem evento</option>
        {EVENT_IDS.map((id) => (
          <option key={id} value={id}>
            {EVENTS[id].label}
          </option>
        ))}
      </select>
      {selected && <span className="hint">{selected.effects}</span>}
    </label>
  )
}

export function TeamList({
  teams,
  round,
  onRemove,
  onRecover,
  busy,
}: {
  teams: TeamRow[]
  round: number
  onRemove?: (team: TeamRow) => void
  onRecover?: (team: TeamRow) => void
  busy?: boolean
}) {
  if (!teams.length) return <p className="muted">Nenhuma equipe ainda.</p>
  // Durante o mês, quem ainda não enviou aparece primeiro.
  const sorted =
    round > 0
      ? [...teams].sort((a, b) => Number(a.submitted_round === round) - Number(b.submitted_round === round))
      : teams
  return (
    <ul className={`team-list ${teams.length > 8 ? 'many' : ''}`}>
      {sorted.map((t) => {
        const sent = round > 0 && t.submitted_round === round
        return (
          <li key={t.id}>
            <span className="team-name">{t.name}</span>
            <span className="row">
              {round > 0 && (
                <span className={`status-dot ${sent ? 'up' : 'muted'}`}>{sent ? '✓ enviou' : '… aguardando'}</span>
              )}
              {onRecover && (
                <button type="button" className="btn small ghost" disabled={busy} onClick={() => onRecover(t)}>
                  Link
                </button>
              )}
              {onRemove && (
                <button type="button" className="btn small ghost danger" disabled={busy} onClick={() => onRemove(t)}>
                  Remover
                </button>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
