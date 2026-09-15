import { describe, expect, it } from 'vitest'
import { BUSINESSES, DEFAULT_SETTINGS, INDUSTRY, TAX_RATE } from './config'
import { bulkDiscount, sanitizeDecision } from './rules'
import { dec, makeTeam, run, state } from './testing'
import type { Decision, GameSettings } from './types'

const ind: GameSettings = { ...DEFAULT_SETTINGS, mode: 'industria' }
const clothes = BUSINESSES.fabrica_roupas
const factory = (extra: Partial<Decision> = {}) =>
  dec({
    business: 'fabrica_roupas',
    location: 'polo_industrial',
    employees: 5,
    machines: 2,
    stock: 1600,
    produce: 1600,
    marketing: 3000,
    volumeDiscount: 0,
    ...extra,
  })
const plant = (extra: Parameters<typeof makeTeam>[0]) =>
  makeTeam({
    business: 'fabrica_roupas',
    location: 'polo_industrial',
    stockUnits: 0,
    machines: 2,
    machineValue: 16_000,
    rawUnits: 0,
    rawCost: 0,
    ...extra,
  })
const month = (decision: Decision, team = plant({ id: 'a' })) =>
  run(2, state([team], { settings: ind }), { a: decision })

describe('modo Indústria', () => {
  it('as máquinas limitam a produção, mesmo com funcionários e matéria-prima sobrando', () => {
    const two = month(factory({ employees: 10, stock: 5000, produce: 5000 })).history[0].results.a
    expect(two.industry).toMatchObject({ produced: 1600, workerCapacity: 4000, machineCapacity: 1600 })

    const three = month(factory({ employees: 10, stock: 5000, produce: 5000, machines: 3 })).history[0].results.a
    expect(three.industry).toMatchObject({ produced: 2400, machinesBought: 1, machineCash: clothes.machinePrice })
    expect(three.industry?.machineValue).toBe(Math.round(16_000 * (1 - INDUSTRY.machineDepreciation) + (clothes.machinePrice ?? 0)))
  })

  it('a fábrica nova começa com as máquinas do negócio, sem pagar por elas', () => {
    const r = run(1, state([], { settings: ind }), { a: factory() }).history[0].results.a
    expect(r.industry).toMatchObject({ machines: 2, machinesBought: 0, machineCash: 0 })
    expect(r.industry?.machineValue).toBe(Math.round(2 * (clothes.machinePrice ?? 0) * (1 - INDUSTRY.machineDepreciation)))
  })

  it('não dá para produzir mais do que a matéria-prima disponível', () => {
    const r = month(factory({ stock: 1000 })).history[0].results.a
    expect(r.industry?.produced).toBe(1000)
    expect(r.industry?.rawLeft).toBe(0)
  })

  it('compra grande de matéria-prima tem desconto', () => {
    const [high, low] = INDUSTRY.bulkTiers
    expect(bulkDiscount(clothes, low.from * clothes.baseDemand - 1)).toBe(0)
    expect(bulkDiscount(clothes, low.from * clothes.baseDemand)).toBe(low.discount)
    expect(bulkDiscount(clothes, high.from * clothes.baseDemand)).toBe(high.discount)
    const r = month(factory({ stock: low.from * clothes.baseDemand })).history[0].results.a
    expect(r.industry?.rawPrice).toBe(Math.round((clothes.rawCost ?? 0) * (1 - low.discount) * 100) / 100)
  })

  it('a matéria-prima só vira despesa quando é usada; o resto fica no estoque pelo custo', () => {
    const low = INDUSTRY.bulkTiers[INDUSTRY.bulkTiers.length - 1]
    const lot = low.from * clothes.baseDemand
    const s = month(factory({ stock: lot }))
    const bulk = s.history[0].results.a
    const exact = month(factory({ stock: 1600 })).history[0].results.a
    const cheap = (clothes.rawCost ?? 0) * (1 - low.discount)
    // Os mesmos 1.600 usados, mas mais baratos na compra grande.
    expect(bulk.profit - exact.profit).toBe(Math.round(1600 * (clothes.rawCost ?? 0)) - Math.round(1600 * cheap))
    expect(s.teams.a.rawUnits).toBe(lot - 1600)
    expect(s.teams.a.rawCost).toBe(Math.round((lot - 1600) * cheap))
    // O caixa paga a compra inteira: a diferença no lucro volta no estoque que sobrou.
    expect(exact.cash - bulk.cash).toBe(Math.round(lot * cheap) - 1600 * (clothes.rawCost ?? 0))
  })

  it('máquina usada é vendida pela metade do preço de uma nova', () => {
    const r = month(factory({ machines: 2 }), plant({ id: 'a', machines: 3, machineValue: 24_000 })).history[0].results.a
    expect(r.industry).toMatchObject({ machinesSold: 1, machineCash: -Math.round((clothes.machinePrice ?? 0) * INDUSTRY.resale) })
    expect(r.industry?.machineValue).toBe(Math.round((24_000 - 8000) * (1 - INDUSTRY.machineDepreciation)))
  })

  it('desconto por volume traz pedidos grandes, que pagam o preço com desconto', () => {
    const big = { employees: 30, machines: 12, stock: 9000, produce: 9000 }
    const plain = month(factory(big)).history[0].results.a
    const deal = month(factory({ ...big, volumeDiscount: 0.2 })).history[0].results.a
    const extra = Math.round(plain.demand * 0.2 * INDUSTRY.bigBuyers)
    expect(deal.demand).toBe(plain.demand + extra)
    expect(deal.industry).toMatchObject({ bigDemand: extra, bigServed: extra })
    expect(deal.revenue).toBe(Math.round((deal.served - extra) * clothes.refPrice) + Math.round(extra * clothes.refPrice * 0.8))
  })

  it('produzindo mais, o custo de cada unidade cai (aluguel e máquinas se diluem)', () => {
    const small = month(factory({ employees: 2, machines: 1, stock: 800, produce: 800 }), plant({ id: 'a', machines: 1, machineValue: 8000 }))
      .history[0].results.a
    const large = month(factory({ employees: 6, machines: 3, stock: 2400, produce: 2400 }), plant({ id: 'a', machines: 3, machineValue: 24_000 }))
      .history[0].results.a
    expect(small.industry?.produced).toBe(800)
    expect(large.industry?.produced).toBe(2400)
    expect(large.industry?.unitCost).toBeLessThan(small.industry?.unitCost ?? 0)
  })

  it('incentivo fiscal no interior e matéria-prima mais barata perto do porto', () => {
    const interior = month(factory({ location: 'interior_incentivo' }), plant({ id: 'a', location: 'interior_incentivo' }))
      .history[0].results.a
    expect(interior.taxes).toBe(Math.round((interior.revenue + interior.extraRevenue) * (TAX_RATE - 0.03)))
    const port = month(factory({ location: 'perto_porto' }), plant({ id: 'a', location: 'perto_porto' })).history[0].results.a
    expect(port.industry?.rawPrice).toBe(Math.round((clothes.rawCost ?? 0) * 0.92 * 100) / 100)
  })

  it('decisões: máquinas de 1 a 12, desconto de 0 a 30% e produção limitada por funcionários e máquinas', () => {
    const d = sanitizeDecision(
      { business: 'fabrica_roupas', machines: 50, volumeDiscount: 0.9, produce: 99_999, employees: 2 },
      null,
      1,
      6,
      'industria',
    )
    expect(d).toMatchObject({ machines: INDUSTRY.maxMachines, volumeDiscount: INDUSTRY.maxVolumeDiscount, produce: 800 })
    expect(sanitizeDecision({ business: 'cafeteria', machines: 5, volumeDiscount: 0.2, produce: 10 }, null, 1, 6, 'classico')).toMatchObject({
      machines: 0,
      volumeDiscount: 0,
      produce: 0,
    })
  })
})
