import { BUSINESSES, LOCATIONS } from '../engine/config'
import type { RankingRow } from '../engine/types'
import { money2, moneyCompact, points, share, signedMoney } from '../lib/format'
import { priceSeries, sharePrice, type Market } from '../lib/market'
import { useMode } from '../lib/modeContext'
import { Sparkline, TickerTag } from './Market'
import { Delta, RepBar } from './ui'

export function Podium({ rows, market }: { rows: RankingRow[]; market?: Market }) {
  return (
    <div className="podium">
      {rows.slice(0, 3).map((r) => (
        <div key={r.teamId} className={`podium-card p${r.position}`}>
          <div className="podium-pos">{r.position}º</div>
          <div className="stock-name">
            {market?.tickers[r.teamId] && <TickerTag>{market.tickers[r.teamId]}</TickerTag>}
            <span className="team-name">{r.name}</span>
          </div>
          <div className="mono">{points(r.points)} pts</div>
          <div className="sub">
            {BUSINESSES[r.business].label} · {market ? `${money2(sharePrice(r.valuation))} por ação` : moneyCompact(r.valuation)}
          </div>
        </div>
      ))}
    </div>
  )
}

export function RankingTable({
  rows,
  highlight,
  big,
  market,
  round = Infinity,
}: {
  rows: RankingRow[]
  highlight?: string
  big?: boolean
  /** Com o mercado, a tabela mostra código da ação, cotação e gráfico. */
  market?: Market
  /** Mês do ranking (o gráfico vai até ele). */
  round?: number
}) {
  const { reputationLabel } = useMode()
  if (!rows.length) return <p className="muted">Sem resultados ainda.</p>
  return (
    <div className="table-wrap">
      <table className={big ? 'ranking ranking-big' : 'ranking'}>
        <thead>
          <tr>
            <th className="left">#</th>
            <th className="left">{market ? 'Ação' : 'Empresa'}</th>
            {market && <th>Cotação</th>}
            {market && <th>Meses</th>}
            <th>Pontos</th>
            <th>Valuation</th>
            <th>Lucro no mês</th>
            <th>Caixa</th>
            <th>{reputationLabel}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.teamId} className={r.teamId === highlight ? 'me' : undefined}>
              <td className={`left pos p${r.position}`}>{r.position}</td>
              <td className="left">
                <div className="stock-name">
                  {market?.tickers[r.teamId] && <TickerTag>{market.tickers[r.teamId]}</TickerTag>}
                  <span className="team-name">{r.name}</span>
                </div>
                <div className="sub">
                  {BUSINESSES[r.business].label} · {LOCATIONS[r.location].label}
                  {r.teamShare < 0.999 && ` · equipe tem ${share(r.teamShare)}`}
                </div>
              </td>
              {market && (
                <td>
                  <div>{money2(sharePrice(r.valuation))}</div>
                  <Delta value={r.valuationChangePct} />
                </td>
              )}
              {market && (
                <td className="spark-cell">
                  <Sparkline
                    values={priceSeries(market.history, r.teamId, round)}
                    width={big ? 120 : 84}
                    height={big ? 34 : 26}
                  />
                </td>
              )}
              <td className="strong">{points(r.points)}</td>
              <td>
                <div>{moneyCompact(r.valuation)}</div>
                {!market && <Delta value={r.valuationChangePct} />}
              </td>
              <td className={r.profit >= 0 ? 'up' : 'down'}>{signedMoney(r.profit)}</td>
              <td>
                <div>{moneyCompact(r.cash)}</div>
                {r.debt > 0 && <div className="sub down">dívida {moneyCompact(r.debt)}</div>}
              </td>
              <td>
                <RepBar value={r.reputation} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
