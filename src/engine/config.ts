import type { BusinessId, FrontId, GameSettings, Intensity, LocationId, Quality, TimerSettings } from './types'

export const MIN_TEAMS = 2
/** Precisa bater com o limite em `join_game` (supabase/migrations). */
export const MAX_TEAMS = 30
/** Celulares conectados ao mesmo tempo por equipe. */
export const MAX_DEVICES = 5

/** Duração da partida em meses (1 rodada = 1 mês). */
export const MIN_ROUNDS = 2
export const MAX_ROUNDS = 48
export const DEFAULT_ROUNDS = 6

/** Durações prontas (o organizador também pode digitar outra). */
export const DURATION_PRESETS = [
  { id: 'rapido', label: 'Rápido', rounds: 3 },
  { id: 'medio', label: 'Médio', rounds: 6 },
  { id: 'longo', label: 'Longo', rounds: 12 },
] as const

/**
 * A curva de crescimento dos negócios (`ramp`, escrita para 6 meses) se estica ou encolhe com a
 * duração da partida, mas nunca leva mais que isto para chegar ao fim.
 */
export const RAMP_MAX_MONTHS = 12

/** Timer de cada mês, em segundos. Desligado por padrão; o mês 1 tem um tempo próprio. */
export const DEFAULT_TIMER: TimerSettings = { enabled: false, firstSeconds: 15 * 60, otherSeconds: 8 * 60 }
export const MIN_TIMER_SECONDS = 60
export const MAX_TIMER_SECONDS = 120 * 60
/** Botão “+1 min” do organizador. */
export const TIMER_ADD_SECONDS = 60

/**
 * Ritmo pela duração: partidas rápidas ficam mais fáceis e a reta final (último terço) das partidas
 * longas fica mais difícil. Partidas de 6 a 8 meses não mudam.
 */
export const PACE = {
  /** Até 3 meses: bônus inteiro. De 4 a 5: metade. A partir de 6: nenhum. */
  easyFullUpTo: 3,
  easyNoneFrom: 6,
  /** Procura +10%. */
  easyDemand: 0.1,
  /** Azar com metade da chance e metade do prejuízo em dinheiro. */
  easyLuck: 0.5,
  /** Reputação perdida por clientes sem atendimento cai pela metade. */
  easyReputation: 0.5,
  /** Reta final só em partidas a partir de 9 meses. */
  lateMinRounds: 9,
  /** No último mês: procura −15%, clientes 20% mais sensíveis a preço. */
  lateDemand: 0.15,
  lateElasticity: 0.2,
  /** Salários e aluguel +2% a cada mês da reta final (acumulado). */
  lateCostPerMonth: 0.02,
  /** No último mês: múltiplo de receita do valuation pela metade e múltiplo de lucro +25%. */
  lateRevenueMultiple: 0.5,
  lateProfitMultiple: 0.25,
}

export const DEFAULT_SETTINGS: GameSettings = {
  eventMode: 'auto',
  luck: true,
  dilemmas: true,
  intensity: 'normal',
  rounds: DEFAULT_ROUNDS,
  timer: DEFAULT_TIMER,
  pace: true,
  mode: 'classico',
}

export const INTENSITY: Record<Intensity, { label: string; factor: number }> = {
  leve: { label: 'Leve', factor: 0.5 },
  normal: { label: 'Normal', factor: 1 },
  forte: { label: 'Forte', factor: 1.5 },
}

/** Seguro mensal = 1,5% do investimento inicial (mínimo R$ 150); cobre 80% de quebra e furto. */
export const INSURANCE_RATE = 0.015
export const INSURANCE_MIN = 150
export const INSURANCE_COVERAGE = 0.8

/**
 * Modo Alimentação: apps de entrega. Com avaliação 50, quem vende pelos apps tem +35% de procura
 * (× afinidade do negócio com delivery). Esse extra vai de 30% a 170% conforme a avaliação vai de 0 a 100.
 */
export const DELIVERY_APPS = {
  demand: 0.35,
  ratingMin: 0.3,
  ratingMax: 1.7,
  /** Parte da venda feita pelo app que fica com ele. */
  fee: 0.25,
}

/** Modo Tecnologia: cancelamento das assinaturas e desenvolvimento do produto. */
export const TECH = {
  /** Cancelamento × qualidade: econômica cancela mais, premium menos. */
  qualityChurn: { economica: 1.3, padrao: 1, premium: 0.75 } as Record<Quality, number>,
  minChurn: 0.01,
  maxChurn: 0.6,
  /** Parte dos salários pagos no desenvolvimento que vira valor do produto (entra em equipamentos). */
  devCapitalized: 0.5,
}

/** Modo Crime: polícia, dinheiro sujo, propina e guerra de território. */
export const CRIME = {
  startHeat: 10,
  /** Atenção que cai sozinha por mês. */
  heatDecay: 5,
  /** Divulgação chama atenção: +1 a cada R$ 2.500 de marketing. */
  marketingHeatPer: 2500,
  /** Chance de batida = (atenção − 20) ÷ 100 × intensidade × eventos, no máximo 60%. */
  raidFrom: 20,
  maxRaidChance: 0.6,
  /** Batida: capacidade −30% no mês, apreensão do dinheiro sujo e do estoque, advogado e respeito −5. */
  raidCapacity: 0.7,
  raidSeize: 0.5,
  raidSeizeMin: 0.2,
  raidLawyer: 3000,
  raidRespect: -5,
  /** Depois da batida a polícia alivia. */
  raidHeatDrop: 25,
  /** Seguranças: cada R$ 2.000 no mês reduzem a apreensão em 5 p.p. (até 20%). */
  securityStep: 2000,
  securityStepSeize: 0.05,
  maxSecurity: 100_000,
  /** Propina: cada R$ 250 tiram 1 de atenção (até 30). Risco de denúncia: 5% + 1 p.p. a cada R$ 200 (até 40%). */
  bribePerHeat: 250,
  maxBribeHeat: 30,
  bribeRiskBase: 0.05,
  bribeRiskPer: 200,
  maxBribeRisk: 0.4,
  maxBribe: 50_000,
  reportHeat: 15,
  reportRespect: -3,
  /** Ataque aos rivais do território. */
  attackCost: 5000,
  attackHeat: 12,
  attackedHeat: 3,
  winBase: 0.5,
  winSecurityScale: 20_000,
  winRespectScale: 200,
  minWin: 0.2,
  maxWin: 0.8,
  /** Quem perde a defesa: procura −25% no mês. Quem vence: +12% por vitória (até +36%). */
  loserDemand: 0.25,
  winnerDemand: 0.12,
  maxWinnerDemand: 0.36,
  winRespect: 3,
  lossRespect: -4,
  defendRespect: 2,
  lostDefenseRespect: -3,
  /** Dinheiro sujo vale metade no valuation e não entra no caixa dos pontos. */
  dirtyValue: 0.5,
  fronts: {
    nenhuma: { label: 'Sem fachada (doleiro)', cost: 0, capacity: 8000, fee: 0.35 },
    lavajato: { label: 'Lava-jato', cost: 12_000, capacity: 15_000, fee: 0.15 },
    bistro: { label: 'Restaurante de fachada', cost: 25_000, capacity: 35_000, fee: 0.12 },
    cambio: { label: 'Casa de câmbio', cost: 45_000, capacity: 80_000, fee: 0.1 },
  } as Record<FrontId, { label: string; cost: number; capacity: number; fee: number }>,
  frontOrder: ['nenhuma', 'lavajato', 'bistro', 'cambio'] as FrontId[],
}

