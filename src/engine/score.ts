import { SCORE_WEIGHTS } from './config'
import type { MonthResult, RankingRow, TeamState } from './types'

type ResultFields = Pick<MonthResult, 'profit' | 'valuationChangePct'>

function normalize(value: number, max: number): number {
  return max > 0 ? (100 * Math.max(0, value)) / max : 0
}

export function buildRanking(teams: TeamState[], results: Record<string, ResultFields>): RankingRow[] {
  const rows = teams.map((t) => {
    const share = 1 - t.investorStake
    const debt = t.bankDebt + t.emergencyDebt
    return {
      team: t,
      debt,
      share,
      v: t.valuation * share,
      c: (t.cash - debt) * share,
      r: t.reputation,
    }
  })

  const maxV = Math.max(0, ...rows.map((x) => x.v))
  const maxC = Math.max(0, ...rows.map((x) => x.c))
  const maxR = Math.max(0, ...rows.map((x) => x.r))

  return rows
    .map(({ team, debt, share, v, c, r }) => {
      const points =
        SCORE_WEIGHTS.valuation * normalize(v, maxV) +
        SCORE_WEIGHTS.cash * normalize(c, maxC) +
        SCORE_WEIGHTS.reputation * normalize(r, maxR)
      return {
        position: 0,
        teamId: team.id,
        name: team.name,
        business: team.business,
        location: team.location,
        points: Math.round(points * 10) / 10,
        valuation: team.valuation,
        valuationChangePct: results[team.id]?.valuationChangePct ?? 0,
        profit: results[team.id]?.profit ?? 0,
        cash: team.cash,
        debt,
        reputation: team.reputation,
        teamShare: share,
      }
    })
    .sort((a, b) => b.points - a.points || b.valuation - a.valuation)
    .map((row, i) => ({ ...row, position: i + 1 }))
}
