import { DEFAULT_SETTINGS } from './config'
import type { DilemmaChoice, EventChoice, GameSettings, GameState, RoundRecord } from './types'

export function emptyGameState(settings: GameSettings = DEFAULT_SETTINGS): GameState {
  return { version: 1, settings, events: {}, dilemmas: {}, teams: {}, history: [] }
}

/** O banco começa com `{}` e partidas antigas não têm os campos novos; garante o formato completo. */
export function normalizeState(raw: unknown): GameState {
  const s = (raw ?? {}) as Partial<GameState>
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS, ...(s.settings ?? {}) },
    events: s.events ?? {},
    dilemmas: s.dilemmas ?? {},
    teams: s.teams ?? {},
    history: s.history ?? [],
  }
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
}

export function monthContext(state: GameState, round: number): MonthContext {
  return {
    settings: state.settings,
    events: state.events,
    dilemma: state.settings.dilemmas ? (state.dilemmas[round] ?? 'none') : 'none',
  }
}
