import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { MonthBanner, QrPanel, TeamList } from '../components/GameBits'
import { Intro, teamSteps, useIntro } from '../components/Intro'
import { GameTape, MarketSummary, TickerTag } from '../components/Market'
import { Podium, RankingTable } from '../components/RankingTable'
import { RoundClock, enableSound, useTimerAlerts } from '../components/Timer'
import { Panel, StatusPill } from '../components/ui'
import { monthTag } from '../engine/calendar'
import { lastRecord } from '../engine/game'
import { modeConfig } from '../engine/modes'
import { buildMarket } from '../lib/market'
import { ModeContext } from '../lib/modeContext'
import { useGame } from '../lib/useGame'
import { useRoundTimer } from '../lib/useRoundTimer'

export default function Tv() {
  const code = (useParams().code ?? '').toUpperCase()
  const { game, teams, error, loading } = useGame(code)
  // No telão, a explicação passa sozinha quando o mês 1 abre.
  const intro = useIntro(`tv:${code}`, game?.status === 'open' && game.round === 1)
  const timerView = useRoundTimer(game)
  const [sound, setSound] = useState(false)
  useTimerAlerts(timerView, { sound })

  if (!game) {
    return <div className="container">{loading ? <p className="muted">Carregando…</p> : <p className="down">{error}</p>}</div>
  }

  const round = game.round
  const mode = game.state.settings.mode
  const modeInfo = modeConfig(mode)
  const last = lastRecord(game.state)
  const rows = last?.ranking ?? []
  const market = buildMarket(game.state.history, Object.values(game.state.teams), teams)
  const showSummary = last && (game.status === 'results' || game.status === 'finished')

  return (
    <ModeContext.Provider value={mode}>
      <div className="app" data-mode={mode}>
        {intro.open && (
          <Intro
            label="Como jogar"
            steps={teamSteps({
              tv: true,
              dilemmas: game.state.settings.dilemmas,
              luck: game.state.settings.luck,
              rounds: game.state.settings.rounds,
              timer: game.state.settings.timer.enabled,
              mode,
            })}
            onClose={intro.close}
            tv
            finishLabel="Valendo!"
          />
        )}
        <GameTape market={market} teams={teams} className="tv-tape" />
        <main className="container wide tv">
          <div className="tv-head">
            <div className="tv-title">
              KARL<span className="up">MONEY</span>
              <span className="tv-sub">
                {modeInfo.icon} {modeInfo.exchange.name}
              </span>
            </div>
            <div className="row">
              {round > 0 && (
                <span className="tv-round mono">
                  MÊS {round}/{game.state.settings.rounds}
                  {monthTag(game.state.settings, round)}
                </span>
              )}
              <StatusPill status={game.status} />
              {(game.state.settings.timer.enabled || game.timer) && (
                <button
                  type="button"
                  className="btn small ghost"
                  title="O navegador só toca som depois de um clique na tela"
                  onClick={() => setSound((on) => (on ? false : enableSound()))}
                >
                  {sound ? 'Som do timer: ligado' : 'Ligar som do timer'}
                </button>
              )}
              <button type="button" className="btn small ghost" onClick={intro.show}>
                Como jogar
              </button>
            </div>
          </div>

          <RoundClock view={timerView} variant="tv" />

          {game.status === 'lobby' ? (
            <div className="grid-2">
              <Panel title="Entre pelo celular">
                <QrPanel code={game.code} size={280} />
              </Panel>
              <Panel title={`Empresas listadas (${teams.length})`}>
                <TeamList teams={teams} round={0} tickers={market.tickers} bots={game.state.bots} />
              </Panel>
            </div>
          ) : (
            <>
              {(game.status === 'open' || game.status === 'closing') && (
                <div className="grid-2">
                  <MonthBanner state={game.state} round={round} />
                  <Panel title={`Decisões do mês ${round}`}>
                    <div className="chips">
                      {teams.map((t) => (
                        <span key={t.id} className={`chip ${t.submitted_round === round ? 'ok' : ''}`}>
                          {market.tickers[t.id] && <TickerTag>{market.tickers[t.id]}</TickerTag>}
                          {t.submitted_round === round ? '✓ ' : ''}
                          {t.name}
                        </span>
                      ))}
                    </div>
                  </Panel>
                </div>
              )}
              {game.status === 'finished' && last && (
                <Panel title="Pódio">
                  <Podium rows={rows} market={market} />
                </Panel>
              )}
              {showSummary && <MarketSummary market={market} round={last.round} big />}
              <Panel
                title={
                  !last
                    ? 'Ranking'
                    : game.status === 'finished'
                      ? 'Resultado final'
                      : `Fechamento do mês ${last.round}`
                }
              >
                {rows.length ? (
                  <RankingTable rows={rows} big={rows.length <= 8} market={market} round={last?.round} />
                ) : (
                  <p className="muted">As cotações aparecem quando o mês 1 fechar.</p>
                )}
              </Panel>
            </>
          )}
        </main>
      </div>
    </ModeContext.Provider>
  )
}
