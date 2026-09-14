import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { EventBanner, EventPicker, QrPanel, TeamList, joinUrl, type EventOption } from '../components/GameBits'
import { ReportBrowser } from '../components/MonthReport'
import { Podium, RankingTable } from '../components/RankingTable'
import { CopyRow, Notice, Panel, Shell, StatusPill } from '../components/ui'
import { ROUNDS } from '../engine/config'
import { drawEvent, eventLabel } from '../engine/events'
import { reopenLastMonth } from '../engine/game'
import { closeMonth } from '../engine/simulate'
import type { EventChoice } from '../engine/types'
import { api, type TeamRow } from '../lib/api'
import { downloadCsv } from '../lib/report'
import { storage } from '../lib/storage'
import { useGame } from '../lib/useGame'

export default function Host() {
  const code = (useParams().code ?? '').toUpperCase()
  const hashToken = window.location.hash.slice(1)
  const [token, setToken] = useState<string | null>(() => (hashToken ? null : storage.getHostToken(code)))
  const [authError, setAuthError] = useState<string | null>(null)
  const { game, teams, error, loading, refresh } = useGame(code)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [eventOption, setEventOption] = useState<EventOption>('random')

  // Link de recuperação: /host/CODIGO#token
  useEffect(() => {
    if (!hashToken) return
    api
      .hostLogin(code, hashToken)
      .then(() => {
        storage.setHostToken(code, hashToken)
        setToken(hashToken)
        window.history.replaceState(null, '', window.location.pathname)
      })
      .catch((e: Error) => setAuthError(e.message))
  }, [code, hashToken])

  if (!token) {
    return (
      <Shell>
        <Panel title="Organizador">
          {hashToken && !authError ? (
            <p className="muted">Verificando acesso…</p>
          ) : (
            <Notice kind="error">
              {authError ??
                'Este aparelho não tem o acesso de organizador desta partida. Abra o link de recuperação do organizador.'}
            </Notice>
          )}
        </Panel>
      </Shell>
    )
  }

  if (!game) {
    return (
      <Shell>
        {loading ? <p className="muted">Carregando…</p> : <Notice kind="error">{error ?? 'Partida não encontrada'}</Notice>}
      </Shell>
    )
  }

  const g = game
  const hostToken = token
  const round = g.round
  const record = g.state.history.find((h) => h.round === round)
  const previous = g.state.history.filter((h) => h.round < round).at(-1)
  const submitted = teams.filter((t) => t.submitted_round === round).length
  const missing = teams.length - submitted
  const origin = window.location.origin

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setActionError(null)
    try {
      await action()
      await refresh()
    } catch (e) {
      setActionError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function openMonth(next: number) {
    run(async () => {
      const event: EventChoice = eventOption === 'random' ? drawEvent() : eventOption
      const state = { ...g.state, events: { ...g.state.events, [next]: event } }
      await api.updateGame(g.id, hostToken, 'open', next, state)
      setEventOption('random')
    })
  }

  function close() {
    if (
      round > 1 &&
      missing > 0 &&
      !window.confirm(
        `${missing} equipe(s) não enviaram. Elas vão repetir a decisão do mês anterior. Fechar o mês ${round} mesmo assim?`,
      )
    ) {
      return
    }
    run(async () => {
      await api.updateGame(g.id, hostToken, 'closing', round)
      const decisions = await api.getDecisions(g.id, hostToken, round)
      const next = closeMonth({
        gameId: g.id,
        round,
        event: g.state.events[round] ?? 'none',
        state: g.state,
        teams: teams.map((t) => ({ id: t.id, name: t.name })),
        decisions,
      })
      await api.updateGame(g.id, hostToken, 'results', round, next)
    })
  }

  function reopen() {
    if (!window.confirm(`Desfazer o fechamento do mês ${round}? As equipes poderão mudar as decisões e o mês será calculado de novo.`)) {
      return
    }
    run(() => api.updateGame(g.id, hostToken, 'open', round, reopenLastMonth(g.state)))
  }

  function remove(team: TeamRow) {
    if (!window.confirm(`Remover a equipe ${team.name}?`)) return
    run(() => api.removeTeam(g.id, hostToken, team.id))
  }

  const links = (
    <div className="stack-sm">
      <CopyRow label="Link das equipes" value={joinUrl(g.code)} />
      <CopyRow label="Telão (opcional)" value={`${origin}/tv/${g.code}`} />
      <CopyRow
        label="Acesso de organizador em outro aparelho (não compartilhe)"
        value={`${origin}/host/${g.code}#${hostToken}`}
      />
    </div>
  )

  return (
    <Shell
      wide
      right={
        <>
          <span>{g.code}</span>
          {round > 0 && <span>MÊS {round}/{ROUNDS}</span>}
          <StatusPill status={g.status} />
        </>
      }
    >
      {actionError && <Notice kind="error">{actionError}</Notice>}
      {error && <Notice kind="error">Conexão instável: {error}</Notice>}

      {g.status === 'lobby' && (
        <>
          <div className="grid-2">
            <Panel title="Entrar na partida">
              <QrPanel code={g.code} />
            </Panel>
            <Panel title={`Equipes (${teams.length})`}>
              <TeamList teams={teams} round={0} onRemove={remove} busy={busy} />
              <div className="stack-sm top-gap">
                <EventPicker value={eventOption} onChange={setEventOption} />
                <button
                  type="button"
                  className="btn primary block"
                  disabled={busy || teams.length < 2}
                  onClick={() => openMonth(1)}
                >
                  Começar mês 1
                </button>
                {teams.length < 2 && <p className="hint">Mínimo de 2 equipes para começar.</p>}
              </div>
            </Panel>
          </div>
          <Panel title="Links">{links}</Panel>
        </>
      )}

      {g.status === 'open' && (
        <>
          <EventBanner event={g.state.events[round]} round={round} />
          <Panel
            title={`Mês ${round} · decisões`}
            right={
              <span className="mono small-text">
                {submitted}/{teams.length} enviaram
              </span>
            }
          >
            <TeamList teams={teams} round={round} onRemove={round === 1 ? remove : undefined} busy={busy} />
            <div className="stack-sm top-gap">
              <button
                type="button"
                className="btn primary block"
                disabled={busy || teams.length === 0 || (round === 1 && missing > 0)}
                onClick={close}
              >
                {busy ? 'Calculando…' : `Fechar mês ${round}`}
              </button>
              {round === 1 && missing > 0 && (
                <p className="hint">No mês 1 todas as equipes precisam enviar (ou remova a equipe).</p>
              )}
              {round > 1 && missing > 0 && <p className="hint">Quem não enviar repete a decisão do mês anterior.</p>}
            </div>
          </Panel>
          {round === 1 && (
            <Panel>
              <details>
                <summary>QR code para entrar</summary>
                <QrPanel code={g.code} />
              </details>
            </Panel>
          )}
          {previous && (
            <Panel title={`Ranking após o mês ${previous.round}`}>
              <RankingTable rows={previous.ranking} />
            </Panel>
          )}
        </>
      )}

      {g.status === 'closing' && (
        <Panel title={`Fechando o mês ${round}`}>
          <p className="muted">O resultado está sendo calculado. Se a tela ficar parada aqui, tente de novo.</p>
          <div className="actions">
            <button type="button" className="btn primary" disabled={busy} onClick={close}>
              Tentar fechar de novo
            </button>
            <button
              type="button"
              className="btn ghost"
              disabled={busy}
              onClick={() => run(() => api.updateGame(g.id, hostToken, 'open', round))}
            >
              Voltar a aceitar decisões
            </button>
          </div>
        </Panel>
      )}

      {g.status === 'results' && (
        <>
          <Panel title={`Resultado do mês ${round}`} right={<span className="hint">{eventLabel(record?.event)}</span>}>
            {record ? <RankingTable rows={record.ranking} /> : <p className="muted">Sem resultado.</p>}
          </Panel>
          <Panel title="Próximo passo">
            <div className="stack-sm">
              {round < ROUNDS ? (
                <>
                  <EventPicker value={eventOption} onChange={setEventOption} />
                  <button type="button" className="btn primary block" disabled={busy} onClick={() => openMonth(round + 1)}>
                    Abrir mês {round + 1}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn primary block"
                  disabled={busy}
                  onClick={() => run(() => api.updateGame(g.id, hostToken, 'finished', round))}
                >
                  Encerrar partida e ver resultado final
                </button>
              )}
              <button type="button" className="btn ghost block" disabled={busy} onClick={reopen}>
                Reabrir mês {round}
              </button>
            </div>
          </Panel>
          <Panel title="Relatório por equipe">
            <ReportBrowser key={round} history={g.state.history} defaultRound={round} />
          </Panel>
        </>
      )}

      {g.status === 'finished' && (
        <>
          <Panel title="Resultado final">
            {record && (
              <div className="stack">
                <Podium rows={record.ranking} />
                <RankingTable rows={record.ranking} />
              </div>
            )}
            <div className="actions no-print">
              <button type="button" className="btn primary" onClick={() => downloadCsv(g.state, g.code)}>
                Baixar planilha (CSV)
              </button>
              <button type="button" className="btn" onClick={() => window.print()}>
                Imprimir / salvar PDF
              </button>
              <button
                type="button"
                className="btn ghost"
                disabled={busy}
                onClick={() => run(() => api.updateGame(g.id, hostToken, 'results', round))}
              >
                Voltar ao mês {round}
              </button>
            </div>
          </Panel>
          <Panel title="Evolução mês a mês">
            <div className="stack">
              {[...g.state.history].reverse().map((h) => (
                <div key={h.round} className="print-block">
                  <h4 className="subhead">
                    Mês {h.round} · {eventLabel(h.event)}
                  </h4>
                  <RankingTable rows={h.ranking} />
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Relatório por equipe" className="no-print">
            <ReportBrowser history={g.state.history} />
          </Panel>
        </>
      )}

      {g.status !== 'lobby' && (
        <Panel className="no-print">
          <details>
            <summary>Links da partida</summary>
            {links}
          </details>
        </Panel>
      )}
    </Shell>
  )
}
