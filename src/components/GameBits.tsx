import { QRCodeSVG } from 'qrcode.react'
import { FIRST_DILEMMA_ROUND, INTENSITY } from '../engine/config'
import { DILEMMAS, DILEMMA_IDS } from '../engine/dilemmas'
import { EVENTS, EVENT_IDS, activeEvents } from '../engine/events'
import type { GameSettings, GameState, Intensity } from '../engine/types'
import type { TeamRow } from '../lib/api'
import type { DilemmaOption, EventOption } from '../lib/hostActions'
import { TickerTag } from './Market'
import { Segmented } from './ui'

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

/** Plantão de notícias: eventos em vigor no mês (com quantos meses faltam) e o dilema do mês. */
export function MonthBanner({ state, round, hideDilemma }: { state: GameState; round: number; hideDilemma?: boolean }) {
  const active = activeEvents(state.events, round)
  const dilemma = state.settings.dilemmas ? state.dilemmas[round] : undefined
  const intensity = INTENSITY[state.settings.intensity]
  return (
    <section className="plantao">
      <div className="plantao-head">
        <span className="live-dot" />
        <span className="grow">Plantão · notícias do mercado</span>
        <span className="plantao-round">Mês {round}</span>
      </div>
      {active.length === 0 ? (
        <div className="news calm">
          <div className="news-title">Mercado calmo: nenhum evento neste mês</div>
        </div>
      ) : (
        active.map((a) => (
          <div key={a.id} className="news">
            <div className="news-kicker">
              {a.start === round ? 'Urgente' : 'Continua'}
              {a.event.duration > 1 ? ` · mês ${a.month} de ${a.event.duration}` : ''}
            </div>
            <div className="news-title">{a.event.label}</div>
            <div className="mono small-text">{a.event.effects}</div>
          </div>
        ))
      )}
      {active.length > 0 && intensity.factor !== 1 && (
        <p className="hint plantao-note">
          Intensidade {intensity.label.toLowerCase()}: efeitos ×{String(intensity.factor).replace('.', ',')}.
        </p>
      )}
      {!hideDilemma && dilemma && dilemma !== 'none' && (
        <div className="news dilemma">
          <div className="news-kicker">Dilema do mês · cada equipe decide</div>
          <div className="news-title">{DILEMMAS[dilemma].label}</div>
          <div className="small-text">{DILEMMAS[dilemma].summary}</div>
        </div>
      )}
    </section>
  )
}

function EventPicker({
  value,
  onChange,
  state,
  round,
}: {
  value: EventOption
  onChange: (value: EventOption) => void
  state: GameState
  round: number
}) {
  const running = activeEvents(state.events, round).filter((a) => a.start < round)
  const selected = value !== 'random' && value !== 'none' ? EVENTS[value] : null
  return (
    <label className="field">
      <span className="field-label">Evento que começa no mês {round}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as EventOption)}>
        <option value="random">Sortear evento</option>
        <option value="none">Sem evento novo</option>
        {EVENT_IDS.map((id) => {
          const active = running.some((a) => a.id === id)
          return (
            <option key={id} value={id} disabled={active}>
              {EVENTS[id].label}
              {EVENTS[id].duration > 1 ? ` (${EVENTS[id].duration} meses)` : ''}
              {active ? ' — já em andamento' : ''}
            </option>
          )
        })}
      </select>
      {selected && <span className="hint">{selected.effects}</span>}
      {running.length > 0 && <span className="hint">Continuam: {running.map((a) => a.event.label).join(', ')}</span>}
    </label>
  )
}

function DilemmaPicker({
  value,
  onChange,
  state,
  round,
}: {
  value: DilemmaOption
  onChange: (value: DilemmaOption) => void
  state: GameState
  round: number
}) {
  const used = Object.values(state.dilemmas)
  const selected = value !== 'random' && value !== 'none' ? DILEMMAS[value] : null
  return (
    <label className="field">
      <span className="field-label">Dilema do mês {round}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as DilemmaOption)}>
        <option value="random">Sortear dilema</option>
        <option value="none">Sem dilema</option>
        {DILEMMA_IDS.map((id) => (
          <option key={id} value={id} disabled={DILEMMAS[id].maxRound < round}>
            {DILEMMAS[id].label}
            {used.includes(id) ? ' (já usado)' : ''}
          </option>
        ))}
      </select>
      {selected && <span className="hint">{selected.summary}</span>}
    </label>
  )
}

