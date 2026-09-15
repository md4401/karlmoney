import { describe, expect, it } from 'vitest'
import { calendarMonth, monthLabel } from './calendar'
import { BUSINESSES, DEFAULT_SETTINGS, RETAIL } from './config'
import { normalizeSettings } from './game'
import { sanitizeDecision } from './rules'
import { leftoverSellThrough, purchaseToSell, seasonIndex, sellThrough, sellableUnits } from './sectors/retail'
import { dec, makeTeam, run, state } from './testing'
import type { Decision, GameSettings } from './types'

const retail = (startMonth = 1): GameSettings => ({ ...DEFAULT_SETTINGS, mode: 'varejo', luck: false, startMonth })
const clothes = BUSINESSES.loja_roupas
const shop = (extra: Partial<Decision> = {}) =>
  dec({
    business: 'loja_roupas',
    location: 'rua_comercial',
    employees: 10,
    stock: 1200,
    marketing: 3000,
    promo: 0,
    ...extra,
  })
const store = (extra: Parameters<typeof makeTeam>[0]) =>
  makeTeam({ business: 'loja_roupas', location: 'rua_comercial', stockUnits: 0, ...extra })
/** Loja com estoque que sobrou do mês passado, pelo custo da mercadoria. */
const stocked = (units: number) =>
  store({ id: 'a', stockUnits: units, stockLots: [{ units, cost: units * clothes.unitCost, age: 1 }] })
/** Fecha o mês 2 (fevereiro, se a partida começou em janeiro). */
const month = (decision: Decision, team = store({ id: 'a' }), settings = retail()) =>
  run(2, state([team], { settings }), { a: decision })

describe('calendário', () => {
  it('o mês 1 da partida é o mês de início e o calendário dá a volta no ano', () => {
    expect(calendarMonth({ startMonth: 11 }, 1)).toBe(11)
    expect(calendarMonth({ startMonth: 11 }, 3)).toBe(1)
    expect(calendarMonth({}, 1)).toBe(1)
    expect(monthLabel(retail(11), 2)).toBe('Mês 2 · dezembro')
    expect(monthLabel(DEFAULT_SETTINGS, 2)).toBe('Mês 2')
  })

  it('o mês de início fica entre 1 e 12 e partidas antigas continuam sem ele', () => {
    expect(normalizeSettings({ ...retail(), startMonth: 15 }).startMonth).toBe(12)
    expect('startMonth' in normalizeSettings({ mode: 'classico' })).toBe(false)
  })
})

