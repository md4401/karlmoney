import { describe, expect, it } from 'vitest'
import {
  AFFINITY,
  BANK_RATE,
  BUSINESSES,
  CROSS_TYPE_FLOOR,
  CROSS_TYPE_PENALTY,
  FOOD_PAIR_PENALTY,
  LOCATIONS,
  MAX_INVESTOR_STAKE,
  REPUTATION_RULES,
  SAME_TYPE_GROWTH,
  START_CASH,
  TAX_RATE,
} from './config'
import { reopenLastMonth } from './game'
import { defaultDecision } from './rules'
import { closeMonth } from './simulate'
import type { Decision, GameState, TeamState } from './types'

function makeTeam(overrides: Partial<TeamState> & { id: string }): TeamState {
  const business = overrides.business ?? 'cafeteria'
  const location = overrides.location ?? 'universidade'
  return {
    name: overrides.id.toUpperCase(),
    business,
    location,
    // Caixa alto para nenhum teste cair em empréstimo emergencial sem querer.
    cash: 1_000_000,
    bankDebt: 0,
    emergencyDebt: 0,
    equipment: 14_250,
    stockUnits: 0,
    reputation: 50,
    investorStake: 0,
    mktEffective: 0,
    lastDecision: defaultDecision(business, location),
    revenueHistory: [],
    profitHistory: [],
    valuation: 100_000,
    ...overrides,
  }
}

function dec(overrides: Partial<Decision> = {}): Decision {
  const business = overrides.business ?? 'cafeteria'
  const location = overrides.location ?? (BUSINESSES[business].online ? 'online' : 'universidade')
  return {
    ...defaultDecision(business, location),
    employees: 30,
    stock: 100_000,
    marketing: 0,
    ...overrides,
  }
}

function state(teams: TeamState[]): GameState {
  return { version: 1, events: {}, teams: Object.fromEntries(teams.map((t) => [t.id, t])), history: [] }
}

function run(round: number, s: GameState, decisions: Record<string, Decision | undefined>, ids?: string[]) {
  const teamIds = ids ?? [...new Set([...Object.keys(s.teams), ...Object.keys(decisions)])]
  return closeMonth({
    gameId: 'g1',
    round,
    event: 'none',
    state: s,
    teams: teamIds.map((id) => ({ id, name: id.toUpperCase() })),
    decisions,
    randomness: false,
  })
}

const cafeBase =
  BUSINESSES.cafeteria.baseDemand *
  LOCATIONS.universidade.movement *
  (AFFINITY.cafeteria.universidade ?? 0) *
  BUSINESSES.cafeteria.ramp[1]

