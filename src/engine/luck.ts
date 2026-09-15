import { int, money } from '../lib/format'
import { INSURANCE_COVERAGE } from './config'
import { MODES } from './modes'
import type { LuckId, LuckOutcome, ModeId, Quality } from './types'

export const LUCK: Record<LuckId, { label: string; good: boolean; description: string }> = {
  viral: {
    label: 'Post viral',
    good: true,
    description: 'Procura +40% no mês. Chance de 3% + 3% a cada R$ 5.000 de marketing (até +15%).',
  },
  cliente_vip: {
    label: 'Cliente corporativo',
    good: true,
    description: 'Receita extra de 15%. Só com pelo menos 10% de capacidade sobrando. Chance de 5% (+3% no premium).',
  },
  elogio: {
    label: 'Matéria elogiando a empresa',
    good: true,
    description: 'Reputação +5. Chance de 3% (+4% no premium, +3% atendendo todos os clientes).',
  },
  desconto: {
    label: 'Desconto do fornecedor',
    good: true,
    description: 'Mercadoria ou custo variável −20% no mês. Chance de 5%.',
  },
  doente: {
    label: 'Funcionário doente',
    good: false,
    description: 'Um funcionário a menos no mês (o salário é pago). Chance de 6%, com 2 ou mais funcionários.',
  },
  quebra: {
    label: 'Equipamento quebrou',
    good: false,
    description: 'Custo de 20% do investimento inicial (mínimo R$ 1.500). Chance de 6%. O seguro cobre 80%.',
  },
  furto: {
    label: 'Furto no estoque',
    good: false,
    description: 'Perde 40% do estoque que sobrou e R$ 800. Chance de 5%. O seguro cobre 80%.',
  },
  avaliacao: {
    label: 'Avaliação ruim viralizou',
    good: false,
    description:
      'Reputação −6. Chance de 3% (+5% na econômica, +4% com preço abusivo, até +15% com clientes sem atendimento, −2% no premium).',
  },
  demissao: {
    label: 'Funcionário pediu demissão',
    good: false,
    description:
      'Custo de R$ 2.000 e reputação −2. Só acontece com a equipe sobrecarregada: chance de 5% a cada 10% de procura acima da capacidade (até 35%).',
  },
  multa: {
    label: 'Multa do Procon',
    good: false,
    description: 'Custo de R$ 2.500. Chance de 2% (+4% na econômica, +3% com preço abusivo).',
  },
}

export const LUCK_IDS = Object.keys(LUCK) as LuckId[]

/** Imprevisto com o nome e a explicação do modo de jogo. */
export function luckInfo(id: LuckId, mode: ModeId = 'classico'): { label: string; good: boolean; description: string } {
  return { ...LUCK[id], ...MODES[mode].luckText?.[id] }
}

export const VIRAL_BOOST = 0.4

const cap = (p: number) => Math.min(0.6, Math.max(0, p))

/** Ritmo da partida: chance e prejuízo do azar (partidas rápidas têm metade dos dois). */
export interface LuckPace {
  badChance: number
  badCost: number
}

export const NORMAL_LUCK_PACE: LuckPace = { badChance: 1, badCost: 1 }

/** Sorteia no máximo um acontecimento da lista, com chance proporcional a cada probabilidade. */
function pick(random: () => number, candidates: [LuckId, number][]): LuckId | null {
  const valid = candidates.filter(([, p]) => p > 0)
  const nothing = valid.reduce((acc, [, p]) => acc * (1 - p), 1)
  if (random() >= 1 - nothing) return null
  const total = valid.reduce((sum, [, p]) => sum + p, 0)
  let x = random() * total
  for (const [id, p] of valid) {
    x -= p
    if (x <= 0) return id
  }
  return valid[valid.length - 1][0]
}

export interface LuckPhase1 {
  viral: boolean
  sick: boolean
}

export const NO_LUCK: LuckPhase1 = { viral: false, sick: false }

/** Antes de calcular a procura: post viral (boa sorte) e funcionário doente (azar). */
export function rollLuckPhase1(
  ctx: { employees: number; mktEffective: number },
  k: number,
  random: () => number,
  pace: LuckPace = NORMAL_LUCK_PACE,
): LuckPhase1 {
  const good = pick(random, [['viral', cap(k * (0.03 + Math.min(0.15, (0.03 * ctx.mktEffective) / 5000)))]])
  const bad = pick(random, [['doente', ctx.employees >= 2 ? cap(k * 0.06 * pace.badChance) : 0]])
  return { viral: good === 'viral', sick: bad === 'doente' }
}

export function phase1Outcomes(luck: LuckPhase1, k: number, mode: ModeId = 'classico'): LuckOutcome[] {
  const outcomes: LuckOutcome[] = []
  if (luck.viral) {
    outcomes.push({
      id: 'viral',
      label: luckInfo('viral', mode).label,
      good: true,
      detail: `Procura +${Math.round(VIRAL_BOOST * k * 100)}% no mês`,
    })
  }
  if (luck.sick) {
    outcomes.push({ id: 'doente', label: luckInfo('doente', mode).label, good: false, detail: 'Um funcionário a menos no mês' })
  }
  return outcomes
}

