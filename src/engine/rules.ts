import {
  BUSINESSES,
  INSURANCE_MIN,
  INSURANCE_RATE,
  LAST_FINANCING_ROUND,
  LOCATIONS,
  LOCATION_IDS,
  MAX_BANK_DEBT,
  MAX_INVESTOR_STAKE,
  MAX_MARKETING,
  MAX_STOCK,
  PRICE_RATIO_MAX,
  PRICE_RATIO_MIN,
  QUALITY,
  START_CASH,
  type BusinessConfig,
  type LocationConfig,
} from './config'
import type { BusinessId, Decision, LocationId, TeamState } from './types'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function finite(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function allowedLocations(business: BusinessId): LocationId[] {
  const online = BUSINESSES[business].online
  return LOCATION_IDS.filter((id) => LOCATIONS[id].online === online)
}

export function spaceCost(biz: BusinessConfig, loc: LocationConfig): number {
  return biz.space.kind === 'fixed' ? biz.space.amount : Math.round(loc.rent * biz.space.mult)
}

export function insurancePremium(biz: BusinessConfig): number {
  return Math.max(INSURANCE_MIN, Math.round((biz.setupCost * INSURANCE_RATE) / 10) * 10)
}

export function valuationOf(team: TeamState | null): number {
  return team ? team.valuation : START_CASH
}

export function maxLoan(team: TeamState | null, round: number): number {
  if (round > LAST_FINANCING_ROUND) return 0
  return Math.max(0, MAX_BANK_DEBT - (team?.bankDebt ?? 0))
}

export function maxInvestment(team: TeamState | null, round: number): number {
  if (round > LAST_FINANCING_ROUND) return 0
  const room = MAX_INVESTOR_STAKE - (team?.investorStake ?? 0)
  return Math.max(0, Math.floor(room * valuationOf(team)))
}

export function stakeFor(amount: number, team: TeamState | null): number {
  const valuation = valuationOf(team)
  return valuation > 0 ? amount / valuation : 0
}

export function relocationFee(team: TeamState | null, location: LocationId): number {
  if (!team || team.location === location) return 0
  return BUSINESSES[team.business].relocationFee
}

export function defaultDecision(business: BusinessId = 'cafeteria', location?: LocationId): Decision {
  const biz = BUSINESSES[business]
  const allowed = allowedLocations(business)
  return {
    business,
    location: location && allowed.includes(location) ? location : allowed[0],
    price: biz.refPrice,
    quality: 'padrao',
    employees: clamp(Math.round(biz.baseDemand / biz.capacityPerEmployee), 1, biz.maxEmployees),
    stock: biz.hasStock ? biz.baseDemand : 0,
    marketing: 2000,
    loan: 0,
    investment: 0,
    insurance: false,
    dilemma: 'decline',
  }
}

/** Corrige qualquer valor fora das regras. `team` é o estado antes do mês (null no mês 1). */
export function sanitizeDecision(raw: Partial<Decision>, team: TeamState | null, round: number): Decision {
  const business: BusinessId =
    team?.business ?? (raw.business && raw.business in BUSINESSES ? raw.business : 'cafeteria')
  const biz = BUSINESSES[business]
  const allowed = allowedLocations(business)
  const fallbackLocation = team?.location ?? allowed[0]
  const location = raw.location && allowed.includes(raw.location) ? raw.location : fallbackLocation
  const quality = raw.quality && raw.quality in QUALITY ? raw.quality : 'padrao'
  const price = clamp(finite(raw.price, biz.refPrice), biz.refPrice * PRICE_RATIO_MIN, biz.refPrice * PRICE_RATIO_MAX)

  return {
    business,
    location,
    price: Math.round(price * 100) / 100,
    quality,
    employees: Math.round(clamp(finite(raw.employees, 1), 1, biz.maxEmployees)),
    stock: biz.hasStock ? Math.round(clamp(finite(raw.stock, 0), 0, MAX_STOCK)) : 0,
    marketing: Math.round(clamp(finite(raw.marketing, 0), 0, MAX_MARKETING)),
    loan: Math.round(clamp(finite(raw.loan, 0), 0, maxLoan(team, round))),
    investment: Math.round(clamp(finite(raw.investment, 0), 0, maxInvestment(team, round))),
    insurance: raw.insurance === true,
    dilemma: raw.dilemma === 'accept' ? 'accept' : 'decline',
  }
}
