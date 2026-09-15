import { int, money, money2 } from '../lib/format'
import { BUSINESSES, DELIVERY_APPS } from './config'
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

/** Regras especiais que o motor aplica no modo. */
export interface ModeMechanics {
  /** Toda sobra de estoque estraga no fim do mês. */
  spoilage?: boolean
  /** As equipes podem vender pelos apps de entrega. */
  deliveryApps?: boolean
  /** Peso da reputação na procura (1 = normal). */
  reputationWeight?: number
  /** Assinantes continuam no mês seguinte, menos os que cancelam. */
  subscriptions?: boolean
  /** Produto novo só vende depois de pronto. */
  development?: boolean
}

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
  mechanics: ModeMechanics
  /** Negócios do modo; o primeiro é o de quem não envia as decisões no mês 1. */
  businesses: BusinessId[]
  /** Eventos que podem ser sorteados (a ordem importa para o sorteio). */
  events: EventId[]
  dilemmas: DilemmaId[]
  exchange: ExchangeTheme
  /** Como a reputação se chama neste modo. */
  reputationLabel: string
  /** Mostra a reputação também em estrelas (0 a 5). */
  stars?: boolean
  /** Nomes dos imprevistos e textos dos dilemas adaptados ao modo. */
  luckText?: Partial<Record<LuckId, { label: string; description?: string }>>
  dilemmaText?: Partial<Record<DilemmaId, DilemmaText>>
}

const ALL_DILEMMAS: DilemmaId[] = ['pedido', 'influenciador', 'aumento', 'sustentavel', 'fundo', 'promocao', 'reforma']

