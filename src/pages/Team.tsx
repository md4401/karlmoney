import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { DecisionForm } from '../components/DecisionForm'
import { EventBanner, TeamList } from '../components/GameBits'
import { HistoryTable, MonthReport } from '../components/MonthReport'
import { RankingTable } from '../components/RankingTable'
import { Notice, Panel, Shell, StatusPill } from '../components/ui'
import { ROUNDS } from '../engine/config'
import { eventLabel } from '../engine/events'
import { defaultDecision, sanitizeDecision } from '../engine/rules'
import type { Decision } from '../engine/types'
import { api } from '../lib/api'
import { points } from '../lib/format'
import { storage, type TeamSession } from '../lib/storage'
import { useGame } from '../lib/useGame'

function JoinForm({ code, onJoined }: { code: string; onJoined: (session: TeamSession) => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const r = await api.joinGame(code, name)
      onJoined({ teamId: r.team_id, token: r.token, name: r.name })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Panel title={`Entrar na partida ${code}`}>
      <form className="stack-sm" onSubmit={submit}>
        <label className="field">
          <span className="field-label">Nome da equipe</span>
          <div className="input-wrap">
            <input
              type="text"
              value={name}
              maxLength={30}
              placeholder="Ex.: Os Visionários"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        </label>
        {error && <Notice kind="error">{error}</Notice>}
        <button type="submit" className="btn primary block" disabled={busy || !name.trim()}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="hint">Use apenas um celular por equipe.</p>
      </form>
    </Panel>
  )
}

