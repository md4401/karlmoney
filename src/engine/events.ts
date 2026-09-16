import { INTENSITY, LOCATIONS } from './config'
import { MODES } from './modes'
import type { BusinessId, EventChoice, EventId, Intensity, LocationId, ModeId, Quality } from './types'

export interface GameEvent {
  id: EventId
  label: string
  effects: string
  /** Meses de duração, contando o mês em que começa. */
  duration: number
  demandAll?: number
  demandBusiness?: Partial<Record<BusinessId, number>>
  demandLocation?: Partial<Record<LocationId, number>>
  elasticityMult?: number
  costMult?: number
  costBusiness?: Partial<Record<BusinessId, number>>
  salaryMult?: number
  valuationMult?: Partial<Record<BusinessId, number>>
  marketingMult?: number
  /** Aluguel dos pontos físicos. */
  rentMult?: number
  /** Soma na taxa de juros do banco e do emergencial (0,02 = +2 p.p.). */
  bankRateAdd?: number
  /** Soma na alíquota de impostos. */
  taxAdd?: number
  reputation?: { businesses?: BusinessId[]; byQuality: Partial<Record<Quality, number>> }
  /** Alimentação: procura que vem dos apps de entrega. */
  appDemandMult?: number
  /** Alimentação: soma na taxa dos apps (0,1 = +10 p.p.). */
  appFeeAdd?: number
  /** Salários de alguns negócios. */
  salaryBusiness?: Partial<Record<BusinessId, number>>
  /** Negócios online: custo dos servidores. */
  serverMult?: number
  /** Tecnologia: cancelamento das assinaturas. */
  churnMult?: number
  /** Crime: soma na atenção da polícia no mês. */
  heatAdd?: number
  /** Crime: chance de batida. */
  raidMult?: number
  /** Crime: risco de a propina ser denunciada e quanto ela tira de atenção. */
  bribeRiskMult?: number
  bribeEffectMult?: number
  /** Crime: soma na taxa da lavagem (0,1 = +10 p.p.). */
  launderFeeAdd?: number
  /** Crime: efeito dos ataques na procura. */
  warMult?: number
  /** Online: preço dos anúncios. */
  adPriceMult?: number
  /** Online: soma na taxa da plataforma (0,04 = +4 p.p.). */
  platformFeeAdd?: number
  /** Online: receita de anúncios do canal de vídeos. */
  adRevenueMult?: number
  /** Matéria-prima: produção que fica pronta no mês. */
  yieldBusiness?: Partial<Record<BusinessId, number>>
  /** Matéria-prima: alvo da cotação de alguns produtos ou de todos. */
  quoteBusiness?: Partial<Record<BusinessId, number>>
  quoteAll?: number
  /** Matéria-prima: frete. */
  freightMult?: number
  /** Indústria: energia das fábricas, preço das máquinas novas e produção. */
  energyMult?: number
  machinePriceMult?: number
  productionMult?: number
  /** Transporte: alvo do preço do combustível. */
  fuelMult?: number
  /** Transporte: desgaste da frota, preço dos veículos (novos e usados), manutenção e consertos. */
  wearMult?: number
  vehiclePriceMult?: number
  maintenanceMult?: number
  /** App de corrida: ganho que os motoristas esperam. */
  driverIncomeMult?: number
  /** Construção: soma nos juros do financiamento (0,004 = +0,4 p.p. ao mês) e na valorização dos imóveis por mês. */
  financingRateAdd?: number
  appreciationAdd?: number
}

