import { describe, expect, it } from 'vitest'
import { BUSINESSES, CONSTRUCTION, DEFAULT_SETTINGS, LOCATIONS, QUALITY } from './config'
import { EVENTS, modifiersFor } from './events'
import {
  buildCapacity,
  buildLag,
  financingRate,
  propertyPriceNow,
  sanitizeDecision,
  startingProperties,
} from './rules'
import { tenantChurn } from './sectors/construction'
import { dec, makeTeam, run, state } from './testing'
import type { Decision, GameSettings, TeamState } from './types'

const construction = (rounds = 6): GameSettings => ({ ...DEFAULT_SETTINGS, mode: 'construcao', luck: false, rounds })
const builder = BUSINESSES.construtora
const landlord = BUSINESSES.aluguel_imoveis
const broker = BUSINESSES.imobiliaria
const build = (extra: Partial<Decision> = {}) =>
  dec({
    business: 'construtora',
    location: 'area_expansao',
    employees: 30,
    stock: 0,
    marketing: 3000,
    produce: 0,
    financeShare: 0.5,
    ...extra,
  })
const company = (extra: Partial<TeamState> & { id: string }) =>
  makeTeam({ business: 'construtora', location: 'area_expansao', stockUnits: 0, ...extra })
const results = (s: ReturnType<typeof run>) => s.history[s.history.length - 1].results.a

