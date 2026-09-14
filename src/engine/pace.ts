import { PACE } from './config'
import type { GameSettings } from './types'

/** Multiplicadores do mês pelo ritmo da partida (1 = sem mudança). */
export interface Pace {
  /** Força do bônus de partida rápida: 1 inteiro, 0,5 metade, 0 nenhum. */
  easy: number
  /** Reta final das partidas longas; null fora dela. */
  stretch: { start: number; months: number; month: number; progress: number } | null
  demand: number
  elasticity: number
  /** Salários e aluguel. */
  cost: number
  /** Chance de azar. */
  badChance: number
  /** Prejuízo em dinheiro (e estoque furtado) do azar. */
  badCost: number
  /** Reputação perdida por clientes sem atendimento. */
  unservedPenalty: number
  revenueMultiple: number
  profitMultiple: number
}

export const NEUTRAL_PACE: Pace = {
  easy: 0,
  stretch: null,
  demand: 1,
  elasticity: 1,
  cost: 1,
  badChance: 1,
  badCost: 1,
  unservedPenalty: 1,
  revenueMultiple: 1,
  profitMultiple: 1,
}

export function easyStrength(rounds: number): number {
  return rounds <= PACE.easyFullUpTo ? 1 : rounds < PACE.easyNoneFrom ? 0.5 : 0
}

/** Último terço das partidas a partir de 9 meses: 12 meses → do mês 9; 24 → do mês 17. */
export function finalStretch(rounds: number): { start: number; months: number } | null {
  if (rounds < PACE.lateMinRounds) return null
  const months = Math.ceil(rounds / 3)
  return { start: rounds - months + 1, months }
}

export function paceFor(settings: Pick<GameSettings, 'pace' | 'rounds'>, round: number): Pace {
  if (!settings.pace) return NEUTRAL_PACE
  const easy = easyStrength(settings.rounds)
  const range = finalStretch(settings.rounds)
  const month = range && round >= range.start ? Math.min(range.months, round - range.start + 1) : 0
  if (!easy && !month) return NEUTRAL_PACE
  const late = range && month ? month / range.months : 0
  return {
    easy,
    stretch: range && month ? { ...range, month, progress: late } : null,
    demand: (1 + PACE.easyDemand * easy) * (1 - PACE.lateDemand * late),
    elasticity: 1 + PACE.lateElasticity * late,
    cost: Math.pow(1 + PACE.lateCostPerMonth, month),
    badChance: 1 - PACE.easyLuck * easy,
    badCost: 1 - PACE.easyLuck * easy,
    unservedPenalty: 1 - PACE.easyReputation * easy,
    revenueMultiple: 1 - PACE.lateRevenueMultiple * late,
    profitMultiple: 1 + PACE.lateProfitMultiple * late,
  }
}

const percent = (fraction: number) => `${Math.round(Math.abs(fraction) * 100)}%`
const times = (value: number) => `×${String(Math.round(value * 100) / 100).replace('.', ',')}`

/** Notícia do plantão sobre o ritmo do mês (ou null quando não há ajuste). */
export function describePace(pace: Pace): { tone: 'easy' | 'late'; kicker: string; title: string; effects: string } | null {
  if (pace.stretch) {
    const { month, months } = pace.stretch
    return {
      tone: 'late',
      kicker: `Reta final · mês ${month} de ${months}`,
      title: 'Mercado maduro',
      effects:
        `Procura −${percent(1 - pace.demand)} · clientes ${percent(pace.elasticity - 1)} mais sensíveis a preço · ` +
        `salários e aluguel +${percent(pace.cost - 1)} · valuation: receita ${times(pace.revenueMultiple)}, lucro ${times(pace.profitMultiple)}`,
    }
  }
  if (pace.easy > 0) {
    return {
      tone: 'easy',
      kicker: pace.easy === 1 ? 'Partida rápida' : 'Partida curta',
      title: 'Mercado aquecido para empresas novas',
      effects:
        `Procura +${percent(pace.demand - 1)} · azar ${percent(1 - pace.badChance)} mais raro e com prejuízo ` +
        `${percent(1 - pace.badCost)} menor · reputação cai ${percent(1 - pace.unservedPenalty)} menos quando falta atendimento`,
    }
  }
  return null
}

/** Explicação curta para a configuração da partida. */
export function paceSummary(rounds: number): string {
  const easy = easyStrength(rounds)
  const range = finalStretch(rounds)
  if (easy === 1) {
    return 'Partida rápida: +10% de procura, azar com metade da chance e do prejuízo, reputação cai metade quando falta atendimento.'
  }
  if (easy > 0) return 'Partida curta: metade do bônus de partida rápida (+5% de procura, azar e reputação mais leves).'
  if (range) {
    return `Reta final do mês ${range.start} ao ${rounds}: a procura cai até 15%, clientes mais exigentes, salários e aluguel +2% ao mês e o valuation passa a pesar mais o lucro.`
  }
  return 'Com 6 a 8 meses não há ajuste.'
}
