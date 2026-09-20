import { BOT_BY, botDecisionsFor, botName, botNames } from '../engine/bots'
import { currentMonth, usesCalendar } from '../engine/calendar'
import { FIRST_DILEMMA_ROUND } from '../engine/config'
import { drawDilemma } from '../engine/dilemmas'
import { drawEvent } from '../engine/events'
import { normalizeState, reopenLastMonth, timerSecondsFor } from '../engine/game'
import { openMonthMarket } from '../engine/sectors'
import { closeMonth } from '../engine/simulate'
import type { BotLevel, DilemmaChoice, EventChoice, GameSettings, GameState } from '../engine/types'
import { api, type GameRow } from './api'

export type EventOption = EventChoice | 'random'
export type DilemmaOption = DilemmaChoice | 'random'

type HostGame = Pick<GameRow, 'id' | 'code' | 'round' | 'revision' | 'state' | 'status'>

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
  // Modos com datas: sem mês de início escolhido, a partida começa no mês atual.
  const settings =
    usesCalendar(s.settings) && s.settings.startMonth === undefined
      ? { ...s.settings, startMonth: currentMonth() }
      : s.settings
  // Matéria-prima: as cotações do mês ficam gravadas quando ele abre.
  const state: GameState = openMonthMarket(
    game.id,
    { ...s, settings, events: { ...s.events, [next]: event }, dilemmas: { ...s.dilemmas, [next]: dilemma } },
    next,
  )
  await api.updateGame(game.id, hostToken, game.revision, 'open', next, state)
  // O timer começa depois de abrir: o banco só aceita timer com o mês aberto.
  if (s.settings.timer.enabled) {
    await api.hostTimer(game.id, hostToken, 'start', timerSecondsFor(s.settings, next))
  }
  // Os bots decidem logo que o mês abre.
  await submitBotDecisions({ id: game.id, code: game.code, state }, hostToken, next)
  return { event, dilemma }
}

/**
 * Fecha o mês atual: trava os envios, busca as decisões, roda o motor e grava o resultado.
 * Se algo falhar no meio, a partida fica em "closing" e basta chamar de novo.
 */
export async function closeRound(game: HostGame, hostToken: string): Promise<GameState> {
  const snapshot = await api.beginClose(game.id, hostToken, game.revision, game.round)
  const stateBefore = normalizeState(snapshot.state)
  const refs = snapshot.teams
  const decisions = snapshot.decisions
  // Bot sem decisão (o aparelho do organizador fechou no meio): decide agora, igual decidiria ao abrir o mês.
  const missingBots = new Set(refs.filter((t) => stateBefore.bots?.[t.id] && !decisions[t.id]).map((t) => t.id))
  const botFallback = missingBots.size ? botDecisionsFor(game.id, stateBefore, game.round, refs, missingBots) : {}
  const state = closeMonth({
    gameId: game.id,
    round: game.round,
    state: stateBefore,
    teams: refs,
    decisions: { ...botFallback, ...decisions },
  })
  await api.updateGame(game.id, hostToken, snapshot.revision, 'results', game.round, state)
  return state
}

/** Envia as decisões dos bots do mês aberto, como se cada bot tivesse enviado pelo celular. */
export async function submitBotDecisions(
  game: Pick<GameRow, 'id' | 'code' | 'state'>,
  hostToken: string,
  round: number,
  only?: Set<string>,
): Promise<number> {
  if (!Object.keys(game.state.bots ?? {}).length) return 0
  const teams = await api.fetchTeams(game.code)
  const refs = teams.map((t) => ({ id: t.id, name: t.name }))
  const decisions = botDecisionsFor(game.id, game.state, round, refs, only)
  await Promise.all(
    Object.entries(decisions).map(async ([teamId, decision]) => {
      const { token } = await api.teamToken(game.id, hostToken, teamId)
      await api.submitDecision(teamId, token, round, decision, BOT_BY, 'bot', hostToken)
    }),
  )
  return Object.keys(decisions).length
}

/**
 * Adiciona bots antes do mês 1 ou com o mês 1 aberto (como as equipes de pessoas). Nomes automáticos com 🤖, ou o
 * nome escolhido quando é um bot só. Com o mês aberto, os bots novos já decidem. Devolve os nomes.
 */
export async function addBots(
  game: HostGame,
  hostToken: string,
  options: { count: number; level: BotLevel; name?: string },
): Promise<string[]> {
  const teams = await api.fetchTeams(game.code)
  const names = options.name?.trim() ? [botName(options.name)] : botNames(teams.map((t) => t.name), options.count)
  const added: { id: string; name: string }[] = []
  try {
    for (const name of names) {
      const joined = await api.joinGame(game.code, name)
      added.push({ id: joined.team_id, name: joined.name })
    }
  } finally {
    if (added.length) {
      // Parte do estado mais novo do servidor, para não perder bots adicionados logo antes.
      const row = await api.fetchGame(game.code)
      const current = row ? normalizeState(row.state) : game.state
      const state: GameState = {
        ...current,
        bots: { ...current.bots, ...Object.fromEntries(added.map((b) => [b.id, { level: options.level }])) },
      }
      const status = row?.status ?? game.status
      const round = row?.round ?? game.round
      await api.updateGame(game.id, hostToken, row?.revision ?? game.revision, status, round, state)
      if (status === 'open') {
        await submitBotDecisions({ id: game.id, code: game.code, state }, hostToken, round, new Set(added.map((b) => b.id)))
      }
    }
  }
  return added.map((b) => b.name)
}

export function updateSettings(game: HostGame, hostToken: string, settings: GameSettings) {
  return api.updateGame(game.id, hostToken, game.revision, game.status, game.round, { ...game.state, settings })
}

export function reopenRound(game: HostGame, hostToken: string) {
  return api.updateGame(game.id, hostToken, game.revision, 'open', game.round, reopenLastMonth(game.state))
}

export function backToOpen(game: HostGame, hostToken: string) {
  return api.updateGame(game.id, hostToken, game.revision, 'open', game.round)
}

export function finishGame(game: HostGame, hostToken: string) {
  return api.updateGame(game.id, hostToken, game.revision, 'finished', game.round)
}

export function backToResults(game: HostGame, hostToken: string) {
  return api.updateGame(game.id, hostToken, game.revision, 'results', game.round)
}

/** Link que coloca um celular na equipe: /j/CODIGO#equipe=<id>:<token> */
export function teamInviteUrl(origin: string, code: string, teamId: string, token: string) {
  return `${origin}/j/${code}#equipe=${teamId}:${token}`
}

export async function teamRecoveryUrl(origin: string, code: string, gameId: string, hostToken: string, teamId: string) {
  const t = await api.teamToken(gameId, hostToken, teamId)
  return { name: t.name, url: teamInviteUrl(origin, code, t.team_id, t.token) }
}