/** Modo Online: leilão de anúncios, clientes que voltam e taxa das plataformas. */
export const ONLINE = {
  /** Preço dos anúncios = √(gasto médio das empresas com anúncios ÷ referência) × eventos, de ×0,6 a ×2,5. */
  refAdSpend: 3000,
  minAdIndex: 0.6,
  maxAdIndex: 2.5,
  /** Clientes que voltam = atendidos do mês anterior × volta do negócio × (0,8 + avaliação ÷ 250) × qualidade. */
  qualityReturn: { economica: 0.85, padrao: 1, premium: 1.15 } as Record<Quality, number>,
  maxReturnRate: 0.85,
  /** Revenda sem estoque: entrega demorada tira avaliação todo mês (menos no premium). */
  slowDeliveryRating: -2,
}

/** Modo Matéria-prima: cotação do mercado, colheita, armazenagem e venda antecipada. */
export const COMMODITY = {
  /** A cotação anda metade do caminho até o alvo (referência × eventos) e oscila com a volatilidade do produto. */
  reversion: 0.5,
  minQuote: 0.4,
  maxQuote: 2.5,
  /** Erro da previsão do mês seguinte: até metade da volatilidade. */
  forecastError: 0.5,
  /** Fechamento: cada vez a mais que o normal vendido tira 15% da cotação (de −15% a +5%). */
  supplyImpact: 0.15,
  minSupplyFactor: 0.85,
  maxSupplyFactor: 1.05,
  /** Clima em cada propriedade: produção pronta ±10%. */
  harvestNoise: 0.1,
  /** Venda antecipada não entregue: multa de 30% do preço travado por unidade e reputação −5; entregue: +2. */
  forwardPenalty: 0.3,
  forwardReputation: 2,
  forwardFailReputation: -5,
  /** Sorte "comprador pagou prêmio": vendas do mês +10%. */
  premiumSale: 0.1,
  /** Em partidas de até 4 meses, toda produção fica pronta em 1 mês. */
  shortGameRounds: 4,
}

/** Modo Indústria: máquinas, matéria-prima, compra grande e desconto por volume no atacado. */
export const INDUSTRY = {
  maxMachines: 12,
  /** Valor que cada máquina perde por mês (no valuation). */
  machineDepreciation: 0.02,
  /** Máquina vendida usada recebe esta parte do preço de uma nova. */
  resale: 0.5,
  /** Compra grande de matéria-prima: a partir de 6 e de 3 vezes a procura base do negócio (maior faixa primeiro). */
  bulkTiers: [
    { from: 6, discount: 0.1 },
    { from: 3, discount: 0.05 },
  ],
  /** Desconto por volume: até 30%; cada 10% traz pedidos grandes de 20% dos pedidos normais. */
  maxVolumeDiscount: 0.3,
  bigBuyers: 2,
}

export const FIRST_DILEMMA_ROUND = 2
/** Reformas somadas aumentam a procura em no máximo 25%. */
export const MAX_BONUS_ATTRACTION = 1.25
/** Eventos que baixam os juros nunca deixam a taxa abaixo disto. */
export const MIN_INTEREST_RATE = 0.005

export const START_CASH = 50_000
export const START_REPUTATION = 50
export const MAX_BANK_DEBT = 30_000
export const BANK_RATE = 0.03
export const EMERGENCY_RATE = 0.08
export const TAX_RATE = 0.06
export const MAX_INVESTOR_STAKE = 0.49
export const DEPRECIATION = 0.05
export const MAX_STOCK = 100_000
export const MAX_MARKETING = 10_000_000
export const MKT_CARRYOVER = 0.5
export const SAME_TYPE_GROWTH = 0.5
/** A cidade cresce com o número de equipes: procura × max(1, √(equipes ÷ CITY_BASE_TEAMS)). */
export const CITY_BASE_TEAMS = 8
export const CROSS_TYPE_PENALTY = 0.92
export const FOOD_PAIR_PENALTY = 0.8
/** Com muitas equipes no mesmo local, a penalidade entre tipos diferentes para neste piso. */
export const CROSS_TYPE_FLOOR = 0.75
export const PRICE_RATIO_MIN = 0.3
export const PRICE_RATIO_MAX = 3
export const SCORE_WEIGHTS = { valuation: 0.5, cash: 0.25, reputation: 0.25 }

export const REPUTATION_RULES = {
  fullService: 4,
  unservedScale: 20,
  abusivePrice: -3,
  emergencyLoan: -3,
}

export interface QualityConfig {
  label: string
  attraction: number
  costMult: number
  /** Premium exige atendimento mais demorado; econômica é mais rápida. */
  capacityMult: number
  reputation: number
  priceLimit: number
}

export const QUALITY: Record<Quality, QualityConfig> = {
  economica: { label: 'Econômica', attraction: 0.85, costMult: 0.7, capacityMult: 1.1, reputation: -2, priceLimit: 1.1 },
  padrao: { label: 'Padrão', attraction: 1, costMult: 1, capacityMult: 1, reputation: 0, priceLimit: 1.4 },
  premium: { label: 'Premium', attraction: 1.2, costMult: 1.5, capacityMult: 0.8, reputation: 2, priceLimit: 1.9 },
}

export const QUALITY_IDS: Quality[] = ['economica', 'padrao', 'premium']

export type SpaceCost = { kind: 'rent'; mult: number } | { kind: 'fixed'; amount: number }

