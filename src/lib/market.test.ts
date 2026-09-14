import { describe, expect, it } from 'vitest'
import { START_CASH } from '../engine/config'
import { emptyGameState } from '../engine/game'
import { defaultDecision } from '../engine/rules'
import { closeMonth } from '../engine/simulate'
import type { RankingRow } from '../engine/types'
import {
  INDEX_BASE,
  IPO_PRICE,
  assignTickers,
  indexSeries,
  indexValue,
  lastChangePct,
  movers,
  priceSeries,
  quotes,
  sharePrice,
} from './market'

const row = (teamId: string, valuation: number, valuationChangePct: number) =>
  ({ teamId, name: teamId, valuation, valuationChangePct }) as RankingRow

describe('código da ação', () => {
  it('usa 4 letras do nome sem acento e ignora artigos', () => {
    const t = assignTickers([
      { id: '1', name: 'Os Visionários' },
      { id: '2', name: 'Café do Zé' },
      { id: '3', name: 'ab' },
      { id: '4', name: '123' },
    ])
    expect(t).toEqual({ '1': 'VISI3', '2': 'CAFE3', '3': 'ABXX3', '4': 'KRLM3' })
  })

  it('não repete código, nem com 30 equipes de nome parecido', () => {
    const teams = Array.from({ length: 30 }, (_, i) => ({ id: `id${String(i).padStart(2, '0')}`, name: `Equipe ${i + 1}` }))
    const t = assignTickers(teams)
    const codes = Object.values(t)
    expect(new Set(codes).size).toBe(30)
    expect(codes.every((c) => /^[A-Z]{4}3$/.test(c))).toBe(true)
    expect(t.id00).toBe('EQUI3')
  })

  it('é o mesmo em qualquer ordem', () => {
    const a = [
      { id: 'x', name: 'Alfa' },
      { id: 'y', name: 'Alfa' },
    ]
    expect(assignTickers(a)).toEqual(assignTickers([...a].reverse()))
  })
})

describe('cotação e índice', () => {
  it('abertura de capital: R$ 5,00 por ação e índice 1.000', () => {
    expect(IPO_PRICE).toBe(START_CASH / 10_000)
    expect(sharePrice(124_000)).toBeCloseTo(12.4)
    expect(indexValue([])).toBe(INDEX_BASE)
    expect(indexValue([row('a', 50_000, 0), row('b', 150_000, 0)])).toBe(2000)
  })

  it('altas e baixas do mês', () => {
    const { gainers, losers } = movers([row('a', 1, 10), row('b', 1, -5), row('c', 1, 30), row('d', 1, -20), row('e', 1, 0)])
    expect(gainers.map((r) => r.teamId)).toEqual(['c', 'a'])
    expect(losers.map((r) => r.teamId)).toEqual(['d', 'b'])
  })

  it('série de cotações e do índice acompanham os meses fechados', () => {
    const teams = [
      { id: 'a', name: 'Alfa' },
      { id: 'b', name: 'Beta' },
    ]
    let state = closeMonth({
      gameId: 'g',
      round: 1,
      event: 'none',
      state: emptyGameState(),
      teams,
      decisions: { a: defaultDecision('cafeteria'), b: defaultDecision('loja') },
    })
    state = closeMonth({ gameId: 'g', round: 2, event: 'none', state, teams, decisions: {} })

    const series = priceSeries(state.history, 'a')
    expect(series).toHaveLength(3)
    expect(series[0]).toBe(IPO_PRICE)
    expect(series[2]).toBeCloseTo(state.history[1].results.a.valuation / 10_000)
    expect(priceSeries(state.history, 'a', 1)).toHaveLength(2)
    expect(lastChangePct(series)).toBeCloseTo(state.history[1].results.a.valuationChangePct)

    expect(indexSeries(state.history)).toHaveLength(3)
    expect(indexSeries(state.history, 1)[1]).toBeCloseTo(indexValue(state.history[0].ranking))

    const tickers = assignTickers(teams)
    expect(quotes(teams, tickers, []).map((q) => q.price)).toEqual([IPO_PRICE, IPO_PRICE])
    expect(quotes(teams, tickers, state.history)[0].ticker).toMatch(/^(ALFA|BETA)3$/)
  })
})
