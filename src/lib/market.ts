import { START_CASH } from '../engine/config'
import type { RankingRow, RoundRecord } from '../engine/types'

/** Cada empresa tem 10 mil ações: cotação = valuation ÷ 10 mil. A pontuação não muda. */
export const SHARES = 10_000
export const IPO_PRICE = START_CASH / SHARES
/** Índice KarlMoney (IKM): 1.000 pontos quando todas as empresas valem o capital inicial. */
export const INDEX_BASE = 1000

const STOPWORDS = new Set(['A', 'O', 'AS', 'OS', 'DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'EM', 'THE'])

function letters(name: string): string {
  const words = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter(Boolean)
  const meaningful = words.filter((w) => !STOPWORDS.has(w))
  const joined = (meaningful.join('').length >= 4 ? meaningful : words).join('')
  return joined || 'KRLM'
}

/** Códigos candidatos de 4 letras, do mais parecido com o nome ao menos parecido. */
function* candidates(name: string): Generator<string> {
  const l = letters(name).padEnd(4, 'X')
  const head = l.slice(0, 3)
  yield l.slice(0, 4)
  yield head + l.at(-1)
  for (const ch of l.slice(4)) yield head + ch
  for (let i = 0; i < 26; i++) yield head + String.fromCharCode(65 + i)
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 26; j++) yield l.slice(0, 2) + String.fromCharCode(65 + i, 65 + j)
  }
}

/** Código da ação de cada equipe: 4 letras do nome + "3". Sem repetição, igual em todas as telas. */
export function assignTickers(teams: { id: string; name: string }[]): Record<string, string> {
  const unique = new Map(teams.map((t) => [t.id, t]))
  const sorted = [...unique.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const taken = new Set<string>()
  const result: Record<string, string> = {}
  for (const team of sorted) {
    let base = 'KRLM'
    for (const c of candidates(team.name)) {
      if (!taken.has(c)) {
        base = c
        break
      }
    }
    taken.add(base)
    result[team.id] = `${base}3`
  }
  return result
}

export const sharePrice = (valuation: number) => valuation / SHARES

/** Cotações da equipe: abertura de capital (IPO) e o fechamento de cada mês até `upTo`. */
export function priceSeries(history: RoundRecord[], teamId: string, upTo = Infinity): number[] {
  const series = [IPO_PRICE]
  for (const record of history) {
    if (record.round > upTo) break
    const result = record.results[teamId]
    if (result) series.push(sharePrice(result.valuation))
  }
  return series
}

export function indexValue(ranking: RankingRow[]): number {
  if (!ranking.length) return INDEX_BASE
  const average = ranking.reduce((sum, r) => sum + r.valuation, 0) / ranking.length
  return (INDEX_BASE * average) / START_CASH
}

export function indexSeries(history: RoundRecord[], upTo = Infinity): number[] {
  return [INDEX_BASE, ...history.filter((h) => h.round <= upTo).map((h) => indexValue(h.ranking))]
}

/** Variação percentual entre os dois últimos pontos da série. */
export function lastChangePct(series: number[]): number {
  if (series.length < 2) return 0
  const prev = series[series.length - 2]
  return prev > 0 ? ((series[series.length - 1] - prev) / prev) * 100 : 0
}

export function movers(ranking: RankingRow[], n = 3): { gainers: RankingRow[]; losers: RankingRow[] } {
  const byChange = [...ranking].sort((a, b) => b.valuationChangePct - a.valuationChangePct)
  return {
    gainers: byChange.filter((r) => r.valuationChangePct > 0.05).slice(0, n),
    losers: byChange
      .filter((r) => r.valuationChangePct < -0.05)
      .reverse()
      .slice(0, n),
  }
}

export interface Quote {
  teamId: string
  ticker: string
  name: string
  price: number
  changePct: number
}

/** Cotações para o letreiro: último mês fechado ou, antes disso, o preço de abertura de capital. */
export function quotes(
  teams: { id: string; name: string }[],
  tickers: Record<string, string>,
  history: RoundRecord[],
): Quote[] {
  const last = history[history.length - 1]
  if (!last) {
    return teams.map((t) => ({ teamId: t.id, ticker: tickers[t.id], name: t.name, price: IPO_PRICE, changePct: 0 }))
  }
  // Empresas removidas pelo organizador saem do letreiro.
  const present = new Set(teams.map((t) => t.id))
  const rows = teams.length ? last.ranking.filter((r) => present.has(r.teamId)) : last.ranking
  return rows.map((r) => ({
    teamId: r.teamId,
    ticker: tickers[r.teamId] ?? '',
    name: r.name,
    price: sharePrice(r.valuation),
    changePct: r.valuationChangePct,
  }))
}

/** Tudo o que as telas precisam para mostrar a bolsa. */
export interface Market {
  tickers: Record<string, string>
  history: RoundRecord[]
}

export function buildMarket(
  history: RoundRecord[],
  stateTeams: { id: string; name: string }[],
  rows: { id: string; name: string }[] = [],
): Market {
  return { tickers: assignTickers([...historyTeams(history), ...stateTeams, ...rows]), history }
}

/** Todas as empresas que já apareceram num ranking (inclusive as removidas), para os códigos não mudarem. */
export function historyTeams(history: RoundRecord[]): { id: string; name: string }[] {
  return history.flatMap((h) => h.ranking.map((r) => ({ id: r.teamId, name: r.name })))
}