export const EVENTS: Record<EventId, GameEvent> = {
  chuva: {
    id: 'chuva',
    label: 'Semana de chuvas',
    duration: 1,
    effects: 'Procura: food truck −40% · zona turística −20% · online +15%',
    demandBusiness: { food_truck: 0.6 },
    demandLocation: { turistica: 0.8, online: 1.15 },
  },
  feriado: {
    id: 'feriado',
    label: 'Feriado prolongado',
    duration: 1,
    effects: 'Procura: zona turística +40% · shopping +20% · centro −20% · universidade −30%',
    demandLocation: { turistica: 1.4, shopping: 1.2, centro: 0.8, universidade: 0.7 },
  },
  crise: {
    id: 'crise',
    label: 'Crise econômica',
    duration: 3,
    effects: 'Procura de todos −10% · clientes 30% mais sensíveis a preço',
    demandAll: 0.9,
    elasticityMult: 1.3,
  },
  inflacao: {
    id: 'inflacao',
    label: 'Inflação dos fornecedores',
    duration: 2,
    effects: 'Mercadoria e custo variável +20%',
    costMult: 1.2,
  },
  fitness: {
    id: 'fitness',
    label: 'Febre fitness nas redes',
    duration: 2,
    effects: 'Procura: academia +35%',
    demandBusiness: { academia: 1.35 },
  },
  black_friday: {
    id: 'black_friday',
    label: 'Black Friday',
    duration: 1,
    effects: 'Procura: e-commerce +50% · loja de roupas +20% · clientes 20% mais sensíveis a preço',
    demandBusiness: { ecommerce: 1.5, loja: 1.2 },
    elasticityMult: 1.2,
  },
  salario: {
    id: 'salario',
    label: 'Aumento do salário mínimo',
    duration: 3,
    effects: 'Salários +12%',
    salaryMult: 1.12,
  },
  aulas: {
    id: 'aulas',
    label: 'Volta às aulas',
    duration: 1,
    effects: 'Procura: perto da universidade +25%',
    demandLocation: { universidade: 1.25 },
  },
  hype_tech: {
    id: 'hype_tech',
    label: 'Hype de tecnologia',
    duration: 2,
    effects: 'Startup: procura +20% · valuation +30%',
    demandBusiness: { startup: 1.2 },
    valuationMult: { startup: 1.3 },
  },
  fiscalizacao: {
    id: 'fiscalizacao',
    label: 'Fiscalização sanitária',
    duration: 1,
    effects: 'Cafeteria e food truck: reputação −6 com qualidade econômica · +2 com premium',
    reputation: { businesses: ['cafeteria', 'food_truck'], byQuality: { economica: -6, premium: 2 } },
  },
  juros_altos: {
    id: 'juros_altos',
    label: 'Banco Central sobe os juros',
    duration: 3,
    effects: 'Juros dos empréstimos +2 p.p. (3% → 5% ao mês) · procura de todos −5%',
    bankRateAdd: 0.02,
    demandAll: 0.95,
  },
  juros_baixos: {
    id: 'juros_baixos',
    label: 'Banco Central corta os juros',
    duration: 2,
    effects: 'Juros dos empréstimos −1 p.p. (3% → 2% ao mês) · procura de todos +5%',
    bankRateAdd: -0.01,
    demandAll: 1.05,
  },
  aluguel: {
    id: 'aluguel',
    label: 'Reajuste dos aluguéis',
    duration: 3,
    effects: 'Aluguel dos pontos físicos +20%',
    rentMult: 1.2,
  },
  impostos: {
    id: 'impostos',
    label: 'Aumento de impostos',
    duration: 2,
    effects: 'Impostos sobre a receita sobem de 6% para 8%',
    taxAdd: 0.02,
  },
  festival: {
    id: 'festival',
    label: 'Festival de música na cidade',
    duration: 1,
    effects: 'Procura: zona turística +50% · centro +20% · food truck +30%',
    demandLocation: { turistica: 1.5, centro: 1.2 },
    demandBusiness: { food_truck: 1.3 },
  },
  obras: {
    id: 'obras',
    label: 'Obras no centro',
    duration: 2,
    effects: 'Procura no centro −25%',
    demandLocation: { centro: 0.75 },
  },
  delivery: {
    id: 'delivery',
    label: 'Moda das compras por aplicativo',
    duration: 2,
    effects: 'Procura: online +20% · shopping −10%',
    demandLocation: { online: 1.2, shopping: 0.9 },
  },
  algoritmo: {
    id: 'algoritmo',
    label: 'Mudança no algoritmo das redes',
    duration: 2,
    effects: 'O marketing rende 40% menos',
    marketingMult: 0.6,
  },
  apagao: {
    id: 'apagao',
    label: 'Apagão na cidade',
    duration: 1,
    effects: 'Procura de todos −12% · startup −15% a mais',
    demandAll: 0.88,
    demandBusiness: { startup: 0.85 },
  },
  consciente: {
    id: 'consciente',
    label: 'Onda de consumo consciente',
    duration: 2,
    effects: 'Reputação por mês: premium +2 · econômica −2 (além do normal)',
    reputation: { byQuality: { premium: 2, economica: -2 } },
  },
  dolar: {
    id: 'dolar',
    label: 'Dólar dispara',
    duration: 2,
    effects: 'Loja de roupas e e-commerce: mercadoria +25%',
    costBusiness: { loja: 1.25, ecommerce: 1.25 },
  },
  turismo: {
    id: 'turismo',
    label: 'Alta temporada de turistas',
    duration: 2,
    effects: 'Procura: zona turística +35% · shopping +10%',
    demandLocation: { turistica: 1.35, shopping: 1.1 },
  },
  // Alimentação
  chuva_delivery: {
    id: 'chuva_delivery',
    label: 'Semana de chuvas',
    duration: 1,
    effects: 'Procura: food truck −40% · zona turística −20% · pedidos pelos apps +30%',
    demandBusiness: { food_truck: 0.6 },
    demandLocation: { turistica: 0.8 },
    appDemandMult: 1.3,
  },
  preco_alimentos: {
    id: 'preco_alimentos',
    label: 'Alta no preço dos alimentos',
    duration: 2,
    effects: 'Custo da comida +20%',
    costMult: 1.2,
  },
  vigilancia: {
    id: 'vigilancia',
    label: 'Vigilância sanitária na cidade',
    duration: 1,
    effects: 'Avaliação: −6 com qualidade econômica · +2 com premium',
    reputation: { byQuality: { economica: -6, premium: 2 } },
  },
  taxa_apps: {
    id: 'taxa_apps',
    label: 'Apps de entrega sobem a taxa',
    duration: 2,
    effects: 'Taxa dos apps: de 25% para 35% das vendas feitas por eles',
    appFeeAdd: 0.1,
  },
  frete_gratis: {
    id: 'frete_gratis',
    label: 'Frete grátis nos apps',
    duration: 1,
    effects: 'Pedidos pelos apps +50%',
    appDemandMult: 1.5,
  },
  jogo_selecao: {
    id: 'jogo_selecao',
    label: 'Jogo da seleção',
    duration: 1,
    effects:
      'Procura: pizzaria +40% · lanchonete +30% · food truck +20% · restaurante sofisticado −20% · pedidos pelos apps +20%',
    demandBusiness: { pizzaria: 1.4, lanchonete: 1.3, food_truck: 1.2, restaurante: 0.8 },
    appDemandMult: 1.2,
  },
  dia_namorados: {
    id: 'dia_namorados',
    label: 'Dia dos Namorados',
    duration: 1,
    effects: 'Procura: restaurante sofisticado +50% · pizzaria +20%',
    demandBusiness: { restaurante: 1.5, pizzaria: 1.2 },
  },
  dieta: {
    id: 'dieta',
    label: 'Moda da alimentação saudável',
    duration: 2,
    effects: 'Procura: lanchonete −20% · pizzaria −15% · restaurante sofisticado +10%',
    demandBusiness: { lanchonete: 0.8, pizzaria: 0.85, restaurante: 1.1 },
  },
  cafe_manha: {
    id: 'cafe_manha',
    label: 'Onda do café da manhã',
    duration: 2,
    effects: 'Procura: padaria +30%',
    demandBusiness: { padaria: 1.3 },
  },
  critico: {
    id: 'critico',
    label: 'Crítico gastronômico na cidade',
    duration: 1,
    effects: 'Avaliação: +4 com qualidade premium · −3 com econômica',
    reputation: { byQuality: { premium: 4, economica: -3 } },
  },
  gas: {
    id: 'gas',
    label: 'Gás de cozinha mais caro',
    duration: 2,
    effects: 'Custo da comida +12%',
    costMult: 1.12,
  },
  // Tecnologia
  hype_ia: {
    id: 'hype_ia',
    label: 'Febre de inteligência artificial',
    duration: 2,
    effects:
      'Procura: software para empresas +30% · app +25% · games +10% · valuation de app e software +20%',
    demandBusiness: { saas: 1.3, app: 1.25, games: 1.1 },
    valuationMult: { saas: 1.2, app: 1.2 },
  },
  vazamento: {
    id: 'vazamento',
    label: 'Vazamento de dados em grandes empresas',
    duration: 1,
    effects: 'Cancelamentos +40% · app e software: reputação −5 com qualidade econômica, +2 com premium',
    churnMult: 1.4,
    reputation: { businesses: ['app', 'saas'], byQuality: { economica: -5, premium: 2 } },
  },
  nuvem_cara: {
    id: 'nuvem_cara',
    label: 'Nuvem mais cara',
    duration: 2,
    effects: 'Servidores +40% · custo por assinante, empresa e cópia +20%',
    serverMult: 1.4,
    costBusiness: { app: 1.2, saas: 1.2, games: 1.2 },
  },
  falta_chips: {
    id: 'falta_chips',
    label: 'Falta de chips no mundo',
    duration: 3,
    effects: 'Loja de eletrônicos: mercadoria +30% e procura −10% · assistência técnica: procura +20%',
    costBusiness: { eletronicos: 1.3 },
    demandBusiness: { eletronicos: 0.9, assistencia: 1.2 },
  },
  lancamento_celular: {
    id: 'lancamento_celular',
    label: 'Lançamento de celular novo',
    duration: 1,
    effects: 'Procura: loja de eletrônicos +50% · assistência técnica −10%',
    demandBusiness: { eletronicos: 1.5, assistencia: 0.9 },
  },
  feira_games: {
    id: 'feira_games',
    label: 'Feira de games na cidade',
    duration: 1,
    effects: 'Procura: estúdio de games +60% · loja de eletrônicos +10%',
    demandBusiness: { games: 1.6, eletronicos: 1.1 },
  },
  lei_dados: {
    id: 'lei_dados',
    label: 'Nova lei de proteção de dados',
    duration: 2,
    effects: 'Procura: software para empresas +30% · app: custo por assinante +10%',
    demandBusiness: { saas: 1.3 },
    costBusiness: { app: 1.1 },
  },
  devs_disputados: {
    id: 'devs_disputados',
    label: 'Guerra por programadores',
    duration: 3,
    effects: 'Salários de app, software e games +20%',
    salaryBusiness: { app: 1.2, saas: 1.2, games: 1.2 },
  },
  black_friday_tech: {
    id: 'black_friday_tech',
    label: 'Black Friday',
    duration: 1,
    effects: 'Procura: loja de eletrônicos +60% · estúdio de games +30% · clientes 20% mais sensíveis a preço',
    demandBusiness: { eletronicos: 1.6, games: 1.3 },
    elasticityMult: 1.2,
  },
  dolar_tech: {
    id: 'dolar_tech',
    label: 'Dólar dispara',
    duration: 2,
    effects: 'Loja de eletrônicos: mercadoria +25% · servidores +20%',
    costBusiness: { eletronicos: 1.25 },
    serverMult: 1.2,
  },
  loja_apps: {
    id: 'loja_apps',
    label: 'Lojas de apps sobem a taxa',
    duration: 2,
    effects: 'Estúdio de games: custo por cópia +30% · app: custo por assinante +20%',
    costBusiness: { games: 1.3, app: 1.2 },
  },
  queda_internet: {
    id: 'queda_internet',
    label: 'Internet fora do ar na cidade',
    duration: 1,
    effects: 'Procura: games −20% · app −15% · software −10% · assistência técnica +20% · cancelamentos +20%',
    demandBusiness: { games: 0.8, app: 0.85, saas: 0.9, assistencia: 1.2 },
    churnMult: 1.2,
  },
  // Crime
  operacao_policial: {
    id: 'operacao_policial',
    label: 'Operação policial na cidade',
    duration: 2,
    effects: 'Chance de batida ×2',
    raidMult: 2,
  },
  delegado_novo: {
    id: 'delegado_novo',
    label: 'Delegado novo e linha-dura',
    duration: 3,
    effects: 'Propina: risco de denúncia ×2 e metade do efeito',
    bribeRiskMult: 2,
    bribeEffectMult: 0.5,
  },
  eleicao: {
    id: 'eleicao',
    label: 'Ano de eleição',
    duration: 2,
    effects: 'Polícia ocupada: atenção −5 por mês para todos',
    heatAdd: -5,
  },
  guerra_faccoes: {
    id: 'guerra_faccoes',
    label: 'Guerra entre facções',
    duration: 2,
    effects: 'Procura de todos −10% · ataques mudam 50% mais a procura',
    demandAll: 0.9,
    warMult: 1.5,
  },
  apreensao_porto: {
    id: 'apreensao_porto',
    label: 'Apreensão no porto',
    duration: 1,
    effects: 'Contrabando: mercadoria +40% · procura na zona portuária −20%',
    costBusiness: { contrabando: 1.4 },
    demandLocation: { porto: 0.8 },
  },
  carnaval: {
    id: 'carnaval',
    label: 'Carnaval',
    duration: 1,
    effects: 'Procura: bar clandestino +40% · cassino +30% · ponto de tráfico +30% · rua da vida noturna +20%',
    demandBusiness: { bar_clandestino: 1.4, cassino: 1.3, trafico: 1.3 },
    demandLocation: { vida_noturna: 1.2 },
  },
  receita_federal: {
    id: 'receita_federal',
    label: 'Receita Federal de olho',
    duration: 2,
    effects: 'Taxa da lavagem +10 p.p.',
    launderFeeAdd: 0.1,
  },
  fronteira_fechada: {
    id: 'fronteira_fechada',
    label: 'Fronteira fechada',
    duration: 2,
    effects: 'Procura na estrada da fronteira −40% · contrabando: mercadoria +25%',
    demandLocation: { fronteira: 0.6 },
    costBusiness: { contrabando: 1.25 },
  },
  milicia: {
    id: 'milicia',
    label: 'Milícia cobra pedágio',
    duration: 2,
    effects: 'Aluguel dos pontos +30%',
    rentMult: 1.3,
  },
  informante: {
    id: 'informante',
    label: 'Informante solto na cidade',
    duration: 1,
    effects: 'Atenção da polícia +8 para todos',
    heatAdd: 8,
  },
  moda_carros: {
    id: 'moda_carros',
    label: 'Peças de carro em falta',
    duration: 2,
    effects: 'Procura: desmanche de carros +30%',
    demandBusiness: { desmanche: 1.3 },
  },
  calote: {
    id: 'calote',
    label: 'Onda de calotes',
    duration: 1,
    effects: 'Agiotagem: custo por empréstimo (calotes) +40%',
    costBusiness: { agiotagem: 1.4 },
  },
  // Online
  anuncios_caros: {
    id: 'anuncios_caros',
    label: 'Eleições disputam os anúncios',
    duration: 1,
    effects: 'Anúncios 40% mais caros',
    adPriceMult: 1.4,
  },
  black_friday_online: {
    id: 'black_friday_online',
    label: 'Black Friday',
    duration: 1,
    effects:
      'Procura: loja virtual, loja em marketplace e revenda +40% · clientes 20% mais sensíveis a preço · anúncios 30% mais caros',
    demandBusiness: { loja_virtual: 1.4, marketplace: 1.4, dropshipping: 1.4 },
    elasticityMult: 1.2,
    adPriceMult: 1.3,
  },
  taxa_plataformas: {
    id: 'taxa_plataformas',
    label: 'Plataformas sobem as taxas',
    duration: 2,
    effects: 'Taxa da plataforma +4 pontos (ex.: 14% vira 18%)',
    platformFeeAdd: 0.04,
  },
  frete_gratis_marketplace: {
    id: 'frete_gratis_marketplace',
    label: 'Frete grátis nos marketplaces',
    duration: 1,
    effects: 'Procura: loja em marketplace +35% · loja virtual −10%',
    demandBusiness: { marketplace: 1.35, loja_virtual: 0.9 },
  },
  greve_correios: {
    id: 'greve_correios',
    label: 'Greve dos Correios',
    duration: 1,
    effects: 'Procura: loja virtual, loja em marketplace e revenda −20% · revenda sem estoque: avaliação −4',
    demandBusiness: { loja_virtual: 0.8, marketplace: 0.8, dropshipping: 0.8 },
    reputation: { businesses: ['dropshipping'], byQuality: { economica: -4, padrao: -4, premium: -4 } },
  },
  taxa_importados: {
    id: 'taxa_importados',
    label: 'Taxa sobre compras internacionais',
    duration: 3,
    effects: 'Revenda sem estoque: custo por pedido +25% e procura −10%',
    costBusiness: { dropshipping: 1.25 },
    demandBusiness: { dropshipping: 0.9 },
  },
  videos_curtos: {
    id: 'videos_curtos',
    label: 'Febre dos vídeos curtos',
    duration: 2,
    effects: 'Canal de vídeos: procura +30% e valuation +20%',
    demandBusiness: { canal_videos: 1.3 },
    valuationMult: { canal_videos: 1.2 },
  },
  anunciantes_cortam: {
    id: 'anunciantes_cortam',
    label: 'Anunciantes cortam verbas',
    duration: 2,
    effects: 'Canal de vídeos: receita de anúncios −40% · anúncios 15% mais baratos para todos',
    adRevenueMult: 0.6,
    adPriceMult: 0.85,
  },
  ia_ensina: {
    id: 'ia_ensina',
    label: 'Inteligência artificial ensina de graça',
    duration: 2,
    effects: 'Curso online: procura −20% · avaliação +2 no premium',
    demandBusiness: { curso_online: 0.8 },
    reputation: { businesses: ['curso_online'], byQuality: { premium: 2 } },
  },
  ano_novo_estudos: {
    id: 'ano_novo_estudos',
    label: 'Promessa de ano novo: estudar mais',
    duration: 1,
    effects: 'Curso online: procura +40%',
    demandBusiness: { curso_online: 1.4 },
  },
  golpes_internet: {
    id: 'golpes_internet',
    label: 'Onda de golpes na internet',
    duration: 1,
    effects: 'Procura de todos −10% · avaliação: econômica −4, premium +2',
    demandAll: 0.9,
    reputation: { byQuality: { economica: -4, premium: 2 } },
  },
  dolar_online: {
    id: 'dolar_online',
    label: 'Dólar dispara',
    duration: 2,
    effects: 'Custo do produto: revenda sem estoque +25% · loja virtual e loja em marketplace +15%',
    costBusiness: { dropshipping: 1.25, loja_virtual: 1.15, marketplace: 1.15 },
  },
  algoritmo_online: {
    id: 'algoritmo_online',
    label: 'Mudança no algoritmo das redes',
    duration: 2,
    effects: 'Anúncios rendem 30% menos · canal de vídeos: procura −15%',
    marketingMult: 0.7,
    demandBusiness: { canal_videos: 0.85 },
  },
  // Matéria-prima
  seca: {
    id: 'seca',
    label: 'Seca',
    duration: 2,
    effects: 'Produção pronta: grãos −30% · café −20% · gado −10% · cotação: grãos +15%, café +10%',
    yieldBusiness: { graos: 0.7, cafe: 0.8, gado: 0.9 },
    quoteBusiness: { graos: 1.15, cafe: 1.1 },
  },
  geada: {
    id: 'geada',
    label: 'Geada nos cafezais',
    duration: 1,
    effects: 'Café pronto −40% · cotação do café +30%',
    yieldBusiness: { cafe: 0.6 },
    quoteBusiness: { cafe: 1.3 },
  },
  chuvas_fortes: {
    id: 'chuvas_fortes',
    label: 'Chuvas fortes',
    duration: 1,
    effects: 'Produção pronta: mineradora e madeireira −25% · estradas ruins: frete +50%',
    yieldBusiness: { mineradora: 0.75, madeireira: 0.75 },
    freightMult: 1.5,
  },
  clima_perfeito: {
    id: 'clima_perfeito',
    label: 'Clima perfeito para a safra',
    duration: 2,
    effects: 'Produção pronta: grãos e café +20% · cotação dos grãos −10%',
    yieldBusiness: { graos: 1.2, cafe: 1.2 },
    quoteBusiness: { graos: 0.9 },
  },
  el_nino: {
    id: 'el_nino',
    label: 'El Niño',
    duration: 3,
    effects: 'Produção pronta: pesca −30% · grãos −10% · cotação do pescado +15%',
    yieldBusiness: { pesca: 0.7, graos: 0.9 },
    quoteBusiness: { pesca: 1.15 },
  },
  china_compra: {
    id: 'china_compra',
    label: 'China compra mais',
    duration: 2,
    effects: 'Cotação: grãos +20% · minério +15% · boi +10%',
    quoteBusiness: { graos: 1.2, mineradora: 1.15, gado: 1.1 },
  },
  safra_recorde: {
    id: 'safra_recorde',
    label: 'Safra recorde no mundo',
    duration: 2,
    effects: 'Cotação: grãos −20% · café −10%',
    quoteBusiness: { graos: 0.8, cafe: 0.9 },
  },
  china_freia: {
    id: 'china_freia',
    label: 'Construção desacelera na China',
    duration: 2,
    effects: 'Cotação: minério −25% · madeira −10%',
    quoteBusiness: { mineradora: 0.75, madeireira: 0.9 },
  },
  dolar_exportacao: {
    id: 'dolar_exportacao',
    label: 'Dólar dispara',
    duration: 2,
    effects: 'Cotação de todos os produtos +12% · insumos +15%',
    quoteAll: 1.12,
    costMult: 1.15,
  },
  defeso: {
    id: 'defeso',
    label: 'Defeso da pesca',
    duration: 1,
    effects: 'Pesca pronta −70% (época de reprodução dos peixes) · cotação do pescado +20%',
    yieldBusiness: { pesca: 0.3 },
    quoteBusiness: { pesca: 1.2 },
  },
  aftosa: {
    id: 'aftosa',
    label: 'Surto de febre aftosa',
    duration: 2,
    effects: 'Cotação do boi −25% (exportação suspensa)',
    quoteBusiness: { gado: 0.75 },
  },
  greve_caminhoneiros: {
    id: 'greve_caminhoneiros',
    label: 'Greve dos caminhoneiros',
    duration: 1,
    effects: 'Frete +100% · cotação de todos os produtos −5%',
    freightMult: 2,
    quoteAll: 0.95,
  },
  praga: {
    id: 'praga',
    label: 'Praga na lavoura',
    duration: 1,
    effects: 'Produção pronta: grãos −25% · café −15%',
    yieldBusiness: { graos: 0.75, cafe: 0.85 },
  },
  boom_construcao: {
    id: 'boom_construcao',
    label: 'Boom da construção civil',
    duration: 2,
    effects: 'Cotação: madeira +20% · minério +10%',
    quoteBusiness: { madeireira: 1.2, mineradora: 1.1 },
  },
  fiscalizacao_ambiental: {
    id: 'fiscalizacao_ambiental',
    label: 'Fiscalização ambiental',
    duration: 1,
    effects: 'Madeireira e mineradora: reputação −5',
    reputation: { businesses: ['madeireira', 'mineradora'], byQuality: { economica: -5, padrao: -5, premium: -5 } },
  },
  // Indústria
  algodao_caro: {
    id: 'algodao_caro',
    label: 'Algodão mais caro',
    duration: 2,
    effects: 'Matéria-prima da fábrica de roupas +25%',
    costBusiness: { fabrica_roupas: 1.25 },
  },
  madeira_cara: {
    id: 'madeira_cara',
    label: 'Madeira mais cara',
    duration: 2,
    effects: 'Matéria-prima da fábrica de móveis +20%',
    costBusiness: { fabrica_moveis: 1.2 },
  },
  embalagens_caras: {
    id: 'embalagens_caras',
    label: 'Açúcar e latas mais caros',
    duration: 2,
    effects: 'Matéria-prima da fábrica de bebidas +20%',
    costBusiness: { fabrica_bebidas: 1.2 },
  },
  trigo_caro: {
    id: 'trigo_caro',
    label: 'Trigo mais caro',
    duration: 2,
    effects: 'Matéria-prima da fábrica de alimentos +20%',
    costBusiness: { fabrica_alimentos: 1.2 },
  },
  energia_cara: {
    id: 'energia_cara',
    label: 'Conta de luz mais cara',
    duration: 3,
    effects: 'Energia das fábricas +50%',
    energyMult: 1.5,
  },
  varejo_aquecido: {
    id: 'varejo_aquecido',
    label: 'Lojas vendendo muito',
    duration: 2,
    effects: 'Pedidos dos lojistas +15%',
    demandAll: 1.15,
  },
  importados_baratos: {
    id: 'importados_baratos',
    label: 'Importados baratos',
    duration: 2,
    effects: 'Pedidos: roupas e móveis −15% · lojistas 20% mais sensíveis a preço',
    demandBusiness: { fabrica_roupas: 0.85, fabrica_moveis: 0.85 },
    elasticityMult: 1.2,
  },
  verao_forte: {
    id: 'verao_forte',
    label: 'Verão forte',
    duration: 1,
    effects: 'Pedidos: bebidas +40% · alimentos +10%',
    demandBusiness: { fabrica_bebidas: 1.4, fabrica_alimentos: 1.1 },
  },
  inverno_rigoroso: {
    id: 'inverno_rigoroso',
    label: 'Inverno rigoroso',
    duration: 1,
    effects: 'Pedidos: roupas +30% · bebidas −20%',
    demandBusiness: { fabrica_roupas: 1.3, fabrica_bebidas: 0.8 },
  },
  black_friday_industria: {
    id: 'black_friday_industria',
    label: 'Black Friday',
    duration: 1,
    effects: 'Pedidos: roupas +30% · móveis +20% · lojistas 20% mais sensíveis a preço',
    demandBusiness: { fabrica_roupas: 1.3, fabrica_moveis: 1.2 },
    elasticityMult: 1.2,
  },
  greve_transportes: {
    id: 'greve_transportes',
    label: 'Greve dos caminhoneiros',
    duration: 1,
    effects: 'Pedidos de todos −15% (entregas atrasadas)',
    demandAll: 0.85,
  },
  maquinas_baratas: {
    id: 'maquinas_baratas',
    label: 'Feira de máquinas com desconto',
    duration: 1,
    effects: 'Máquinas novas −25%',
    machinePriceMult: 0.75,
  },
  credito_industria: {
    id: 'credito_industria',
    label: 'Crédito barato para a indústria',
    duration: 2,
    effects: 'Juros dos empréstimos −1 p.p. · máquinas novas −10%',
    bankRateAdd: -0.01,
    machinePriceMult: 0.9,
  },
  fiscalizacao_trabalho: {
    id: 'fiscalizacao_trabalho',
    label: 'Fiscalização do trabalho',
    duration: 1,
    effects: 'Reputação: econômica −5 · premium +2',
    reputation: { byQuality: { economica: -5, premium: 2 } },
  },
  apagao_industria: {
    id: 'apagao_industria',
    label: 'Apagão na região',
    duration: 1,
    effects: 'Produção das fábricas −20%',
    productionMult: 0.8,
  },
  reforma_casa: {
    id: 'reforma_casa',
    label: 'Onda de reformas em casa',
    duration: 2,
    effects: 'Pedidos de móveis +30%',
    demandBusiness: { fabrica_moveis: 1.3 },
  },
  // Varejo
  atacarejo_abriu: {
    id: 'atacarejo_abriu',
    label: 'Atacarejo abriu na cidade',
    duration: 3,
    effects: 'Procura: supermercado −20%',
    demandBusiness: { supermercado: 0.8 },
  },
  surto_gripe: {
    id: 'surto_gripe',
    label: 'Surto de gripe',
    duration: 2,
    effects: 'Procura: farmácia +35%',
    demandBusiness: { farmacia: 1.35 },
  },
  onda_calor_varejo: {
    id: 'onda_calor_varejo',
    label: 'Onda de calor',
    duration: 1,
    effects: 'Procura: supermercado +10% · loja de roupas +15%',
    demandBusiness: { supermercado: 1.1, loja_roupas: 1.15 },
  },
  chuvas_varejo: {
    id: 'chuvas_varejo',
    label: 'Chuvas fortes',
    duration: 2,
    effects: 'Procura: material de construção −25% · rua comercial −10%',
    demandBusiness: { material_construcao: 0.75 },
    demandLocation: { rua_comercial: 0.9 },
  },
  credito_reforma: {
    id: 'credito_reforma',
    label: 'Crédito barato para reformas',
    duration: 3,
    effects: 'Procura: material de construção +30%',
    demandBusiness: { material_construcao: 1.3 },
  },
  frete_caro_varejo: {
    id: 'frete_caro_varejo',
    label: 'Frete mais caro',
    duration: 2,
    effects: 'Mercadoria de todos +8%',
    costMult: 1.08,
  },
  material_escolar_gratis: {
    id: 'material_escolar_gratis',
    label: 'Governo distribui material escolar',
    duration: 2,
    effects: 'Procura: papelaria −30%',
    demandBusiness: { papelaria: 0.7 },
  },
  moda_viral: {
    id: 'moda_viral',
    label: 'Moda viral nas redes',
    duration: 1,
    effects: 'Procura: loja de roupas +30%',
    demandBusiness: { loja_roupas: 1.3 },
  },
  genericos_baratos: {
    id: 'genericos_baratos',
    label: 'Genéricos mais baratos',
    duration: 3,
    effects: 'Mercadoria da farmácia −10%',
    costBusiness: { farmacia: 0.9 },
  },
  dinheiro_extra: {
    id: 'dinheiro_extra',
    label: 'Dinheiro extra na praça',
    duration: 1,
    effects: 'Procura de todos +12%',
    demandAll: 1.12,
  },
  desemprego_sobe: {
    id: 'desemprego_sobe',
    label: 'Desemprego sobe',
    duration: 3,
    effects: 'Procura de todos −8% · clientes 20% mais sensíveis a preço',
    demandAll: 0.92,
    elasticityMult: 1.2,
  },
  assaltos_rua: {
    id: 'assaltos_rua',
    label: 'Onda de assaltos na rua comercial',
    duration: 2,
    effects: 'Procura na rua comercial −20%',
    demandLocation: { rua_comercial: 0.8 },
  },
  shopping_reforma: {
    id: 'shopping_reforma',
    label: 'Shopping center em reforma',
    duration: 2,
    effects: 'Procura no shopping center −25%',
    demandLocation: { shopping_center: 0.75 },
  },
  app_compras: {
    id: 'app_compras',
    label: 'App de compras chegou à cidade',
    duration: 3,
    effects: 'Procura: supermercado, farmácia e papelaria −10%',
    demandBusiness: { supermercado: 0.9, farmacia: 0.9, papelaria: 0.9 },
  },
  procon: {
    id: 'procon',
    label: 'Fiscalização do Procon',
    duration: 1,
    effects: 'Reputação: econômica −5 · premium +2',
    reputation: { byQuality: { economica: -5, premium: 2 } },
  },
  importados_internet: {
    id: 'importados_internet',
    label: 'Importados baratos na internet',
    duration: 2,
    effects: 'Procura: loja de roupas −15% · papelaria −10%',
    demandBusiness: { loja_roupas: 0.85, papelaria: 0.9 },
  },
  // Serviços
  ano_novo_academia: {
    id: 'ano_novo_academia',
    label: 'Promessas de ano novo',
    duration: 2,
    effects: 'Procura: academia +30%',
    demandBusiness: { estudio_fitness: 1.3 },
  },
  temporada_casamentos: {
    id: 'temporada_casamentos',
    label: 'Temporada de casamentos e formaturas',
    duration: 2,
    effects: 'Procura: salão de beleza +25%',
    demandBusiness: { salao: 1.25 },
  },
  intercambio_em_alta: {
    id: 'intercambio_em_alta',
    label: 'Intercâmbio em alta',
    duration: 3,
    effects: 'Procura: escola de idiomas +25%',
    demandBusiness: { escola_idiomas: 1.25 },
  },
  carros_velhos: {
    id: 'carros_velhos',
    label: 'Carro novo ficou caro',
    duration: 3,
    effects: 'Procura: oficina mecânica +20%',
    demandBusiness: { oficina: 1.2 },
  },
  app_de_servicos: {
    id: 'app_de_servicos',
    label: 'App de serviços chegou à cidade',
    duration: 3,
    effects: 'Procura: salão e limpeza −12%',
    demandBusiness: { salao: 0.88, limpeza: 0.88 },
  },
  falta_mao_de_obra: {
    id: 'falta_mao_de_obra',
    label: 'Falta de mão de obra',
    duration: 3,
    effects: 'Salários +10%',
    salaryMult: 1.1,
  },
  plano_de_saude: {
    id: 'plano_de_saude',
    label: 'Planos de saúde ampliam a rede',
    duration: 2,
    effects: 'Procura: clínica −15%',
    demandBusiness: { clinica: 0.85 },
  },
  empresas_terceirizam: {
    id: 'empresas_terceirizam',
    label: 'Empresas terceirizam a limpeza',
    duration: 3,
    effects: 'Procura: limpeza +25%',
    demandBusiness: { limpeza: 1.25 },
  },
  gripe_forte: {
    id: 'gripe_forte',
    label: 'Gripe forte na cidade',
    duration: 2,
    effects: 'Procura: clínica +30% · academia −10%',
    demandBusiness: { clinica: 1.3, estudio_fitness: 0.9 },
  },
  fiscalizacao_servicos: {
    id: 'fiscalizacao_servicos',
    label: 'Fiscalização da vigilância sanitária',
    duration: 1,
    effects: 'Reputação: econômica −5 · premium +2',
    reputation: { byQuality: { economica: -5, premium: 2 } },
  },
  pecas_importadas: {
    id: 'pecas_importadas',
    label: 'Dólar alto encarece peças e materiais',
    duration: 2,
    effects: 'Custo por atendimento +15%',
    costMult: 1.15,
  },
  // Turismo e lazer
  dolar_alto_turismo: {
    id: 'dolar_alto_turismo',
    label: 'Dólar alto: brasileiros viajam no Brasil',
    duration: 2,
    effects: 'Procura: hotel +15% · pousada +20% · agência de viagens −15%',
    demandBusiness: { hotel: 1.15, pousada: 1.2, agencia_viagens: 0.85 },
  },
  feriadao_emendado: {
    id: 'feriadao_emendado',
    label: 'Feriadão emendado',
    duration: 1,
    effects: 'Procura de todos +15%',
    demandAll: 1.15,
  },
  chuvas_na_temporada: {
    id: 'chuvas_na_temporada',
    label: 'Chuva na temporada',
    duration: 2,
    effects: 'Procura: orla da praia −25% · serra −10%',
    demandLocation: { orla: 0.75, serra: 0.9 },
  },
  festival_na_cidade: {
    id: 'festival_na_cidade',
    label: 'Festival de música na cidade',
    duration: 1,
    effects: 'Procura: casa de shows +30% · bar +20% · hotel +10%',
    demandBusiness: { casa_shows: 1.3, bar: 1.2, hotel: 1.1 },
  },
  temporada_cruzeiros: {
    id: 'temporada_cruzeiros',
    label: 'Temporada de cruzeiros',
    duration: 2,
    effects: 'Procura: orla da praia +20% · centro histórico +10%',
    demandLocation: { orla: 1.2, centro_historico: 1.1 },
  },
  noticias_violencia: {
    id: 'noticias_violencia',
    label: 'Notícias de violência afastam turistas',
    duration: 2,
    effects: 'Procura: centro histórico −20% · arena de eventos −15%',
    demandLocation: { centro_historico: 0.8, area_eventos: 0.85 },
  },
  app_hospedagem: {
    id: 'app_hospedagem',
    label: 'App de hospedagem cresce',
    duration: 3,
    effects: 'Procura: hotel −12% · pousada −10%',
    demandBusiness: { hotel: 0.88, pousada: 0.9 },
  },
  passagens_caras: {
    id: 'passagens_caras',
    label: 'Passagens aéreas caras',
    duration: 2,
    effects: 'Procura: agência de viagens −20% · hotel −10%',
    demandBusiness: { agencia_viagens: 0.8, hotel: 0.9 },
  },
  blitz_lei_seca: {
    id: 'blitz_lei_seca',
    label: 'Blitz da lei seca',
    duration: 2,
    effects: 'Procura: bar −15% · casa de shows −10%',
    demandBusiness: { bar: 0.85, casa_shows: 0.9 },
  },
  grande_evento: {
    id: 'grande_evento',
    label: 'Grande evento esportivo',
    duration: 1,
    effects: 'Procura: arena de eventos +40% · hotel +15%',
    demandLocation: { area_eventos: 1.4 },
    demandBusiness: { hotel: 1.15 },
  },
  turistas_estrangeiros: {
    id: 'turistas_estrangeiros',
    label: 'Turistas estrangeiros em alta',
    duration: 3,
    effects: 'Procura: agência de viagens +15% · hotel e pousada +10%',
    demandBusiness: { agencia_viagens: 1.15, hotel: 1.1, pousada: 1.1 },
  },
  surto_dengue: {
    id: 'surto_dengue',
    label: 'Surto de dengue no litoral',
    duration: 2,
    effects: 'Procura na orla da praia −20%',
    demandLocation: { orla: 0.8 },
  },
  // Transporte e logística
  petroleo_dispara: {
    id: 'petroleo_dispara',
    label: 'Petróleo dispara no mercado internacional',
    duration: 3,
    effects: 'Combustível sobe: alvo do preço +25%',
    fuelMult: 1.25,
  },
  paralisacao_caminhoneiros: {
    id: 'paralisacao_caminhoneiros',
    label: 'Paralisação dos caminhoneiros',
    duration: 1,
    effects: 'Falta combustível: alvo do preço +20% · procura: transportadora −25% · entregas de moto +20%',
    fuelMult: 1.2,
    demandBusiness: { transportadora: 0.75, entregas_moto: 1.2 },
  },
  imposto_combustivel_cai: {
    id: 'imposto_combustivel_cai',
    label: 'Governo corta o imposto do combustível',
    duration: 2,
    effects: 'Combustível desce: alvo do preço −12%',
    fuelMult: 0.88,
  },
  estradas_esburacadas: {
    id: 'estradas_esburacadas',
    label: 'Chuvas deixam as ruas esburacadas',
    duration: 2,
    effects: 'Desgaste da frota +50%',
    wearMult: 1.5,
  },
  compras_online_alta: {
    id: 'compras_online_alta',
    label: 'Compras pela internet em alta',
    duration: 2,
    effects: 'Procura: entregas de moto +25% · transportadora +15%',
    demandBusiness: { entregas_moto: 1.25, transportadora: 1.15 },
  },
  roubo_de_cargas: {
    id: 'roubo_de_cargas',
    label: 'Onda de roubo de cargas',
    duration: 2,
    effects: 'Custo por viagem (seguro e escolta): transportadora +30% · entregas de moto +15%',
    costBusiness: { transportadora: 1.3, entregas_moto: 1.15 },
  },
  ferias_aluguel_carros: {
    id: 'ferias_aluguel_carros',
    label: 'Férias: turistas alugam carros',
    duration: 1,
    effects: 'Procura: locadora +30% · app de corrida +10%',
    demandBusiness: { locadora: 1.3, app_corrida: 1.1 },
  },
  greve_metro: {
    id: 'greve_metro',
    label: 'Greve do metrô e dos ônibus',
    duration: 1,
    effects: 'Procura: app de corrida +35% · entregas de moto +10%',
    demandBusiness: { app_corrida: 1.35, entregas_moto: 1.1 },
  },
  lei_dos_apps: {
    id: 'lei_dos_apps',
    label: 'Nova lei dos apps de transporte',
    duration: 3,
    effects: 'App de corrida: motoristas esperam ganhar 15% a mais · custo por corrida +20%',
    driverIncomeMult: 1.15,
    costBusiness: { app_corrida: 1.2 },
  },
  veiculos_caros: {
    id: 'veiculos_caros',
    label: 'Falta de peças encarece os veículos',
    duration: 3,
    effects: 'Veículos novos +20% · usados vendidos por 20% a mais',
    vehiclePriceMult: 1.2,
  },
  pecas_caras: {
    id: 'pecas_caras',
    label: 'Pneus e peças mais caros',
    duration: 2,
    effects: 'Manutenção e consertos +40%',
    maintenanceMult: 1.4,
  },
  app_concorrente: {
    id: 'app_concorrente',
    label: 'App estrangeiro chega com preço baixo',
    duration: 2,
    effects: 'Procura: app de corrida −20%',
    demandBusiness: { app_corrida: 0.8 },
  },
  // Construção e imóveis
  selic_sobe: {
    id: 'selic_sobe',
    label: 'Banco Central sobe a Selic',
    duration: 3,
    effects: 'Juros do financiamento +0,4 p.p. ao mês · procura: construtora e imobiliária −10%',
    financingRateAdd: 0.004,
    demandBusiness: { construtora: 0.9, imobiliaria: 0.9 },
  },
  credito_imobiliario: {
    id: 'credito_imobiliario',
    label: 'Crédito imobiliário mais barato',
    duration: 2,
    effects: 'Juros do financiamento −0,3 p.p. ao mês · procura: construtora e imobiliária +15%',
    financingRateAdd: -0.003,
    demandBusiness: { construtora: 1.15, imobiliaria: 1.15 },
  },
  cimento_caro: {
    id: 'cimento_caro',
    label: 'Cimento e aço mais caros',
    duration: 2,
    effects: 'Custo das obras novas e do material: construtora e reformas +15%',
    costBusiness: { construtora: 1.15, reformas: 1.15 },
  },
  boom_imobiliario: {
    id: 'boom_imobiliario',
    label: 'Boom imobiliário',
    duration: 2,
    effects: 'Procura: construtora +25% · imobiliária +20% · aluguel de imóveis +10%',
    demandBusiness: { construtora: 1.25, imobiliaria: 1.2, aluguel_imoveis: 1.1 },
  },
  chuvas_nas_obras: {
    id: 'chuvas_nas_obras',
    label: 'Chuvas atrasam as obras',
    duration: 1,
    effects: 'Custo das obras novas +10% · procura por reformas −10%',
    costBusiness: { construtora: 1.1 },
    demandBusiness: { reformas: 0.9 },
  },
  habitacao_popular: {
    id: 'habitacao_popular',
    label: 'Programa de habitação popular',
    duration: 3,
    effects: 'Procura: periferia +25% · área em expansão +20%',
    demandLocation: { periferia: 1.25, area_expansao: 1.2 },
  },
  reformas_em_alta: {
    id: 'reformas_em_alta',
    label: 'Home office: todo mundo quer reformar',
    duration: 2,
    effects: 'Procura: reformas +30%',
    demandBusiness: { reformas: 1.3 },
  },
  falta_pedreiros: {
    id: 'falta_pedreiros',
    label: 'Falta de pedreiros',
    duration: 3,
    effects: 'Salários: construtora e reformas +15%',
    salaryBusiness: { construtora: 1.15, reformas: 1.15 },
  },
  alugueis_em_alta: {
    id: 'alugueis_em_alta',
    label: 'Procura por aluguel em alta',
    duration: 3,
    effects: 'Procura: aluguel de imóveis +25% · imobiliária +10%',
    demandBusiness: { aluguel_imoveis: 1.25, imobiliaria: 1.1 },
  },
  inquilinos_atrasam: {
    id: 'inquilinos_atrasam',
    label: 'Inquilinos atrasam o aluguel',
    duration: 2,
    effects: 'Saída de inquilinos e de contratos +30% · custo por imóvel alugado +20%',
    churnMult: 1.3,
    costBusiness: { aluguel_imoveis: 1.2 },
  },
  inseguranca_centro: {
    id: 'inseguranca_centro',
    label: 'Onda de assaltos na região central',
    duration: 2,
    effects: 'Procura na região central −15%',
    demandLocation: { regiao_central: 0.85 },
  },
  imoveis_valorizam: {
    id: 'imoveis_valorizam',
    label: 'Imóveis valorizam',
    duration: 2,
    effects: 'Valorização dos imóveis +1% ao mês',
    appreciationAdd: 0.01,
  },
  quebra_safra: {
    id: 'quebra_safra',
    label: 'Quebra de safra',
    duration: 2,
    effects: 'Custo das fazendas +25%',
    costBusiness: { fazenda_graos: 1.25, fazenda_algodao: 1.25 },
  },
  safra_farta: {
    id: 'safra_farta',
    label: 'Safra farta',
    duration: 2,
    effects: 'Custo das fazendas −20%',
    costBusiness: { fazenda_graos: 0.8, fazenda_algodao: 0.8 },
  },
  energia_no_limite: {
    id: 'energia_no_limite',
    label: 'Energia no limite',
    duration: 2,
    effects: 'Custo das fábricas +20%',
    costBusiness: { industria_alimentos: 1.2, confeccao: 1.2, marcenaria: 1.2 },
  },
  frete_caro: {
    id: 'frete_caro',
    label: 'Frete mais caro',
    duration: 2,
    effects: 'Custo de fazendas, fábricas e lojas +10%',
    costBusiness: {
      fazenda_graos: 1.1,
      fazenda_algodao: 1.1,
      serraria: 1.1,
      industria_alimentos: 1.1,
      confeccao: 1.1,
      marcenaria: 1.1,
      mercado: 1.1,
      loja_moveis: 1.1,
    },
  },
  madeira_escassa: {
    id: 'madeira_escassa',
    label: 'Madeira escassa',
    duration: 2,
    effects: 'Custo da serraria +25% e da marcenaria +10%',
    costBusiness: { serraria: 1.25, marcenaria: 1.1 },
  },
  algodao_em_alta: {
    id: 'algodao_em_alta',
    label: 'Algodão em alta',
    duration: 2,
    effects: 'Custo da confecção +15%',
    costBusiness: { confeccao: 1.15 },
  },
  moda_nova: {
    id: 'moda_nova',
    label: 'Coleção nova na moda',
    duration: 2,
    effects: 'Procura da loja de roupas +30%',
    demandBusiness: { magazine: 1.3 },
  },
  casa_nova: {
    id: 'casa_nova',
    label: 'Bairro novo entregue',
    duration: 3,
    effects: 'Procura da loja de móveis +30%',
    demandBusiness: { loja_moveis: 1.3 },
  },
  feira_de_alimentos: {
    id: 'feira_de_alimentos',
    label: 'Feira de alimentos na cidade',
    duration: 1,
    effects: 'Procura: mercado +20% · restaurante +15%',
    demandBusiness: { mercado: 1.2, restaurante_popular: 1.15 },
  },
  turismo_na_cidade: {
    id: 'turismo_na_cidade',
    label: 'Cidade cheia de turistas',
    duration: 2,
    effects: 'Procura: restaurante +25% · mercado +10%',
    demandBusiness: { restaurante_popular: 1.25, mercado: 1.1 },
  },
  desemprego: {
    id: 'desemprego',
    label: 'Desemprego em alta',
    duration: 3,
    effects: 'Procura das lojas −15% · clientes 20% mais sensíveis a preço',
    demandBusiness: { mercado: 0.85, restaurante_popular: 0.85, magazine: 0.85, loja_moveis: 0.85 },
    elasticityMult: 1.2,
  },
  roupas_importadas: {
    id: 'roupas_importadas',
    label: 'Importados baratos nas lojas',
    duration: 2,
    effects: 'Procura da loja de roupas e da loja de móveis −20%',
    demandBusiness: { magazine: 0.8, loja_moveis: 0.8 },
  },
}