describe('modo Varejo', () => {
  it('a procura segue o calendário do negócio', () => {
    const big = { stock: 5000, employees: 30 }
    const december = month(shop(big), store({ id: 'a' }), retail(11)).history[0].results.a
    const february = month(shop(big)).history[0].results.a
    expect(december.retail).toMatchObject({ month: 12, season: seasonIndex(clothes, 12) })
    expect(february.retail).toMatchObject({ month: 2, season: seasonIndex(clothes, 2) })
    expect(december.demand / february.demand).toBeCloseTo(seasonIndex(clothes, 12) / seasonIndex(clothes, 2), 1)
  })

  it('a loja só vende parte da mercadoria que tem', () => {
    const r = month(shop({ stock: 1000, employees: 30 }), store({ id: 'a' }), retail(11)).history[0].results.a
    const sellable = Math.floor(1000 * sellThrough(clothes))
    expect(r.retail?.sellable).toBe(sellable)
    expect(r.served).toBe(sellable)
    expect(r.unserved).toBeGreaterThan(0)
  })

  it('o que sobrou do mês passado vende primeiro, mas na metade do ritmo', () => {
    const team = store({ id: 'a', stockUnits: 100, stockLots: [{ units: 100, cost: 3000, age: 1 }] })
    const r = month(shop({ stock: 1000 }), team).history[0].results.a
    const fromLeftover = Math.floor(100 * leftoverSellThrough(clothes, 0))
    expect(leftoverSellThrough(clothes, 0)).toBe(sellThrough(clothes) * RETAIL.leftoverPace)
    expect(r.retail?.sellable).toBe(sellableUnits(clothes, 100, 1000, 0))
    expect(r.served).toBeGreaterThan(fromLeftover)
    expect(r.retail?.soldCost).toBe(Math.round(fromLeftover * 30 + (r.served - fromLeftover) * clothes.unitCost))
  })

  it('do que sobrou e continua parado, uma parte se perde; a compra do mês não', () => {
    const s = month(shop({ stock: 100 }), stocked(2000))
    const r = s.history[0].results.a
    expect(r.served).toBeLessThanOrEqual(Math.floor(2000 * leftoverSellThrough(clothes, 0)))
    const kept = Math.round((2000 - r.served) * (1 - clothes.stockLoss))
    const stale = Math.round(kept * (clothes.agingLoss ?? 0))
    expect(r.retail).toMatchObject({ staleUnits: stale, oldUnits: kept - stale })
    expect(r.retail?.writeDown).toBe(Math.round(stale * clothes.unitCost))
    // O lote novo continua inteiro e fica com 1 mês na loja.
    expect(s.teams.a.stockLots?.at(-1)).toMatchObject({ units: Math.round(100 * (1 - clothes.stockLoss)), age: 1 })
  })

  it('a liquidação acelera a venda do que sobrou, com desconto só nele, e traz mais clientes', () => {
    const plain = month(shop({ stock: 400 }), stocked(600)).history[0].results.a
    const promo = month(shop({ stock: 400, promo: 0.3 }), stocked(600)).history[0].results.a
    const fromLeftover = Math.floor(600 * leftoverSellThrough(clothes, 0.3))
    expect(leftoverSellThrough(clothes, 0.3)).toBeGreaterThan(leftoverSellThrough(clothes, 0))
    expect(promo.demand).toBeGreaterThan(plain.demand)
    expect(promo.served).toBeGreaterThan(plain.served)
    expect(promo.retail?.promoUnits).toBe(Math.min(promo.served, fromLeftover))
    expect(promo.revenue).toBe(
      Math.round(promo.served * clothes.refPrice - (promo.retail?.promoUnits ?? 0) * clothes.refPrice * 0.3),
    )
    // Sem estoque do mês passado, a liquidação não muda nada.
    const fresh = month(shop()).history[0].results.a
    const freshPromo = month(shop({ promo: 0.3 })).history[0].results.a
    expect(freshPromo.demand).toBe(fresh.demand)
    expect(freshPromo.revenue).toBe(fresh.revenue)
  })

  it('compra para vender: conta o que o estoque que sobrou ainda vende', () => {
    const buy = purchaseToSell(clothes, 500, 300, 0)
    expect(sellableUnits(clothes, 300, buy, 0)).toBeGreaterThanOrEqual(500)
    expect(sellableUnits(clothes, 300, buy - 2, 0)).toBeLessThan(500)
    expect(purchaseToSell(clothes, 100, 10_000, 0)).toBe(0)
  })

  it('a mercadoria sai do caixa na compra, mas só vira despesa quando é vendida, se perde ou fica parada', () => {
    const small = month(shop({ stock: 1200 })).history[0].results.a
    const large = month(shop({ stock: 2200 })).history[0].results.a
    expect(small.served).toBe(large.served)
    expect(small.cash - large.cash).toBe(1000 * clothes.unitCost)
    const lost = (large.retail?.lostCost ?? 0) - (small.retail?.lostCost ?? 0)
    expect(Math.abs(small.profit - large.profit - lost)).toBeLessThanOrEqual(1)
  })

  it('giro do estoque e dias de venda que o estoque que sobrou aguenta', () => {
    const r = month(shop({ stock: 800 })).history[0].results.a.retail!
    expect(r.daysOfStock).toBe(Math.round((r.stockUnits * 30) / r.sold))
    expect(r.turnover).toBeCloseTo(r.soldCost / (r.stockValue / 2), 1)
  })

  it('decisões: liquidação de 0 a 50%, só no Varejo', () => {
    expect(sanitizeDecision({ business: 'loja_roupas', promo: 0.9 }, null, 1, 6, 'varejo').promo).toBe(RETAIL.maxPromo)
    expect(sanitizeDecision({ business: 'loja_roupas', promo: -1 }, null, 1, 6, 'varejo').promo).toBe(0)
    expect(sanitizeDecision({ business: 'cafeteria', promo: 0.3 }, null, 1, 6, 'classico').promo).toBe(0)
  })

  it('quem não envia a decisão repete a anterior, sem a liquidação', () => {
    const team = store({ id: 'a', lastDecision: shop({ promo: 0.4 }) })
    const r = run(2, state([team], { settings: retail() }), {}).history[0].results.a
    expect(r.decision.promo).toBe(0)
  })
})
