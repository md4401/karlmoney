// Tipos das etapas do fechamento do mês que os modos de jogo podem mudar.
import type { BusinessConfig, LocationConfig } from './config'
import type { DilemmaNumbers } from './dilemmas'
import type { ActiveEvent, Modifiers } from './events'
import type { LuckPhase1 } from './luck'
import type { ModeMechanics } from './modes'
import type { Pace } from './pace'
import type { CloseMonthInput } from './simulate'
import type {
  Decision,
  DilemmaId,
  EventChoice,
  GameState,
  MonthMarket,
  MonthResult,
  TeamRef,
  TeamState,
} from './types'

/** O mês sendo fechado: o que vale para todas as equipes. */
export interface Month {
  input: CloseMonthInput
  state: GameState
  round: number
  /** Eventos da partida, com o evento que começa neste mês. */
  events: Record<string, EventChoice>
  active: ActiveEvent[]
  dilemma: DilemmaId | null
  k: number
  /** Ritmo pela duração da partida. */
  pace: Pace
  /** Regras especiais do modo de jogo. */
  mechanics: ModeMechanics
  /** Etapas próprias do modo, quando ele muda o cálculo do mês. */
  sector: SectorRules | undefined
  /** Números do mercado do mês, calculados com todas as equipes. */
  market: MonthMarket
}

export interface Prepared {
  ref: TeamRef
  prev: TeamState | null
  decision: Decision
  submitted: boolean
  base: number
  attraction: number
  /** Partes da atratividade: preço × qualidade × marketing × reputação. */
  attr: { price: number; quality: number; marketing: number; reputation: number }
  mktEffective: number
  priceRatio: number
  mods: Modifiers
  luck: LuckPhase1
  accepted: boolean
  dilemmaRoll: number
  /** Parte dos atendidos que vem pelos apps de entrega (Alimentação). */
  appShare: number
  /** Tecnologia: o produto ainda não está pronto (não vende). */
  developing: boolean
  /** Crime: batida policial neste mês. */
  raid: boolean
}

/** Crime: resultado dos ataques do mês para uma equipe. */
export interface War {
  /** Multiplicador da procura. */
  demand: number
  respect: number
  heat: number
  cost: number
  attacked: boolean
  noRivals: boolean
  wins: number
  losses: number
  defended: number
  lostDefense: number
}

/** O que o fechamento de uma equipe sabe antes da operação do mês. */
export interface SettleContext {
  p: Prepared
  month: Month
  war: War
  d: Decision
  biz: BusinessConfig
  loc: LocationConfig
  /** Estado da equipe antes do mês (no mês 1, a empresa recém-aberta). */
  start: TeamState
  /** Procura que a equipe ganhou na concorrência (sem os clientes que já eram dela). */
  rawDemand: number
  numbers: DilemmaNumbers
  /** Recusou o aumento e entrou em greve. */
  strike: boolean
  accepted(id: DilemmaId): boolean
}

/** Atendimento, estoque e receita do mês. */
export interface Operation {
  /** Tecnologia: assinaturas. */
  subscription: boolean
  subscribersStart: number
  churn: number
  retained: number
  /** Clientes que voltaram sem disputar a concorrência (já somados à procura). */
  returning: number
  /** Funcionários trabalhando (um a menos se alguém ficou doente). */
  staff: number
  capacity: number
  demand: number
  /** Multiplicador do custo do produto (qualidade, eventos e dilema). */
  costMult: number
  available: number
  served: number
  unserved: number
  /** Pedido grande entregue (dilema). */
  delivered: number
  /** Sobra do estoque antes da perda do mês (Alimentação: o que estragou). */
  leftover: number
  stockLeft: number
  goods: number
  revenue: number
  extraRevenue: number
  appFee: number
  /** Custos próprios do modo, descontados do lucro. */
  sectorCosts: number
  /** Dinheiro que sai do caixa fora do lucro. */
  capex: number
  /** Valor de cada unidade do estoque que sobrou (padrão: custo unitário × qualidade). */
  stockUnitValue?: number
}

/** Caixa e dívidas da equipe no fim do mês. */
export interface SettleFinance {
  profit: number
  cash: number
  debt: number
  emergencyLoan: number
  /** Estoque que sobrou no fim do mês, depois dos imprevistos. */
  stockLeft: number
}

/** O que o modo muda depois do caixa: reputação, patrimônio, estado da equipe e resultado. */
export interface SectorOutcome {
  /** Soma na reputação do mês. */
  reputation?: number
  /** false: a reputação não sobe nem cai pelo atendimento. */
  serviceReputation?: boolean
  /** Patrimônio (positivo) ou dívida (negativo) do modo no valuation. */
  assets?: number
  team?: Partial<TeamState>
  result?: Partial<MonthResult>
}

export interface SectorSettle {
  op: Operation
  /** Chamado depois do caixa e antes da reputação e do valuation. */
  finish?(finance: SettleFinance): SectorOutcome
}

/** Etapas que um modo pode mudar no fechamento do mês. */
export interface SectorRules {
  /** Ajusta cada equipe preparada (procura base e atratividade). */
  prepare?(p: Prepared, month: Month): void
  /** Mercado do mês, com todas as equipes preparadas. */
  market?(month: Month, prepared: Prepared[]): void
  /** Grupo de clientes em que a equipe concorre (padrão: o próprio negócio). */
  group?(p: Prepared): string
  /** Operação da equipe no mês (padrão: `operate`). */
  settle?(ctx: SettleContext): SectorSettle
}
