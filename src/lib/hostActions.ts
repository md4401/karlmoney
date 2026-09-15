import { FIRST_DILEMMA_ROUND } from '../engine/config'
import { drawDilemma } from '../engine/dilemmas'
import { drawEvent } from '../engine/events'
import { reopenLastMonth, timerSecondsFor } from '../engine/game'
import { closeMonth } from '../engine/simulate'
import type { DilemmaChoice, EventChoice, GameSettings, GameState } from '../engine/types'
import { api, type GameRow } from './api'

export type EventOption = EventChoice | 'random'
export type DilemmaOption = DilemmaChoice | 'random'

type HostGame = Pick<GameRow, 'id' | 'round' | 'state' | 'status'>

/**
 * Abre o mês `next`. No modo automático, evento e dilema são sorteados; no manual, vale a escolha do
 * organizador ('random' sorteia).
 */
export async function openRound(
  game: HostGame,
  hostToken: string,
  next: number,
  choice: { event: EventOption; dilemma: DilemmaOption } = { event: 'random', dilemma: 'random' },
  random: () => number = Math.random,
) {
  const s = game.state
  const auto = s.settings.eventMode === 'auto'
  const mode = s.settings.mode
  const event: EventChoice = auto || choice.event === 'random' ? drawEvent(random, s.events, next, mode) : choice.event
  const dilemmaAllowed = s.settings.dilemmas && next >= FIRST_DILEMMA_ROUND
  const dilemma: DilemmaChoice = !dilemmaAllowed
    ? 'none'
    : auto || choice.dilemma === 'random'
      ? drawDilemma(random, s.dilemmas, next, s.settings.rounds, mode)
      : choice.dilemma
  const state: GameState = {
    ...s,
    events: { ...s.events, [next]: event },
    dilemmas: { ...s.dilemmas, [next]: dilemma },
  }
  await api.updateGame(game.id, hostToken, 'open', next, state)
  // O timer começa depois de abrir: o banco só aceita timer com o mês aberto.
  if (s.settings.timer.enabled) {
    await api.hostTimer(game.id, hostToken, 'start', timerSecondsFor(s.settings, next))
  }
  return { event, dilemma }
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
    state: game.state,
    teams: teams.map((t) => ({ id: t.id, name: t.name })),
    decisions,
  })
  await api.updateGame(game.id, hostToken, 'results', game.round, state)
  return state
}

export function updateSettings(game: HostGame, hostToken: string, settings: GameSettings) {
  return api.updateGame(game.id, hostToken, game.status, game.round, { ...game.state, settings })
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

/** Link que coloca um celular na equipe: /j/CODIGO#equipe=<id>:<token> */
export function teamInviteUrl(origin: string, code: string, teamId: string, token: string) {
  return `${origin}/j/${code}#equipe=${teamId}:${token}`
}

export async function teamRecoveryUrl(origin: string, code: string, gameId: string, hostToken: string, teamId: string) {
  const t = await api.teamToken(gameId, hostToken, teamId)
  return { name: t.name, url: teamInviteUrl(origin, code, t.team_id, t.token) }
}
