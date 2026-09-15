import { useId, type ReactNode } from 'react'
import { BUSINESSES, LOCATIONS } from '../engine/config'
import type { BusinessId, LocationId, RankingRow } from '../engine/types'
import { int, money2, moneyCompact, points } from '../lib/format'
import {
  indexSeries,
  lastChangePct,
  movers,
  priceSeries,
  quotes,
  type Market,
  type Quote,
} from '../lib/market'
import { useMode } from '../lib/modeContext'
import { Delta } from './ui'

type Tone = 'up' | 'down' | 'flat'

function toneOf(values: number[]): Tone {
  if (values.length < 2) return 'flat'
  const diff = values[values.length - 1] - values[0]
  return Math.abs(diff) < 1e-9 ? 'flat' : diff > 0 ? 'up' : 'down'
}

export function TickerTag({ children }: { children: ReactNode }) {
  return <span className="ticker-tag">{children}</span>
}

/** Minigráfico da cotação (ou do índice) mês a mês. */
export function Sparkline({ values, width = 84, height = 26 }: { values: number[]; width?: number; height?: number }) {
  const pts = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0]
  const min = Math.min(...pts)
  const max = Math.max(...pts)
  const x = (i: number) => 2 + (i * (width - 4)) / (pts.length - 1)
  const y = (v: number) => (max === min ? height / 2 : 3 + ((max - v) * (height - 6)) / (max - min))
  const last = pts.length - 1
  return (
    <svg className={`spark ${toneOf(values)}`} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline
        points={pts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={x(last)} cy={y(pts[last])} r="2.2" fill="currentColor" />
    </svg>
  )
}

