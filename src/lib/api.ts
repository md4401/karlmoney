import type { Decision, GameState } from '../engine/types'
import { callServer } from './server'
import type { RoundTimer } from './timer'

export type GameStatus = 'lobby' | 'open' | 'closing' | 'results' | 'finished'

export interface GameRow {
  id: string
  code: string
  status: GameStatus
  round: number
  state: GameState
  updated_at: string
  timer: RoundTimer | null
}

export type GameMeta = Pick<GameRow, 'id' | 'status' | 'round' | 'updated_at' | 'timer'>

export type TimerAction = 'start' | 'pause' | 'resume' | 'add' | 'clear'

export interface TeamRow {
  id: string
  game_id: string
  name: string
  submitted_round: number
  created_at: string
  last_submit_by: string | null
  last_submit_at: string | null
}

/** Quem enviou a decisão de um mês e quando. */
export interface SubmitMeta {
  by: string | null
  device: string | null
  at: string
}

function friendly(message: string): string {
  if (/failed to fetch|network|load failed/i.test(message)) {
    // O navegador dá o mesmo erro sem internet e com o servidor fora do ar: só culpa a internet se o aparelho
    // estiver mesmo desconectado.
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    return offline
      ? 'Sem conexão. Verifique a internet e tente de novo.'
      : 'Não foi possível falar com o servidor do jogo. Tente de novo em alguns minutos.'
  }
  if (/invalid input syntax for type uuid/i.test(message)) return 'Acesso inválido'
  return message
}

async function rpc<T>(op: string, args?: Record<string, unknown>, init?: { keepalive?: boolean }): Promise<T> {
  try {
    return await callServer<T>(op, args, init)
  } catch (e) {
    throw new Error(friendly((e as Error).message))
  }
}

export interface PresenceMember {
  deviceId: string
  nickname: string
}

export const api = {
  createGame: () => rpc<{ game_id: string; code: string; host_token: string }>('create_game'),

  hostLogin: (code: string, hostToken: string) =>
    rpc<{ game_id: string }>('host_login', { p_code: code, p_host_token: hostToken }),

  getDecisions: (gameId: string, hostToken: string, round: number) =>
    rpc<Record<string, Partial<Decision>>>('host_get_decisions', {
      p_game_id: gameId,
      p_host_token: hostToken,
      p_round: round,
    }),

  updateGame: (gameId: string, hostToken: string, status: GameStatus, round: number, state?: GameState) =>
    rpc<void>('host_update_game', {
      p_game_id: gameId,
      p_host_token: hostToken,
      p_status: status,
      p_round: round,
      p_state: state ?? null,
    }),

  removeTeam: (gameId: string, hostToken: string, teamId: string) =>
    rpc<void>('host_remove_team', { p_game_id: gameId, p_host_token: hostToken, p_team_id: teamId }),

  teamToken: (gameId: string, hostToken: string, teamId: string) =>
    rpc<{ team_id: string; name: string; token: string }>('host_team_token', {
      p_game_id: gameId,
      p_host_token: hostToken,
      p_team_id: teamId,
    }),

  joinGame: (code: string, name: string) =>
    rpc<{ team_id: string; token: string; game_id: string; name: string }>('join_game', {
      p_code: code,
      p_name: name,
    }),

  teamSession: (teamId: string, token: string) =>
    rpc<{
      team: TeamRow
      decisions: Record<string, Partial<Decision>>
      meta: Record<string, SubmitMeta>
    }>('team_session', {
      p_team_id: teamId,
      p_token: token,
    }),

  /** Devolve o horário do servidor em que a decisão foi gravada. */
  submitDecision: (teamId: string, token: string, round: number, data: Decision, by?: string, device?: string) =>
    rpc<string>('submit_decision', {
      p_team_id: teamId,
      p_token: token,
      p_round: round,
      p_data: data,
      p_by: by ?? null,
      p_device: device ?? null,
    }),

  /** Liga, pausa, continua, soma tempo ou desliga o timer do mês aberto. */
  hostTimer: (gameId: string, hostToken: string, action: TimerAction, seconds = 0) =>
    rpc<RoundTimer | null>('host_timer', {
      p_game_id: gameId,
      p_host_token: hostToken,
      p_action: action,
      p_seconds: seconds,
    }),

  /** Horário do servidor (ISO), para todos contarem o timer pelo mesmo relógio. */
  serverTime: () => rpc<string>('server_time'),

  /** Só os campos leves: usado na consulta periódica para não baixar o estado inteiro. */
  fetchGameMeta: (code: string) => rpc<GameMeta | null>('game_meta', { code }),

  /** Status/rodada/timer da partida e a lista de equipes numa ida só (consulta periódica). */
  poll: (code: string) => rpc<{ game: GameMeta; teams: TeamRow[] } | null>('poll', { code }),

  fetchGame: (code: string) => rpc<GameRow | null>('game', { code }),

  fetchTeams: (gameId: string) => rpc<TeamRow[]>('teams', { game_id: gameId }),

  /** Este aparelho está na tela da equipe; devolve quem mais está. */
  presencePing: (teamId: string, deviceId: string, nickname: string) =>
    rpc<PresenceMember[]>('presence_ping', { p_team_id: teamId, p_device: deviceId, p_nickname: nickname }),

  presenceList: (teamId: string) => rpc<PresenceMember[]>('presence_list', { p_team_id: teamId }),

  presenceLeave: (teamId: string, deviceId: string) =>
    rpc<void>('presence_leave', { p_team_id: teamId, p_device: deviceId }, { keepalive: true }),
}
