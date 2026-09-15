import { normalizeState } from '../engine/game'
import type { BotLevel, GameSettings } from '../engine/types'
import { api } from './api'
import { addBots, openRound, updateSettings } from './hostActions'
import { storage } from './storage'

async function load(code: string) {
  const row = await api.fetchGame(code)
  if (!row) throw new Error('Partida não encontrada')
  return { ...row, state: normalizeState(row.state) }
}

/**
 * Jogo sozinho contra bots: cria a partida (este aparelho vira o organizador), entra com a empresa do jogador,
 * adiciona os bots e abre o mês 1. Devolve o código da partida.
 */
export async function startSoloGame(options: {
  company: string
  nickname: string
  settings: GameSettings
  bots: number
  level: BotLevel
}): Promise<string> {
  const { code, host_token: host } = await api.createGame()
  storage.setHostToken(code, host)
  const team = await api.joinGame(code, options.company)
  storage.setTeamSession(code, { teamId: team.team_id, token: team.token, name: team.name })
  storage.setNickname(options.nickname)

  let game = await load(code)
  // Sem timer: o jogador fecha cada mês quando terminar de decidir.
  const timer = { ...options.settings.timer, enabled: false }
  await updateSettings(game, host, { ...game.state.settings, ...options.settings, timer })
  game = await load(code)
  await addBots(game, host, { count: options.bots, level: options.level })
  game = await load(code)
  await openRound(game, host, 1)
  return code
}
