import { describe, expect, it } from 'vitest'
import { defaultDecision } from './rules'
import { buildRanking } from './score'
import type { TeamState } from './types'

function team(id: string, valuation: number, cash: number, reputation: number, extra: Partial<TeamState> = {}): TeamState {
  return {
    id,
    name: id,
    business: 'cafeteria',
    location: 'centro',
    cash,
    bankDebt: 0,
    emergencyDebt: 0,
    equipment: 0,
    stockUnits: 0,
    reputation,
    investorStake: 0,
    mktEffective: 0,
    bonusAttraction: 1,
    lastDecision: defaultDecision(),
    revenueHistory: [],
    profitHistory: [],
    valuation,
    ...extra,
  }
}

describe('ranking', () => {
  it('normaliza cada item pela melhor equipe e aplica os pesos 50/25/25', () => {
    const rows = buildRanking([team('a', 200_000, 50_000, 80), team('b', 100_000, 100_000, 40)], {})
    expect(rows[0]).toMatchObject({ teamId: 'a', points: 87.5, position: 1 })
    expect(rows[1]).toMatchObject({ teamId: 'b', points: 62.5, position: 2 })
  })

  it('caixa conta descontando dívidas; negativo vale zero', () => {
    const rows = buildRanking(
      [team('a', 100_000, 10_000, 50, { bankDebt: 30_000 }), team('b', 100_000, 5000, 50, { bankDebt: 20_000 })],
      {},
    )
    expect(rows.every((r) => r.points === 75)).toBe(true)
  })

  it('participação do investidor reduz valuation e caixa da equipe', () => {
    const rows = buildRanking(
      [team('a', 200_000, 100_000, 50, { investorStake: 0.49 }), team('b', 102_000, 51_000, 50)],
      {},
    )
    const a = rows.find((r) => r.teamId === 'a')!
    expect(a.points).toBe(100)
    expect(a.teamShare).toBeCloseTo(0.51)
  })

  it('desempata pelo valuation', () => {
    const rows = buildRanking([team('a', 100_000, 0, 50), team('b', 100_000, 0, 50, { valuation: 100_001 })], {})
    expect(rows[0].teamId).toBe('b')
  })
})
