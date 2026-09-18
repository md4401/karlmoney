import type { Decision, GameState } from '../engine/types'
import { supabase } from './supabase'
import type { RoundTimer } from './timer'

export type GameStatus = 'lobby' | 'open' | 'closing' | 'results' | 'finished'

export interface GameRow {
  id: string
  code: string
  status: GameStatus
  round: number
  revision: number
  state: GameState
  updated_at: string
  timer: RoundTimer | null
}

export type GameMeta = Pick<GameRow, 'id' | 'status' | 'round' | 'revision' | 'updated_at' | 'timer'>

export interface CloseSnapshot {
  revision: number
  state: GameState
  teams: { id: string; name: string }[]
  decisions: Record<string, Partial<Decision>>
}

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
  if (/failed to fetch|network|load failed/i.test(message)) return 'Sem conexão. Verifique a internet e tente de novo.'
  if (/invalid input syntax for type uuid/i.test(message)) return 'Acesso inválido'
  return message
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(friendly(error.message))
  return data as T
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

  updateGame: (gameId: string, hostToken: string, revision: number, status: GameStatus, round: number, state?: GameState) =>
    rpc<number>('host_update_game', {
      p_game_id: gameId,
      p_host_token: hostToken,
      p_revision: revision,
      p_status: status,
      p_round: round,
      p_state: state ?? null,
    }),

  beginClose: (gameId: string, hostToken: string, revision: number, round: number) =>
    rpc<CloseSnapshot>('host_begin_close', {
      p_game_id: gameId,
      p_host_token: hostToken,
      p_revision: revision,
      p_round: round,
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
  submitDecision: (teamId: string, token: string, round: number, data: Decision, by?: string, device?: string, hostToken?: string) =>
    rpc<string>('submit_decision', {
      p_team_id: teamId,
      p_token: token,
      p_round: round,
      p_data: data,
      p_by: by ?? null,
      p_device: device ?? null,
      p_host_token: hostToken ?? null,
    }),

  claimTeamDevice: (teamId: string, token: string, device: string, nickname: string) =>
    rpc<void>('claim_team_device', {
      p_team_id: teamId,
      p_token: token,
      p_device: device,
      p_nickname: nickname,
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

  /** Consultas por código: não permitem enumerar todas as partidas pela Data API. */
  fetchGameMeta: (code: string) => rpc<GameMeta | null>('game_meta', { p_code: code }),
  fetchGame: (code: string) => rpc<GameRow | null>('game_view', { p_code: code }),
  fetchTeams: (code: string) => rpc<TeamRow[]>('teams_for_code', { p_code: code }),
}
