import type { DilemmaDef } from './dilemmas'
import type { BusinessId, DilemmaId, EventId, LuckId, ModeId } from './types'

/** Nome da bolsa e do índice no modo de jogo. */
export interface ExchangeTheme {
  name: string
  index: string
  /** Sigla do índice (letreiro). */
  indexShort: string
}

export type DilemmaText = Partial<Pick<DilemmaDef, 'label' | 'summary' | 'acceptLabel' | 'declineLabel' | 'text'>>

export interface ModeConfig {
  id: ModeId
  label: string
  icon: string
  /** Uma frase para o organizador escolher o modo. */
  tagline: string
  /** O que o modo ensina. */
  teaches: string
  /** Regras especiais em frases curtas (configuração, explicação e manual). */
  rules: string[]
  /** Negócios do modo; o primeiro é o de quem não envia as decisões no mês 1. */
  businesses: BusinessId[]
  /** Eventos que podem ser sorteados (a ordem importa para o sorteio). */
  events: EventId[]
  dilemmas: DilemmaId[]
  exchange: ExchangeTheme
  /** Como a reputação se chama neste modo. */
  reputationLabel: string
  /** Nomes dos imprevistos e textos dos dilemas adaptados ao modo. */
  luckText?: Partial<Record<LuckId, { label: string; description?: string }>>
  dilemmaText?: Partial<Record<DilemmaId, DilemmaText>>
}

export const MODES: Record<ModeId, ModeConfig> = {
  classico: {
    id: 'classico',
    label: 'Clássico',
    icon: '📈',
    tagline: 'Negócios de vários setores disputando a mesma cidade.',
    teaches: 'Preço, capacidade, estoque, marketing e financiamento.',
    rules: [],
    businesses: ['cafeteria', 'food_truck', 'loja', 'academia', 'ecommerce', 'startup'],
    events: [
      'chuva',
      'feriado',
      'crise',
      'inflacao',
      'fitness',
      'black_friday',
      'salario',
      'aulas',
      'hype_tech',
      'fiscalizacao',
      'juros_altos',
      'juros_baixos',
      'aluguel',
      'impostos',
      'festival',
      'obras',
      'delivery',
      'algoritmo',
      'apagao',
      'consciente',
      'dolar',
      'turismo',
    ],
    dilemmas: ['pedido', 'influenciador', 'aumento', 'sustentavel', 'fundo', 'promocao', 'reforma'],
    exchange: { name: 'Bolsa KarlMoney', index: 'Índice KarlMoney', indexShort: 'IKM' },
    reputationLabel: 'Reputação',
  },
}

export const MODE_IDS = Object.keys(MODES) as ModeId[]

/** Configuração do modo; partidas antigas (sem modo) são do Clássico. */
export function modeConfig(mode: ModeId | undefined): ModeConfig {
  return (mode && MODES[mode]) || MODES.classico
}
