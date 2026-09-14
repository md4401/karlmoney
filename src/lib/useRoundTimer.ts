import { useEffect, useState } from 'react'
import { api, type GameRow } from './api'
import { TIMER_OFF, parseTime, timerView, type TimerView } from './timer'

let offsetMs = 0
let syncing: Promise<void> | null = null

/** Mede uma vez por página a diferença entre o relógio do servidor e o do aparelho. */
export function syncServerClock(): Promise<void> {
  if (!syncing) {
    syncing = (async () => {
      const started = Date.now()
      const iso = await api.serverTime()
      const ended = Date.now()
      offsetMs = parseTime(iso) - (started + ended) / 2
    })().catch(() => {
      // Sem conexão: tenta de novo na próxima vez e, até lá, usa o relógio do aparelho.
      syncing = null
    })
  }
  return syncing
}

export const serverNow = () => Date.now() + offsetMs

/** Timer do pregão, atualizado 4 vezes por segundo enquanto corre. */
export function useRoundTimer(game: Pick<GameRow, 'timer' | 'status' | 'round'> | null): TimerView {
  const [now, setNow] = useState(serverNow)
  const timer = game?.timer ?? null
  const hasTimer = timer !== null
  const running = Boolean(game && timer?.deadline && game.status === 'open' && timer.round === game.round)

  useEffect(() => {
    if (hasTimer) syncServerClock().then(() => setNow(serverNow()))
  }, [hasTimer])

  useEffect(() => {
    if (!running) return
    setNow(serverNow())
    const id = window.setInterval(() => setNow(serverNow()), 250)
    return () => window.clearInterval(id)
  }, [running, timer?.deadline])

  return game ? timerView(timer, game.status, game.round, now) : TIMER_OFF
}
