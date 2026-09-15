export type BusinessId =
  // Clássico
  | 'cafeteria'
  | 'food_truck'
  | 'loja'
  | 'academia'
  | 'ecommerce'
  | 'startup'
  // Alimentação
  | 'lanchonete'
  | 'pizzaria'
  | 'restaurante'
  | 'padaria'
  | 'dark_kitchen'
  // Tecnologia
  | 'app'
  | 'saas'
  | 'games'
  | 'eletronicos'
  | 'assistencia'
  // Crime
  | 'trafico'
  | 'cassino'
  | 'bar_clandestino'
  | 'contrabando'
  | 'agiotagem'
  | 'desmanche'
  // Online
  | 'loja_virtual'
  | 'marketplace'
  | 'curso_online'
  | 'canal_videos'
  | 'dropshipping'

export type LocationId =
  | 'shopping'
  | 'centro'
  | 'bairro'
  | 'universidade'
  | 'turistica'
  | 'online'
  | 'apps'
  // Crime
  | 'porto'
  | 'centro_velho'
  | 'vida_noturna'
  | 'zona_nobre'
  | 'industrial'
  | 'fronteira'

export type Quality = 'economica' | 'padrao' | 'premium'

export type Intensity = 'leve' | 'normal' | 'forte'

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
  | 'juros_altos'
  | 'juros_baixos'
  | 'aluguel'
  | 'impostos'
  | 'festival'
  | 'obras'
  | 'delivery'
  | 'algoritmo'
  | 'apagao'
  | 'consciente'
  | 'dolar'
  | 'turismo'
  // Alimentação
  | 'chuva_delivery'
  | 'preco_alimentos'
  | 'vigilancia'
  | 'taxa_apps'
  | 'frete_gratis'
  | 'jogo_selecao'
  | 'dia_namorados'
  | 'dieta'
  | 'cafe_manha'
  | 'critico'
  | 'gas'
  // Tecnologia
  | 'hype_ia'
  | 'vazamento'
  | 'nuvem_cara'
  | 'falta_chips'
  | 'lancamento_celular'
  | 'feira_games'
  | 'lei_dados'
  | 'devs_disputados'
  | 'black_friday_tech'
  | 'dolar_tech'
  | 'loja_apps'
  | 'queda_internet'
  // Crime
  | 'operacao_policial'
  | 'delegado_novo'
  | 'eleicao'
  | 'guerra_faccoes'
  | 'apreensao_porto'
  | 'carnaval'
  | 'receita_federal'
  | 'fronteira_fechada'
  | 'milicia'
  | 'informante'
  | 'moda_carros'
  | 'calote'
  // Online
  | 'anuncios_caros'
  | 'black_friday_online'
  | 'taxa_plataformas'
  | 'frete_gratis_marketplace'
  | 'greve_correios'
  | 'taxa_importados'
  | 'videos_curtos'
  | 'anunciantes_cortam'
  | 'ia_ensina'
  | 'ano_novo_estudos'
  | 'golpes_internet'
  | 'dolar_online'
  | 'algoritmo_online'

export type EventChoice = EventId | 'none'

export type DilemmaId = 'pedido' | 'influenciador' | 'aumento' | 'sustentavel' | 'fundo' | 'promocao' | 'reforma'

export type DilemmaChoice = DilemmaId | 'none'

export type LuckId =
  | 'viral'
  | 'cliente_vip'
  | 'elogio'
  | 'desconto'
  | 'doente'
  | 'quebra'
  | 'furto'
  | 'avaliacao'
  | 'demissao'
  | 'multa'

/** Modo de jogo: muda os negócios, os locais, os eventos e algumas regras. */
export type ModeId = 'classico' | 'alimentacao' | 'tecnologia' | 'crime' | 'online'

/** Crime: empresa de fachada que lava o dinheiro sujo. */
export type FrontId = 'nenhuma' | 'lavajato' | 'bistro' | 'cambio'

/** Bots: nível de dificuldade. */
export type BotLevel = 'facil' | 'medio' | 'dificil'

export interface BotConfig {
  level: BotLevel
}

export interface TimerSettings {
  enabled: boolean
  /** Tempo do mês 1 (as equipes escolhem o negócio), em segundos. */
  firstSeconds: number
  /** Tempo dos outros meses, em segundos. */
  otherSeconds: number
}