export interface BusinessConfig {
  id: BusinessId
  label: string
  unitLabel: string
  spaceLabel: string
  online: boolean
  refPrice: number
  baseDemand: number
  unitCost: number
  hasStock: boolean
  stockLoss: number
  salary: number
  capacityPerEmployee: number
  maxEmployees: number
  setupCost: number
  space: SpaceCost
  relocationFee: number
  revenueMultiple: number
  profitMultiple: number
  ramp: number[]
  volatility: number
  /** Alimentação: quanto os apps de entrega aumentam a procura deste negócio (1 = normal). */
  appAffinity?: number
  /** Alimentação: vende só pelos apps, sem salão. */
  deliveryOnly?: boolean
  /** Tecnologia: parte dos assinantes que cancela por mês (negócios de assinatura). */
  churn?: number
  /** Tecnologia: assinantes que o mercado comporta para uma empresa; perto disso quase não entram novos. */
  marketSize?: number
  /** Tecnologia: trabalho para o produto ficar pronto, em pessoas-mês (numa partida de 6 meses). */
  devEffort?: number
  /** Tecnologia: procura extra no primeiro mês de vendas. */
  launchBoost?: number
  /** Crime: atenção da polícia que o negócio atrai por mês (× movimento em relação à procura base). */
  heat?: number
  /** Grupo de clientes: negócios do mesmo grupo e local disputam os mesmos clientes (padrão: o próprio negócio). */
  market?: string
  /** Multiplica a sensibilidade a preço do local (clientes que comparam preços). */
  priceSensitivity?: number
  /** Online: procura que aparece sem anúncio (no lugar dos 0,3 dos negócios online). */
  organicReach?: number
  /** Online: parte dos atendidos do mês anterior que volta a comprar sem anúncio. */
  repeatRate?: number
  /** Online: parte das vendas que fica com a plataforma. */
  platformFee?: number
  /** Online: receita de anúncios por cliente atendido. */
  adRevenue?: number
  /** Online: entrega demorada tira avaliação todo mês (menos no premium). */
  slowDelivery?: boolean
  /** Matéria-prima: meses até a produção ficar pronta. */
  harvestLag?: number
  /** Matéria-prima: armazenagem por unidade em estoque, por mês. */
  storageCost?: number
  /** Indústria: matéria-prima por unidade produzida e parte dela que se perde no estoque por mês. */
  rawCost?: number
  rawLoss?: number
  /** Indústria: quanto cada máquina produz por mês, quanto custa nova e com quantas a fábrica costuma começar. */
  machineOutput?: number
  machinePrice?: number
  startMachines?: number
}

const STANDARD_RAMP = [0.85, 1, 1, 1, 1, 1]
const FLAT_RAMP = [1, 1, 1, 1, 1, 1]

