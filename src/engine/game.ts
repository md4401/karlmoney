import type { GameState, RoundRecord } from './types'

export function emptyGameState(): GameState {
  return { version: 1, events: {}, teams: {}, history: [] }
}

/** O banco começa com `{}`; garante o formato completo. */
export function normalizeState(raw: unknown): GameState {
  const s = (raw ?? {}) as Partial<GameState>
  return {
    version: 1,
    events: s.events ?? {},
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