export default function Team() {
  const code = (useParams().code ?? '').toUpperCase()
  const { game, teams, error, loading, refresh } = useGame(code)
  const [session, setSession] = useState<TeamSession | null>(() => storage.getTeamSession(code))
  const [decisions, setDecisions] = useState<Record<string, Partial<Decision>>>({})
  const [readyRound, setReadyRound] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [recovering, setRecovering] = useState(() => window.location.hash.startsWith('#equipe='))
  const status = game?.status
  const round = game?.round ?? 0

  // Link de recuperação gerado pelo organizador: /j/CODIGO#equipe=<id>:<token>
  useEffect(() => {
    const hash = window.location.hash
    if (!hash.startsWith('#equipe=')) return
    const [teamId, token] = hash.slice('#equipe='.length).split(':')
    api
      .teamSession(teamId, token)
      .then((r) => {
        const recovered = { teamId, token, name: r.team.name }
        storage.setTeamSession(code, recovered)
        setSession(recovered)
        setNotice(null)
      })
      .catch((e: Error) => setNotice(e.message))
      .finally(() => {
        setRecovering(false)
        window.history.replaceState(null, '', window.location.pathname)
      })
  }, [code])

  // Busca as decisões já enviadas pela equipe (e confere se a equipe ainda existe).
  useEffect(() => {
    if (!session || !status) return
    let cancelled = false
    api
      .teamSession(session.teamId, session.token)
      .then((r) => {
        if (cancelled) return
        setDecisions(r.decisions ?? {})
        setReadyRound(round)
      })
      .catch((e: Error) => {
        if (cancelled) return
        if (/inválida/i.test(e.message)) {
          storage.clearTeamSession(code)
          setSession(null)
          setNotice('Sua equipe não está nesta partida. Entre de novo.')
        } else {
          setReadyRound(round)
        }
      })
    return () => {
      cancelled = true
    }
  }, [session, code, status, round])

  if (!game) {
    return (
      <Shell>
        {loading ? (
          <p className="muted">Carregando…</p>
        ) : (
          <Panel>
            <Notice kind="error">{error ?? 'Partida não encontrada'}</Notice>
            <div className="actions">
              <Link className="btn" to="/">
                Voltar
              </Link>
            </div>
          </Panel>
        )}
      </Shell>
    )
  }

  const header = (
    <>
      {session && <span className="team-chip">{session.name}</span>}
      {round > 0 && <span>MÊS {round}/{ROUNDS}</span>}
      <StatusPill status={game.status} />
    </>
  )

  if (recovering) {
    return (
      <Shell right={header}>
        <p className="muted">Recuperando equipe…</p>
      </Shell>
    )
  }

  if (!session) {
    const canJoin = game.status === 'lobby' || (game.status === 'open' && game.round === 1)
    return (
      <Shell right={header}>
        {notice && <Notice kind="info">{notice}</Notice>}
        {canJoin ? (
          <JoinForm
            code={code}
            onJoined={(s) => {
              storage.setTeamSession(code, s)
              setSession(s)
              setNotice(null)
              refresh()
            }}
          />
        ) : (
          <Panel title="Partida em andamento">
            <p className="muted">Não é mais possível entrar nesta partida. Fale com o organizador.</p>
          </Panel>
        )}
      </Shell>
    )
  }

  const { teamId, token } = session
  const me = game.state.teams[teamId] ?? null
  const history = game.state.history
  const record = history.find((h) => h.round === round)
  const previous = history.filter((h) => h.round < round).at(-1)
  const sentThisRound = teams.find((t) => t.id === teamId)?.submitted_round === round
  const myResult = record?.results[teamId]
  const myRow = record?.ranking.find((r) => r.teamId === teamId)

  function renderOpen() {
    if (readyRound !== round) return <p className="muted">Carregando…</p>
    const saved = decisions[String(round)]
    const initial = saved
      ? sanitizeDecision(saved, me, round)
      : me
        ? sanitizeDecision({ ...me.lastDecision, location: me.location, loan: 0, investment: 0 }, me, round)
        : defaultDecision()
    return (
      <>
        <EventBanner event={game!.state.events[round]} round={round} />
        {(saved || sentThisRound) && (
          <Notice kind="ok">Decisão do mês {round} enviada ✓ Dá para alterar até o organizador fechar o mês.</Notice>
        )}
        <DecisionForm
          key={round}
          round={round}
          team={me}
          event={game!.state.events[round]}
          initial={initial}
          lastResult={previous?.results[teamId]}
          submitted={Boolean(saved) || sentThisRound}
          onSubmit={async (d) => {
            await api.submitDecision(teamId, token, round, d)
            setDecisions((prev) => ({ ...prev, [round]: d }))
            refresh()
          }}
        />
        {previous?.results[teamId] && (
          <Panel>
            <details>
              <summary>Resultado do mês {previous.round}</summary>
              <div className="stack top-gap">
                <MonthReport
                  result={previous.results[teamId]}
                  row={previous.ranking.find((r) => r.teamId === teamId)}
                />
                <RankingTable rows={previous.ranking} highlight={teamId} />
              </div>
            </details>
          </Panel>
        )}
      </>
    )
  }

  function renderResults(final: boolean) {
    return (
      <>
        <Panel
          title={final ? 'Resultado final' : `Resultado do mês ${round}`}
          right={<span className="hint">{eventLabel(record?.event)}</span>}
        >
          {myRow && (
            <div className="headline">
              <div>
                <div className="big-number">{myRow.position}º</div>
                <div className="muted">lugar de {record?.ranking.length}</div>
              </div>
              <div>
                <div className="big-number">{points(myRow.points)}</div>
                <div className="muted">pontos</div>
              </div>
            </div>
          )}
          {myResult ? (
            <MonthReport result={myResult} row={myRow} />
          ) : (
            <p className="muted">Sua equipe não participou deste mês.</p>
          )}
        </Panel>
        <Panel title="Ranking">
          <RankingTable rows={record?.ranking ?? []} highlight={teamId} />
        </Panel>
        {final && (
          <Panel title="Sua evolução">
            <HistoryTable history={history} teamId={teamId} />
          </Panel>
        )}
      </>
    )
  }

  return (
    <Shell right={header}>
      {error && <Notice kind="error">Conexão instável: {error}</Notice>}

      {game.status === 'lobby' && (
        <Panel title="Você está na partida">
          <p>
            Equipe <strong>{session.name}</strong>
          </p>
          <p className="muted">Aguardando o organizador começar o mês 1.</p>
          <TeamList teams={teams} round={0} />
        </Panel>
      )}

      {game.status === 'open' && renderOpen()}

      {game.status === 'closing' && (
        <Panel title={`Mês ${round}`}>
          <p className="muted">Calculando os resultados…</p>
        </Panel>
      )}

      {game.status === 'results' && renderResults(false)}
      {game.status === 'finished' && renderResults(true)}
    </Shell>
  )
}
