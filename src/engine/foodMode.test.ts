import { describe, expect, it } from 'vitest'
import { BUSINESSES, DEFAULT_SETTINGS, DELIVERY_APPS, LOCATIONS } from './config'
import { deliveryApps, sanitizeDecision } from './rules'
import { dec, makeTeam, run, state } from './testing'
import type { BusinessId, GameSettings, MonthResult } from './types'

const food: GameSettings = { ...DEFAULT_SETTINGS, mode: 'alimentacao' }

const firstMonth = (decision: ReturnType<typeof dec>, options = {}): MonthResult =>
  run(1, state([], { settings: food }), { a: decision }, options).history[0].results.a

describe('modo Alimentação', () => {
  it('a comida que sobra estraga no fim do mês', () => {
    const r = firstMonth(dec({ business: 'lanchonete', location: 'centro', stock: 5000, apps: false }))
    expect(r.stockLeft).toBe(0)
    expect(r.food?.wasted).toBe(5000 - r.served)
    expect(r.food?.wasteCost).toBe(Math.round((5000 - r.served) * BUSINESSES.lanchonete.unitCost))
  })

  it('apps de entrega trazem procura extra e ficam com 25% das vendas feitas por eles', () => {
    const off = firstMonth(dec({ business: 'pizzaria', location: 'bairro', apps: false }))
    const on = firstMonth(dec({ business: 'pizzaria', location: 'bairro', apps: true }))
    const { boost, share } = deliveryApps('alimentacao', BUSINESSES.pizzaria, { apps: true }, 50)
    expect(boost).toBeCloseTo(1 + DELIVERY_APPS.demand * (BUSINESSES.pizzaria.appAffinity ?? 1))
    expect(Math.abs(on.demand - off.demand * boost)).toBeLessThanOrEqual(1)
    expect(on.food?.appOrders).toBe(Math.round(on.served * share))
    expect(on.food?.appFee).toBe(Math.round(on.revenue * share * DELIVERY_APPS.fee))
    expect(off.food?.appFee).toBe(0)
    const costs =
      on.taxes + on.rent + on.salaries + on.goods + on.marketing + on.interest + on.relocationFee + on.insuranceCost
    expect(on.revenue + on.extraRevenue - costs - on.eventCosts - (on.food?.appFee ?? 0)).toBe(on.profit)
  })

  it('avaliação alta aumenta o extra dos apps', () => {
    const low = deliveryApps('alimentacao', BUSINESSES.lanchonete, { apps: true }, 20)
    const high = deliveryApps('alimentacao', BUSINESSES.lanchonete, { apps: true }, 90)
    expect(high.boost).toBeGreaterThan(low.boost)
    expect(deliveryApps('classico', BUSINESSES.food_truck, { apps: true }, 90)).toEqual({ boost: 1, share: 0 })
  })

  it('cozinha só de delivery vende tudo pelos apps', () => {
    const r = firstMonth(dec({ business: 'dark_kitchen', location: 'apps', apps: false }))
    expect(r.decision.apps).toBe(true)
    expect(r.location).toBe('apps')
    expect(r.food?.appOrders).toBe(r.served)
    expect(r.food?.appFee).toBe(Math.round(r.revenue * DELIVERY_APPS.fee))
  })

  it('evento dos apps sobe a taxa em 10 pontos', () => {
    const r = firstMonth(dec({ business: 'dark_kitchen', location: 'apps' }), { event: 'taxa_apps' })
    expect(r.food?.appFee).toBe(Math.round(r.revenue * (DELIVERY_APPS.fee + 0.1)))
  })

  it('a avaliação pesa o dobro na procura', () => {
    const demand = (settings: GameSettings, business: BusinessId, reputation: number) =>
      run(2, state([makeTeam({ id: 'a', business, location: 'bairro', reputation })], { settings }), {
        a: dec({ business, location: 'bairro', apps: false }),
      }).history[0].results.a.demand
    const loyalty = LOCATIONS.bairro.loyalty
    const classic = demand(DEFAULT_SETTINGS, 'food_truck', 80) / demand(DEFAULT_SETTINGS, 'food_truck', 50)
    const foodRatio = demand(food, 'food_truck', 80) / demand(food, 'food_truck', 50)
    expect(classic).toBeCloseTo(1 + 0.3 * loyalty, 2)
    expect(foodRatio).toBeCloseTo(1 + 0.3 * loyalty * 2, 2)
  })

  it('no Clássico não há apps, a sobra não estraga toda e não há resultado de Alimentação', () => {
    expect(sanitizeDecision({ ...dec(), apps: true }, null, 1, 6, 'classico').apps).toBe(false)
    const r = run(1, state([]), { a: dec({ stock: 5000 }) }).history[0].results.a
    expect(r.food).toBeUndefined()
    expect(r.stockLeft).toBe(Math.floor((5000 - r.served) * (1 - BUSINESSES.cafeteria.stockLoss)))
  })

  it('negócios do Clássico não entram no Alimentação', () => {
    expect(sanitizeDecision({ business: 'startup' }, null, 1, 6, 'alimentacao').business).toBe('lanchonete')
    expect(sanitizeDecision({ business: 'food_truck' }, null, 1, 6, 'alimentacao').business).toBe('food_truck')
  })
})
