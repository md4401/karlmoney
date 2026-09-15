import { int, money, money2 } from '../lib/format'
import type { BusinessConfig } from './config'
import { MODES } from './modes'
import type { DilemmaChoice, DilemmaId, DilemmaOutcome, ModeId } from './types'

export const PEDIDO = { share: 0.25, priceMult: 0.8, penaltyMult: 0.3, failReputation: -5 }
export const INFLUENCER = { fee: 4000, chance: 0.6, boost: 1.3 }
export const RAISE = { salaryMult: 1.1, capacityMult: 1.05, reputation: 2, strikeChance: 0.35, strikeCapacity: 0.7 }
export const GREEN = { costMult: 1.1, reputation: 4 }
export const FUND = { stake: 0.1, premium: 1.3 }
export const PROMO = { priceMult: 0.7, demandMult: 1.6, reputation: 2 }
export const REFORM = { costShare: 0.3, bonus: 1.08 }

export interface DilemmaNumbers {
  lote: number
  pedidoPrice: number
  pedidoPenalty: number
  influencerFee: number
  fundOffer: number
  reformCost: number
}

export function dilemmaNumbers(biz: BusinessConfig, valuation: number): DilemmaNumbers {
  return {
    lote: Math.round(biz.baseDemand * PEDIDO.share),
    pedidoPrice: Math.round(biz.refPrice * PEDIDO.priceMult * 100) / 100,
    pedidoPenalty: Math.round(biz.refPrice * PEDIDO.penaltyMult * 100) / 100,
    influencerFee: INFLUENCER.fee,
    fundOffer: Math.round(valuation * FUND.stake * FUND.premium),
    reformCost: Math.round(biz.setupCost * REFORM.costShare),
  }
}

export interface DilemmaDef {
  id: DilemmaId
  label: string
  /** Texto geral (organizador e telão). */
  summary: string
  acceptLabel: string
  declineLabel: string
  /** Não aparece no último mês da partida (o efeito só vale nos meses seguintes). */
  notInLastMonth?: boolean
  /** Texto com os números do negócio da equipe. */
  text: (n: DilemmaNumbers, biz: BusinessConfig) => string
}

export const DILEMMAS: Record<DilemmaId, DilemmaDef> = {
  pedido: {
    id: 'pedido',
    label: 'Pedido grande',
    summary: 'Uma empresa quer comprar um lote extra com 20% de desconto. Quem aceitar e não entregar tudo paga multa.',
    acceptLabel: 'Aceitar o pedido',
    declineLabel: 'Recusar',
    text: (n, biz) =>
      `Uma empresa quer ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada, além dos seus clientes normais. ` +
      `Você precisa de capacidade${biz.hasStock ? ' e estoque' : ''} sobrando. ` +
      `O que não entregar custa ${money2(n.pedidoPenalty)} de multa por unidade e reputação −5.`,
  },
  influenciador: {
    id: 'influenciador',
    label: 'Influenciador famoso',
    summary: 'Um influenciador cobra R$ 4.000 para divulgar: 60% de chance de a procura subir 30% no mês.',
    acceptLabel: 'Contratar',
    declineLabel: 'Recusar',
    text: (n) =>
      `Pague ${money(n.influencerFee)} agora. Com 60% de chance a procura sobe 30% neste mês; se não repercutir, o dinheiro é perdido.`,
  },
  aumento: {
    id: 'aumento',
    label: 'Pedido de aumento',
    summary: 'Os funcionários pedem 10% de aumento. Recusar pode causar greve.',
    acceptLabel: 'Dar o aumento',
    declineLabel: 'Recusar',
    text: () =>
      'Aceitar: salários +10% neste mês, capacidade +5% e reputação +2. Recusar: 35% de chance de greve, com capacidade −30% neste mês.',
  },
  sustentavel: {
    id: 'sustentavel',
    label: 'Embalagem sustentável',
    summary: 'Custo do produto +10% no mês em troca de reputação +4.',
    acceptLabel: 'Adotar',
    declineLabel: 'Recusar',
    text: () => 'Adotar embalagem sustentável: custo do produto +10% neste mês e reputação +4.',
  },
  fundo: {
    id: 'fundo',
    label: 'Fundo de investimento',
    summary: 'Um fundo oferece pagar 30% acima do valuation por 10% da empresa.',
    acceptLabel: 'Vender 10%',
    declineLabel: 'Recusar',
    text: (n) =>
      `Receba ${money(n.fundOffer)} por 10% da empresa (valuation atual + 30%). O dinheiro entra no caixa, ` +
      'mas valuation e caixa passam a contar 10% a menos nos pontos. Só vale se o investidor ficar com no máximo 49%.',
  },
  promocao: {
    id: 'promocao',
    label: 'Promoção relâmpago',
    summary: 'Um app de cupons propõe preço −30% no mês com procura +60%. Cuidado com a capacidade.',
    acceptLabel: 'Fazer a promoção',
    declineLabel: 'Recusar',
    text: (_n, biz) =>
      `Neste mês seu preço cai 30% e a procura sobe 60%; reputação +2. Garanta funcionários${
        biz.hasStock ? ' e estoque' : ''
      } para atender, senão a reputação cai.`,
  },
  reforma: {
    id: 'reforma',
    label: 'Reforma com desconto',
    summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
    acceptLabel: 'Reformar',
    declineLabel: 'Recusar',
    notInLastMonth: true,
    text: (n, biz) =>
      `Invista ${money(n.reformCost)} agora (vira equipamento${biz.online ? ': site e app novos' : ''}). ` +
      'A partir do próximo mês a procura fica 8% maior (até +25% somando reformas).',
  },
}

