export type BusinessId = 'cafeteria' | 'food_truck' | 'loja' | 'academia' | 'ecommerce' | 'startup'

export type LocationId = 'shopping' | 'centro' | 'bairro' | 'universidade' | 'turistica' | 'online'

export type Quality = 'economica' | 'padrao' | 'premium'

export type EventId =
  | 'chuva'
  | 'feriado'
  | 'crise'
  | 'inflacao'
  | 'fitness'
  | 'black_friday'
  | 'salario'
  | 'aulas'
  | 'hype_tech'
  | 'fiscalizacao'

export type EventChoice = EventId | 'none'

export interface Decision {
  /** Só vale no mês 1. */
  business: BusinessId
  /** Mês 1: local inicial. Depois: local desejado (troca se for diferente). */
  location: LocationId
  price: number
  quality: Quality
  employees: number
  /** Unidades a comprar. Ignorado em negócios sem estoque. */
  stock: number
  marketing: number
  loan: number
  investment: number
}

export interface TeamRef {
  id: string
  name: string
}

export interface TeamState {
  id: string
  name: string
  business: BusinessId
  location: LocationId
  cash: number
  bankDebt: number
  emergencyDebt: number
  equipment: number
  stockUnits: number
  reputation: number
  investorStake: number
  mktEffective: number
  lastDecision: Decision
  revenueHistory: number[]
  profitHistory: number[]
  valuation: number
}

export interface MonthResult {
  teamId: string
  name: string
  round: number
  submitted: boolean
  business: BusinessId
  location: LocationId
  decision: Decision
  demand: number
  capacity: number
  served: number
  unserved: number
  revenue: number
  taxes: number
  rent: number
  salaries: number
  goods: number
  marketing: number
  interest: number
  relocationFee: number
  profit: number
  setupCost: number
  amortization: number
  loanReceived: number
  investmentReceived: number
  investorStakeAdded: number
  emergencyLoan: number
  cash: number
  debt: number
  stockLeft: number
  reputation: number
  reputationDelta: number
  valuation: number
  valuationChangePct: number
  teamShare: number
}

export interface RankingRow {
  position: number
  teamId: string
  name: string
  business: BusinessId
  location: LocationId
  points: number
  valuation: number
  valuationChangePct: number
  profit: number
  cash: number
  debt: number
  reputation: number
  teamShare: number
}

export interface RoundRecord {
  round: number
  event: EventChoice
  before: Record<string, TeamState>
  results: Record<string, MonthResult>
  ranking: RankingRow[]
}

export interface GameState {
  version: 1
  events: Record<string, EventChoice>
  teams: Record<string, TeamState>
  history: RoundRecord[]
}
