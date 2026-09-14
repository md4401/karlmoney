import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, REPUTATION_RULES } from './config'
import { rollLuckPhase2, type LuckContext } from './luck'
import { NEUTRAL_PACE, describePace, easyStrength, finalStretch, paceFor } from './pace'
import { dec, makeTeam, run, state } from './testing'
import type { GameSettings } from './types'

const settings = (rounds: number, pace = true): GameSettings => ({ ...DEFAULT_SETTINGS, rounds, pace })

describe('ritmo pela duração', () => {
  it('6 a 8 meses: sem ajuste', () => {
    for (const round of [1, 6]) expect(paceFor(settings(6), round)).toEqual(NEUTRAL_PACE)
    expect(paceFor(settings(8), 8)).toEqual(NEUTRAL_PACE)
    expect(describePace(NEUTRAL_PACE)).toBeNull()
  })

  it('partida rápida: bônus inteiro até 3 meses e metade em 4 e 5', () => {
    expect([2, 3, 4, 5, 6].map(easyStrength)).toEqual([1, 1, 0.5, 0.5, 0])
    const quick = paceFor(settings(3), 2)
    expect(quick.demand).toBeCloseTo(1.1)
    expect(quick.badChance).toBeCloseTo(0.5)
    expect(quick.badCost).toBeCloseTo(0.5)
    expect(quick.unservedPenalty).toBeCloseTo(0.5)
    expect(paceFor(settings(5), 1).demand).toBeCloseTo(1.05)
    expect(describePace(quick)?.title).toBe('Mercado aquecido para empresas novas')
  })

  it('reta final: último terço das partidas de 9 meses ou mais', () => {
    expect(finalStretch(8)).toBeNull()
    expect(finalStretch(9)).toEqual({ start: 7, months: 3 })
    expect(finalStretch(12)).toEqual({ start: 9, months: 4 })
    expect(finalStretch(24)).toEqual({ start: 17, months: 8 })
    expect(finalStretch(48)).toEqual({ start: 33, months: 16 })
  })

  it('na reta final o efeito cresce até o último mês', () => {
    const s = settings(12)
    expect(paceFor(s, 8)).toEqual(NEUTRAL_PACE)
    const first = paceFor(s, 9)
    expect(first.stretch).toEqual({ start: 9, months: 4, month: 1, progress: 0.25 })
    expect(first.demand).toBeCloseTo(1 - 0.15 * 0.25)
    expect(first.cost).toBeCloseTo(1.02)
    const last = paceFor(s, 12)
    expect(last.demand).toBeCloseTo(0.85)
    expect(last.elasticity).toBeCloseTo(1.2)
    expect(last.cost).toBeCloseTo(1.02 ** 4)
    expect(last.revenueMultiple).toBeCloseTo(0.5)
    expect(last.profitMultiple).toBeCloseTo(1.25)
    expect(describePace(last)?.kicker).toBe('Reta final · mês 4 de 4')
  })

  it('desligado não muda nada', () => {
    expect(paceFor(settings(3, false), 1)).toEqual(NEUTRAL_PACE)
    expect(paceFor(settings(24, false), 24)).toEqual(NEUTRAL_PACE)
  })
})

describe('efeitos do ritmo no mês', () => {
  it('partida rápida: mais procura e reputação cai metade quando falta atendimento', () => {
    const close = (pace: boolean) =>
      run(2, state([makeTeam({ id: 'a' })], { settings: settings(3, pace) }), { a: dec({ employees: 1 }) }).history[0]
        .results.a
    const on = close(true)
    const off = close(false)
    expect(Math.abs(on.demand - off.demand * 1.1)).toBeLessThanOrEqual(1)
    expect(on.reputationDelta).toBe(-Math.round(((REPUTATION_RULES.unservedScale * on.unserved) / on.demand) * 0.5))
    expect(off.reputationDelta).toBe(-Math.round((REPUTATION_RULES.unservedScale * off.unserved) / off.demand))
  })

  it('partida rápida: prejuízo do azar pela metade', () => {
    const ctx: LuckContext = {
      hasStock: true,
      setupCost: 15_000,
      quality: 'padrao',
      overPriced: false,
      demand: 1000,
      capacity: 2000,
      served: 1000,
      unserved: 0,
      stockLeft: 100,
      stockUnitValue: 6.3,
      revenue: 18_000,
      goods: 10_000,
      insured: false,
    }
    expect(rollLuckPhase2(ctx, 1, () => 0, true, false).cost).toBe(3000)
    expect(rollLuckPhase2(ctx, 1, () => 0, true, false, paceFor(settings(3), 1)).cost).toBe(1500)
  })

  it('reta final: aluguel e salários sobem, procura cai e valuation pesa menos a receita', () => {
    const close = (pace: boolean) =>
      run(12, state([makeTeam({ id: 'a' })], { settings: settings(12, pace) }), { a: dec() }).history[0].results.a
    const on = close(true)
    const off = close(false)
    expect(on.rent).toBe(Math.round(off.rent * 1.02 ** 4))
    expect(on.salaries).toBe(Math.round(off.salaries * 1.02 ** 4))
    expect(on.demand).toBeLessThan(off.demand)
    expect(on.valuation).not.toBe(off.valuation)
  })
})