export interface LuckContext {
  hasStock: boolean
  setupCost: number
  quality: Quality
  overPriced: boolean
  demand: number
  capacity: number
  served: number
  unserved: number
  stockLeft: number
  stockUnitValue: number
  revenue: number
  goods: number
  insured: boolean
}

export interface LuckEffects {
  outcomes: LuckOutcome[]
  extraRevenue: number
  cost: number
  covered: number
  reputation: number
  stockLostUnits: number
  goodsDiscount: number
}

export const NO_LUCK_EFFECTS: LuckEffects = {
  outcomes: [],
  extraRevenue: 0,
  cost: 0,
  covered: 0,
  reputation: 0,
  stockLostUnits: 0,
  goodsDiscount: 0,
}

/** Depois do atendimento: no máximo uma boa sorte e um azar (pulados se já houve na fase 1). */
export function rollLuckPhase2(
  ctx: LuckContext,
  k: number,
  random: () => number,
  skipGood: boolean,
  skipBad: boolean,
  pace: LuckPace = NORMAL_LUCK_PACE,
  mode: ModeId = 'classico',
): LuckEffects {
  const fx: LuckEffects = { ...NO_LUCK_EFFECTS, outcomes: [] }
  const premium = ctx.quality === 'premium'
  const economy = ctx.quality === 'economica'
  const push = (id: LuckId, detail: string) =>
    fx.outcomes.push({ id, label: luckInfo(id, mode).label, good: LUCK[id].good, detail })
  const repLabel = MODES[mode].reputationLabel

  if (!skipGood) {
    const spare = ctx.capacity - ctx.served >= 0.1 * ctx.capacity
    const good = pick(random, [
      ['cliente_vip', ctx.revenue > 0 && spare ? cap(k * (0.05 + (premium ? 0.03 : 0))) : 0],
      ['elogio', cap(k * (0.03 + (premium ? 0.04 : 0) + (ctx.demand > 0 && ctx.unserved === 0 ? 0.03 : 0)))],
      ['desconto', ctx.goods > 0 ? cap(k * 0.05) : 0],
    ])
    if (good === 'cliente_vip') {
      const extra = Math.round(0.15 * k * ctx.revenue)
      fx.extraRevenue += extra
      push(good, `+${money(extra)} de receita`)
    } else if (good === 'elogio') {
      const rep = Math.round(5 * k)
      fx.reputation += rep
      push(good, `${repLabel} +${rep}`)
    } else if (good === 'desconto') {
      const discount = Math.round(Math.min(0.5, 0.2 * k) * ctx.goods)
      fx.goodsDiscount += discount
      push(good, `−${money(discount)} na mercadoria`)
    }
  }

  if (!skipBad) {
    const load = ctx.capacity > 0 ? ctx.demand / ctx.capacity : 2
    const unservedRatio = ctx.demand > 0 ? ctx.unserved / ctx.demand : 0
    const chance = k * pace.badChance
    const bad = pick(random, [
      ['quebra', cap(chance * 0.06)],
      ['furto', ctx.hasStock && ctx.stockLeft > 0 ? cap(chance * 0.05) : 0],
      [
        'avaliacao',
        cap(
          chance *
            Math.max(
              0.01,
              0.03 + (economy ? 0.05 : 0) + (ctx.overPriced ? 0.04 : 0) + 0.15 * unservedRatio - (premium ? 0.02 : 0),
            ),
        ),
      ],
      ['demissao', load > 1.05 ? cap(chance * Math.min(0.35, (load - 1) * 0.5)) : 0],
      ['multa', cap(chance * (0.02 + (economy ? 0.04 : 0) + (ctx.overPriced ? 0.03 : 0)))],
    ])
    const coveredText = (value: number) => (value > 0 ? ` (seguro pagou ${money(value)})` : '')
    const loss = k * pace.badCost
    if (bad === 'quebra') {
      const cost = Math.round(Math.max(1500, 0.2 * ctx.setupCost) * loss)
      const covered = ctx.insured ? Math.round(cost * INSURANCE_COVERAGE) : 0
      fx.cost += cost
      fx.covered += covered
      push(bad, `−${money(cost)}${coveredText(covered)}`)
    } else if (bad === 'furto') {
      const units = Math.floor(ctx.stockLeft * Math.min(0.9, 0.4 * loss))
      const cost = Math.round(800 * loss)
      const covered = ctx.insured ? Math.round((cost + units * ctx.stockUnitValue) * INSURANCE_COVERAGE) : 0
      fx.cost += cost
      fx.covered += covered
      fx.stockLostUnits += units
      push(bad, `Perdeu ${int(units)} unidades e ${money(cost)}${coveredText(covered)}`)
    } else if (bad === 'avaliacao') {
      const rep = Math.round(6 * k)
      fx.reputation -= rep
      push(bad, `${repLabel} −${rep}`)
    } else if (bad === 'demissao') {
      const cost = Math.round(2000 * loss)
      const rep = Math.round(2 * k)
      fx.cost += cost
      fx.reputation -= rep
      push(bad, `−${money(cost)} e ${repLabel.toLowerCase()} −${rep}`)
    } else if (bad === 'multa') {
      const cost = Math.round(2500 * loss)
      fx.cost += cost
      push(bad, `−${money(cost)}`)
    }
  }

  return fx
}
