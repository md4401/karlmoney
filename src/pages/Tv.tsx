import { useParams } from 'react-router-dom'
import { EventBanner, QrPanel, TeamList } from '../components/GameBits'
import { RankingTable } from '../components/RankingTable'
import { Delta, Panel, StatusPill } from '../components/ui'
import { ROUNDS } from '../engine/config'
import { lastRecord } from '../engine/game'
import type { RankingRow } from '../engine/types'
import { moneyCompact } from '../lib/format'
import { useGame } from '../lib/useGame'

function Ticker({ rows }: { rows: RankingRow[] }) {
  const items = (copy: number) =>
    rows.map((r) => (
      <span key={`${copy}-${r.teamId}`} className="tick">
        <b>{r.name.toUpperCase()}</b> {moneyCompact(r.valuation)} <Delta value={r.valuationChangePct} />
      </span>
    ))
  return (
    <div className="ticker" aria-hidden>
      <div className="ticker-track" style={{ animationDuration: `${Math.max(30, rows.length * 6)}s` }}>
        {items(0)}
        {items(1)}
      </div>
    </div>
  )
}

export default function Tv() {
  const code = (useParams().code ?? '').toUpperCase()
  const { game, teams, error, loading } = useGame(code)

  if (!game) {
    return <div className="container">{loading ? <p className="muted">Carregando…</p> : <p className="down">{error}</p>}</div>
  }

  const round = game.round
  const last = lastRecord(game.state)
  const rows = last?.ranking ?? []

  return (
    <div className="app">
      {rows.length > 0 && <Ticker rows={rows} />}
      <main className="container wide tv">
        <div className="tv-head">
          <div className="tv-title">
            KARL<span className="up">MONEY</span>
          </div>
          <div className="row">
            {round > 0 && (
              <span className="tv-round mono">
                MÊS {round}/{ROUNDS}
              </span>
            )}
            <StatusPill status={game.status} />
          </div>
        </div>

        {game.status === 'lobby' ? (
          <div className="grid-2">
            <Panel title="Entre pelo celular">
              <QrPanel code={game.code} size={280} />
            </Panel>
            <Panel title={`Equipes (${teams.length})`}>
              <TeamList teams={teams} round={0} />
            </Panel>
          </div>
        ) : (
          <>
            {(game.status === 'open' || game.status === 'closing') && (
              <div className="grid-2">
                <EventBanner event={game.state.events[round]} round={round} />
                <Panel title={`Decisões do mês ${round}`}>
                  <div className="chips">
                    {teams.map((t) => (
                      <span key={t.id} className={`chip ${t.submitted_round === round ? 'ok' : ''}`}>
                        {t.submitted_round === round ? '✓ ' : ''}
                        {t.name}
                      </span>
                    ))}
                  </div>
                </Panel>
              </div>
            )}
            <Panel
              title={
                !last ? 'Ranking' : game.status === 'finished' ? 'Resultado final' : `Ranking · mês ${last.round}`
              }
            >
              {rows.length ? (
                <RankingTable rows={rows} big={rows.length <= 8} />
              ) : (
                <p className="muted">O ranking aparece quando o mês 1 fechar.</p>
              )}
            </Panel>
          </>
        )}
      </main>
    </div>
  )
}
