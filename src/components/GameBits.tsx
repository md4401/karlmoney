import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState, type ReactNode } from 'react'
import { BOT_LEVELS } from '../engine/bots'
import { MONTH_NAMES, calendarMonth, currentMonth, monthLabel, usesCalendar } from '../engine/calendar'
import {
  BUSINESSES,
  DURATION_PRESETS,
  FIRST_DILEMMA_ROUND,
  INTENSITY,
  MAX_ROUNDS,
  MIN_ROUNDS,
} from '../engine/config'
import { dilemmaAllowed, dilemmaDef } from '../engine/dilemmas'
import { clamp } from '../engine/rules'
import { EVENTS, activeEvents } from '../engine/events'
import { MODES, MODE_IDS, modeConfig } from '../engine/modes'
import { describePace, paceFor, paceSummary } from '../engine/pace'
import { seasonIndex } from '../engine/sectors/retail'
import type { BotConfig, GameSettings, GameState, Intensity, ModeId } from '../engine/types'
import type { TeamRow } from '../lib/api'
import { money2 } from '../lib/format'
import type { DilemmaOption, EventOption } from '../lib/hostActions'
import { TickerTag } from './Market'
import { Segmented } from './ui'

/** Multiplicador com vírgula: 1.25 → "1,25". */
const calendarTimes = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',')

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