export const BUSINESSES: Record<BusinessId, BusinessConfig> = {
  cafeteria: {
    id: 'cafeteria',
    label: 'Cafeteria',
    unitLabel: 'clientes',
    spaceLabel: 'Aluguel',
    online: false,
    refPrice: 18,
    baseDemand: 2000,
    unitCost: 6.3,
    hasStock: true,
    stockLoss: 0.8,
    salary: 3500,
    capacityPerEmployee: 600,
    maxEmployees: 30,
    setupCost: 15_000,
    space: { kind: 'rent', mult: 0.8 },
    relocationFee: 6000,
    revenueMultiple: 0.1,
    profitMultiple: 2.5,
    ramp: STANDARD_RAMP,
    volatility: 0.05,
  },
  food_truck: {
    id: 'food_truck',
    label: 'Food truck',
    unitLabel: 'clientes',
    spaceLabel: 'Ponto/licença',
    online: false,
    refPrice: 25,
    baseDemand: 1600,
    unitCost: 8.75,
    hasStock: true,
    stockLoss: 0.8,
    salary: 3200,
    capacityPerEmployee: 600,
    maxEmployees: 4,
    setupCost: 12_000,
    space: { kind: 'rent', mult: 0.3 },
    relocationFee: 1000,
    revenueMultiple: 0.05,
    profitMultiple: 2,
    ramp: STANDARD_RAMP,
    volatility: 0.15,
    appAffinity: 0.3,
  },
  loja: {
    id: 'loja',
    label: 'Loja de roupas',
    unitLabel: 'clientes',
    spaceLabel: 'Aluguel',
    online: false,
    refPrice: 150,
    baseDemand: 220,
    unitCost: 60,
    hasStock: true,
    stockLoss: 0.05,
    salary: 3500,
    capacityPerEmployee: 120,
    maxEmployees: 30,
    setupCost: 12_000,
    space: { kind: 'rent', mult: 1 },
    relocationFee: 6000,
    revenueMultiple: 0.1,
    profitMultiple: 2.5,
    ramp: STANDARD_RAMP,
    volatility: 0.08,
  },
  academia: {
    id: 'academia',
    label: 'Academia',
    unitLabel: 'alunos',
    spaceLabel: 'Aluguel',
    online: false,
    refPrice: 120,
    baseDemand: 260,
    unitCost: 15,
    hasStock: false,
    stockLoss: 0,
    salary: 4000,
    capacityPerEmployee: 80,
    maxEmployees: 30,
    setupCost: 30_000,
    space: { kind: 'rent', mult: 1.5 },
    relocationFee: 6000,
    revenueMultiple: 0.2,
    profitMultiple: 3,
    ramp: [0.55, 0.7, 0.85, 1, 1, 1],
    volatility: 0.03,
  },
  ecommerce: {
    id: 'ecommerce',
    label: 'E-commerce',
    unitLabel: 'pedidos',
    spaceLabel: 'Plataforma',
    online: true,
    refPrice: 90,
    baseDemand: 500,
    unitCost: 40,
    hasStock: true,
    stockLoss: 0,
    salary: 3800,
    capacityPerEmployee: 250,
    maxEmployees: 30,
    setupCost: 8000,
    space: { kind: 'fixed', amount: 3000 },
    relocationFee: 0,
    revenueMultiple: 0.15,
    profitMultiple: 2.5,
    ramp: STANDARD_RAMP,
    volatility: 0.12,
  },
  startup: {
    id: 'startup',
    label: 'Startup de app',
    unitLabel: 'assinantes',
    spaceLabel: 'Servidores',
    online: true,
    refPrice: 15,
    baseDemand: 2500,
    unitCost: 2,
    hasStock: false,
    stockLoss: 0,
    salary: 8000,
    capacityPerEmployee: 2000,
    maxEmployees: 30,
    setupCost: 20_000,
    space: { kind: 'fixed', amount: 2500 },
    relocationFee: 0,
    revenueMultiple: 0.5,
    profitMultiple: 0.5,
    ramp: [0.3, 0.5, 0.7, 0.9, 1.1, 1.3],
    volatility: 0.25,
  },
  lanchonete: {
    id: 'lanchonete',
    label: 'Lanchonete',
    unitLabel: 'clientes',
    spaceLabel: 'Aluguel',
    online: false,
    refPrice: 25,
    baseDemand: 1400,
    unitCost: 9,
    hasStock: true,
    stockLoss: 1,
    salary: 3200,
    capacityPerEmployee: 550,
    maxEmployees: 30,
    setupCost: 18_000,
    space: { kind: 'rent', mult: 0.8 },
    relocationFee: 6000,
    revenueMultiple: 0.1,
    profitMultiple: 2.5,
    ramp: STANDARD_RAMP,
    volatility: 0.06,
    appAffinity: 1.2,
  },
  pizzaria: {
    id: 'pizzaria',
    label: 'Pizzaria',
    unitLabel: 'pizzas',
    spaceLabel: 'Aluguel',
    online: false,
    refPrice: 50,
    baseDemand: 760,
    unitCost: 17,
    hasStock: true,
    stockLoss: 1,
    salary: 3300,
    capacityPerEmployee: 260,
    maxEmployees: 30,
    setupCost: 22_000,
    space: { kind: 'rent', mult: 0.9 },
    relocationFee: 6000,
    revenueMultiple: 0.1,
    profitMultiple: 2.5,
    ramp: [0.8, 0.95, 1, 1, 1, 1],
    volatility: 0.06,
    appAffinity: 1.6,
  },
  restaurante: {
    id: 'restaurante',
    label: 'Restaurante sofisticado',
    unitLabel: 'clientes',
    spaceLabel: 'Aluguel',
    online: false,
    refPrice: 150,
    baseDemand: 300,
    unitCost: 50,
    hasStock: true,
    stockLoss: 1,
    salary: 4200,
    capacityPerEmployee: 100,
    maxEmployees: 30,
    setupCost: 40_000,
    space: { kind: 'rent', mult: 1.3 },
    relocationFee: 8000,
    revenueMultiple: 0.15,
    profitMultiple: 3,
    ramp: [0.6, 0.75, 0.9, 1, 1, 1],
    volatility: 0.04,
    appAffinity: 0.4,
  },
  padaria: {
    id: 'padaria',
    label: 'Padaria',
    unitLabel: 'clientes',
    spaceLabel: 'Aluguel',
    online: false,
    refPrice: 10,
    baseDemand: 3800,
    unitCost: 3.4,
    hasStock: true,
    stockLoss: 1,
    salary: 2800,
    capacityPerEmployee: 1200,
    maxEmployees: 30,
    setupCost: 20_000,
    space: { kind: 'rent', mult: 0.7 },
    relocationFee: 6000,
    revenueMultiple: 0.1,
    profitMultiple: 2.8,
    ramp: [0.8, 0.9, 1, 1, 1, 1],
    volatility: 0.03,
    appAffinity: 0.5,
  },
  dark_kitchen: {
    id: 'dark_kitchen',
    label: 'Cozinha só de delivery',
    unitLabel: 'pedidos',
    spaceLabel: 'Cozinha alugada',
    online: true,
    refPrice: 36,
    baseDemand: 1300,
    unitCost: 11,
    hasStock: true,
    stockLoss: 1,
    salary: 3000,
    capacityPerEmployee: 500,
    maxEmployees: 30,
    setupCost: 10_000,
    space: { kind: 'fixed', amount: 2000 },
    relocationFee: 0,
    revenueMultiple: 0.12,
    profitMultiple: 2.2,
    ramp: [0.7, 0.9, 1, 1, 1, 1],
    volatility: 0.1,
    deliveryOnly: true,
  },
  app: {
    id: 'app',
    label: 'App de assinatura',
    unitLabel: 'assinantes',
    spaceLabel: 'Servidores',
    online: true,
    refPrice: 25,
    baseDemand: 900,
    unitCost: 1.5,
    hasStock: false,
    stockLoss: 0,
    salary: 9000,
    capacityPerEmployee: 2000,
    maxEmployees: 30,
    setupCost: 8000,
    space: { kind: 'fixed', amount: 2500 },
    relocationFee: 0,
    revenueMultiple: 0.5,
    profitMultiple: 1.2,
    ramp: FLAT_RAMP,
    volatility: 0.15,
    churn: 0.08,
    marketSize: 6000,
    devEffort: 3,
  },
  saas: {
    id: 'saas',
    label: 'Software para empresas',
    unitLabel: 'empresas',
    spaceLabel: 'Servidores',
    online: true,
    refPrice: 600,
    baseDemand: 40,
    unitCost: 60,
    hasStock: false,
    stockLoss: 0,
    salary: 11_000,
    capacityPerEmployee: 60,
    maxEmployees: 30,
    setupCost: 10_000,
    space: { kind: 'fixed', amount: 3000 },
    relocationFee: 0,
    revenueMultiple: 0.6,
    profitMultiple: 1.2,
    ramp: FLAT_RAMP,
    volatility: 0.12,
    churn: 0.04,
    marketSize: 350,
    devEffort: 4,
  },
  games: {
    id: 'games',
    label: 'Estúdio de games',
    unitLabel: 'cópias',
    spaceLabel: 'Servidores',
    online: true,
    refPrice: 45,
    baseDemand: 1200,
    unitCost: 13.5,
    hasStock: false,
    stockLoss: 0,
    salary: 8500,
    capacityPerEmployee: 8000,
    maxEmployees: 30,
    setupCost: 8000,
    space: { kind: 'fixed', amount: 1500 },
    relocationFee: 0,
    revenueMultiple: 0.3,
    profitMultiple: 1.5,
    ramp: FLAT_RAMP,
    volatility: 0.3,
    devEffort: 6,
    launchBoost: 0.5,
  },
  eletronicos: {
    id: 'eletronicos',
    label: 'Loja de eletrônicos',
    unitLabel: 'clientes',
    spaceLabel: 'Aluguel',
    online: false,
    refPrice: 1000,
    baseDemand: 70,
    unitCost: 620,
    hasStock: true,
    stockLoss: 0.02,
    salary: 3500,
    capacityPerEmployee: 30,
    maxEmployees: 30,
    setupCost: 25_000,
    space: { kind: 'rent', mult: 1.1 },
    relocationFee: 6000,
    revenueMultiple: 0.08,
    profitMultiple: 2.2,
    ramp: STANDARD_RAMP,
    volatility: 0.08,
  },
  assistencia: {
    id: 'assistencia',
    label: 'Assistência técnica',
    unitLabel: 'consertos',
    spaceLabel: 'Aluguel',
    online: false,
    refPrice: 150,
    baseDemand: 200,
    unitCost: 45,
    hasStock: false,
    stockLoss: 0,
    salary: 4000,
    capacityPerEmployee: 80,
    maxEmployees: 30,
    setupCost: 10_000,
    space: { kind: 'rent', mult: 0.5 },
    relocationFee: 4000,
    revenueMultiple: 0.1,
    profitMultiple: 3,
    ramp: [0.7, 0.85, 1, 1, 1, 1],
    volatility: 0.04,
  },
  trafico: {
    id: 'trafico',
    label: 'Ponto de tráfico',
    unitLabel: 'clientes',
    spaceLabel: 'Ponto',
    online: false,
    refPrice: 70,
    baseDemand: 500,
    unitCost: 18,
    hasStock: true,
    stockLoss: 0.1,
    salary: 2500,
    capacityPerEmployee: 300,
    maxEmployees: 30,
    setupCost: 8000,
    space: { kind: 'rent', mult: 0.4 },
    relocationFee: 3000,
    revenueMultiple: 0.05,
    profitMultiple: 1.5,
    ramp: STANDARD_RAMP,
    volatility: 0.15,
    heat: 9,
  },
  cassino: {
    id: 'cassino',
    label: 'Cassino clandestino',
    unitLabel: 'apostadores',
    spaceLabel: 'Aluguel do salão',
    online: false,
    refPrice: 180,
    baseDemand: 260,
    unitCost: 60,
    hasStock: false,
    stockLoss: 0,
    salary: 3500,
    capacityPerEmployee: 70,
    maxEmployees: 30,
    setupCost: 35_000,
    space: { kind: 'rent', mult: 1.3 },
    relocationFee: 8000,
    revenueMultiple: 0.1,
    profitMultiple: 2,
    ramp: [0.7, 0.85, 1, 1, 1, 1],
    volatility: 0.15,
    heat: 6,
  },
  bar_clandestino: {
    id: 'bar_clandestino',
    label: 'Bar clandestino',
    unitLabel: 'clientes',
    spaceLabel: 'Aluguel',
    online: false,
    refPrice: 30,
    baseDemand: 1100,
    unitCost: 11,
    hasStock: true,
    stockLoss: 0.6,
    salary: 2600,
    capacityPerEmployee: 450,
    maxEmployees: 30,
    setupCost: 14_000,
    space: { kind: 'rent', mult: 0.8 },
    relocationFee: 5000,
    revenueMultiple: 0.08,
    profitMultiple: 2.5,
    ramp: STANDARD_RAMP,
    volatility: 0.06,
    heat: 4,
  },
  contrabando: {
    id: 'contrabando',
    label: 'Contrabando',
    unitLabel: 'clientes',
    spaceLabel: 'Galpão',
    online: false,
    refPrice: 110,
    baseDemand: 330,
    unitCost: 48,
    hasStock: true,
    stockLoss: 0.05,
    salary: 3000,
    capacityPerEmployee: 110,
    maxEmployees: 30,
    setupCost: 18_000,
    space: { kind: 'rent', mult: 0.6 },
    relocationFee: 4000,
    revenueMultiple: 0.06,
    profitMultiple: 2,
    ramp: STANDARD_RAMP,
    volatility: 0.12,
    heat: 6,
  },
  agiotagem: {
    id: 'agiotagem',
    label: 'Agiotagem',
    unitLabel: 'empréstimos',
    spaceLabel: 'Escritório',
    online: false,
    refPrice: 250,
    baseDemand: 160,
    unitCost: 70,
    hasStock: false,
    stockLoss: 0,
    salary: 3800,
    capacityPerEmployee: 45,
    maxEmployees: 30,
    setupCost: 25_000,
    space: { kind: 'rent', mult: 0.4 },
    relocationFee: 4000,
    revenueMultiple: 0.1,
    profitMultiple: 2.2,
    ramp: [0.7, 0.85, 1, 1, 1, 1],
    volatility: 0.08,
    heat: 5,
  },
  desmanche: {
    id: 'desmanche',
    label: 'Desmanche de carros',
    unitLabel: 'carros',
    spaceLabel: 'Galpão',
    online: false,
    refPrice: 800,
    baseDemand: 55,
    unitCost: 300,
    hasStock: false,
    stockLoss: 0,
    salary: 3400,
    capacityPerEmployee: 12,
    maxEmployees: 30,
    setupCost: 22_000,
    space: { kind: 'rent', mult: 0.5 },
    relocationFee: 5000,
    revenueMultiple: 0.07,
    profitMultiple: 2.2,
    ramp: STANDARD_RAMP,
    volatility: 0.1,
    heat: 6,
  },
  loja_virtual: {
    id: 'loja_virtual',
    label: 'Loja virtual',
    unitLabel: 'pedidos',
    spaceLabel: 'Site e plataforma',
    online: true,
    refPrice: 120,
    baseDemand: 450,
    unitCost: 60,
    hasStock: true,
    stockLoss: 0.03,
    salary: 3500,
    capacityPerEmployee: 300,
    maxEmployees: 30,
    setupCost: 12_000,
    space: { kind: 'fixed', amount: 1200 },
    relocationFee: 0,
    revenueMultiple: 0.15,
    profitMultiple: 2.5,
    ramp: STANDARD_RAMP,
    volatility: 0.08,
    market: 'produtos',
    organicReach: 0.2,
    repeatRate: 0.25,
    platformFee: 0.05,
  },
  marketplace: {
    id: 'marketplace',
    label: 'Loja em marketplace',
    unitLabel: 'pedidos',
    spaceLabel: 'Plano do marketplace',
    online: true,
    refPrice: 115,
    baseDemand: 450,
    unitCost: 55,
    hasStock: true,
    stockLoss: 0.03,
    salary: 3200,
    capacityPerEmployee: 350,
    maxEmployees: 30,
    setupCost: 6000,
    space: { kind: 'fixed', amount: 400 },
    relocationFee: 0,
    revenueMultiple: 0.1,
    profitMultiple: 2.3,
    ramp: [0.9, 1, 1, 1, 1, 1],
    volatility: 0.06,
    market: 'produtos',
    priceSensitivity: 1.3,
    organicReach: 0.8,
    repeatRate: 0.1,
    platformFee: 0.14,
  },
  curso_online: {
    id: 'curso_online',
    label: 'Curso online',
    unitLabel: 'alunos',
    spaceLabel: 'Plataforma de cursos',
    online: true,
    refPrice: 180,
    baseDemand: 150,
    unitCost: 25,
    hasStock: false,
    stockLoss: 0,
    salary: 4500,
    capacityPerEmployee: 150,
    maxEmployees: 30,
    setupCost: 15_000,
    space: { kind: 'fixed', amount: 600 },
    relocationFee: 0,
    revenueMultiple: 0.25,
    profitMultiple: 2.5,
    ramp: [0.5, 0.75, 0.9, 1, 1, 1],
    volatility: 0.12,
    organicReach: 0.3,
    repeatRate: 0.1,
    platformFee: 0.1,
  },
  canal_videos: {
    id: 'canal_videos',
    label: 'Canal de vídeos',
    unitLabel: 'membros',
    spaceLabel: 'Equipamento e edição',
    online: true,
    refPrice: 15,
    baseDemand: 800,
    unitCost: 1,
    hasStock: false,
    stockLoss: 0,
    salary: 4000,
    capacityPerEmployee: 2000,
    maxEmployees: 30,
    setupCost: 8000,
    space: { kind: 'fixed', amount: 800 },
    relocationFee: 0,
    revenueMultiple: 0.3,
    profitMultiple: 1.8,
    ramp: [0.3, 0.5, 0.7, 0.85, 1, 1],
    volatility: 0.25,
    organicReach: 0.5,
    repeatRate: 0.6,
    platformFee: 0.3,
    adRevenue: 3,
  },
  dropshipping: {
    id: 'dropshipping',
    label: 'Revenda sem estoque',
    unitLabel: 'pedidos',
    spaceLabel: 'Loja e aplicativos',
    online: true,
    refPrice: 90,
    baseDemand: 550,
    unitCost: 45,
    hasStock: false,
    stockLoss: 0,
    salary: 3000,
    capacityPerEmployee: 500,
    maxEmployees: 30,
    setupCost: 3000,
    space: { kind: 'fixed', amount: 500 },
    relocationFee: 0,
    revenueMultiple: 0.06,
    profitMultiple: 2,
    ramp: STANDARD_RAMP,
    volatility: 0.12,
    market: 'produtos',
    organicReach: 0.2,
    repeatRate: 0.08,
    platformFee: 0.08,
    slowDelivery: true,
  },
  graos: {
    id: 'graos',
    label: 'Fazenda de grãos',
    unitLabel: 'toneladas',
    spaceLabel: 'Arrendamento da terra',
    online: false,
    refPrice: 1500,
    baseDemand: 35,
    unitCost: 640,
    hasStock: true,
    stockLoss: 0.01,
    salary: 3000,
    capacityPerEmployee: 12,
    maxEmployees: 20,
    setupCost: 20_000,
    space: { kind: 'rent', mult: 0.8 },
    relocationFee: 15_000,
    revenueMultiple: 0.1,
    profitMultiple: 2.5,
    ramp: FLAT_RAMP,
    volatility: 0.08,
    harvestLag: 2,
    storageCost: 10,
  },
  cafe: {
    id: 'cafe',
    label: 'Fazenda de café',
    unitLabel: 'sacas',
    spaceLabel: 'Arrendamento da terra',
    online: false,
    refPrice: 1200,
    baseDemand: 45,
    unitCost: 540,
    hasStock: true,
    stockLoss: 0.005,
    salary: 2800,
    capacityPerEmployee: 15,
    maxEmployees: 20,
    setupCost: 22_000,
    space: { kind: 'rent', mult: 0.7 },
    relocationFee: 15_000,
    revenueMultiple: 0.1,
    profitMultiple: 2.5,
    ramp: FLAT_RAMP,
    volatility: 0.12,
    harvestLag: 2,
    storageCost: 8,
  },
  gado: {
    id: 'gado',
    label: 'Criação de gado',
    unitLabel: 'bois',
    spaceLabel: 'Pasto arrendado',
    online: false,
    refPrice: 3000,
    baseDemand: 18,
    unitCost: 1300,
    hasStock: true,
    stockLoss: 0.01,
    salary: 3000,
    capacityPerEmployee: 6,
    maxEmployees: 20,
    setupCost: 25_000,
    space: { kind: 'rent', mult: 1 },
    relocationFee: 15_000,
    revenueMultiple: 0.1,
    profitMultiple: 2.5,
    ramp: FLAT_RAMP,
    volatility: 0.05,
    harvestLag: 2,
    storageCost: 40,
  },
  mineradora: {
    id: 'mineradora',
    label: 'Mineradora',
    unitLabel: 'toneladas',
    spaceLabel: 'Licença da área',
    online: false,
    refPrice: 500,
    baseDemand: 110,
    unitCost: 210,
    hasStock: true,
    stockLoss: 0,
    salary: 4500,
    capacityPerEmployee: 35,
    maxEmployees: 20,
    setupCost: 40_000,
    space: { kind: 'rent', mult: 0.5 },
    relocationFee: 20_000,
    revenueMultiple: 0.1,
    profitMultiple: 2.2,
    ramp: FLAT_RAMP,
    volatility: 0.12,
    harvestLag: 1,
    storageCost: 1,
  },
  madeireira: {
    id: 'madeireira',
    label: 'Madeireira',
    unitLabel: 'm³',
    spaceLabel: 'Área de manejo',
    online: false,
    refPrice: 800,
    baseDemand: 65,
    unitCost: 360,
    hasStock: true,
    stockLoss: 0.005,
    salary: 3000,
    capacityPerEmployee: 20,
    maxEmployees: 20,
    setupCost: 25_000,
    space: { kind: 'rent', mult: 0.6 },
    relocationFee: 15_000,
    revenueMultiple: 0.1,
    profitMultiple: 2.5,
    ramp: FLAT_RAMP,
    volatility: 0.05,
    harvestLag: 2,
    storageCost: 4,
  },
  pesca: {
    id: 'pesca',
    label: 'Pesca',
    unitLabel: 'quilos',
    spaceLabel: 'Porto e câmara fria',
    online: false,
    refPrice: 20,
    baseDemand: 2600,
    unitCost: 10,
    hasStock: true,
    stockLoss: 0.25,
    salary: 2800,
    capacityPerEmployee: 800,
    maxEmployees: 20,
    setupCost: 18_000,
    space: { kind: 'rent', mult: 0.4 },
    relocationFee: 10_000,
    revenueMultiple: 0.1,
    profitMultiple: 2.2,
    ramp: FLAT_RAMP,
    volatility: 0.1,
    harvestLag: 1,
    storageCost: 0.5,
  },
  fabrica_roupas: {
    id: 'fabrica_roupas',
    label: 'Fábrica de roupas',
    unitLabel: 'peças',
    spaceLabel: 'Galpão',
    online: false,
    refPrice: 45,
    baseDemand: 1500,
    unitCost: 2,
    hasStock: true,
    stockLoss: 0.02,
    salary: 2600,
    capacityPerEmployee: 400,
    maxEmployees: 30,
    setupCost: 18_000,
    space: { kind: 'rent', mult: 1 },
    relocationFee: 8000,
    revenueMultiple: 0.05,
    profitMultiple: 2.5,
    ramp: STANDARD_RAMP,
    volatility: 0.06,
    rawCost: 26,
    rawLoss: 0,
    machineOutput: 800,
    machinePrice: 8000,
    startMachines: 2,
  },
  fabrica_moveis: {
    id: 'fabrica_moveis',
    label: 'Fábrica de móveis',
    unitLabel: 'móveis',
    spaceLabel: 'Galpão',
    online: false,
    refPrice: 700,
    baseDemand: 90,
    unitCost: 25,
    hasStock: true,
    stockLoss: 0.01,
    salary: 3200,
    capacityPerEmployee: 25,
    maxEmployees: 30,
    setupCost: 18_000,
    space: { kind: 'rent', mult: 1.2 },
    relocationFee: 10_000,
    revenueMultiple: 0.05,
    profitMultiple: 2.5,
    ramp: STANDARD_RAMP,
    volatility: 0.05,
    rawCost: 340,
    rawLoss: 0,
    machineOutput: 50,
    machinePrice: 12_000,
    startMachines: 2,
  },
  fabrica_bebidas: {
    id: 'fabrica_bebidas',
    label: 'Fábrica de bebidas',
    unitLabel: 'caixas',
    spaceLabel: 'Galpão',
    online: false,
    refPrice: 30,
    baseDemand: 2500,
    unitCost: 2,
    hasStock: true,
    stockLoss: 0.03,
    salary: 2800,
    capacityPerEmployee: 1200,
    maxEmployees: 30,
    setupCost: 18_000,
    space: { kind: 'rent', mult: 1 },
    relocationFee: 10_000,
    revenueMultiple: 0.05,
    profitMultiple: 2.5,
    ramp: STANDARD_RAMP,
    volatility: 0.08,
    rawCost: 18.5,
    rawLoss: 0.02,
    machineOutput: 3000,
    machinePrice: 20_000,
    startMachines: 1,
  },
  fabrica_alimentos: {
    id: 'fabrica_alimentos',
    label: 'Fábrica de alimentos',
    unitLabel: 'fardos',
    spaceLabel: 'Galpão',
    online: false,
    refPrice: 40,
    baseDemand: 1800,
    unitCost: 2,
    hasStock: true,
    stockLoss: 0.05,
    salary: 2600,
    capacityPerEmployee: 700,
    maxEmployees: 30,
    setupCost: 18_000,
    space: { kind: 'rent', mult: 1 },
    relocationFee: 8000,
    revenueMultiple: 0.05,
    profitMultiple: 2.5,
    ramp: STANDARD_RAMP,
    volatility: 0.05,
    rawCost: 25,
    rawLoss: 0.05,
    machineOutput: 1500,
    machinePrice: 12_000,
    startMachines: 2,
  },
}

