import {
  DEFAULT_ROUNDS,
  DEFAULT_SETTINGS,
  DEFAULT_TIMER,
  MAX_ROUNDS,
  MAX_TIMER_SECONDS,
  MIN_ROUNDS,
  MIN_TIMER_SECONDS,
} from './config'
import { MODE_IDS } from './modes'
import { clamp } from './rules'
import type {
  BusinessId,
  DilemmaChoice,
  EventChoice,
  FuelQuote,
  GameSettings,
  GameState,
  Quote,
  RoundRecord,
} from './types'

export function emptyGameState(settings: GameSettings = DEFAULT_SETTINGS): GameState {
  return { version: 1, settings, events: {}, dilemmas: {}, teams: {}, history: [], bots: {} }
}

function whole(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.round(clamp(n, min, max)) : fallback
}

/** Completa e corrige a configuração (partidas antigas não têm duração, timer nem modo). */
export function normalizeSettings(raw: Partial<GameSettings> | undefined): GameSettings {
  const s = { ...DEFAULT_SETTINGS, ...(raw ?? {}) }
  const timer = { ...DEFAULT_TIMER, ...(raw?.timer ?? {}) }
  return {
    ...s,
    rounds: whole(s.rounds, MIN_ROUNDS, MAX_ROUNDS, DEFAULT_ROUNDS),
    pace: s.pace !== false,
    mode: MODE_IDS.includes(s.mode) ? s.mode : DEFAULT_SETTINGS.mode,
    ...(s.startMonth === undefined ? {} : { startMonth: whole(s.startMonth, 1, 12, 1) }),
    timer: {
      enabled: timer.enabled === true,
      firstSeconds: whole(timer.firstSeconds, MIN_TIMER_SECONDS, MAX_TIMER_SECONDS, DEFAULT_TIMER.firstSeconds),
      otherSeconds: whole(timer.otherSeconds, MIN_TIMER_SECONDS, MAX_TIMER_SECONDS, DEFAULT_TIMER.otherSeconds),
    },
  }
}

/** O banco começa com `{}` e partidas antigas não têm os campos novos; garante o formato completo. */
export function normalizeState(raw: unknown): GameState {
  const s = (raw ?? {}) as Partial<GameState>
  return {
    version: 1,
    settings: normalizeSettings(s.settings),
    events: s.events ?? {},
    dilemmas: s.dilemmas ?? {},
    teams: s.teams ?? {},
    history: s.history ?? [],
    bots: s.bots ?? {},
    ...(s.quotes && { quotes: s.quotes }),
    ...(s.fuel && { fuel: s.fuel }),
  }
}

/** Tempo do timer para o mês (o mês 1 tem um tempo próprio). */
export function timerSecondsFor(settings: GameSettings, round: number): number {
  return round === 1 ? settings.timer.firstSeconds : settings.timer.otherSeconds
}

export function lastRecord(state: GameState): RoundRecord | undefined {
  return state.history[state.history.length - 1]
}

/** Desfaz o último fechamento: volta o estado das equipes para antes do mês. */
export function reopenLastMonth(state: GameState): GameState {
  const last = lastRecord(state)
  if (!last) return state
  return { ...state, teams: last.before, history: state.history.slice(0, -1) }
}

/** O que uma equipe precisa saber do mês para decidir: configuração, eventos e dilema. */
export interface MonthContext {
  settings: GameSettings
  events: Record<string, EventChoice>
  dilemma: DilemmaChoice
  /** Matéria-prima: cotações do mês (abertura e previsão). */
  quotes?: Partial<Record<BusinessId, Quote>>
  /** Transporte: combustível do mês (preço e previsão). */
  fuel?: FuelQuote
}

export function monthContext(state: GameState, round: number): MonthContext {
  return {
    settings: state.settings,
    events: state.events,
    dilemma: state.settings.dilemmas ? (state.dilemmas[round] ?? 'none') : 'none',
    quotes: state.quotes?.[round],
    fuel: state.fuel?.[round],
  }
}
