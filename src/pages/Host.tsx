import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { BotsPanel, type BotRequest } from '../components/Bots'
import { EventSettings, MonthBanner, NextMonthControls, QrPanel, TeamList, joinUrl } from '../components/GameBits'
import { Intro, hostSteps, useIntro } from '../components/Intro'
import { GameTape, MarketSummary } from '../components/Market'
import { ReportBrowser } from '../components/MonthReport'
import { Podium, RankingTable } from '../components/RankingTable'
import { HostTimerControls, RoundClock } from '../components/Timer'
import { CopyRow, Notice, Panel, Shell, StatusPill } from '../components/ui'
import { BUSINESSES, MAX_TEAMS, MIN_TEAMS } from '../engine/config'
import { monthLabel, monthTag } from '../engine/calendar'
import { eventLabel } from '../engine/events'
import { timerSecondsFor } from '../engine/game'
import { defaultBusiness } from '../engine/rules'
import type { GameSettings } from '../engine/types'
import { api, type TeamRow, type TimerAction } from '../lib/api'
import {
  addBots,
  backToOpen,
  backToResults,
  closeRound,
  finishGame,
  openRound,
  reopenRound,
  teamRecoveryUrl,
  updateSettings,
  type DilemmaOption,
  type EventOption,
} from '../lib/hostActions'
import { buildMarket } from '../lib/market'
import { downloadCsv } from '../lib/report'
import { storage } from '../lib/storage'
import { useGame } from '../lib/useGame'
import { useRoundTimer } from '../lib/useRoundTimer'