export interface LocationConfig {
  id: LocationId
  label: string
  online: boolean
  movement: number
  rent: number
  priceSensitivity: number
  qualitySensitivity: number
  loyalty: number
  volatility: number
  /** Crime: atenção da polícia que o local soma por mês. */
  heat?: number
  /** Matéria-prima: frete até o comprador, em parte do valor vendido. */
  freightRate?: number
  /** Indústria: soma na alíquota de impostos (incentivo fiscal) e preço da matéria-prima (1 = normal). */
  taxAdd?: number
  inputCost?: number
  /** Negócios diferentes no mesmo local não disputam clientes (zona industrial). */
  noCrossPenalty?: boolean
}

export const LOCATIONS: Record<LocationId, LocationConfig> = {
  shopping: {
    id: 'shopping',
    label: 'Shopping',
    online: false,
    movement: 1.2,
    rent: 8000,
    priceSensitivity: 0.8,
    qualitySensitivity: 1.3,
    loyalty: 1,
    volatility: 0.05,
  },
  centro: {
    id: 'centro',
    label: 'Centro',
    online: false,
    movement: 1.4,
    rent: 5000,
    priceSensitivity: 1.4,
    qualitySensitivity: 0.8,
    loyalty: 0.7,
    volatility: 0.05,
  },
  bairro: {
    id: 'bairro',
    label: 'Bairro residencial',
    online: false,
    movement: 0.6,
    rent: 2000,
    priceSensitivity: 1,
    qualitySensitivity: 1,
    loyalty: 1.6,
    volatility: 0.03,
  },
  universidade: {
    id: 'universidade',
    label: 'Perto da universidade',
    online: false,
    movement: 1,
    rent: 3500,
    priceSensitivity: 1.8,
    qualitySensitivity: 0.7,
    loyalty: 1,
    volatility: 0.05,
  },
  turistica: {
    id: 'turistica',
    label: 'Zona turística',
    online: false,
    movement: 1.2,
    rent: 6500,
    priceSensitivity: 0.6,
    qualitySensitivity: 1.2,
    loyalty: 0.4,
    volatility: 0.15,
  },
  online: {
    id: 'online',
    label: 'Online',
    online: true,
    movement: 1,
    rent: 0,
    priceSensitivity: 1.6,
    qualitySensitivity: 1,
    loyalty: 1,
    volatility: 0.05,
  },
  apps: {
    id: 'apps',
    label: 'Só delivery (apps)',
    online: true,
    movement: 1,
    rent: 0,
    priceSensitivity: 1.5,
    qualitySensitivity: 1.1,
    loyalty: 1.2,
    volatility: 0.06,
  },
  porto: {
    id: 'porto',
    label: 'Zona portuária',
    online: false,
    movement: 1,
    rent: 3000,
    priceSensitivity: 1.1,
    qualitySensitivity: 0.8,
    loyalty: 0.8,
    volatility: 0.08,
    heat: 1,
  },
  centro_velho: {
    id: 'centro_velho',
    label: 'Centro velho',
    online: false,
    movement: 1.3,
    rent: 3500,
    priceSensitivity: 1.4,
    qualitySensitivity: 0.7,
    loyalty: 0.8,
    volatility: 0.05,
    heat: 2,
  },
  vida_noturna: {
    id: 'vida_noturna',
    label: 'Rua da vida noturna',
    online: false,
    movement: 1.2,
    rent: 5000,
    priceSensitivity: 0.9,
    qualitySensitivity: 1.1,
    loyalty: 0.6,
    volatility: 0.1,
    heat: 2,
  },
  zona_nobre: {
    id: 'zona_nobre',
    label: 'Bairro nobre',
    online: false,
    movement: 0.8,
    rent: 8000,
    priceSensitivity: 0.6,
    qualitySensitivity: 1.4,
    loyalty: 1.2,
    volatility: 0.05,
    heat: 3,
  },
  industrial: {
    id: 'industrial',
    label: 'Zona industrial',
    online: false,
    movement: 0.7,
    rent: 1500,
    priceSensitivity: 1.2,
    qualitySensitivity: 0.8,
    loyalty: 1,
    volatility: 0.04,
    heat: 0,
  },
  fronteira: {
    id: 'fronteira',
    label: 'Estrada da fronteira',
    online: false,
    movement: 0.8,
    rent: 1200,
    priceSensitivity: 1.3,
    qualitySensitivity: 0.7,
    loyalty: 0.7,
    volatility: 0.12,
    heat: 1,
  },
  centro_oeste: {
    id: 'centro_oeste',
    label: 'Centro-Oeste',
    online: false,
    movement: 1,
    rent: 3000,
    priceSensitivity: 1,
    qualitySensitivity: 1,
    loyalty: 1,
    volatility: 0.05,
    freightRate: 0.07,
  },
  sul: {
    id: 'sul',
    label: 'Sul',
    online: false,
    movement: 1,
    rent: 3500,
    priceSensitivity: 1,
    qualitySensitivity: 1,
    loyalty: 1,
    volatility: 0.05,
    freightRate: 0.05,
  },
  sudeste: {
    id: 'sudeste',
    label: 'Sudeste',
    online: false,
    movement: 1,
    rent: 4500,
    priceSensitivity: 1,
    qualitySensitivity: 1,
    loyalty: 1,
    volatility: 0.05,
    freightRate: 0.03,
  },
  norte: {
    id: 'norte',
    label: 'Norte',
    online: false,
    movement: 1,
    rent: 2000,
    priceSensitivity: 1,
    qualitySensitivity: 1,
    loyalty: 1,
    volatility: 0.05,
    freightRate: 0.08,
  },
  litoral: {
    id: 'litoral',
    label: 'Litoral',
    online: false,
    movement: 1,
    rent: 3500,
    priceSensitivity: 1,
    qualitySensitivity: 1,
    loyalty: 1,
    volatility: 0.05,
    freightRate: 0.02,
  },
  polo_industrial: {
    id: 'polo_industrial',
    label: 'Polo industrial',
    online: false,
    movement: 1,
    rent: 3000,
    priceSensitivity: 1.2,
    qualitySensitivity: 0.9,
    loyalty: 1.2,
    volatility: 0.04,
    noCrossPenalty: true,
  },
  perto_capital: {
    id: 'perto_capital',
    label: 'Perto da capital',
    online: false,
    movement: 1.25,
    rent: 6000,
    priceSensitivity: 1.1,
    qualitySensitivity: 1.1,
    loyalty: 1,
    volatility: 0.05,
    noCrossPenalty: true,
  },
  interior_incentivo: {
    id: 'interior_incentivo',
    label: 'Interior com incentivo fiscal',
    online: false,
    movement: 0.85,
    rent: 1500,
    priceSensitivity: 1.2,
    qualitySensitivity: 0.9,
    loyalty: 1.2,
    volatility: 0.04,
    taxAdd: -0.03,
    noCrossPenalty: true,
  },
  perto_porto: {
    id: 'perto_porto',
    label: 'Perto do porto',
    online: false,
    movement: 0.95,
    rent: 2500,
    priceSensitivity: 1.2,
    qualitySensitivity: 1,
    loyalty: 1,
    volatility: 0.05,
    inputCost: 0.92,
    noCrossPenalty: true,
  },
}

