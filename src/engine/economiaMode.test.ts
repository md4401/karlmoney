import { describe, expect, it } from 'vitest'
import { BUSINESSES, DEFAULT_SETTINGS, ECONOMY } from './config'
import { chainCapacity, sanitizeDecision } from './rules'
import { dec, makeTeam, run, state } from './testing'
import type { Decision, GameSettings, GameState, TeamState } from './types'

const economia = (rounds = 6): GameSettings => ({ ...DEFAULT_SETTINGS, mode: 'economia', luck: false, rounds })
const farm = BUSINESSES.fazenda_graos
const factory = BUSINESSES.industria_alimentos
const shop = BUSINESSES.mercado
const external = {
  buy: Math.round(ECONOMY.reference.graos * ECONOMY.externalBuy * 100) / 100,
  sell: Math.round(ECONOMY.reference.graos * ECONOMY.externalSell * 100) / 100,
}

const grower = (id: string, extra: Partial<TeamState> = {}) =>
  makeTeam({ id, business: 'fazenda_graos', location: 'zona_rural', stockUnits: 0, ...extra })
const maker = (id: string, extra: Partial<TeamState> = {}) =>
  makeTeam({ id, business: 'industria_alimentos', location: 'distrito_industrial', stockUnits: 0, ...extra })
const sells = (extra: Partial<Decision> = {}) =>
  dec({ business: 'fazenda_graos', location: 'zona_rural', employees: 3, stock: 0, marketing: 2000, order: 0, ...extra })
const buys = (extra: Partial<Decision> = {}) =>
  dec({
    business: 'industria_alimentos',
    location: 'distrito_industrial',
    employees: 3,
    stock: 0,
    marketing: 2000,
    offer: 0,
    ...extra,
  })
const results = (s: GameState, id: string) => s.history[s.history.length - 1].results[id]

