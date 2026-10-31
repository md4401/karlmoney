import { useCallback, useEffect, useRef, useState } from 'react'
import { normalizeState } from '../engine/game'
import { api, type GameRow, type TeamRow } from './api'

/** Intervalo da consulta periódica com a tela visível; com o app em segundo plano, bem mais espaçada. */
const TICK_MS = 4000
const HIDDEN_MS = 30000

/**
 * Partida + equipes, atualizadas por consulta periódica ao servidor.
 * Cada consulta baixa só status/rodada/timer e as equipes; o estado completo só quando ele muda.
 */
export function useGame(code: string) {
  const [game, setGame] = useState<GameRow | null>(null)
  const [teams, setTeams] = useState<TeamRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const lastUpdate = useRef<string | null>(null)
  const teamsKey = useRef('')
  const lastRefresh = useRef(0)

  const refresh = useCallback(async () => {
    lastRefresh.current = Date.now()
    try {
      const polled = await api.poll(code)
      if (!polled) {
        setError('Partida não encontrada')
        return
      }
      const meta = polled.game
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
      const list = polled.teams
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
      const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden'
      const wait = hidden ? HIDDEN_MS : TICK_MS
      if (Date.now() - lastRefresh.current >= wait - 100) refresh()
    }, TICK_MS)
    // Ao voltar para o app, atualiza na hora.
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  return { game, teams, error, loading, refresh }
}