export const MODES: Record<ModeId, ModeConfig> = {
  classico: {
    id: 'classico',
    label: 'Clássico',
    icon: '📈',
    tagline: 'Negócios de vários setores disputando a mesma cidade.',
    teaches: 'Preço, capacidade, estoque, marketing e financiamento.',
    rules: [],
    mechanics: {},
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
    dilemmas: ALL_DILEMMAS,
    exchange: { name: 'Bolsa KarlMoney', index: 'Índice KarlMoney', indexShort: 'IKM' },
    reputationLabel: 'Reputação',
  },
  alimentacao: {
    id: 'alimentacao',
    label: 'Alimentação',
    icon: '🍔',
    tagline: 'Lanchonetes, pizzarias, restaurantes e padarias disputando a fome da cidade.',
    teaches: 'Desperdício, margem e ponto comercial.',
    rules: [
      'A comida estraga no fim do mês: toda sobra do estoque vai para o lixo.',
      `Apps de entrega trazem mais clientes (mais ainda com avaliação alta), mas ficam com ${Math.round(
        DELIVERY_APPS.fee * 100,
      )}% do que é vendido por eles.`,
      'A avaliação dos clientes pesa o dobro na procura.',
    ],
    mechanics: { spoilage: true, deliveryApps: true, reputationWeight: 2 },
    businesses: ['lanchonete', 'pizzaria', 'restaurante', 'padaria', 'food_truck', 'dark_kitchen'],
    events: [
      'chuva_delivery',
      'feriado',
      'crise',
      'preco_alimentos',
      'salario',
      'aulas',
      'vigilancia',
      'juros_altos',
      'juros_baixos',
      'aluguel',
      'impostos',
      'festival',
      'obras',
      'taxa_apps',
      'frete_gratis',
      'jogo_selecao',
      'dia_namorados',
      'dieta',
      'cafe_manha',
      'critico',
      'gas',
      'turismo',
      'algoritmo',
    ],
    dilemmas: ALL_DILEMMAS,
    exchange: { name: 'Bolsa do Sabor', index: 'Índice do Sabor', indexShort: 'ISB' },
    reputationLabel: 'Avaliação',
    stars: true,
    luckText: {
      viral: { label: 'Prato viralizou' },
      cliente_vip: { label: 'Encomenda de empresa' },
      elogio: { label: 'Crítico elogiou a comida' },
      desconto: { label: 'Feira com preço bom' },
      doente: { label: 'Cozinheiro doente' },
      quebra: { label: 'Forno quebrou' },
      furto: { label: 'Furto na despensa' },
      avaliacao: { label: 'Avaliação ruim no app' },
      demissao: { label: 'Cozinheiro pediu demissão' },
      multa: { label: 'Multa da vigilância sanitária' },
    },
    dilemmaText: {
      pedido: {
        label: 'Encomenda para festa',
        summary:
          'Uma festa encomenda um lote extra de comida com 20% de desconto. Quem aceitar e não entregar tudo paga multa.',
        acceptLabel: 'Aceitar a encomenda',
        text: (n, biz) =>
          `Uma festa encomendou ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada, além dos clientes normais. ` +
          'Você precisa de capacidade e comida sobrando (o que sobrar no fim do mês estraga). ' +
          `O que não entregar custa ${money2(n.pedidoPenalty)} de multa por unidade e avaliação −5.`,
      },
      influenciador: {
        label: 'Perfil de comida famoso',
        summary: 'Um perfil de comida cobra R$ 4.000 para visitar: 60% de chance de a procura subir 30% no mês.',
        text: (n) =>
          `Pague ${money(n.influencerFee)} agora. Com 60% de chance a procura sobe 30% neste mês; se o vídeo não repercutir, o dinheiro é perdido.`,
      },
      aumento: {
        label: 'Cozinha pede aumento',
        summary: 'A equipe da cozinha pede 10% de aumento. Recusar pode causar greve.',
        text: () =>
          'Aceitar: salários +10% neste mês, capacidade +5% e avaliação +2. Recusar: 35% de chance de greve, com capacidade −30% neste mês.',
      },
      sustentavel: {
        label: 'Embalagem sem plástico',
        summary: 'Custo da comida +10% no mês em troca de avaliação +4.',
        text: () => 'Trocar as embalagens por papel: custo da comida +10% neste mês e avaliação +4.',
      },
      fundo: {
        label: 'Rede quer virar sócia',
        summary: 'Uma rede de restaurantes oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      promocao: {
        label: 'Cupom nos apps',
        summary: 'Um app de entrega propõe preço −30% no mês com procura +60%. Cuidado com a capacidade.',
        text: () =>
          'Neste mês seu preço cai 30% e a procura sobe 60%; avaliação +2. Garanta funcionários e comida para atender, senão a avaliação cai.',
      },
      reforma: {
        label: 'Reforma da cozinha',
        summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
        text: (n) =>
          `Invista ${money(n.reformCost)} agora (vira equipamento: cozinha e salão novos). ` +
          'A partir do próximo mês a procura fica 8% maior (até +25% somando reformas).',
      },
    },
  },
  tecnologia: {
    id: 'tecnologia',
    label: 'Tecnologia',
    icon: '💻',
    tagline: 'Apps, software, games e lojas disputando clientes que assinam, cancelam e trocam de aparelho.',
    teaches: 'Receita recorrente, cancelamento e investimento antes de vender.',
    rules: [
      'Assinantes continuam no mês seguinte, menos os que cancelam. Cancelam mais com preço alto, qualidade econômica e reputação baixa.',
      `Salários altos: quem programa ganha de ${money(BUSINESSES.games.salary)} a ${money(BUSINESSES.saas.salary)} por mês.`,
      'Produto novo leva meses para ficar pronto: app, software e games só vendem depois que a equipe junta o trabalho necessário (funcionários × meses).',
    ],
    mechanics: { subscriptions: true, development: true },
    businesses: ['app', 'saas', 'games', 'eletronicos', 'assistencia'],
    events: [
      'hype_ia',
      'crise',
      'vazamento',
      'nuvem_cara',
      'salario',
      'aulas',
      'falta_chips',
      'juros_altos',
      'juros_baixos',
      'aluguel',
      'impostos',
      'lancamento_celular',
      'feira_games',
      'lei_dados',
      'devs_disputados',
      'black_friday_tech',
      'dolar_tech',
      'loja_apps',
      'queda_internet',
      'algoritmo',
      'obras',
      'consciente',
    ],
    dilemmas: ALL_DILEMMAS,
    exchange: { name: 'Bolsa Tech', index: 'Índice Tech', indexShort: 'ITC' },
    reputationLabel: 'Reputação',
    luckText: {
      viral: { label: 'Viralizou nas redes' },
      cliente_vip: { label: 'Contrato com empresa grande' },
      elogio: { label: 'Review elogiando o produto' },
      desconto: { label: 'Créditos de nuvem grátis' },
      doente: { label: 'Alguém da equipe ficou doente' },
      quebra: { label: 'Servidor caiu' },
      furto: { label: 'Furto no estoque' },
      avaliacao: { label: 'Nota ruim na loja de apps' },
      demissao: { label: 'Programador pediu demissão' },
      multa: { label: 'Multa por proteção de dados' },
    },
    dilemmaText: {
      pedido: {
        label: 'Contrato com empresa grande',
        summary: 'Uma empresa quer um lote extra com 20% de desconto. Quem aceitar e não entregar tudo paga multa.',
        acceptLabel: 'Fechar o contrato',
        text: (n, biz) =>
          `Uma empresa quer ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada, além dos seus clientes normais. ` +
          `Você precisa de capacidade${biz.hasStock ? ' e estoque' : ''} sobrando${biz.devEffort ? ' e do produto pronto' : ''}. ` +
          `O que não entregar custa ${money2(n.pedidoPenalty)} de multa por unidade e reputação −5.`,
      },
      influenciador: {
        label: 'Youtuber de tecnologia',
        summary:
          'Um youtuber de tecnologia cobra R$ 4.000 para falar da empresa: 60% de chance de a procura subir 30% no mês.',
      },
      aumento: {
        label: 'Equipe pede aumento',
        summary: 'A equipe pede 10% de aumento. Recusar pode causar greve.',
      },
      sustentavel: {
        label: 'Energia limpa nos servidores',
        summary: 'Custo variável +10% no mês em troca de reputação +4.',
        text: () =>
          'Trocar para energia limpa: custo variável (servidores, peças e mercadoria) +10% neste mês e reputação +4.',
      },
      fundo: {
        label: 'Fundo de venture capital',
        summary: 'Um fundo de venture capital oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      promocao: {
        label: 'Mês com desconto',
        summary: 'Um parceiro propõe preço −30% no mês com procura +60%. Cuidado com a capacidade.',
      },
      reforma: {
        label: 'Nova versão do produto',
        summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
        text: (n) =>
          `Invista ${money(n.reformCost)} agora (vira equipamento: versão nova do produto e da loja). ` +
          'A partir do próximo mês a procura fica 8% maior (até +25% somando reformas).',
      },
    },
  },
}

export const MODE_IDS = Object.keys(MODES) as ModeId[]

/** Configuração do modo; partidas antigas (sem modo) são do Clássico. */
export function modeConfig(mode: ModeId | undefined): ModeConfig {
  return (mode && MODES[mode]) || MODES.classico
}