export default function Host() {
  const code = (useParams().code ?? '').toUpperCase()
  const hashToken = window.location.hash.slice(1)
  const [token, setToken] = useState<string | null>(() => (hashToken ? null : storage.getHostToken(code)))
  const [authError, setAuthError] = useState<string | null>(null)
  const { game, teams, error, loading, refresh } = useGame(code)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [eventOption, setEventOption] = useState<EventOption>('random')
  const [dilemmaOption, setDilemmaOption] = useState<DilemmaOption>('random')
  const [recovery, setRecovery] = useState<{ name: string; url: string } | null>(null)
  // A explicação dos botões aparece sozinha quando a partida é criada.
  const intro = useIntro(`host:${code}`, Boolean(token) && game?.status === 'lobby')
  const timerView = useRoundTimer(game)
  const autoClosed = useRef<string | null>(null)

  // Tempo esgotado: este celular fecha o mês sozinho (uma vez por timer).
  useEffect(() => {
    if (!token || !game || game.status !== 'open' || timerView.phase !== 'expired') return
    const key = `${game.round}:${game.timer?.deadline}`
    if (autoClosed.current === key) return
    autoClosed.current = key
    setBusy(true)
    setActionError(null)
    closeRound(game, token)
      .then(refresh)
      .catch((e: Error) => setActionError(e.message))
      .finally(() => setBusy(false))
  }, [timerView.phase, game, token, refresh])

  // Link de recuperação do organizador: /host/CODIGO#token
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
  const rounds = g.state.settings.rounds
  const mode = g.state.settings.mode
  const starter = BUSINESSES[defaultBusiness(mode)].label.toLowerCase()
  const record = g.state.history.find((h) => h.round === round)
  const previous = g.state.history.filter((h) => h.round < round).at(-1)
  const submitted = teams.filter((t) => t.submitted_round === round).length
  const missing = teams.length - submitted
  const origin = window.location.origin
  const market = buildMarket(g.state.history, Object.values(g.state.teams), teams)

  async function run(action: () => Promise<unknown>) {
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
      await openRound(g, hostToken, next, { event: eventOption, dilemma: dilemmaOption })
      setEventOption('random')
      setDilemmaOption('random')
    })
  }

  function close() {
    const consequence =
      round === 1 ? `Elas entram com a empresa padrão (${starter}).` : 'Elas vão repetir a decisão do mês anterior.'
    if (
      missing > 0 &&
      !window.confirm(
        `${missing} equipe(s) não enviaram as decisões. ${consequence} Fechar o mês ${round} mesmo assim?`,
      )
    ) {
      return
    }
    run(() => closeRound(g, hostToken))
  }

  function timerAction(action: TimerAction, seconds?: number) {
    run(() => api.hostTimer(g.id, hostToken, action, seconds))
  }

  function reopen() {
    if (
      !window.confirm(
        `Reabrir o mês ${round}? As equipes poderão mudar as decisões e o mês será calculado de novo.`,
      )
    ) {
      return
    }
    run(() => reopenRound(g, hostToken))
  }

  function remove(team: TeamRow) {
    const message =
      g.status === 'lobby'
        ? `Remover a equipe ${team.name}?`
        : `Remover a empresa ${team.name} da partida? Os celulares da equipe perdem o acesso e ela sai dos próximos rankings. Os meses já fechados continuam no relatório.`
    if (!window.confirm(message)) return
    run(() => api.removeTeam(g.id, hostToken, team.id))
  }

  function recover(team: TeamRow) {
    run(async () => setRecovery(await teamRecoveryUrl(origin, g.code, g.id, hostToken, team.id)))
  }

  function changeSettings(settings: GameSettings) {
    run(() => updateSettings(g, hostToken, settings))
  }

  function addBotTeams(request: BotRequest) {
    run(() => addBots(g, hostToken, request))
  }

  const botsPanel = (
    <Panel title="Bots">
      <BotsPanel teams={teams} busy={busy} onAdd={addBotTeams} />
    </Panel>
  )

  const nextControls = (next: number) => (
    <NextMonthControls
      state={g.state}
      next={next}
      event={eventOption}
      onEvent={setEventOption}
      dilemma={dilemmaOption}
      onDilemma={setDilemmaOption}
    />
  )

  const links = (
    <div className="stack-sm">
      <CopyRow label="Link das equipes" value={joinUrl(g.code)} />
      <CopyRow label="Telão (opcional)" value={`${origin}/tv/${g.code}`} />
      <CopyRow label="Manual do jogo" value={`${origin}/manual`} />
      <CopyRow
        label="Acesso de organizador em outro aparelho (não compartilhe)"
        value={`${origin}/host/${g.code}#${hostToken}`}
      />
    </div>
  )

  return (
    <Shell
      wide
      mode={mode}
      onHelp={intro.show}
      tape={<GameTape market={market} teams={teams} />}
      timer={<RoundClock view={timerView} />}
      right={
        <>
          <span>{g.code}</span>
          {round > 0 && (
            <span>
              MÊS {round}/{rounds}
              {monthTag(g.state.settings, round)}
            </span>
          )}
          <StatusPill status={g.status} />
        </>
      }
    >
      {intro.open && <Intro label="Organizador" steps={hostSteps(rounds)} onClose={intro.close} finishLabel="Entendi" />}
      {actionError && <Notice kind="error">{actionError}</Notice>}
      {error && <Notice kind="error">Conexão instável: {error}</Notice>}

      {recovery && (
        <Panel
          title={`Link de recuperação · ${recovery.name}`}
          right={
            <button type="button" className="btn small ghost" onClick={() => setRecovery(null)}>
              Fechar
            </button>
          }
        >
          <div className="recovery">
            <div className="qr-box">
              <QRCodeSVG value={recovery.url} size={170} marginSize={0} />
            </div>
            <div className="stack-sm grow">
              <p className="muted">
                A equipe lê este QR (ou abre o link) no celular novo e continua de onde parou. Mostre só para essa equipe.
              </p>
              <CopyRow label="Link" value={recovery.url} />
            </div>
          </div>
        </Panel>
      )}

      {g.status === 'lobby' && (
        <>
          <div className="grid-2">
            <Panel title="Entrar na partida">
              <QrPanel code={g.code} />
            </Panel>
            <Panel title={`Equipes (${teams.length}/${MAX_TEAMS})`}>
              <TeamList
                teams={teams}
                round={0}
                tickers={market.tickers}
                bots={g.state.bots}
                onRemove={remove}
                onRecover={recover}
                busy={busy}
              />
              <div className="stack-sm top-gap">
                {nextControls(1)}
                <button
                  type="button"
                  className="btn primary block"
                  disabled={busy || teams.length < MIN_TEAMS}
                  onClick={() => openMonth(1)}
                >
                  Abrir mês 1
                </button>
                {teams.length < MIN_TEAMS && <p className="hint">Mínimo de {MIN_TEAMS} equipes para começar.</p>}
              </div>
            </Panel>
          </div>
          {botsPanel}
          <Panel title="Configuração da partida">
            <EventSettings settings={g.state.settings} onChange={changeSettings} disabled={busy} allowRounds />
          </Panel>
          <Panel title="Links">{links}</Panel>
        </>
      )}

      {g.status === 'open' && (
        <>
          <MonthBanner state={g.state} round={round} />
          <Panel title="Timer do mês">
            <div className="stack-sm">
              <RoundClock view={timerView} variant="panel" />
              <HostTimerControls
                key={round}
                view={timerView}
                defaultSeconds={timerSecondsFor(g.state.settings, round)}
                busy={busy}
                onAction={timerAction}
              />
            </div>
          </Panel>
          <Panel
            title={`Mês ${round} · decisões`}
            right={
              <span className="mono small-text">
                {submitted}/{teams.length} enviaram
              </span>
            }
          >
            <div className="stack-sm">
              <button
                type="button"
                className="btn primary block"
                disabled={busy || teams.length === 0}
                onClick={close}
              >
                {busy ? 'Fechando o mês…' : `Fechar mês ${round}`}
              </button>
              {missing > 0 && (
                <p className="hint">
                  {round === 1
                    ? `Quem não enviar entra com a empresa padrão (${starter}).`
                    : 'Quem não enviar repete a decisão do mês anterior.'}
                </p>
              )}
            </div>
            <div className="top-gap">
              <TeamList
                teams={teams}
                round={round}
                tickers={market.tickers}
                bots={g.state.bots}
                onRemove={remove}
                onRecover={recover}
                busy={busy}
              />
            </div>
          </Panel>
          {round === 1 && botsPanel}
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
              <RankingTable rows={previous.ranking} market={market} round={previous.round} />
            </Panel>
          )}
        </>
      )}

      {g.status === 'closing' && (
        <Panel title={`Fechando o mês ${round}`}>
          <p className="muted">As cotações estão sendo calculadas. Se a tela ficar parada aqui, tente de novo.</p>
          <div className="actions">
            <button type="button" className="btn primary" disabled={busy} onClick={close}>
              Tentar fechar de novo
            </button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => run(() => backToOpen(g, hostToken))}>
              Voltar a aceitar decisões
            </button>
          </div>
        </Panel>
      )}

      {g.status === 'results' && (
        <>
          <Panel title="Próximo passo">
            <div className="stack-sm">
              {round < rounds ? (
                <>
                  {nextControls(round + 1)}
                  <button type="button" className="btn primary block" disabled={busy} onClick={() => openMonth(round + 1)}>
                    Abrir mês {round + 1}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn primary block"
                  disabled={busy}
                  onClick={() => run(() => finishGame(g, hostToken))}
                >
                  Encerrar partida e ver resultado final
                </button>
              )}
              <button type="button" className="btn ghost block" disabled={busy} onClick={reopen}>
                Reabrir mês {round}
              </button>
            </div>
          </Panel>
          <MarketSummary market={market} round={round} />
          <Panel title={`Fechamento do mês ${round}`} right={<span className="hint">{eventLabel(record?.event)}</span>}>
            {record ? (
              <RankingTable rows={record.ranking} market={market} round={round} />
            ) : (
              <p className="muted">Sem resultado.</p>
            )}
          </Panel>
          <Panel title="Relatório por equipe">
            <ReportBrowser key={round} history={g.state.history} defaultRound={round} />
          </Panel>
          {round < rounds && (
            <Panel className="no-print">
              <details>
                <summary>Configuração da partida</summary>
                <EventSettings settings={g.state.settings} onChange={changeSettings} disabled={busy} />
              </details>
            </Panel>
          )}
        </>
      )}

      {g.status === 'finished' && (
        <>
          <Panel title="Resultado final">
            {record && (
              <div className="stack">
                <Podium rows={record.ranking} market={market} />
                <RankingTable rows={record.ranking} market={market} round={round} />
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
                onClick={() => run(() => backToResults(g, hostToken))}
              >
                Voltar ao mês {round}
              </button>
            </div>
          </Panel>
          <MarketSummary market={market} round={round} />
          <Panel title="Evolução mês a mês">
            <div className="stack">
              {[...g.state.history].reverse().map((h) => (
                <div key={h.round} className="print-block">
                  <h4 className="subhead">
                    {monthLabel(g.state.settings, h.round)} · {eventLabel(h.event)}
                  </h4>
                  <RankingTable rows={h.ranking} market={market} round={h.round} />
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Relatório por equipe" className="no-print">
            <ReportBrowser history={g.state.history} />
          </Panel>
        </>
      )}

      {g.status !== 'lobby' && g.status !== 'open' && (
        <Panel className="no-print">
          <details>
            <summary>Equipes ({teams.length}) · links de recuperação e remover</summary>
            <TeamList
              teams={teams}
              round={0}
              tickers={market.tickers}
              bots={g.state.bots}
              onRecover={recover}
              onRemove={g.status === 'results' ? remove : undefined}
              busy={busy}
            />
          </details>
        </Panel>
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
