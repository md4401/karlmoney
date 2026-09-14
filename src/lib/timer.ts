/** Timer do pregão guardado em `games.timer` (ver supabase/migrations/004_modes_timer.sql). */
export interface RoundTimer {
  round: number
  /** Tempo total, em segundos (cresce com o “+1 min”). */
  duration: number
  /** Rodando: horário (ISO) em que acaba. */
  deadline: string | null
  /** Pausado: segundos que faltavam. */
  remaining: number | null
}

export type TimerPhase = 'off' | 'running' | 'paused' | 'expired'

export interface TimerView {
  phase: TimerPhase
  /** Segundos que faltam (0 quando acabou). */
  seconds: number
  duration: number
}

export const TIMER_OFF: TimerView = { phase: 'off', seconds: 0, duration: 0 }

/** Segundos no último minuto (amarelo) e nos últimos 30 s (vermelho). */
export const TIMER_WARN_SECONDS = 60
export const TIMER_DANGER_SECONDS = 30

/** Lê horários do Postgres, que podem vir com microssegundos (alguns navegadores só aceitam milissegundos). */
export function parseTime(iso: string): number {
  return Date.parse(iso.replace(/(\.\d{3})\d+/, '$1'))
}

/** O que mostrar agora. `nowMs` é o horário do servidor. */
export function timerView(timer: RoundTimer | null | undefined, status: string, round: number, nowMs: number): TimerView {
  if (!timer || status !== 'open' || timer.round !== round) return TIMER_OFF
  if (!timer.deadline) {
    return timer.remaining == null
      ? TIMER_OFF
      : { phase: 'paused', seconds: Math.max(0, Math.ceil(timer.remaining)), duration: timer.duration }
  }
  const seconds = Math.max(0, Math.ceil((parseTime(timer.deadline) - nowMs) / 1000))
  return { phase: seconds > 0 ? 'running' : 'expired', seconds, duration: timer.duration }
}

export function timerLevel(view: TimerView): 'normal' | 'warn' | 'danger' {
  if (view.phase === 'expired') return 'danger'
  if (view.phase !== 'running') return 'normal'
  return view.seconds <= TIMER_DANGER_SECONDS ? 'danger' : view.seconds <= TIMER_WARN_SECONDS ? 'warn' : 'normal'
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 125 → "02:05"; 3725 → "1:02:05". */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

/** 900 → "15 min"; 90 → "1 min 30 s". */
export function minutesText(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return s ? `${m} min ${s} s` : `${m} min`
}