export interface GameSettings {
  /** auto: evento e dilema sorteados ao abrir o mês. manual: o organizador escolhe. */
  eventMode: 'auto' | 'manual'
  /** Imprevistos (sorte e azar) por equipe. */
  luck: boolean
  dilemmas: boolean
  intensity: Intensity
  /** Duração da partida em meses. Só muda antes do mês 1. */
  rounds: number
  timer: TimerSettings
  /** Ritmo pela duração: partidas rápidas mais fáceis, reta final das longas mais difícil. */
  pace: boolean
  /** Modo de jogo. Só muda antes do mês 1. */
  mode: ModeId
}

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
  insurance: boolean
  /** Alimentação: vender também pelos apps de entrega (a cozinha só de delivery sempre vende). */
  apps: boolean
  /** Crime: dinheiro sujo a lavar no mês. */
  launder: number
  /** Crime: propina para a polícia. */
  bribe: number
  /** Crime: gasto com seguranças no mês. */
  security: number
  /** Crime: atacar os rivais do mesmo território. */
  attack: boolean
  /** Crime: empresa de fachada (só dá para trocar por uma maior). */
  front: FrontId
  /** Resposta ao dilema do mês (ignorada se o mês não tiver dilema). */
  dilemma: 'accept' | 'decline'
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
  /** Multiplicador permanente de procura (reformas). */
  bonusAttraction: number
  lastDecision: Decision
  revenueHistory: number[]
  profitHistory: number[]
  valuation: number
  /** Tecnologia: assinantes ativos (app e software para empresas). */
  subscribers?: number
  /** Tecnologia: trabalho acumulado no produto, em pessoas-mês. */
  devProgress?: number
  /** Tecnologia: primeiro mês de vendas do produto. */
  launchRound?: number
  /** Crime: dinheiro sujo (fora do caixa). */
  dirtyCash?: number
  /** Crime: atenção da polícia, de 0 a 100. */
  heat?: number
  /** Crime: empresa de fachada. */
  front?: FrontId
  /** Online: clientes atendidos no mês anterior (parte deles volta a comprar). */
  customers?: number
}

export interface LuckOutcome {
  id: LuckId
  label: string
  good: boolean
  detail: string
}

export interface DilemmaOutcome {
  id: DilemmaId
  label: string
  accepted: boolean
  detail: string
}

/** Resultado do modo Alimentação. */
export interface FoodResult {
  /** Vendeu pelos apps de entrega. */
  apps: boolean
  /** Atendidos que vieram pelos apps. */
  appOrders: number
  /** Taxa paga aos apps. */
  appFee: number
  /** Unidades de comida que estragaram no fim do mês. */
  wasted: number
  /** Quanto custou a comida que estragou. */
  wasteCost: number
}

/** Resultado do modo Tecnologia. */
export interface TechResult {
  /** Trabalho necessário e acumulado no produto (pessoas-mês); 0 em negócios sem desenvolvimento. */
  devEffort: number
  devProgress: number
  /** O produto ainda não estava pronto neste mês (sem vendas). */
  developing: boolean
  /** O produto ficou pronto neste mês e vende a partir do próximo. */
  launchedNow: boolean
  /** Assinaturas: no início do mês, cancelaram, novas e no fim do mês. */
  subscribersStart: number
  cancelled: number
  newSubscribers: number
  subscribers: number
  /** Parte dos assinantes que cancelou por conta própria. */
  churnRate: number
}

/** Resultado do modo Crime. */
export interface CrimeResult {
  /** Dinheiro sujo no começo e no fim do mês. */
  dirtyStart: number
  dirty: number
  /** Parte do prejuízo coberta com o caixa limpo. */
  coveredByClean: number
  /** Lavagem: quanto saiu do dinheiro sujo e quanto ficou na lavagem. */
  laundered: number
  launderFee: number
  front: FrontId
  frontCost: number
  /** Atenção da polícia no começo e no fim do mês e a chance de batida do mês. */
  heatStart: number
  heat: number
  raidChance: number
  raid: boolean
  confiscated: number
  seizedStock: number
  raidFine: number
  bribe: number
  bribeReported: boolean
  security: number
  /** Ataque feito pela equipe (null se não atacou). */
  attack: { cost: number; wins: number; losses: number; noRivals: boolean } | null
  /** Ataques recebidos: vencidos e perdidos. */
  defended: number
  lostDefense: number
}

/** Resultado do modo Online. */
export interface OnlineResult {
  /** Atendidos que voltaram sem anúncio e atendidos novos. */
  returning: number
  newCustomers: number
  /** Gasto com anúncios ÷ clientes novos (0 sem anúncio ou sem cliente novo). */
  costPerCustomer: number
  /** Preço dos anúncios no mês (1 = normal) e gasto médio das empresas com anúncios. */
  adIndex: number
  adSpend: number
  /** Taxa paga à plataforma e receita de anúncios (canal de vídeos). */
  platformFee: number
  adRevenue: number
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
  /** Pedido grande entregue e clientes corporativos. */
  extraRevenue: number
  taxes: number
  rent: number
  salaries: number
  goods: number
  marketing: number
  interest: number
  relocationFee: number
  insuranceCost: number
  /** Custo líquido de imprevistos e dilema (já descontado o que o seguro pagou). */
  eventCosts: number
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
  activeEvents: EventId[]
  luck: LuckOutcome[]
  dilemma: DilemmaOutcome | null
  food?: FoodResult
  tech?: TechResult
  crime?: CrimeResult
  online?: OnlineResult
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
  dilemma: DilemmaChoice
  activeEvents: EventId[]
  before: Record<string, TeamState>
  results: Record<string, MonthResult>
  ranking: RankingRow[]
}

export interface GameState {
  version: 1
  settings: GameSettings
  /** Evento que começou em cada mês. */
  events: Record<string, EventChoice>
  dilemmas: Record<string, DilemmaChoice>
  teams: Record<string, TeamState>
  history: RoundRecord[]
  /** Empresas controladas pelo computador: id da equipe → nível. */
  bots?: Record<string, BotConfig>
}