/** Notícias do mês: eventos em vigor no mês (com quantos meses faltam) e o dilema do mês. */
export function MonthBanner({ state, round, hideDilemma }: { state: GameState; round: number; hideDilemma?: boolean }) {
  const active = activeEvents(state.events, round)
  const dilemma = state.settings.dilemmas ? state.dilemmas[round] : undefined
  const intensity = INTENSITY[state.settings.intensity]
  const pace = describePace(paceFor(state.settings, round))
  const quotes = state.quotes?.[round]
  const fuel = state.fuel?.[round]
  return (
    <section className="month-news">
      <div className="month-news-head">
        <span className="live-dot" />
        <span className="grow">Notícias do mês</span>
        <span className="month-news-round">{monthLabel(state.settings, round)}</span>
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
      {quotes && (
        <div className="news quotes">
          <div className="news-kicker">Cotações do mês · hoje e previsão para o mês {round + 1}</div>
          <div className="quote-table">
            {modeConfig(state.settings.mode).businesses.map((id) => {
              const q = quotes[id]
              if (!q) return null
              const tone = q.forecast > q.open ? 'up' : q.forecast < q.open ? 'down' : 'muted'
              return (
                <div key={id} className="quote-row">
                  <span className="small-text">{BUSINESSES[id].label}</span>
                  <span className="mono">{money2(q.open)}</span>
                  <span className={`mono small-text ${tone}`}>{money2(q.forecast)}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
      {fuel && (
        <div className="news quotes">
          <div className="news-kicker">Combustível · hoje e previsão para o mês {round + 1}</div>
          <div className="quote-table">
            <div className="quote-row">
              <span className="small-text">Litro</span>
              <span className="mono">{money2(fuel.price)}</span>
              <span
                className={`mono small-text ${
                  fuel.forecast > fuel.price ? 'down' : fuel.forecast < fuel.price ? 'up' : 'muted'
                }`}
              >
                {money2(fuel.forecast)}
              </span>
            </div>
          </div>
        </div>
      )}
      {usesCalendar(state.settings) && (
        <div className="news quotes">
          <div className="news-kicker">
            Calendário · {MONTH_NAMES[calendarMonth(state.settings, round) - 1]}:{' '}
            {modeConfig(state.settings.mode).calendarDates?.[calendarMonth(state.settings, round)]}
          </div>
          <div className="quote-table">
            {modeConfig(state.settings.mode).businesses.map((id) => {
              const now = seasonIndex(BUSINESSES[id], calendarMonth(state.settings, round))
              const next = seasonIndex(BUSINESSES[id], calendarMonth(state.settings, round + 1))
              const tone = next > now ? 'up' : next < now ? 'down' : 'muted'
              return (
                <div key={id} className="quote-row">
                  <span className="small-text">{BUSINESSES[id].label}</span>
                  <span className="mono">×{calendarTimes(now)}</span>
                  <span className={`mono small-text ${tone}`}>×{calendarTimes(next)}</span>
                </div>
              )
            })}
          </div>
          <p className="hint">
            Procura de cada negócio neste mês e em {MONTH_NAMES[calendarMonth(state.settings, round + 1) - 1]} (1 = normal).
          </p>
        </div>
      )}
      {pace && (
        <div className={`news pace ${pace.tone}`}>
          <div className="news-kicker">{pace.kicker}</div>
          <div className="news-title">{pace.title}</div>
          <div className="mono small-text">{pace.effects}</div>
        </div>
      )}
      {active.length > 0 && intensity.factor !== 1 && (
        <p className="hint month-news-note">
          Intensidade {intensity.label.toLowerCase()}: efeitos ×{String(intensity.factor).replace('.', ',')}.
        </p>
      )}
      {!hideDilemma && dilemma && dilemma !== 'none' && (
        <div className="news dilemma">
          <div className="news-kicker">Dilema do mês · cada equipe decide</div>
          <div className="news-title">{dilemmaDef(dilemma, state.settings.mode).label}</div>
          <div className="small-text">{dilemmaDef(dilemma, state.settings.mode).summary}</div>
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
        {modeConfig(state.settings.mode).events.map((id) => {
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
  const mode = state.settings.mode
  const used = Object.values(state.dilemmas)
  const selected = value !== 'random' && value !== 'none' ? dilemmaDef(value, mode) : null
  return (
    <label className="field">
      <span className="field-label">Dilema do mês {round}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as DilemmaOption)}>
        <option value="random">Sortear dilema</option>
        <option value="none">Sem dilema</option>
        {modeConfig(mode).dilemmas.map((id) => (
          <option key={id} value={id} disabled={!dilemmaAllowed(id, round, state.settings.rounds)}>
            {dilemmaDef(id, mode).label}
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

/** Campo numérico que só grava ao sair do campo (ou Enter), para não mandar cada tecla ao servidor. */
function CommitNumber({
  label,
  value,
  min,
  max,
  hint,
  disabled,
  onCommit,
}: {
  label: string
  value: number
  min: number
  max: number
  hint?: ReactNode
  disabled?: boolean
  onCommit: (value: number) => void
}) {
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])

  function commit() {
    const n = Number(text.replace(',', '.'))
    const next = Number.isFinite(n) && text.trim() !== '' ? Math.round(clamp(n, min, max)) : value
    setText(String(next))
    if (next !== value) onCommit(next)
  }

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <div className="input-wrap">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={1}
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      </div>
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

/** Modo de jogo: cada um tem negócios, eventos e regras próprios. */
export function ModeSettings({
  mode,
  onChange,
  disabled,
}: {
  mode: ModeId
  onChange: (mode: ModeId) => void
  disabled?: boolean
}) {
  return (
    <div className="field mode-field">
      <span className="field-label">Modo de jogo</span>
      <div className="cards">
        {MODE_IDS.map((id) => {
          const m = MODES[id]
          return (
            <button
              type="button"
              key={id}
              className={`card-option mode-option ${mode === id ? 'active' : ''}`}
              disabled={disabled}
              onClick={() => mode !== id && onChange(id)}
            >
              <strong>
                <span className="mode-icon" aria-hidden>
                  {m.icon}
                </span>{' '}
                {m.label}
              </strong>
              <span className="small-text">{m.tagline}</span>
              <span className="hint">{m.businesses.map((b) => BUSINESSES[b].label).join(' · ')}</span>
              {m.rules.map((rule) => (
                <span key={rule} className="hint">
                  • {rule}
                </span>
              ))}
            </button>
          )
        })}
      </div>
      <span className="hint">Todas as equipes jogam no mesmo modo. Só dá para mudar antes do mês 1.</span>
    </div>
  )
}

type DurationId = (typeof DURATION_PRESETS)[number]['id'] | 'custom'

/** Duração da partida: rápido, médio, longo ou personalizado. */
export function RoundsSettings({
  rounds,
  onChange,
  disabled,
}: {
  rounds: number
  onChange: (rounds: number) => void
  disabled?: boolean
}) {
  const preset = DURATION_PRESETS.find((m) => m.rounds === rounds)
  const [custom, setCustom] = useState(!preset)
  const duration: DurationId = custom || !preset ? 'custom' : preset.id
  return (
    <div className="stack-sm">
      <Segmented<DurationId>
        label="Duração da partida"
        value={duration}
        options={[
          ...DURATION_PRESETS.map((m): [DurationId, string] => [m.id, `${m.label} (${m.rounds})`]),
          ['custom', 'Outro'],
        ]}
        onChange={(v) => {
          if (v === 'custom') {
            setCustom(true)
            return
          }
          setCustom(false)
          onChange(DURATION_PRESETS.find((m) => m.id === v)!.rounds)
        }}
        disabled={disabled}
        hint={duration === 'custom' ? undefined : `${rounds} meses. Só dá para mudar antes do mês 1.`}
      />
      {duration === 'custom' && (
        <CommitNumber
          label="Quantos meses"
          value={rounds}
          min={MIN_ROUNDS}
          max={MAX_ROUNDS}
          disabled={disabled}
          onCommit={onChange}
          hint={`De ${MIN_ROUNDS} a ${MAX_ROUNDS} meses. Só dá para mudar antes do mês 1.`}
        />
      )}
    </div>
  )
}

/** Modos com datas: mês do calendário em que a partida começa. */
export function CalendarSettings({
  startMonth,
  onChange,
  disabled,
}: {
  startMonth: number | undefined
  onChange: (month: number) => void
  disabled?: boolean
}) {
  const value = startMonth ?? currentMonth()
  return (
    <label className="field">
      <span className="field-label">Mês de início</span>
      <div className="input-wrap">
        <select value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))}>
          {MONTH_NAMES.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <span className="hint">
        O mês 1 da partida é {MONTH_NAMES[value - 1]}. As datas comemorativas seguem o calendário. Só dá para mudar antes
        do mês 1.
      </span>
    </label>
  )
}

export function EventSettings({
  settings,
  onChange,
  disabled,
  allowRounds,
}: {
  settings: GameSettings
  onChange: (settings: GameSettings) => void
  disabled?: boolean
  /** Modo e duração só mudam antes de abrir o mês 1. */
  allowRounds?: boolean
}) {
  const set = (patch: Partial<GameSettings>) => onChange({ ...settings, ...patch })
  const setTimer = (patch: Partial<GameSettings['timer']>) => set({ timer: { ...settings.timer, ...patch } })
  const mode = modeConfig(settings.mode)
  return (
    <div className="fields">
      {allowRounds ? (
        <ModeSettings
          mode={settings.mode}
          onChange={(id) => set({ mode: id, startMonth: settings.startMonth ?? currentMonth() })}
          disabled={disabled}
        />
      ) : (
        <div className="field">
          <span className="field-label">Modo de jogo</span>
          <span className="mono">
            {mode.icon} {mode.label}
          </span>
        </div>
      )}
      {allowRounds ? (
        <RoundsSettings rounds={settings.rounds} onChange={(rounds) => set({ rounds })} disabled={disabled} />
      ) : (
        <div className="field">
          <span className="field-label">Duração da partida</span>
          <span className="mono">{settings.rounds} meses</span>
        </div>
      )}
      {usesCalendar(settings) &&
        (allowRounds ? (
          <CalendarSettings
            startMonth={settings.startMonth}
            onChange={(startMonth) => set({ startMonth })}
            disabled={disabled}
          />
        ) : (
          <div className="field">
            <span className="field-label">Mês de início</span>
            <span className="mono">{MONTH_NAMES[calendarMonth(settings, 1) - 1]}</span>
          </div>
        ))}
      <Segmented
        label="Ritmo pela duração"
        value={settings.pace ? 'on' : 'off'}
        options={[
          ['on', 'Ligado'],
          ['off', 'Desligado'],
        ]}
        onChange={(v) => set({ pace: v === 'on' })}
        disabled={disabled}
        hint={
          settings.pace
            ? paceSummary(settings.rounds)
            : 'Todos os meses seguem as mesmas regras, qualquer que seja a duração.'
        }
      />
      <div className="stack-sm">
        <Segmented
          label="Timer de cada mês"
          value={settings.timer.enabled ? 'on' : 'off'}
          options={[
            ['off', 'Sem timer'],
            ['on', 'Com timer'],
          ]}
          onChange={(v) => setTimer({ enabled: v === 'on' })}
          disabled={disabled}
          hint={
            settings.timer.enabled
              ? 'Começa ao abrir cada mês. Quando zera, as decisões travam e o mês fecha sozinho.'
              : 'Você fecha cada mês quando quiser.'
          }
        />
        {settings.timer.enabled && (
          <div className="fields">
            <CommitNumber
              label="Mês 1 (minutos)"
              value={Math.round(settings.timer.firstSeconds / 60)}
              min={1}
              max={120}
              disabled={disabled}
              onCommit={(m) => setTimer({ firstSeconds: m * 60 })}
              hint="Escolha do negócio."
            />
            <CommitNumber
              label="Outros meses (minutos)"
              value={Math.round(settings.timer.otherSeconds / 60)}
              min={1}
              max={120}
              disabled={disabled}
              onCommit={(m) => setTimer({ otherSeconds: m * 60 })}
            />
          </div>
        )}
      </div>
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
  bots,
}: {
  teams: TeamRow[]
  round: number
  tickers?: Record<string, string>
  onRemove?: (team: TeamRow) => void
  onRecover?: (team: TeamRow) => void
  busy?: boolean
  /** Bots da partida: mostram o nível e não têm link de recuperação. */
  bots?: Record<string, BotConfig>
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
        const bot = bots?.[t.id]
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
              {bot && <span className="chip bot">{BOT_LEVELS[bot.level].label}</span>}
              {onRecover && !bot && (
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