export const EVENT_IDS = Object.keys(EVENTS) as EventId[]

export function getEvent(choice: EventChoice | undefined): GameEvent | null {
  return choice && choice !== 'none' ? (EVENTS[choice] ?? null) : null
}

export function eventLabel(choice: EventChoice | undefined): string {
  return getEvent(choice)?.label ?? 'Sem evento'
}

export interface ActiveEvent {
  id: EventId
  event: GameEvent
  /** Mês em que começou. */
  start: number
  /** Em qual mês do evento estamos (1 = primeiro). */
  month: number
}

/** Eventos em vigor no mês (os que começaram antes e ainda não acabaram, mais o do próprio mês). */
export function activeEvents(events: Record<string, EventChoice>, round: number): ActiveEvent[] {
  return Object.entries(events)
    .flatMap(([key, choice]) => {
      const event = getEvent(choice)
      const start = Number(key)
      if (!event || start > round || round >= start + event.duration) return []
      return [{ id: event.id, event, start, month: round - start + 1 }]
    })
    .sort((a, b) => a.start - b.start)
}

/**
 * Sorteia o evento do modo que começa no mês: não repete evento que já aconteceu na partida (enquanto
 * houver opções), não repete um evento ativo e não empilha dois eventos longos.
 */
export function drawEvent(
  random: () => number,
  events: Record<string, EventChoice>,
  round: number,
  mode: ModeId = 'classico',
): EventChoice {
  const running = activeEvents(events, round).filter((a) => a.start < round)
  const longRunning = running.some((a) => a.event.duration > 1)
  const allowed = MODES[mode].events.filter(
    (id) => !running.some((a) => a.id === id) && !(longRunning && EVENTS[id].duration > 1),
  )
  const used = new Set(Object.values(events))
  const fresh = allowed.filter((id) => !used.has(id))
  const options: EventChoice[] = [...(fresh.length ? fresh : allowed), 'none']
  return options[Math.floor(random() * options.length)]
}