/** Gráfico da ação: abertura de capital (IPO) e o fechamento de cada mês. */
export function PriceChart({ values }: { values: number[] }) {
  const gradient = useId()
  const W = 320
  const H = 132
  const left = 8
  const right = 58
  const top = 12
  const bottom = 22
  const pts = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0]
  const rawMin = Math.min(...pts)
  const rawMax = Math.max(...pts)
  const pad = Math.max((rawMax - rawMin) * 0.15, rawMax * 0.05, 0.5)
  const min = rawMin - pad
  const max = rawMax + pad
  const x = (i: number) => left + (i * (W - left - right)) / (pts.length - 1)
  const y = (v: number) => top + ((max - v) * (H - top - bottom)) / (max - min)
  const line = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const lastIndex = pts.length - 1
  const tone = toneOf(values)
  const labels = values.length > 1 ? values.map((_, i) => (i === 0 ? 'IPO' : `M${i}`)) : ['IPO']

  return (
    <svg className={`price-chart ${tone}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Gráfico da cotação">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {(rawMax === rawMin ? [rawMax] : [rawMax, rawMin]).map((v, i) => (
        <g key={i}>
          <line className="grid" x1={left} x2={W - right} y1={y(v)} y2={y(v)} />
          <text x={W - right + 6} y={y(v) + 3.5}>
            {money2(v)}
          </text>
        </g>
      ))}
      <path d={`${line} L${x(lastIndex)},${H - bottom} L${x(0)},${H - bottom} Z`} fill={`url(#${gradient})`} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(lastIndex)} cy={y(pts[lastIndex])} r="3.5" fill="currentColor" />
      {labels.map((label, i) => (
        <text key={label} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'}>
          {label}
        </text>
      ))}
    </svg>
  )
}

/** Letreiro de cotações que corre no topo das telas da partida. */
export function MarketTape({
  quotes: list,
  index,
  highlight,
  className,
}: {
  quotes: Quote[]
  index?: { value: number; changePct: number }
  highlight?: string
  className?: string
}) {
  const { exchange } = useMode()
  if (!list.length) return null
  const items = (copy: number) => [
    index && (
      <span key={`${copy}-ikm`} className="tape-item index">
        <b>{exchange.indexShort}</b> {int(index.value)} <Delta value={index.changePct} />
      </span>
    ),
    ...list.map((q) => (
      <span key={`${copy}-${q.teamId}`} className={`tape-item ${q.teamId === highlight ? 'me' : ''}`}>
        <b>{q.ticker}</b> {money2(q.price)} <Delta value={q.changePct} />
      </span>
    )),
  ]
  return (
    <div className={`tape no-print ${className ?? ''}`} aria-hidden>
      <div className="tape-track" style={{ animationDuration: `${Math.max(20, (list.length + 1) * 4)}s` }}>
        {items(0)}
        {items(1)}
      </div>
    </div>
  )
}

/** Letreiro da partida: cotações do último mês fechado (ou do IPO) e o índice. */
export function GameTape({
  market,
  teams,
  highlight,
  className,
}: {
  market: Market
  teams: { id: string; name: string }[]
  highlight?: string
  className?: string
}) {
  const series = indexSeries(market.history)
  return (
    <MarketTape
      quotes={quotes(teams, market.tickers, market.history)}
      index={{ value: series[series.length - 1], changePct: lastChangePct(series) }}
      highlight={highlight}
      className={className}
    />
  )
}

function MoverList({ title, rows, market, empty }: { title: string; rows: RankingRow[]; market: Market; empty: string }) {
  return (
    <div className="panel market-card">
      <h3 className="panel-title">{title}</h3>
      {rows.length ? (
        rows.map((r) => (
          <div key={r.teamId} className="mover">
            <span className="mover-name">
              <TickerTag>{market.tickers[r.teamId]}</TickerTag>
              <span className="name">{r.name}</span>
            </span>
            <Delta value={r.valuationChangePct} />
          </div>
        ))
      ) : (
        <p className="muted small-text">{empty}</p>
      )}
    </div>
  )
}

/** Índice do modo de jogo e as maiores altas e baixas do mês. */
export function MarketSummary({ market, round, big }: { market: Market; round: number; big?: boolean }) {
  const { exchange } = useMode()
  const record = market.history.find((h) => h.round === round)
  if (!record) return null
  const series = indexSeries(market.history, round)
  const { gainers, losers } = movers(record.ranking)
  return (
    <div className={`market-summary ${big ? 'big' : ''}`}>
      <div className="panel market-card">
        <h3 className="panel-title">
          {exchange.index} · {exchange.indexShort}
        </h3>
        <div className="index-line">
          <span className="index-value">{int(series[series.length - 1])}</span>
          <Delta value={lastChangePct(series)} />
        </div>
        <Sparkline values={series} width={big ? 260 : 200} height={big ? 48 : 36} />
        <span className="hint">Média das empresas · 1.000 pontos no IPO</span>
      </div>
      <MoverList title="Maiores altas do mês" rows={gainers} market={market} empty="Nenhuma ação subiu." />
      <MoverList title="Maiores baixas do mês" rows={losers} market={market} empty="Nenhuma ação caiu." />
    </div>
  )
}

/** Topo da tela da equipe, estilo home broker: a ação da equipe e o gráfico. */
export function StockHeader({
  market,
  teamId,
  name,
  business,
  location,
  row,
  total,
  upTo = Infinity,
}: {
  market: Market
  teamId: string
  name: string
  business?: BusinessId
  location?: LocationId
  row?: RankingRow
  total?: number
  upTo?: number
}) {
  const { reputationLabel } = useMode()
  const series = priceSeries(market.history, teamId, upTo)
  const listed = series.length > 1
  return (
    <section className="panel stock">
      <div className="stock-top">
        <div className="stack-sm">
          <div className="stock-name">
            <TickerTag>{market.tickers[teamId]}</TickerTag>
            <span className="team-name">{name}</span>
          </div>
          {business && (
            <span className="sub">
              {BUSINESSES[business].label}
              {location ? ` · ${LOCATIONS[location].label}` : ''}
            </span>
          )}
        </div>
        <div className="stock-price">
          <div className="price-big">{money2(series[series.length - 1])}</div>
          {listed ? <Delta value={lastChangePct(series)} /> : <span className="hint">Preço de abertura (IPO)</span>}
        </div>
      </div>
      <PriceChart values={series} />
      {row ? (
        <div className="stock-stats">
          <div>
            <div className="stat-label">Posição</div>
            <div className="stat-value">
              {row.position}º{total ? ` de ${total}` : ''}
            </div>
          </div>
          <div>
            <div className="stat-label">Pontos</div>
            <div className="stat-value">{points(row.points)}</div>
          </div>
          <div>
            <div className="stat-label">Valuation</div>
            <div className="stat-value">{moneyCompact(row.valuation)}</div>
          </div>
          <div>
            <div className="stat-label">Caixa</div>
            <div className="stat-value">{moneyCompact(row.cash)}</div>
          </div>
          <div>
            <div className="stat-label">{reputationLabel}</div>
            <div className="stat-value">{row.reputation}</div>
          </div>
        </div>
      ) : (
        !listed && (
          <p className="hint">
            Sua empresa abre capital a {money2(series[0])} por ação. A cotação muda quando o organizador fechar o mês.
          </p>
        )
      )}
    </section>
  )
}
