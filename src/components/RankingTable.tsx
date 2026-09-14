import { BUSINESSES, LOCATIONS } from '../engine/config'
import type { RankingRow } from '../engine/types'
import { moneyCompact, points, share, signedMoney } from '../lib/format'
import { Delta, RepBar } from './ui'

export function Podium({ rows }: { rows: RankingRow[] }) {
  return (
    <div className="podium">
      {rows.slice(0, 3).map((r) => (
        <div key={r.teamId} className={`podium-card p${r.position}`}>
          <div className="podium-pos">{r.position}º</div>
          <div className="team-name">{r.name}</div>
          <div className="mono">{points(r.points)} pts</div>
          <div className="sub">
            {BUSINESSES[r.business].label} · {moneyCompact(r.valuation)}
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
}: {
  rows: RankingRow[]
  highlight?: string
  big?: boolean
}) {
  if (!rows.length) return <p className="muted">Sem resultados ainda.</p>
  return (
    <div className="table-wrap">
      <table className={big ? 'ranking ranking-big' : 'ranking'}>
        <thead>
          <tr>
            <th className="left">#</th>
            <th className="left">Empresa</th>
            <th>Pontos</th>
            <th>Valuation</th>
            <th>Lucro no mês</th>
            <th>Caixa</th>
            <th>Reputação</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.teamId} className={r.teamId === highlight ? 'me' : undefined}>
              <td className={`left pos p${r.position}`}>{r.position}</td>
              <td className="left">
                <div className="team-name">{r.name}</div>
                <div className="sub">
                  {BUSINESSES[r.business].label} · {LOCATIONS[r.location].label}
                  {r.teamShare < 0.999 && ` · equipe tem ${share(r.teamShare)}`}
                </div>
              </td>
              <td className="strong">{points(r.points)}</td>
              <td>
                <div>{moneyCompact(r.valuation)}</div>
                <Delta value={r.valuationChangePct} />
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