export interface Modifiers {
  demand: number
  elasticity: number
  cost: number
  salary: number
  valuation: number
  marketing: number
  rent: number
  bankRateAdd: number
  taxAdd: number
  reputation: number
  /** Alimentação: multiplicador da procura dos apps e soma na taxa deles. */
  appDemand: number
  appFeeAdd: number
  /** Tecnologia: multiplicador do cancelamento. */
  churn: number
  /** Crime: soma na atenção, chance de batida, propina, lavagem e ataques. */
  heat: number
  raid: number
  bribeRisk: number
  bribeEffect: number
  launderFeeAdd: number
  war: number
  /** Online: preço dos anúncios, soma na taxa da plataforma e receita de anúncios. */
  adPrice: number
  platformFeeAdd: number
  adRevenue: number
  /** Matéria-prima: produção pronta, alvo da cotação e frete. */
  yield: number
  quote: number
  freight: number
  /** Indústria: energia, preço das máquinas e produção. */
  energy: number
  machinePrice: number
  production: number
  /** Transporte: desgaste, preço dos veículos, manutenção e ganho esperado pelos motoristas do app de corrida. */
  wear: number
  vehiclePrice: number
  maintenance: number
  driverIncome: number
  /** Construção: soma nos juros do financiamento e na valorização dos imóveis. */
  financingRateAdd: number
  appreciationAdd: number
}

