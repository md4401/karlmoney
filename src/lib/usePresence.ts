import { useEffect, useState } from 'react'
import { api } from './api'
import { supabase } from './supabase'

export interface PresenceMember {
  deviceId: string
  nickname: string
}

/** Reserva e renova o lugar deste aparelho na equipe no banco. */
export function useTeamDeviceLease(teamId: string | null, token: string | null, me: PresenceMember | null) {
  const [result, setResult] = useState<{ key: string; access: 'checking' | 'ready' | 'error'; error: string | null }>({
    key: '', access: 'checking', error: null,
  })
  const [retryCount, setRetryCount] = useState(0)
  const deviceId = me?.deviceId
  const nickname = me?.nickname
  const key = `${teamId ?? ''}:${token ?? ''}:${deviceId ?? ''}:${nickname ?? ''}`

  useEffect(() => {
    if (!teamId || !token || !deviceId || !nickname) return
    let cancelled = false
    let inFlight = false
    setResult({ key, access: 'checking', error: null })
    const claim = async () => {
      if (inFlight) return
      inFlight = true
      try {
        await api.claimTeamDevice(teamId, token, deviceId, nickname)
        if (!cancelled) {
          setResult({ key, access: 'ready', error: null })
        }
      } catch (err) {
        if (!cancelled) {
          setResult({ key, access: 'error', error: (err as Error).message })
        }
      } finally {
        inFlight = false
      }
    }
    void claim()
    const timer = setInterval(() => void claim(), 15000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [teamId, token, deviceId, nickname, key, retryCount])

  return {
    access: result.key === key ? result.access : 'checking',
    accessError: result.key === key ? result.error : null,
    retry: () => setRetryCount((count) => count + 1),
  }
}

/**
 * Celulares conectados a uma equipe agora (Supabase Realtime Presence, sem gravar nada no banco).
 * Com `me`, este aparelho aparece na lista; sem `me`, só observa (usado antes de entrar).
 */
export function useTeamPresence(teamId: string | null, me: PresenceMember | null) {
  const [members, setMembers] = useState<PresenceMember[]>([])
  const [ready, setReady] = useState(false)
  const deviceId = me?.deviceId
  const nickname = me?.nickname

  useEffect(() => {
    if (!teamId) return
    setReady(false)
    const channel = supabase.channel(`equipe-${teamId}`, {
      config: { presence: { key: deviceId ?? `observador-${Math.random().toString(36).slice(2)}` } },
    })
    // Sem resposta do tempo real, não trava a tela: libera depois de alguns segundos.
    const fallback = setTimeout(() => setReady(true), 3000)

    channel
      .on('presence', { event: 'sync' }, () => {
        const seen = new Map<string, PresenceMember>()
        for (const entries of Object.values(channel.presenceState<PresenceMember>())) {
          for (const entry of entries) {
            if (entry.deviceId) seen.set(entry.deviceId, { deviceId: entry.deviceId, nickname: entry.nickname })
          }
        }
        setMembers([...seen.values()])
        setReady(true)
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' && deviceId && nickname) {
          channel.track({ deviceId, nickname })
        }
      })

    return () => {
      clearTimeout(fallback)
      supabase.removeChannel(channel)
    }
  }, [teamId, deviceId, nickname])

  return { members, ready }
}
