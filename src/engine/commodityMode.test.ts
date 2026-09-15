import { describe, expect, it } from 'vitest'
import { BUSINESSES, COMMODITY, DEFAULT_SETTINGS, INSURANCE_COVERAGE, LOCATIONS } from './config'
import { harvestLag, sanitizeDecision } from './rules'
import { openQuotes } from './sectors/commodities'
import { dec, makeTeam, run, state } from './testing'
import type { Decision, GameSettings, RoundRecord } from './types'

const mp: GameSettings = { ...DEFAULT_SETTINGS, mode: 'materia_prima' }
const grain = (extra: Partial<Decision> = {}) =>
  dec({ business: 'graos', location: 'centro_oeste', employees: 3, produce: 30, sell: 0, forward: 0, ...extra })
const farm = (extra: Parameters<typeof makeTeam>[0]) =>
  makeTeam({ business: 'graos', location: 'centro_oeste', stockUnits: 0, ...extra })
const ref = BUSINESSES.graos.refPrice

describe('modo Matéria-prima', () => {
  it('cotação: começa no alvo, anda metade do caminho até ele e a previsão usa os eventos que continuam', () => {
    const calm = openQuotes({ gameId: 'g', round: 1, randomness: false }, state([], { settings: mp }), 1)
    expect(calm.graos).toEqual({ open: ref, forecast: ref })

    const frost = openQuotes({ gameId: 'g', round: 1, randomness: false }, state([], { settings: mp, events: { 1: 'geada' } }), 1)
    const coffee = BUSINESSES.cafe.refPrice
    expect(frost.cafe?.open).toBe(coffee * 1.3)
    // A geada dura 1 mês: a previsão volta metade do caminho até a referência.
    expect(frost.cafe?.forecast).toBe(coffee * 1.3 + COMMODITY.reversion * (coffee - coffee * 1.3))

    const record = { round: 1, market: { quotes: { graos: { open: 2000, forecast: 2000, close: 2000, sold: 0, expected: 0, supplyFactor: 1 } } } }
    const next = openQuotes({ gameId: 'g', round: 2, randomness: false }, state([], { settings: mp, history: [record as unknown as RoundRecord] }), 2)
    expect(next.graos?.open).toBe(2000 + COMMODITY.reversion * (ref - 2000))
  })

  it('mês 1: vende o estoque inicial pela cotação; a produção fica pronta depois da colheita', () => {
    const s = run(1, state([], { settings: mp }), { a: grain({ sell: 35 }) })
    const r = s.history[0].results.a
    expect(harvestLag(BUSINESSES.graos, 6)).toBe(2)
    expect(r.commodity).toMatchObject({ sold: 35, produced: 30, readyRound: 3, harvested: 0, close: ref, supplyFactor: 1 })
    expect(r.revenue).toBe(35 * ref)
    expect(r.commodity?.inputs).toBe(30 * BUSINESSES.graos.unitCost)
    // A despesa do mês é o custo do que foi vendido (o estoque inicial conta pelo custo dos insumos).
    expect(r.goods).toBe(35 * BUSINESSES.graos.unitCost)
    expect(r.commodity?.freight).toBe(Math.round(35 * ref * (LOCATIONS.centro_oeste.freightRate ?? 0)))
    expect(s.teams.a.pipeline).toEqual([{ ready: 3, units: 30, cost: 30 * BUSINESSES.graos.unitCost }])
    expect(s.teams.a.stockUnits).toBe(0)
    // Sem clientes, a reputação não sobe por atendimento.
    expect(r.reputationDelta).toBe(0)
    // Em partidas curtas tudo fica pronto em 1 mês.
    expect(harvestLag(BUSINESSES.graos, 3)).toBe(1)
    expect(harvestLag(BUSINESSES.pesca, 6)).toBe(1)
  })

  it('o clima leva parte da produção pronta, e o seguro paga 80% pela cotação de abertura', () => {
    const team = farm({ id: 'a', pipeline: [{ ready: 2, units: 40 }] })
    const s = run(2, state([team], { settings: mp }), { a: grain({ insurance: true }) }, { event: 'seca' })
    const c = s.history[0].results.a.commodity
    expect(c?.harvested).toBe(28)
    expect(c?.weatherLost).toBe(12)
    // Cotações ficam em centavos.
    expect(c?.open).toBe(Math.round(ref * 1.15 * 100) / 100)
    expect(c?.indemnity).toBe(Math.round(12 * (c?.open ?? 0) * INSURANCE_COVERAGE))
    expect(s.teams.a.stockUnits).toBe(Math.floor(28 * (1 - BUSINESSES.graos.stockLoss)))
  })

  it('vender muito no mesmo mês derruba a cotação; segurar a produção faz subir', () => {
    const teams = [farm({ id: 'a', stockUnits: 70 }), farm({ id: 'b', stockUnits: 70 })]
    const flood = run(2, state(teams, { settings: mp }), { a: grain({ sell: 70 }), b: grain({ sell: 70 }) })
    expect(flood.history[0].results.a.commodity).toMatchObject({ supplyFactor: COMMODITY.minSupplyFactor, close: ref * 0.85 })
    const hold = run(2, state(teams, { settings: mp }), { a: grain(), b: grain() })
    expect(hold.history[0].results.a.commodity).toMatchObject({ supplyFactor: COMMODITY.maxSupplyFactor, close: ref * 1.05 })
  })

  it('o estoque guardado paga armazenagem, perde um pouco e conta pela cotação no valuation', () => {
    const keep = run(2, state([farm({ id: 'a', stockUnits: 100 })], { settings: mp }), { a: grain() }).history[0].results.a
    const none = run(2, state([farm({ id: 'a', stockUnits: 0 })], { settings: mp }), { a: grain() }).history[0].results.a
    expect(keep.stockLeft).toBe(99)
    expect(keep.commodity?.storage).toBe(99 * (BUSINESSES.graos.storageCost ?? 0))
    expect(none.profit - keep.profit).toBe(
      (keep.commodity?.storage ?? 0) + Math.round(100 * BUSINESSES.graos.stockLoss * BUSINESSES.graos.unitCost),
    )
    expect(keep.valuation).toBeGreaterThan(none.valuation)
  })

  it('os insumos saem do caixa quando a produção começa, mas só viram despesa na venda', () => {
    const team = farm({ id: 'a', stockUnits: 0 })
    const idle = run(2, state([team], { settings: mp }), { a: grain({ produce: 0 }) }).history[0].results.a
    const busy = run(2, state([team], { settings: mp }), { a: grain({ produce: 30 }) }).history[0].results.a
    const inputs = 30 * BUSINESSES.graos.unitCost
    expect(busy.commodity?.inputs).toBe(inputs)
    expect(busy.profit).toBe(idle.profit)
    expect(idle.cash - busy.cash).toBe(inputs)
  })

  it('venda antecipada: trava o preço, é entregue primeiro no mês seguinte e multa o que faltar', () => {
    let s = run(1, state([], { settings: mp }), { a: grain({ sell: 10, forward: 20 }) })
    expect(s.teams.a).toMatchObject({ forwardUnits: 20, forwardPrice: ref })

    const delivered = run(2, s, { a: grain({ sell: 0 }) }).history[1].results.a
    expect(delivered.commodity).toMatchObject({ forwardDue: 20, forwardDelivered: 20, forwardPenalty: 0 })
    expect(delivered.revenue).toBe(20 * ref)
    expect(delivered.reputationDelta).toBe(COMMODITY.forwardReputation)

    // Sobram 5 do estoque inicial (menos a perda do mês) e a produção do mês 1 só fica pronta no mês 3.
    s = run(1, state([], { settings: mp }), { a: grain({ sell: 30, forward: 20 }) })
    const short = run(2, s, { a: grain({ sell: 0 }) }).history[1].results.a
    const left = Math.floor(5 * (1 - BUSINESSES.graos.stockLoss))
    expect(short.commodity).toMatchObject({ forwardDue: 20, forwardDelivered: left })
    expect(short.commodity?.forwardPenalty).toBe(Math.round((20 - left) * ref * COMMODITY.forwardPenalty))
    expect(short.reputationDelta).toBe(COMMODITY.forwardFailReputation)
  })

  it('decisões: sem preço, qualidade, estoque nem marketing; produção limitada pelos trabalhadores e pela região', () => {
    const d = sanitizeDecision(
      { business: 'graos', location: 'centro_oeste', employees: 2, produce: 1000, marketing: 5000, price: 9999, quality: 'premium', stock: 500, forward: 10 },
      null,
      1,
      6,
      'materia_prima',
    )
    expect(d).toMatchObject({ price: ref, quality: 'padrao', marketing: 0, stock: 0, forward: 10 })
    expect(d.produce).toBe(Math.floor(2 * BUSINESSES.graos.capacityPerEmployee * 1.3))
    // No último mês não há venda antecipada (seria entregue depois do fim).
    expect(sanitizeDecision({ business: 'graos', forward: 10 }, null, 6, 6, 'materia_prima').forward).toBe(0)
    expect(sanitizeDecision({ business: 'cafeteria', produce: 50, sell: 50, forward: 5 }, null, 1, 6, 'classico')).toMatchObject({
      produce: 0,
      sell: 0,
      forward: 0,
    })
  })
})