/** Junta os efeitos dos eventos ativos para uma equipe, já com a intensidade da partida. */
export function modifiersFor(
  events: GameEvent[],
  business: BusinessId,
  location: LocationId,
  quality: Quality,
  intensity: Intensity,
): Modifiers {
  const k = INTENSITY[intensity].factor
  const scale = (m: number | undefined) => 1 + ((m ?? 1) - 1) * k
  const mods: Modifiers = {
    demand: 1,
    elasticity: 1,
    cost: 1,
    salary: 1,
    valuation: 1,
    marketing: 1,
    rent: 1,
    bankRateAdd: 0,
    taxAdd: 0,
    reputation: 0,
    appDemand: 1,
    appFeeAdd: 0,
    churn: 1,
    heat: 0,
    raid: 1,
    bribeRisk: 1,
    bribeEffect: 1,
    launderFeeAdd: 0,
    war: 1,
    adPrice: 1,
    platformFeeAdd: 0,
    adRevenue: 1,
    yield: 1,
    quote: 1,
    freight: 1,
    energy: 1,
    machinePrice: 1,
    production: 1,
    wear: 1,
    vehiclePrice: 1,
    maintenance: 1,
    driverIncome: 1,
    financingRateAdd: 0,
    appreciationAdd: 0,
  }
  for (const ev of events) {
    mods.demand *= scale(ev.demandAll) * scale(ev.demandBusiness?.[business]) * scale(ev.demandLocation?.[location])
    mods.elasticity *= scale(ev.elasticityMult)
    mods.cost *= scale(ev.costMult) * scale(ev.costBusiness?.[business])
    mods.salary *= scale(ev.salaryMult) * scale(ev.salaryBusiness?.[business])
    mods.valuation *= scale(ev.valuationMult?.[business])
    mods.marketing *= scale(ev.marketingMult)
    mods.rent *= LOCATIONS[location].online ? scale(ev.serverMult) : scale(ev.rentMult)
    mods.bankRateAdd += (ev.bankRateAdd ?? 0) * k
    mods.taxAdd += (ev.taxAdd ?? 0) * k
    mods.appDemand *= scale(ev.appDemandMult)
    mods.appFeeAdd += (ev.appFeeAdd ?? 0) * k
    mods.churn *= scale(ev.churnMult)
    mods.heat += (ev.heatAdd ?? 0) * k
    mods.raid *= scale(ev.raidMult)
    mods.bribeRisk *= scale(ev.bribeRiskMult)
    mods.bribeEffect *= scale(ev.bribeEffectMult)
    mods.launderFeeAdd += (ev.launderFeeAdd ?? 0) * k
    mods.war *= scale(ev.warMult)
    mods.adPrice *= scale(ev.adPriceMult)
    mods.platformFeeAdd += (ev.platformFeeAdd ?? 0) * k
    mods.adRevenue *= scale(ev.adRevenueMult)
    mods.yield *= scale(ev.yieldBusiness?.[business])
    mods.quote *= scale(ev.quoteAll) * scale(ev.quoteBusiness?.[business])
    mods.freight *= scale(ev.freightMult)
    mods.energy *= scale(ev.energyMult)
    mods.machinePrice *= scale(ev.machinePriceMult)
    mods.production *= scale(ev.productionMult)
    mods.wear *= scale(ev.wearMult)
    mods.vehiclePrice *= scale(ev.vehiclePriceMult)
    mods.maintenance *= scale(ev.maintenanceMult)
    mods.driverIncome *= scale(ev.driverIncomeMult)
    mods.financingRateAdd += (ev.financingRateAdd ?? 0) * k
    mods.appreciationAdd += (ev.appreciationAdd ?? 0) * k
    if (ev.reputation && (!ev.reputation.businesses || ev.reputation.businesses.includes(business))) {
      mods.reputation += Math.round((ev.reputation.byQuality[quality] ?? 0) * k)
    }
  }
  return mods
}
