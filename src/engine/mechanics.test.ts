import { describe, expect, it } from 'vitest'
import { AFFINITY, BUSINESSES, DEFAULT_SETTINGS, INSURANCE_COVERAGE, LOCATIONS, REPUTATION_RULES } from './config'
import { FUND, PEDIDO, PROMO, REFORM, dilemmaNumbers, drawDilemma } from './dilemmas'
import { EVENTS, activeEvents, drawEvent } from './events'
import { rollLuckPhase2, type LuckContext } from './luck'
import { insurancePremium } from './rules'
import { dec, makeTeam, run, state } from './testing'
import type { DilemmaId } from './types'

const cafeBase = BUSINESSES.cafeteria.baseDemand * LOCATIONS.universidade.movement * (AFFINITY.cafeteria.universidade ?? 0)
const always = () => () => 0

describe('eventos gerais', () => {
  it('evento de vários meses continua ativo até acabar', () => {
    const events = { 2: 'crise' as const }
    expect(activeEvents(events, 4).map((a) => a.id)).toEqual(['crise'])
    expect(activeEvents(events, 4)[0].month).toBe(3)
    expect(activeEvents(events, 5)).toHaveLength(0)

    const s = run(3, state([makeTeam({ id: 'a' })], { events }), { a: dec() })
    expect(s.history[0].activeEvents).toEqual(['crise'])
    expect(s.history[0].results.a.demand).toBe(Math.round(cafeBase * (EVENTS.crise.demandAll ?? 1)))
  })

  it('intensidade leve reduz o efeito pela metade', () => {
    const settings = { ...DEFAULT_SETTINGS, intensity: 'leve' as const }
    const s = run(2, state([makeTeam({ id: 'a' })], { settings }), { a: dec() }, { event: 'crise' })
    expect(s.history[0].results.a.demand).toBe(Math.round(cafeBase * (1 - (1 - 0.9) * 0.5)))
  })

  it('juros altos encarecem a dívida', () => {
    const s = run(3, state([makeTeam({ id: 'a', bankDebt: 30_000 })], { events: { 2: 'juros_altos' } }), { a: dec() })
    expect(s.history[0].results.a.interest).toBe(Math.round(30_000 * 0.05))
  })

  it('aumento de impostos muda a alíquota', () => {
    const s = run(2, state([makeTeam({ id: 'a' })]), { a: dec() }, { event: 'impostos' })
    const r = s.history[0].results.a
    expect(r.taxes).toBe(Math.round(r.revenue * 0.08))
  })

  it('sorteio não repete evento que já aconteceu', () => {
    const events = { 1: 'black_friday' as const, 2: 'chuva' as const }
    for (let i = 0; i < 50; i++) {
      const choice = drawEvent(() => i / 50, events, 3)
      expect(['black_friday', 'chuva']).not.toContain(choice)
    }
  })

  it('sorteio não repete evento ativo nem empilha eventos longos', () => {
    const events = { 1: 'crise' as const }
    for (let i = 0; i < 50; i++) {
      const choice = drawEvent(() => i / 50, events, 2)
      if (choice !== 'none') {
        expect(choice).not.toBe('crise')
        expect(EVENTS[choice].duration).toBe(1)
      }
    }
  })
})

describe('sorte e azar', () => {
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
    insured: true,
  }

  it('equipamento quebrado: o seguro cobre 80%', () => {
    const fx = rollLuckPhase2(ctx, 1, () => 0, true, false)
    expect(fx.outcomes.map((o) => o.id)).toEqual(['quebra'])
    expect(fx.cost).toBe(3000)
    expect(fx.covered).toBe(3000 * INSURANCE_COVERAGE)
  })

  it('sem seguro não há cobertura', () => {
    const fx = rollLuckPhase2({ ...ctx, insured: false }, 1, () => 0, true, false)
    expect(fx.covered).toBe(0)
  })

  it('intensidade forte aumenta o prejuízo', () => {
    const fx = rollLuckPhase2(ctx, 1.5, () => 0, true, false)
    expect(fx.cost).toBe(4500)
  })

  it('boa sorte: cliente corporativo quando sobra capacidade', () => {
    const fx = rollLuckPhase2(ctx, 1, () => 0, false, true)
    expect(fx.outcomes[0].id).toBe('cliente_vip')
    expect(fx.extraRevenue).toBe(Math.round(0.15 * 18_000))
  })

  it('desligar sorte e azar remove imprevistos e seguro', () => {
    const settings = { ...DEFAULT_SETTINGS, luck: false }
    const s = run(2, state([makeTeam({ id: 'a' })], { settings }), { a: dec({ insurance: true }) }, { random: always })
    expect(s.history[0].results.a.luck).toEqual([])
    expect(s.history[0].results.a.insuranceCost).toBe(0)
  })

  it('com sorte ligada, o seguro é cobrado e os imprevistos aparecem', () => {
    const s = run(2, state([makeTeam({ id: 'a' })]), { a: dec({ insurance: true }) }, { random: always })
    const r = s.history[0].results.a
    expect(r.insuranceCost).toBe(insurancePremium(BUSINESSES.cafeteria))
    expect(r.luck.map((l) => l.id).sort()).toEqual(['doente', 'viral'])
    expect(r.capacity).toBe(29 * BUSINESSES.cafeteria.capacityPerEmployee)
  })
})

