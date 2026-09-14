import { useCallback, useEffect, useRef, useState } from 'react'
import { normalizeState } from '../engine/game'
import { api, type GameRow, type TeamRow } from './api'
import { supabase } from './supabase'

const POLL_MS = 4000

/** Partida + equipes, atualizadas por tempo real e por consulta periódica (rede ruim). */
export function useGame(code: string) {
  const [game, setGame] = useState<GameRow | null>(null)
  const [teams, setTeams] = useState<TeamRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const teamsKey = useRef('')

  const refresh = useCallback(async () => {
    try {
      const row = await api.fetchGame(code)
      if (!row) {
        setError('Partida não encontrada')
        return
      }
      setGame((prev) =>
        prev && prev.updated_at === row.updated_at ? prev : { ...row, state: normalizeState(row.state) },
      )
      const list = await api.fetchTeams(row.id)
      const key = JSON.stringify(list)
      if (key !== teamsKey.current) {
        teamsKey.current = key
        setTeams(list)
      }
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [code])

  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, POLL_MS)
    return () => clearInterval(timer)
  }, [refresh])

  const gameId = game?.id
  useEffect(() => {
    if (!gameId) return
    const channel = supabase
      .channel(`game-${gameId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games', filter: `id=eq.${gameId}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teams', filter: `game_id=eq.${gameId}` }, refresh)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [gameId, refresh])

  return { game, teams, error, loading, refresh }
}