describe('demanda', () => {
  it('equipe sozinha recebe a demanda base do local', () => {
    const s = run(2, state([makeTeam({ id: 'a' })]), { a: dec() })
    expect(s.history[0].results.a.demand).toBe(Math.round(cafeBase))
  })

  it('duas equipes iguais no mesmo local dividem o mercado ampliado', () => {
    const s = run(2, state([makeTeam({ id: 'a' }), makeTeam({ id: 'b' })]), { a: dec(), b: dec() })
    const expected = Math.round((cafeBase * (1 + SAME_TYPE_GROWTH)) / 2)
    expect(s.history[0].results.a.demand).toBe(expected)
    expect(s.history[0].results.b.demand).toBe(expected)
  })

  it('quem é mais atraente leva mais clientes', () => {
    const s = run(2, state([makeTeam({ id: 'a' }), makeTeam({ id: 'b' })]), {
      a: dec({ marketing: 10_000 }),
      b: dec(),
    })
    expect(s.history[0].results.a.demand).toBeGreaterThan(s.history[0].results.b.demand)
  })

  it('tipos diferentes no mesmo local físico se penalizam', () => {
    const s = run(2, state([makeTeam({ id: 'a' }), makeTeam({ id: 'b', business: 'loja' })]), {
      a: dec(),
      b: dec({ business: 'loja', location: 'universidade' }),
    })
    expect(s.history[0].results.a.demand).toBe(Math.round(cafeBase * CROSS_TYPE_PENALTY))
  })

  it('a penalidade entre tipos diferentes tem um piso', () => {
    const others = ['loja', 'academia', 'loja', 'academia', 'loja'] as const
    const teams = [makeTeam({ id: 'a' }), ...others.map((b, i) => makeTeam({ id: `o${i}`, business: b }))]
    const decisions: Record<string, Decision> = { a: dec() }
    others.forEach((b, i) => (decisions[`o${i}`] = dec({ business: b, location: 'universidade' })))
    const s = run(2, state(teams), decisions)
    expect(s.history[0].results.a.demand).toBe(Math.round(cafeBase * CROSS_TYPE_FLOOR))
  })

  it('cafeteria e food truck competem mais forte', () => {
    const s = run(2, state([makeTeam({ id: 'a' }), makeTeam({ id: 'b', business: 'food_truck' })]), {
      a: dec(),
      b: dec({ business: 'food_truck', location: 'universidade', employees: 4 }),
    })
    expect(s.history[0].results.a.demand).toBe(Math.round(cafeBase * FOOD_PAIR_PENALTY))
  })

  it('no online, tipos diferentes não se penalizam', () => {
    const alone = run(2, state([makeTeam({ id: 'a', business: 'ecommerce', location: 'online' })]), {
      a: dec({ business: 'ecommerce', location: 'online' }),
    })
    const shared = run(
      2,
      state([
        makeTeam({ id: 'a', business: 'ecommerce', location: 'online' }),
        makeTeam({ id: 'b', business: 'startup', location: 'online' }),
      ]),
      { a: dec({ business: 'ecommerce', location: 'online' }), b: dec({ business: 'startup', location: 'online' }) },
    )
    expect(shared.history[0].results.a.demand).toBe(alone.history[0].results.a.demand)
  })

  it('é determinística com ruído ligado', () => {
    const input = {
      gameId: 'g1',
      round: 2,
      event: 'crise' as const,
      state: state([makeTeam({ id: 'a' }), makeTeam({ id: 'b', business: 'food_truck' })]),
      teams: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
      ],
      decisions: { a: dec(), b: dec({ business: 'food_truck', location: 'universidade' }) },
    }
    expect(closeMonth(input)).toEqual(closeMonth(input))
  })
})

describe('atendimento e estoque', () => {
  it('capacidade limita os atendidos e derruba a reputação', () => {
    const s = run(2, state([makeTeam({ id: 'a' })]), { a: dec({ employees: 1 }) })
    const r = s.history[0].results.a
    const demand = Math.round(cafeBase)
    expect(r.served).toBe(BUSINESSES.cafeteria.capacityPerEmployee)
    expect(r.unserved).toBe(demand - r.served)
    expect(r.reputationDelta).toBe(-Math.round((REPUTATION_RULES.unservedScale * r.unserved) / demand))
  })

  it('estoque perecível perde a sobra', () => {
    const s = run(2, state([makeTeam({ id: 'a' })]), { a: dec({ stock: 3000 }) })
    const r = s.history[0].results.a
    expect(r.served).toBe(Math.floor(cafeBase))
    expect(r.stockLeft).toBe(Math.floor((3000 - r.served) * (1 - BUSINESSES.cafeteria.stockLoss)))
  })

  it('atender todo mundo sobe a reputação', () => {
    const s = run(2, state([makeTeam({ id: 'a' })]), { a: dec() })
    expect(s.teams.a.reputation).toBe(50 + REPUTATION_RULES.fullService)
  })
})