describe('dilemas', () => {
  const withDilemma = (id: DilemmaId) => ({ dilemmas: { 2: id } })
  const numbers = dilemmaNumbers(BUSINESSES.cafeteria, 100_000)

  it('pedido grande entregue gera receita extra', () => {
    const s = run(2, state([makeTeam({ id: 'a' })], withDilemma('pedido')), { a: dec({ dilemma: 'accept' }) })
    const r = s.history[0].results.a
    expect(r.extraRevenue).toBe(Math.round(numbers.lote * numbers.pedidoPrice))
    expect(r.dilemma?.accepted).toBe(true)
    expect(r.eventCosts).toBe(0)
  })

  it('pedido não entregue gera multa e perde reputação', () => {
    const s = run(2, state([makeTeam({ id: 'a' })], withDilemma('pedido')), {
      a: dec({ dilemma: 'accept', stock: Math.round(cafeBase) }),
    })
    const r = s.history[0].results.a
    expect(r.extraRevenue).toBe(0)
    expect(r.eventCosts).toBe(Math.round(numbers.lote * numbers.pedidoPenalty))
    expect(r.reputationDelta).toBe(REPUTATION_RULES.fullService + PEDIDO.failReputation)
  })

  it('recusar não muda nada', () => {
    const s = run(2, state([makeTeam({ id: 'a' })], withDilemma('pedido')), { a: dec() })
    const r = s.history[0].results.a
    expect(r.dilemma?.accepted).toBe(false)
    expect(r.extraRevenue).toBe(0)
  })

  it('fundo compra 10% da empresa', () => {
    const s = run(2, state([makeTeam({ id: 'a' })], withDilemma('fundo')), { a: dec({ dilemma: 'accept' }) })
    const r = s.history[0].results.a
    expect(s.teams.a.investorStake).toBeCloseTo(FUND.stake)
    expect(r.cash).toBe(1_000_000 + r.profit + numbers.fundOffer)
  })

  it('fundo é recusado se o investidor passar de 49%', () => {
    const s = run(2, state([makeTeam({ id: 'a', investorStake: 0.45 })], withDilemma('fundo')), {
      a: dec({ dilemma: 'accept' }),
    })
    expect(s.teams.a.investorStake).toBeCloseTo(0.45)
    expect(s.history[0].results.a.dilemma?.accepted).toBe(false)
  })

  it('promoção: preço −30% e procura +60%', () => {
    const s = run(2, state([makeTeam({ id: 'a' })], withDilemma('promocao')), { a: dec({ dilemma: 'accept' }) })
    const r = s.history[0].results.a
    expect(r.demand).toBe(Math.round(cafeBase * PROMO.demandMult))
    expect(r.revenue).toBe(Math.round(r.served * BUSINESSES.cafeteria.refPrice * PROMO.priceMult))
  })

  it('reforma aumenta a procura dos meses seguintes', () => {
    const s1 = run(2, state([makeTeam({ id: 'a' })], withDilemma('reforma')), { a: dec({ dilemma: 'accept' }) })
    expect(s1.teams.a.bonusAttraction).toBeCloseTo(REFORM.bonus)
    expect(s1.history[0].results.a.cash).toBe(1_000_000 + s1.history[0].results.a.profit - numbers.reformCost)

    const s2 = run(3, s1, { a: dec() })
    const reputationPull = 1 + ((s1.teams.a.reputation - 50) / 100) * LOCATIONS.universidade.loyalty
    expect(s2.history[1].results.a.demand).toBe(Math.round(cafeBase * REFORM.bonus * reputationPull))
  })

  it('dilemas desligados são ignorados', () => {
    const settings = { ...DEFAULT_SETTINGS, dilemmas: false }
    const s = run(2, state([makeTeam({ id: 'a' })], { settings, ...withDilemma('pedido') }), {
      a: dec({ dilemma: 'accept' }),
    })
    expect(s.history[0].results.a.dilemma).toBeNull()
    expect(s.history[0].results.a.extraRevenue).toBe(0)
  })

  it('sorteio não repete dilema e não põe reforma no último mês', () => {
    for (let i = 0; i < 50; i++) {
      const choice = drawDilemma(() => i / 50, { 2: 'pedido' }, 6, 6)
      expect(choice).not.toBe('pedido')
      expect(choice).not.toBe('reforma')
    }
  })
})
