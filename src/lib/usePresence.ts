import { useEffect, useState } from 'react'
import { api, type PresenceMember } from './api'

export type { PresenceMember }

/** Cada aparelho avisa que está na tela a cada PING_MS; o servidor esquece quem some por 30 s. */
const PING_MS = 10000

/**
 * Celulares conectados a uma equipe agora (tabela `presence` no banco, atualizada por consulta periódica).
 * Com `me`, este aparelho aparece na lista; sem `me`, só observa (usado antes de entrar).
 */
export function useTeamPresence(teamId: string | null, me: PresenceMember | null) {
  const [members, setMembers] = useState<PresenceMember[]>([])
  const [ready, setReady] = useState(false)
  const deviceId = me?.deviceId
  const nickname = me?.nickname

  useEffect(() => {
    if (!teamId) return
    let alive = true
    setReady(false)
    // Sem resposta do servidor, não trava a tela: libera depois de alguns segundos.
    const fallback = setTimeout(() => setReady(true), 3000)

    async function tick() {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      try {
        const list =
          deviceId && nickname
            ? await api.presencePing(teamId!, deviceId, nickname)
            : await api.presenceList(teamId!)
        if (!alive) return
        const seen = new Map<string, PresenceMember>()
        for (const entry of list) if (entry.deviceId) seen.set(entry.deviceId, entry)
        setMembers([...seen.values()])
        setReady(true)
      } catch {
        // Rede ruim: tenta de novo na próxima volta.
      }
    }

    tick()
    const timer = setInterval(tick, PING_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      alive = false
      clearTimeout(fallback)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      if (deviceId && nickname) api.presenceLeave(teamId, deviceId).catch(() => {})
    }
  }, [teamId, deviceId, nickname])

  return { members, ready }
}