/** O que o organizador escolhe antes de abrir o próximo mês. */
export function NextMonthControls({
  state,
  next,
  event,
  onEvent,
  dilemma,
  onDilemma,
}: {
  state: GameState
  next: number
  event: EventOption
  onEvent: (value: EventOption) => void
  dilemma: DilemmaOption
  onDilemma: (value: DilemmaOption) => void
}) {
  const dilemmaPossible = state.settings.dilemmas && next >= FIRST_DILEMMA_ROUND
  if (state.settings.eventMode === 'auto') {
    return (
      <p className="hint">
        Modo automático: {dilemmaPossible ? 'o evento e o dilema serão sorteados' : 'o evento será sorteado'} ao abrir o
        mês {next}.
      </p>
    )
  }
  return (
    <div className="fields">
      <EventPicker value={event} onChange={onEvent} state={state} round={next} />
      {dilemmaPossible && <DilemmaPicker value={dilemma} onChange={onDilemma} state={state} round={next} />}
    </div>
  )
}

export function EventSettings({
  settings,
  onChange,
  disabled,
}: {
  settings: GameSettings
  onChange: (settings: GameSettings) => void
  disabled?: boolean
}) {
  const set = (patch: Partial<GameSettings>) => onChange({ ...settings, ...patch })
  return (
    <div className="fields">
      <Segmented
        label="Eventos"
        value={settings.eventMode}
        options={[
          ['auto', 'Automático'],
          ['manual', 'Manual'],
        ]}
        onChange={(eventMode) => set({ eventMode })}
        disabled={disabled}
        hint={
          settings.eventMode === 'auto'
            ? 'O evento e o dilema de cada mês são sorteados.'
            : 'Você escolhe o evento e o dilema de cada mês (ou sorteia).'
        }
      />
      <Segmented
        label="Intensidade"
        value={settings.intensity}
        options={Object.entries(INTENSITY).map(([id, v]) => [id as Intensity, v.label])}
        onChange={(intensity) => set({ intensity })}
        disabled={disabled}
        hint="Multiplica os efeitos dos eventos e dos imprevistos (×0,5, ×1 ou ×1,5)."
      />
      <Segmented
        label="Sorte e azar por equipe"
        value={settings.luck ? 'on' : 'off'}
        options={[
          ['on', 'Ligado'],
          ['off', 'Desligado'],
        ]}
        onChange={(v) => set({ luck: v === 'on' })}
        disabled={disabled}
        hint="Imprevistos sorteados para cada equipe no fechamento, e o seguro."
      />
      <Segmented
        label="Dilemas"
        value={settings.dilemmas ? 'on' : 'off'}
        options={[
          ['on', 'Ligado'],
          ['off', 'Desligado'],
        ]}
        onChange={(v) => set({ dilemmas: v === 'on' })}
        disabled={disabled}
        hint={`Uma escolha extra para as equipes, a partir do mês ${FIRST_DILEMMA_ROUND}.`}
      />
    </div>
  )
}

export function TeamList({
  teams,
  round,
  tickers,
  onRemove,
  onRecover,
  busy,
}: {
  teams: TeamRow[]
  round: number
  tickers?: Record<string, string>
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
            <span className="stock-name">
              {tickers?.[t.id] && <TickerTag>{tickers[t.id]}</TickerTag>}
              <span className="team-name">{t.name}</span>
            </span>
            <span className="row">
              {round > 0 && (
                <span className={`status-dot ${sent ? 'up' : 'muted'}`}>
                  {sent ? `✓ ${t.last_submit_by ?? 'enviou'}` : '… aguardando'}
                </span>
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
