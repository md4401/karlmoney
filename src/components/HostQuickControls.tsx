import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MIN_TEAMS } from '../engine/config'
import type { GameRow, TeamRow } from '../lib/api'
import { closeRound, finishGame, openRound } from '../lib/hostActions'
import type { TimerView } from '../lib/timer'
import { Notice, Panel } from './ui'

/**
 * Botões do organizador na tela da equipe, para quem joga sozinho contra bots ou organiza a partida e também joga
 * (este aparelho tem o acesso de organizador e está numa equipe).
 */
export function HostQuickControls({
  game,
  teams,
  hostToken,
  myTeamId,
  timerView,
  refresh,
}: {
  game: GameRow
  teams: TeamRow[]
  hostToken: string
  myTeamId: string
  timerView: TimerView
  refresh: () => Promise<void> | void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const autoClosed = useRef<string | null>(null)
  const { round, status } = game
  const rounds = game.state.settings.rounds
  const missing = teams.filter((t) => t.submitted_round !== round)
  const hasBots = Object.keys(game.state.bots ?? {}).length > 0

  const run = useCallback(async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      await refresh()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }, [refresh])

  // Com timer, este aparelho também fecha o mês quando o tempo acaba (uma vez por timer).
  useEffect(() => {
    if (status !== 'open' || timerView.phase !== 'expired') return
    const key = `${round}:${game.timer?.deadline}`
    if (autoClosed.current === key) return
    autoClosed.current = key
    run(() => closeRound(game, hostToken))
  }, [timerView.phase, status, round, game, hostToken, run])

  function close() {
    const mine = missing.some((t) => t.id === myTeamId)
    const others = missing.filter((t) => t.id !== myTeamId).length
    const pending = [
      mine ? 'sua equipe ainda não enviou as decisões' : '',
      others ? `${others} ${others === 1 ? 'outra equipe não enviou' : 'outras equipes não enviaram'}` : '',
    ].filter(Boolean)
    if (pending.length) {
      const text = pending.join(' e ')
      const consequence =
        round === 1 ? 'Quem não enviou entra com a empresa padrão.' : 'Quem não enviou repete a decisão do mês anterior.'
      if (!window.confirm(`${text[0].toUpperCase()}${text.slice(1)}. ${consequence} Fechar o mês ${round} mesmo assim?`)) {
        return
      }
    }
    run(() => closeRound(game, hostToken))
  }

  return (
    <Panel
      title="Controles da partida"
      className="no-print"
      right={
        <Link className="hint" to={`/host/${game.code}`}>
          Tela do organizador
        </Link>
      }
    >
      <div className="stack-sm">
        {error && <Notice kind="error">{error}</Notice>}
        {status === 'lobby' && (
          <>
            <button
              type="button"
              className="btn primary block"
              disabled={busy || teams.length < MIN_TEAMS}
              onClick={() => run(() => openRound(game, hostToken, 1))}
            >
              {busy ? 'Abrindo o mês…' : 'Abrir mês 1'}
            </button>
            {teams.length < MIN_TEAMS && <p className="hint">Mínimo de {MIN_TEAMS} empresas para começar.</p>}
          </>
        )}
        {status === 'open' && (
          <>
            <button type="button" className="btn primary block" disabled={busy} onClick={close}>
              {busy ? 'Fechando o mês…' : `Fechar mês ${round}`}
            </button>
            <p className="hint">
              {teams.length - missing.length} de {teams.length} empresas enviaram
              {hasBots ? '; os bots decidem sozinhos quando o mês abre' : ''}. Envie as suas decisões antes de fechar.
            </p>
          </>
        )}
        {status === 'closing' && (
          <button
            type="button"
            className="btn primary block"
            disabled={busy}
            onClick={() => run(() => closeRound(game, hostToken))}
          >
            Tentar fechar de novo
          </button>
        )}
        {status === 'results' &&
          (round < rounds ? (
            <button
              type="button"
              className="btn primary block"
              disabled={busy}
              onClick={() => run(() => openRound(game, hostToken, round + 1))}
            >
              {busy ? 'Abrindo o mês…' : `Abrir mês ${round + 1}`}
            </button>
          ) : (
            <button
              type="button"
              className="btn primary block"
              disabled={busy}
              onClick={() => run(() => finishGame(game, hostToken))}
            >
              Encerrar partida e ver resultado final
            </button>
          ))}
        {game.state.settings.eventMode === 'manual' && (status === 'lobby' || status === 'results') && (
          <p className="hint">Por aqui o evento e o dilema do mês são sorteados. Para escolher, use a tela do organizador.</p>
        )}
      </div>
    </Panel>
  )
}
