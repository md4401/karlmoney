import { useCallback, useEffect, useRef, useState } from 'react'
import { normalizeState } from '../engine/game'
import { api, type GameRow, type TeamRow } from './api'
import { supabase } from './supabase'

const TICK_MS = 4000
/** Com o tempo real funcionando, a consulta periódica é só uma garantia e pode ser espaçada. */
const LIVE_POLL_MS = 15000

/**
 * Partida + equipes, atualizadas por tempo real e por consulta periódica (rede ruim).
 * A consulta periódica baixa só status/rodada; o estado completo só quando ele muda.
 */
export function useGame(code: string) {
  const [game, setGame] = useState<GameRow | null>(null)
  const [teams, setTeams] = useState<TeamRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const lastUpdate = useRef<string | null>(null)
  const teamsKey = useRef('')
  const live = useRef(false)
  const lastRefresh = useRef(0)

  const refresh = useCallback(async () => {
    lastRefresh.current = Date.now()
    try {
      const meta = await api.fetchGameMeta(code)
      if (!meta) {
        setError('Partida não encontrada')
        return
      }
      if (meta.updated_at !== lastUpdate.current) {
        const row = await api.fetchGame(code)
        if (row) {
          lastUpdate.current = row.updated_at
          setGame({ ...row, state: normalizeState(row.state) })
        }
      } else {
        // O timer muda sem mexer em updated_at: atualiza só ele.
        setGame((g) => (g && JSON.stringify(g.timer) !== JSON.stringify(meta.timer) ? { ...g, timer: meta.timer } : g))
      }
      const list = await api.fetchTeams(meta.id)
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
    const timer = setInterval(() => {
      const wait = live.current ? LIVE_POLL_MS : TICK_MS
      if (Date.now() - lastRefresh.current >= wait - 100) refresh()
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [refresh])

  const gameId = game?.id
  useEffect(() => {
    if (!gameId) return
    const channel = supabase
      .channel(`game-${gameId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games', filter: `id=eq.${gameId}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teams', filter: `game_id=eq.${gameId}` }, refresh)
      .subscribe((status) => {
        live.current = status === 'SUBSCRIBED'
      })
    return () => {
      live.current = false
      supabase.removeChannel(channel)
    }
  }, [gameId, refresh])

  return { game, teams, error, loading, refresh }
}