describe('modo Construção e imóveis', () => {
  it('as obras levam meses: a casa começada paga o mês de obra e só fica pronta para vender depois do prazo', () => {
    expect([buildLag(builder, 3), buildLag(builder, 6), buildLag(builder, 24)]).toEqual([1, 2, builder.buildMonths])
    let s = state([company({ id: 'a' })], { settings: construction(6) })
    s = run(1, s, { a: build({ produce: 4 }) })
    const perMonth = Math.round((4 * builder.unitCost) / 2)
    expect(results(s).construction?.builder).toMatchObject({ started: 4, inProgress: 4, readyRound: 3, sold: 0 })
    expect(s.teams.a.projects).toEqual([
      { ready: 3, units: 4, perMonth, cost: perMonth, debt: Math.round(perMonth * 0.5), share: 0.5, finish: 1 },
    ])
    s = run(2, s, { a: build() })
    expect(s.teams.a.projects?.[0]).toMatchObject({ cost: perMonth * 2, debt: Math.round(perMonth * 0.5) * 2 })
    expect(results(s).served).toBe(0)
    s = run(3, s, { a: build() })
    expect(results(s).construction?.builder).toMatchObject({ readyNow: 4, stockStart: 0 })
    expect(results(s).served).toBe(Math.min(results(s).demand, 4))
    expect(s.teams.a.projects).toEqual([])
  })

  it('financiamento: os juros saem do lucro, a venda quita a dívida da casa e o caixa só paga a parte não financiada', () => {
    const team = company({ id: 'a', stockUnits: 5, stockCost: 5 * builder.unitCost, stockDebt: 100_000 })
    const s = run(2, state([team], { settings: construction(6) }), { a: build() })
    const r = results(s)
    const c = r.construction!
    const sold = c.builder!.sold
    expect(c.interest).toBe(Math.round(100_000 * CONSTRUCTION.rate))
    expect(c.builder!.payoff).toBe(Math.round((100_000 * sold) / 5))
    expect(s.teams.a.stockDebt).toBe(100_000 - c.builder!.payoff)
    expect(c.debt).toBe(s.teams.a.stockDebt)
    expect(r.goods).toBe(Math.round((5 * builder.unitCost * sold) / 5))
    expect(r.cash).toBe(team.cash + r.profit - (c.builder!.payoff - r.goods))
  })

  it('juros sobem com os eventos e afastam os compradores', () => {
    const selic = modifiersFor([EVENTS.selic_sobe], 'construtora', 'area_expansao', 'padrao', 'normal')
    const rate = financingRate(selic)
    expect(rate).toBeCloseTo(CONSTRUCTION.rate + 0.004, 6)
    const demand = (events: Record<string, 'selic_sobe'>) =>
      results(run(2, state([company({ id: 'a' })], { settings: construction(6), events }), { a: build() })).demand
    const ratio = demand({ 2: 'selic_sobe' }) / demand({})
    expect(ratio).toBeCloseTo((CONSTRUCTION.rate / rate) ** (builder.rateDemand ?? 0) * 0.9, 1)
  })

  it('o comprador vê o acabamento das casas à venda, e não a qualidade escolhida no mês', () => {
    const premium = build({ quality: 'premium' })
    const demand = (stockFinish: number) =>
      results(
        run(2, state([company({ id: 'a', stockUnits: 8, stockCost: 8 * builder.unitCost, stockFinish })], { settings: construction(6) }), {
          a: premium,
        }),
      ).demand
    const expected = (1 + (QUALITY.premium.attraction - 1) * LOCATIONS.area_expansao.qualitySensitivity) / 1
    expect(demand(QUALITY.premium.attraction) / demand(1)).toBeCloseTo(expected, 1)
  })

  it('aluguel de imóveis: comprar financiado vira dívida com parcelas de 120 meses; parte dos inquilinos sai todo mês', () => {
    const team = makeTeam({
      id: 'a',
      business: 'aluguel_imoveis',
      location: 'regiao_central',
      stockUnits: 0,
      properties: startingProperties(landlord),
      tenants: 20,
    })
    const rent = (extra: Partial<Decision> = {}) =>
      dec({ business: 'aluguel_imoveis', location: 'regiao_central', employees: 30, stock: 0, marketing: 3000, ...extra })
    let s = run(2, state([team], { settings: construction(12) }), { a: rent({ buyProperties: 2, financeShare: 0.6 }) })
    const price = propertyPriceNow(landlord, 2)
    const financed = Math.round(2 * price * 0.6)
    const r = results(s).construction!.rental!
    expect(r).toMatchObject({ bought: 2, price, financed, purchaseCash: 2 * price - financed, tenantsStart: 20 })
    expect(r.moveOuts).toBe(Math.round(20 * tenantChurn(landlord, 'padrao', 1)))
    expect(r.tenants).toBe(Math.min(20 - r.moveOuts, r.units) + r.newTenants)
    expect(s.teams.a.properties?.at(-1)).toMatchObject({ units: 2, principal: financed, debt: financed, age: 1 })
    s = run(3, s, { a: rent() })
    const next = results(s).construction!
    expect(next.interest).toBe(Math.round(financed * CONSTRUCTION.rate))
    expect(next.rental!.amortization).toBe(Math.round(financed / CONSTRUCTION.termMonths))
    expect(next.debt).toBe(financed - next.rental!.amortization)
  })

  it('vender um imóvel custa 6% do valor e quita a dívida dele', () => {
    const lot = { units: 2, price: 30_000, value: 32_000, principal: 40_000, debt: 36_000, age: 10 }
    const team = makeTeam({ id: 'a', business: 'aluguel_imoveis', location: 'regiao_central', stockUnits: 0, properties: [lot], tenants: 1 })
    const s = run(
      2,
      state([team], { settings: construction(12) }),
      { a: dec({ business: 'aluguel_imoveis', location: 'regiao_central', employees: 30, stock: 0, sellProperties: 1 }) },
    )
    const r = results(s).construction!.rental!
    expect(r).toMatchObject({ sold: 1, saleValue: 32_000, saleCost: Math.round(32_000 * CONSTRUCTION.saleCost), payoff: 18_000 })
    expect(s.teams.a.properties).toEqual([expect.objectContaining({ units: 1, principal: 20_000 })])
  })

  it('imobiliária: os contratos de administração pagam todo mês e ocupam parte da equipe', () => {
    const team = makeTeam({ id: 'a', business: 'imobiliaria', location: 'regiao_central', stockUnits: 0, portfolio: 50 })
    const s = run(2, state([team], { settings: construction(6) }), {
      a: dec({ business: 'imobiliaria', location: 'regiao_central', employees: 10, stock: 0 }),
    })
    const r = results(s)
    const b = r.construction!.broker!
    const lost = Math.round(50 * tenantChurn(broker, 'padrao', 1))
    expect(b).toMatchObject({ portfolioStart: 50, lost, adminRevenue: (50 - lost) * (broker.adminFee ?? 0) })
    expect(b.salesCapacity).toBe(Math.floor(10 * broker.capacityPerEmployee - (50 - lost) * (broker.adminEffort ?? 0)))
    expect(b.newContracts).toBe(Math.round(r.served * (broker.memberShare ?? 0)))
    expect(s.teams.a.portfolio).toBe(50 - lost + b.newContracts)
    expect(r.revenue).toBe(b.salesRevenue + b.adminRevenue)
  })

  it('decisões: obras até a capacidade da equipe, compra e venda de imóveis e financiamento de até 70%, só na Construção', () => {
    expect(
      sanitizeDecision({ business: 'construtora', employees: 2, produce: 99, financeShare: 0.9 }, null, 1, 6, 'construcao'),
    ).toMatchObject({ produce: buildCapacity(builder, 2, 'padrao'), financeShare: CONSTRUCTION.maxFinance })
    expect(
      sanitizeDecision({ business: 'aluguel_imoveis', sellProperties: 999, buyProperties: 999 }, null, 1, 6, 'construcao'),
    ).toMatchObject({ sellProperties: landlord.startProperties, buyProperties: CONSTRUCTION.maxProperties })
    expect(
      sanitizeDecision({ business: 'cafeteria', produce: 5, buyProperties: 3, financeShare: 0.5 }, null, 1, 6, 'classico'),
    ).toMatchObject({ produce: 0, buyProperties: 0, sellProperties: 0, financeShare: 0 })
  })

  it('quem não envia repete a decisão sem comprar nem vender imóveis', () => {
    const team = makeTeam({
      id: 'a',
      business: 'aluguel_imoveis',
      location: 'regiao_central',
      stockUnits: 0,
      properties: startingProperties(landlord),
      lastDecision: dec({ business: 'aluguel_imoveis', location: 'regiao_central', buyProperties: 3, sellProperties: 2 }),
    })
    const r = results(run(2, state([team], { settings: construction(6) }), {}))
    expect(r.submitted).toBe(false)
    expect(r.construction?.rental).toMatchObject({ bought: 0, sold: 0 })
  })
})