export const LOCATION_IDS: LocationId[] = [
  'shopping',
  'centro',
  'bairro',
  'universidade',
  'turistica',
  'online',
  'apps',
  'porto',
  'centro_velho',
  'vida_noturna',
  'zona_nobre',
  'industrial',
  'fronteira',
  'centro_oeste',
  'sul',
  'sudeste',
  'norte',
  'litoral',
  'polo_industrial',
  'perto_capital',
  'interior_incentivo',
  'perto_porto',
]

export const AFFINITY: Record<BusinessId, Partial<Record<LocationId, number>>> = {
  cafeteria: { shopping: 1.1, centro: 1.2, bairro: 0.9, universidade: 1.3, turistica: 1.1 },
  food_truck: { shopping: 0.6, centro: 1.2, bairro: 0.8, universidade: 1.3, turistica: 1.2 },
  loja: { shopping: 1.4, centro: 1.1, bairro: 0.6, universidade: 0.7, turistica: 1 },
  academia: { shopping: 0.9, centro: 1, bairro: 1.4, universidade: 1.2, turistica: 0.5 },
  ecommerce: { online: 1 },
  startup: { online: 1 },
  lanchonete: { shopping: 1.2, centro: 1.2, bairro: 0.9, universidade: 1.4, turistica: 1 },
  pizzaria: { shopping: 0.9, centro: 1, bairro: 1.4, universidade: 1.2, turistica: 1 },
  restaurante: { shopping: 1.2, centro: 1, bairro: 0.7, universidade: 0.5, turistica: 1.4 },
  padaria: { shopping: 0.6, centro: 1.1, bairro: 1.5, universidade: 0.9, turistica: 0.8 },
  dark_kitchen: { apps: 1 },
  app: { online: 1 },
  saas: { online: 1 },
  games: { online: 1 },
  eletronicos: { shopping: 1.4, centro: 1.2, bairro: 0.6, universidade: 0.9 },
  assistencia: { shopping: 0.8, centro: 1.2, bairro: 1.3, universidade: 1.1 },
  trafico: { porto: 1, centro_velho: 1.3, vida_noturna: 1.4, zona_nobre: 1.1, industrial: 0.7, fronteira: 0.8 },
  cassino: { porto: 0.7, centro_velho: 0.9, vida_noturna: 1.3, zona_nobre: 1.5 },
  bar_clandestino: { porto: 1, centro_velho: 1.2, vida_noturna: 1.5, zona_nobre: 0.9, industrial: 0.8 },
  contrabando: { porto: 1.5, centro_velho: 1.1, industrial: 1, fronteira: 1.4 },
  agiotagem: { porto: 0.9, centro_velho: 1.4, vida_noturna: 0.9, industrial: 1.1, fronteira: 0.8 },
  desmanche: { porto: 1.1, centro_velho: 0.8, industrial: 1.5, fronteira: 1.2 },
  loja_virtual: { online: 1 },
  marketplace: { online: 1 },
  curso_online: { online: 1 },
  canal_videos: { online: 1 },
  dropshipping: { online: 1 },
  graos: { centro_oeste: 1.3, sul: 1.1, sudeste: 0.8 },
  cafe: { centro_oeste: 0.8, sul: 0.9, sudeste: 1.3, norte: 0.7 },
  gado: { centro_oeste: 1.2, sul: 0.9, sudeste: 0.9, norte: 1.2 },
  mineradora: { centro_oeste: 0.8, sudeste: 1.2, norte: 1.3 },
  madeireira: { centro_oeste: 0.9, sul: 1.1, norte: 1.3 },
  pesca: { sul: 0.9, norte: 1, litoral: 1.3 },
  fabrica_roupas: { polo_industrial: 1.1, perto_capital: 1.05, interior_incentivo: 0.9, perto_porto: 1 },
  fabrica_moveis: { polo_industrial: 1, perto_capital: 1, interior_incentivo: 1.2, perto_porto: 0.8 },
  fabrica_bebidas: { polo_industrial: 1, perto_capital: 1.1, interior_incentivo: 0.9, perto_porto: 1 },
  fabrica_alimentos: { polo_industrial: 1.1, perto_capital: 1.05, interior_incentivo: 1, perto_porto: 0.9 },
}