describe('resultado financeiro', () => {
  it('calcula a DRE, o caixa e o valuation', () => {
    const team = makeTeam({ id: 'a', cash: START_CASH })
    const s = run(2, state([team]), { a: dec({ employees: 5, stock: 1000 }) })
    const r = s.history[0].results.a
    const biz = BUSINESSES.cafeteria
    const revenue = 1000 * biz.refPrice
    const expectedProfit =
      revenue -
      Math.round(revenue * TAX_RATE) -
      Math.round(LOCATIONS.universidade.rent * 0.8) -
      5 * biz.salary -
      Math.round(1000 * biz.unitCost)
    expect(r.served).toBe(1000)
    expect(r.revenue).toBe(revenue)
    expect(r.profit).toBe(expectedProfit)
    expect(r.cash).toBe(START_CASH + expectedProfit)

    const equipment = Math.round(team.equipment * 0.95)
    const operating = Math.max(0, 12 * (biz.revenueMultiple * revenue + biz.profitMultiple * expectedProfit))
    const expectedValuation = Math.round(r.cash + equipment + operating * (0.5 + r.reputation / 100))
    expect(r.valuation).toBe(expectedValuation)
  })

  it('no mês 1 cria a empresa e desconta o investimento inicial', () => {
    const s = run(1, state([]), { a: dec({ employees: 5, stock: 1000 }) })
    const r = s.history[0].results.a
    expect(r.setupCost).toBe(BUSINESSES.cafeteria.setupCost)
    expect(r.cash).toBe(START_CASH - BUSINESSES.cafeteria.setupCost + r.profit)
    expect(s.teams.a.equipment).toBe(Math.round(BUSINESSES.cafeteria.setupCost * 0.95))
  })

  it('caixa negativo vira empréstimo emergencial', () => {
    const s = run(2, state([makeTeam({ id: 'a', cash: 0 })]), { a: dec({ stock: 0 }) })
    const r = s.history[0].results.a
    expect(r.cash).toBe(0)
    expect(r.emergencyLoan).toBe(-r.profit)
    expect(s.teams.a.emergencyDebt).toBe(-r.profit)
  })

  it('troca de local cobra a taxa', () => {
    const s = run(2, state([makeTeam({ id: 'a' })]), { a: dec({ location: 'centro' }) })
    expect(s.history[0].results.a.relocationFee).toBe(BUSINESSES.cafeteria.relocationFee)
    expect(s.teams.a.location).toBe('centro')
  })
})

describe('financiamento', () => {
  it('empréstimo é pago em parcelas iguais até o mês 6', () => {
    let s = run(2, state([makeTeam({ id: 'a', cash: 1_000_000 })]), { a: dec({ loan: 30_000 }) })
    expect(s.teams.a.bankDebt).toBe(30_000)

    s = run(3, s, {})
    const r3 = s.history[1].results.a
    expect(r3.interest).toBe(30_000 * BANK_RATE)
    expect(r3.amortization).toBe(7500)
    expect(s.teams.a.bankDebt).toBe(22_500)

    s = run(4, s, {})
    s = run(5, s, {})
    s = run(6, s, {})
    expect(s.teams.a.bankDebt).toBe(0)
  })

  it('não empresta no mês 6', () => {
    const s = run(6, state([makeTeam({ id: 'a' })]), { a: dec({ loan: 10_000 }) })
    expect(s.history[0].results.a.loanReceived).toBe(0)
  })

  it('investidor recebe % proporcional ao valuation, até 49%', () => {
    const s1 = run(2, state([makeTeam({ id: 'a' })]), { a: dec({ investment: 20_000 }) })
    expect(s1.teams.a.investorStake).toBeCloseTo(0.2)
    expect(s1.history[0].results.a.teamShare).toBeCloseTo(0.8)

    const s2 = run(2, state([makeTeam({ id: 'a' })]), { a: dec({ investment: 90_000 }) })
    expect(s2.history[0].results.a.investmentReceived).toBe(49_000)
    expect(s2.teams.a.investorStake).toBeCloseTo(MAX_INVESTOR_STAKE)
  })
})

describe('reputação', () => {
  it('premium com preço abusivo', () => {
    const s = run(2, state([makeTeam({ id: 'a' })]), {
      a: dec({ quality: 'premium', price: BUSINESSES.cafeteria.refPrice * 2, stock: 3000 }),
    })
    expect(s.history[0].results.a.reputationDelta).toBe(REPUTATION_RULES.fullService + 2 + REPUTATION_RULES.abusivePrice)
  })
})

describe('fluxo do jogo', () => {
  it('quem não envia repete a decisão anterior sem financiamento', () => {
    const team = makeTeam({ id: 'a', lastDecision: dec({ price: 20, loan: 10_000 }) })
    const s = run(2, state([team]), {})
    const r = s.history[0].results.a
    expect(r.submitted).toBe(false)
    expect(r.decision.price).toBe(20)
    expect(r.loanReceived).toBe(0)
  })

  it('só o último mês guarda o estado anterior', () => {
    const s1 = run(2, state([makeTeam({ id: 'a' })]), { a: dec() })
    const s2 = run(3, s1, { a: dec() })
    expect(s2.history[0].before).toEqual({})
    expect(s2.history[1].before).toEqual(s1.teams)
  })

  it('reabrir o mês restaura o estado anterior', () => {
    const before = state([makeTeam({ id: 'a' })])
    const closed = run(2, before, { a: dec() })
    const reopened = reopenLastMonth(closed)
    expect(reopened.teams).toEqual(before.teams)
    expect(reopened.history).toHaveLength(0)
  })
})
