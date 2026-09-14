// Ajudantes compartilhados pelos testes do motor.
import { BUSINESSES, DEFAULT_SETTINGS } from './config'
import { defaultDecision } from './rules'
import { closeMonth, type CloseMonthInput } from './simulate'
import type { Decision, GameState, TeamState } from './types'

export function makeTeam(overrides: Partial<TeamState> & { id: string }): TeamState {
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
    bonusAttraction: 1,
    lastDecision: defaultDecision(business, location),
    revenueHistory: [],
    profitHistory: [],
    valuation: 100_000,
    ...overrides,
  }
}

export function dec(overrides: Partial<Decision> = {}): Decision {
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

export function state(teams: TeamState[], extra: Partial<GameState> = {}): GameState {
  return {
    version: 1,
    settings: DEFAULT_SETTINGS,
    events: {},
    dilemmas: {},
    teams: Object.fromEntries(teams.map((t) => [t.id, t])),
    history: [],
    ...extra,
  }
}

/** Fecha um mês sem sorteios (a não ser que `options.random` seja passado). */
export function run(
  round: number,
  s: GameState,
  decisions: Record<string, Decision | undefined>,
  options: Partial<CloseMonthInput> = {},
) {
  const teamIds = [...new Set([...Object.keys(s.teams), ...Object.keys(decisions)])]
  return closeMonth({
    gameId: 'g1',
    round,
    state: s,
    teams: teamIds.map((id) => ({ id, name: id.toUpperCase() })),
    decisions,
    randomness: false,
    ...options,
  })
}
