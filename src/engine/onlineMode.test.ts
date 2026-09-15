import { describe, expect, it } from 'vitest'
import { BUSINESSES, DEFAULT_SETTINGS, ONLINE } from './config'
import { adIndex, platformFeeRate, returnRate } from './sectors/online'
import { dec, makeTeam, run, state } from './testing'
import type { BusinessId, Decision, GameSettings, Quality } from './types'

const online: GameSettings = { ...DEFAULT_SETTINGS, mode: 'online' }
// Equipe e estoque que atendem todos sem cair no empréstimo emergencial (que mexe na avaliação).
const sell = (business: BusinessId, extra: Partial<Decision> = {}) =>
  dec({ business, location: 'online', employees: 5, stock: 800, marketing: 3000, ...extra })

describe('modo Online', () => {
  it('o preço dos anúncios sobe com o gasto médio das empresas', () => {
    expect(adIndex(ONLINE.refAdSpend)).toBe(1)
    expect(adIndex(4 * ONLINE.refAdSpend)).toBeCloseTo(2)
    expect(adIndex(0)).toBe(ONLINE.minAdIndex)
    expect(adIndex(1_000_000)).toBe(ONLINE.maxAdIndex)
  })

  it('quando todo mundo anuncia, o mesmo anúncio traz menos clientes', () => {
    // O curso não disputa compradores com o canal: só o preço dos anúncios muda.
    const course = sell('curso_online', { marketing: 5000 })
    const calm = run(1, state([], { settings: online }), { a: course, b: sell('canal_videos', { marketing: 5000 }) })
    const war = run(1, state([], { settings: online }), { a: course, b: sell('canal_videos', { marketing: 45_000 }) })
    const c = calm.history[0].results.a
    const w = war.history[0].results.a
    expect(w.online?.adIndex).toBeGreaterThan(c.online?.adIndex ?? 0)
    expect(w.demand).toBeLessThan(c.demand)
  })

  it('loja virtual, marketplace e revenda disputam os mesmos compradores; o curso não', () => {
    const alone = run(1, state([], { settings: online }), { a: sell('loja_virtual') }).history[0].results.a
    const withCourse = run(1, state([], { settings: online }), {
      a: sell('loja_virtual'),
      b: sell('curso_online'),
    }).history[0].results.a
    const withMarketplace = run(1, state([], { settings: online }), {
      a: sell('loja_virtual'),
      b: sell('marketplace'),
    }).history[0].results.a
    expect(withCourse.demand).toBe(alone.demand)
    expect(withMarketplace.demand).toBeLessThan(alone.demand)
  })

  it('parte dos clientes volta sem anúncio e entra na procura', () => {
    const team = (customers: number) =>
      makeTeam({ id: 'a', business: 'loja_virtual', location: 'online', customers, reputation: 50 })
    const decision = sell('loja_virtual', { marketing: 0 })
    const back = Math.round(1000 * returnRate(BUSINESSES.loja_virtual, 50, 'padrao'))
    const s = run(2, state([team(1000)], { settings: online }), { a: decision })
    const r = s.history[0].results.a
    const none = run(2, state([team(0)], { settings: online }), { a: decision }).history[0].results.a
    expect(back).toBe(Math.round(1000 * (BUSINESSES.loja_virtual.repeatRate ?? 0)))
    expect(r.demand - none.demand).toBe(back)
    expect(r.online).toMatchObject({ returning: back, newCustomers: r.served - back, costPerCustomer: 0 })
    expect(s.teams.a.customers).toBe(r.served)
    expect(returnRate(BUSINESSES.loja_virtual, 50, 'premium')).toBeGreaterThan(returnRate(BUSINESSES.loja_virtual, 50, 'padrao'))
    expect(returnRate({ ...BUSINESSES.canal_videos, repeatRate: 0.9 }, 100, 'premium')).toBe(ONLINE.maxReturnRate)
  })

  it('anúncio por cliente novo e taxa da plataforma descontada do lucro', () => {
    const r = run(1, state([], { settings: online }), { a: sell('loja_virtual') }).history[0].results.a
    const fee = Math.round(r.revenue * platformFeeRate(BUSINESSES.loja_virtual))
    expect(fee).toBeGreaterThan(0)
    expect(r.online?.platformFee).toBe(fee)
    expect(r.online?.costPerCustomer).toBeCloseTo(3000 / r.served, 2)
    const withoutFee =
      r.revenue +
      r.extraRevenue -
      r.taxes -
      r.rent -
      r.salaries -
      r.goods -
      r.marketing -
      r.interest -
      r.relocationFee -
      r.insuranceCost -
      r.eventCosts
    expect(r.profit).toBe(withoutFee - fee)
  })

  it('canal de vídeos: receita de anúncios por membro e 30% das mensalidades para a plataforma', () => {
    const r = run(1, state([], { settings: online }), { a: sell('canal_videos') }).history[0].results.a
    expect(r.online?.adRevenue).toBe(Math.round(r.served * (BUSINESSES.canal_videos.adRevenue ?? 0)))
    expect(r.extraRevenue).toBe(r.online?.adRevenue)
    expect(r.online?.platformFee).toBe(Math.round(r.revenue * 0.3))
  })

  it('revenda sem estoque perde avaliação com a entrega demorada, menos no premium', () => {
    const delta = (quality: Quality) =>
      run(1, state([], { settings: online }), { a: sell('dropshipping', { quality }) }).history[0].results.a
        .reputationDelta
    expect(delta('padrao')).toBe(4 + ONLINE.slowDeliveryRating)
    expect(delta('premium')).toBe(4 + 2)
  })

  it('na loja em marketplace o cliente compara mais o preço', () => {
    const demand = (business: 'loja_virtual' | 'marketplace', ratio: number) =>
      run(1, state([], { settings: online }), {
        a: sell(business, { price: BUSINESSES[business].refPrice * ratio }),
      }).history[0].results.a.demand
    expect(demand('marketplace', 1.3) / demand('marketplace', 1)).toBeLessThan(
      demand('loja_virtual', 1.3) / demand('loja_virtual', 1),
    )
  })

  it('fora do modo Online não há clientes que voltam nem taxa da plataforma', () => {
    const s = run(1, state([]), { a: dec({ business: 'ecommerce', location: 'online', marketing: 3000 }) })
    expect(s.history[0].results.a.online).toBeUndefined()
    expect(s.teams.a.customers).toBeUndefined()
  })
})
