import { drawEvent } from '../engine/events'
import { reopenLastMonth } from '../engine/game'
import { closeMonth } from '../engine/simulate'
import type { EventChoice, GameState } from '../engine/types'
import { api, type GameRow } from './api'

export type EventOption = EventChoice | 'random'

type HostGame = Pick<GameRow, 'id' | 'round' | 'state'>

/** Abre o mês `next` com o evento escolhido (ou sorteado). */
export async function openRound(game: HostGame, hostToken: string, next: number, option: EventOption) {
  const event: EventChoice = option === 'random' ? drawEvent() : option
  const state: GameState = { ...game.state, events: { ...game.state.events, [next]: event } }
  await api.updateGame(game.id, hostToken, 'open', next, state)
  return event
}

/**
 * Fecha o mês atual: trava os envios, busca as decisões, roda o motor e grava o resultado.
 * Se algo falhar no meio, a partida fica em "closing" e basta chamar de novo.
 */
export async function closeRound(game: HostGame, hostToken: string): Promise<GameState> {
  await api.updateGame(game.id, hostToken, 'closing', game.round)
  const [teams, decisions] = await Promise.all([
    api.fetchTeams(game.id),
    api.getDecisions(game.id, hostToken, game.round),
  ])
  const state = closeMonth({
    gameId: game.id,
    round: game.round,
    event: game.state.events[game.round] ?? 'none',
    state: game.state,
    teams: teams.map((t) => ({ id: t.id, name: t.name })),
    decisions,
  })
  await api.updateGame(game.id, hostToken, 'results', game.round, state)
  return state
}

export function reopenRound(game: HostGame, hostToken: string) {
  return api.updateGame(game.id, hostToken, 'open', game.round, reopenLastMonth(game.state))
}

export function backToOpen(game: HostGame, hostToken: string) {
  return api.updateGame(game.id, hostToken, 'open', game.round)
}

export function finishGame(game: HostGame, hostToken: string) {
  return api.updateGame(game.id, hostToken, 'finished', game.round)
}

export function backToResults(game: HostGame, hostToken: string) {
  return api.updateGame(game.id, hostToken, 'results', game.round)
}

/** Link que devolve a equipe a um celular novo: /j/CODIGO#equipe=<id>:<token> */
export async function teamRecoveryUrl(origin: string, code: string, gameId: string, hostToken: string, teamId: string) {
  const t = await api.teamToken(gameId, hostToken, teamId)
  return { name: t.name, url: `${origin}/j/${code}#equipe=${t.team_id}:${t.token}` }
}