export const DILEMMA_IDS = Object.keys(DILEMMAS) as DilemmaId[]

/** Dilema com os textos do modo de jogo. */
export function dilemmaDef(id: DilemmaId, mode: ModeId = 'classico'): DilemmaDef {
  return { ...DILEMMAS[id], ...MODES[mode].dilemmaText?.[id] }
}

export function dilemmaLabel(choice: DilemmaChoice | undefined, mode: ModeId = 'classico'): string {
  return choice && choice !== 'none' ? dilemmaDef(choice, mode).label : 'Sem dilema'
}

export function dilemmaAllowed(id: DilemmaId, round: number, rounds: number): boolean {
  return !(DILEMMAS[id].notInLastMonth && round >= rounds)
}

/** Sorteia um dilema do modo que ainda não apareceu na partida e que vale para o mês. */
export function drawDilemma(
  random: () => number,
  used: Record<string, DilemmaChoice>,
  round: number,
  rounds: number,
  mode: ModeId = 'classico',
): DilemmaChoice {
  const eligible = MODES[mode].dilemmas.filter((id) => dilemmaAllowed(id, round, rounds))
  const fresh = eligible.filter((id) => !Object.values(used).includes(id))
  const pool = fresh.length ? fresh : eligible
  return pool[Math.floor(random() * pool.length)]
}

export interface DilemmaInfo {
  accepted: boolean
  delivered: number
  numbers: DilemmaNumbers
  influencerSuccess: boolean
  strike: boolean
  fundAvailable: boolean
  unitLabel: string
  mode?: ModeId
}

export function describeDilemma(id: DilemmaId, info: DilemmaInfo): DilemmaOutcome {
  const { accepted, numbers: n } = info
  const base = { id, label: dilemmaDef(id, info.mode).label, accepted }
  const rep = MODES[info.mode ?? 'classico'].reputationLabel.toLowerCase()
  if (id === 'aumento') {
    return {
      ...base,
      detail: accepted
        ? `Salários +10% · capacidade +5% · ${rep} +2`
        : info.strike
          ? 'Recusou · greve: capacidade −30%'
          : 'Recusou · sem greve',
    }
  }
  if (!accepted) return { ...base, detail: 'Recusou' }
  switch (id) {
    case 'pedido': {
      const revenue = money(Math.round(info.delivered * n.pedidoPrice))
      if (info.delivered >= n.lote) return { ...base, detail: `Entregou ${int(n.lote)} ${info.unitLabel} · +${revenue}` }
      const penalty = money(Math.round((n.lote - info.delivered) * n.pedidoPenalty))
      return {
        ...base,
        detail: `Entregou ${int(info.delivered)} de ${int(n.lote)} · +${revenue} · multa −${penalty} · ${rep} −5`,
      }
    }
    case 'influenciador':
      return {
        ...base,
        detail: `Pagou ${money(n.influencerFee)} · ${info.influencerSuccess ? 'procura +30%' : 'não repercutiu'}`,
      }
    case 'sustentavel':
      return { ...base, detail: `Custo do produto +10% · ${rep} +4` }
    case 'fundo':
      return {
        ...base,
        accepted: info.fundAvailable,
        detail: info.fundAvailable
          ? `Recebeu ${money(n.fundOffer)} por 10% da empresa`
          : 'Indisponível: o investidor passaria de 49%',
      }
    case 'promocao':
      return { ...base, detail: `Preço −30% · procura +60% · ${rep} +2` }
    case 'reforma':
      return {
        ...base,
        detail: `Investiu ${money(n.reformCost)} · ${
          MODES[info.mode ?? 'classico'].mechanics.commodities ? 'produção' : 'procura'
        } +8% nos próximos meses`,
      }
  }
}