describe('modo Economia completa', () => {
  it('quem oferta mais barato vende primeiro, e o negócio sai pelo preço de quem vende', () => {
    const s = run(1, state([grower('a'), grower('b'), maker('c')], { settings: economia() }), {
      a: sells({ offer: 100, minPrice: 28 }),
      b: sells({ offer: 100, minPrice: 32 }),
      c: buys({ order: 150, maxPrice: 35 }),
    })
    const a = results(s, 'a').economy!
    const b = results(s, 'b').economy!
    const c = results(s, 'c').economy!
    expect(a).toMatchObject({ soldTeams: 100, soldExternal: 0, marketRevenue: 100 * 28 })
    // A segunda fazenda vende o que sobrou do pedido e entrega o resto ao comprador de fora.
    expect(b).toMatchObject({ soldTeams: 50, soldExternal: 50 })
    expect(b.marketRevenue).toBe(50 * 32 + Math.round(50 * external.sell))
    expect(c).toMatchObject({ boughtTeams: 150, boughtExternal: 0, purchaseCost: 100 * 28 + 50 * 32 })
    expect(s.history[0].market?.trades?.graos).toMatchObject({ offered: 200, ordered: 150, traded: 150, toExternal: 50 })
  })

  it('o fornecedor de fora só entra quando o preço máximo alcança o preço dele', () => {
    const buy = (maxPrice: number) =>
      results(run(1, state([maker('c')], { settings: economia() }), { c: buys({ order: 40, maxPrice }) }), 'c').economy!
    expect(buy(external.buy)).toMatchObject({ boughtTeams: 0, boughtExternal: 40, purchaseCost: Math.round(40 * external.buy) })
    expect(buy(ECONOMY.reference.graos)).toMatchObject({ boughtExternal: 0, purchaseCost: 0 })
  })

  it('a compra sai do caixa agora e o insumo chega no mês seguinte', () => {
    let s = run(1, state([maker('c')], { settings: economia() }), { c: buys({ order: 100, maxPrice: external.buy }) })
    const first = results(s, 'c')
    const cost = Math.round(100 * external.buy)
    expect(first.economy).toMatchObject({ arriving: 100, arrived: 0, produced: 0, inputUsed: 0 })
    expect(s.teams.c.incoming).toEqual({ units: 100, cost })
    expect(first.cash).toBe(first.cash)
    // No mês seguinte o insumo já está lá e a fábrica produz com ele.
    s = run(2, s, { c: buys({ order: 0, offer: 100, minPrice: ECONOMY.reference.alimentos }) })
    const second = results(s, 'c').economy!
    expect(second).toMatchObject({ arrived: 100, produced: 100, inputUsed: 100, inputLeft: 0 })
    expect(second.soldExternal).toBe(100)
  })

  it('a fábrica só produz o que o insumo permite, e o que fica parado perde parte por mês', () => {
    const s = run(2, state([maker('c', { inputUnits: 100, inputCost: 100 * 30 })], { settings: economia() }), {
      c: buys({ order: 0, offer: 500, minPrice: ECONOMY.reference.alimentos }),
    })
    const r = results(s, 'c')
    // Ofertou mais do que dá: produz até o insumo (e a equipe dá conta de 720 caixas).
    expect(chainCapacity(factory, 3, 'padrao')).toBe(3 * factory.capacityPerEmployee)
    expect(r.economy).toMatchObject({ produced: 100, inputUsed: 100, inputLeft: 0 })
    const parked = run(2, state([maker('d', { inputUnits: 100, inputCost: 100 * 30 })], { settings: economia() }), {
      d: buys({ order: 0, offer: 0 }),
    })
    expect(results(parked, 'd').economy).toMatchObject({
      inputUsed: 0,
      inputLost: 100 - Math.floor(100 * (1 - ECONOMY.inputLoss)),
      inputLeft: Math.floor(100 * (1 - ECONOMY.inputLoss)),
    })
  })

  it('a loja vende para os clientes até o insumo que comprou', () => {
    const team = makeTeam({
      id: 'a',
      business: 'mercado',
      location: 'bairro_popular',
      stockUnits: 0,
      inputUnits: 12,
      inputCost: 12 * ECONOMY.reference.alimentos,
    })
    const r = results(
      run(2, state([team], { settings: economia() }), {
        a: dec({ business: 'mercado', location: 'bairro_popular', employees: 3, stock: 0, order: 0, marketing: 2000 }),
      }),
      'a',
    )
    expect(r.demand).toBeGreaterThan(12)
    expect(r.served).toBe(12)
    expect(r.economy).toMatchObject({ inputUsed: 12, inputLeft: 0, produced: 0 })
    expect(r.revenue).toBe(12 * shop.refPrice)
  })

  it('vender tudo para as equipes dá reputação; entregar quase tudo lá fora tira', () => {
    const together = run(1, state([grower('a'), maker('c')], { settings: economia() }), {
      a: sells({ offer: 100, minPrice: ECONOMY.reference.graos }),
      c: buys({ order: 100, maxPrice: ECONOMY.reference.graos }),
    })
    expect(results(together, 'a').reputationDelta).toBe(2)
    const alone = run(1, state([grower('a')], { settings: economia() }), {
      a: sells({ offer: 100, minPrice: ECONOMY.reference.graos }),
    })
    expect(results(alone, 'a').reputationDelta).toBe(-2)
  })

  it('decisões: oferta até a produção, preços entre metade e o dobro, e nada disso fora do modo', () => {
    expect(
      sanitizeDecision(
        { business: 'fazenda_graos', employees: 2, offer: 99_999, minPrice: 1, order: 50, maxPrice: 9999 },
        null,
        1,
        6,
        'economia',
      ),
    ).toMatchObject({
      offer: chainCapacity(farm, 2, 'padrao'),
      minPrice: ECONOMY.reference.graos * ECONOMY.minPriceRatio,
      order: 0,
      maxPrice: 0,
    })
    expect(
      sanitizeDecision({ business: 'industria_alimentos', order: 100, maxPrice: 9999 }, null, 1, 6, 'economia'),
    ).toMatchObject({ order: 100, maxPrice: ECONOMY.reference.graos * ECONOMY.maxPriceRatio })
    // A compra do último mês chegaria depois do fim da partida.
    expect(sanitizeDecision({ business: 'industria_alimentos', order: 100 }, null, 6, 6, 'economia').order).toBe(0)
    expect(sanitizeDecision({ business: 'cafeteria', offer: 10, order: 10 }, null, 1, 6, 'classico')).toMatchObject({
      offer: 0,
      minPrice: 0,
      order: 0,
      maxPrice: 0,
    })
  })

  it('quem não envia repete a decisão sem comprar insumo de novo', () => {
    const team = maker('c', {
      inputUnits: 50,
      inputCost: 50 * ECONOMY.reference.graos,
      lastDecision: buys({ order: 80, maxPrice: external.buy }),
    })
    const r = results(run(2, state([team], { settings: economia() }), {}), 'c')
    expect(r.submitted).toBe(false)
    expect(r.economy).toMatchObject({ ordered: 0, boughtExternal: 0, purchaseCost: 0 })
  })
})
