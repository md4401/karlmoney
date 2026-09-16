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
  // Matéria-prima
  | 'graos'
  | 'cafe'
  | 'gado'
  | 'mineradora'
  | 'madeireira'
  | 'pesca'
  // Indústria
  | 'fabrica_roupas'
  | 'fabrica_moveis'
  | 'fabrica_bebidas'
  | 'fabrica_alimentos'
  // Varejo
  | 'supermercado'
  | 'farmacia'
  | 'loja_roupas'
  | 'papelaria'
  | 'material_construcao'
  // Serviços
  | 'salao'
  | 'estudio_fitness'
  | 'oficina'
  | 'escola_idiomas'
  | 'clinica'
  | 'limpeza'
  // Turismo e lazer
  | 'hotel'
  | 'pousada'
  | 'agencia_viagens'
  | 'bar'
  | 'casa_shows'
  // Transporte e logística
  | 'transportadora'
  | 'entregas_moto'
  | 'app_corrida'
  | 'locadora'
  // Construção e imóveis
  | 'construtora'
  | 'imobiliaria'
  | 'reformas'
  | 'aluguel_imoveis'
  // Economia completa
  | 'fazenda_graos'
  | 'industria_alimentos'
  | 'mercado'
  | 'restaurante_popular'
  | 'fazenda_algodao'
  | 'confeccao'
  | 'magazine'
  | 'serraria'
  | 'marcenaria'
  | 'loja_moveis'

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
  // Matéria-prima
  | 'centro_oeste'
  | 'sul'
  | 'sudeste'
  | 'norte'
  | 'litoral'
  // Indústria
  | 'polo_industrial'
  | 'perto_capital'
  | 'interior_incentivo'
  | 'perto_porto'
  // Varejo
  | 'rua_comercial'
  | 'shopping_center'
  | 'bairro_residencial'
  | 'avenida'
  | 'perto_escolas'
  // Turismo e lazer
  | 'orla'
  | 'serra'
  | 'centro_historico'
  | 'area_eventos'
  // Transporte e logística
  | 'rodovia'
  | 'centro_cidade'
  | 'aeroporto'
  | 'bairros_afastados'
  // Construção e imóveis
  | 'area_expansao'
  | 'bairro_nobre'
  | 'regiao_central'
  | 'periferia'
  // Economia completa
  | 'zona_rural'
  | 'distrito_industrial'
  | 'centro_comercial'
  | 'bairro_popular'

export type Quality = 'economica' | 'padrao' | 'premium'

/** Economia completa: produto que uma equipe vende para outra. */
export type ProductId = 'graos' | 'alimentos' | 'algodao' | 'roupas' | 'madeira' | 'moveis'

/** Turismo: política de cancelamento das reservas. */
export type CancelPolicy = 'flexivel' | 'rigida'

/** Transporte: manutenção da frota no mês. */
export type Maintenance = 'nenhuma' | 'preventiva' | 'completa'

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
  // Matéria-prima
  | 'seca'
  | 'geada'
  | 'chuvas_fortes'
  | 'clima_perfeito'
  | 'el_nino'
  | 'china_compra'
  | 'safra_recorde'
  | 'china_freia'
  | 'dolar_exportacao'
  | 'defeso'
  | 'aftosa'
  | 'greve_caminhoneiros'
  | 'praga'
  | 'boom_construcao'
  | 'fiscalizacao_ambiental'
  // Indústria
  | 'algodao_caro'
  | 'madeira_cara'
  | 'embalagens_caras'
  | 'trigo_caro'
  | 'energia_cara'
  | 'varejo_aquecido'
  | 'importados_baratos'
  | 'verao_forte'
  | 'inverno_rigoroso'
  | 'black_friday_industria'
  | 'greve_transportes'
  | 'maquinas_baratas'
  | 'credito_industria'
  | 'fiscalizacao_trabalho'
  | 'apagao_industria'
  | 'reforma_casa'
  // Varejo
  | 'atacarejo_abriu'
  | 'surto_gripe'
  | 'onda_calor_varejo'
  | 'chuvas_varejo'
  | 'credito_reforma'
  | 'frete_caro_varejo'
  | 'material_escolar_gratis'
  | 'moda_viral'
  | 'genericos_baratos'
  | 'dinheiro_extra'
  | 'desemprego_sobe'
  | 'assaltos_rua'
  | 'shopping_reforma'
  | 'app_compras'
  | 'procon'
  | 'importados_internet'
  // Serviços
  | 'ano_novo_academia'
  | 'temporada_casamentos'
  | 'intercambio_em_alta'
  | 'carros_velhos'
  | 'app_de_servicos'
  | 'falta_mao_de_obra'
  | 'plano_de_saude'
  | 'empresas_terceirizam'
  | 'gripe_forte'
  | 'fiscalizacao_servicos'
  | 'pecas_importadas'
  // Turismo e lazer
  | 'dolar_alto_turismo'
  | 'feriadao_emendado'
  | 'chuvas_na_temporada'
  | 'festival_na_cidade'
  | 'temporada_cruzeiros'
  | 'noticias_violencia'
  | 'app_hospedagem'
  | 'passagens_caras'
  | 'blitz_lei_seca'
  | 'grande_evento'
  | 'turistas_estrangeiros'
  | 'surto_dengue'
  // Transporte e logística
  | 'petroleo_dispara'
  | 'paralisacao_caminhoneiros'
  | 'imposto_combustivel_cai'
  | 'estradas_esburacadas'
  | 'compras_online_alta'
  | 'roubo_de_cargas'
  | 'ferias_aluguel_carros'
  | 'greve_metro'
  | 'lei_dos_apps'
  | 'veiculos_caros'
  | 'pecas_caras'
  | 'app_concorrente'
  // Construção e imóveis
  | 'selic_sobe'
  | 'credito_imobiliario'
  | 'cimento_caro'
  | 'boom_imobiliario'
  | 'chuvas_nas_obras'
  | 'habitacao_popular'
  | 'reformas_em_alta'
  | 'falta_pedreiros'
  | 'alugueis_em_alta'
  | 'inquilinos_atrasam'
  | 'inseguranca_centro'
  | 'imoveis_valorizam'
  // Economia completa
  | 'quebra_safra'
  | 'safra_farta'
  | 'energia_no_limite'
  | 'frete_caro'
  | 'madeira_escassa'
  | 'algodao_em_alta'
  | 'moda_nova'
  | 'casa_nova'
  | 'feira_de_alimentos'
  | 'turismo_na_cidade'
  | 'desemprego'
  | 'roupas_importadas'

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
export type ModeId =
  | 'classico'
  | 'alimentacao'
  | 'tecnologia'
  | 'crime'
  | 'online'
  | 'materia_prima'
  | 'industria'
  | 'varejo'
  | 'servicos'
  | 'turismo'
  | 'transporte'
  | 'construcao'
  | 'economia'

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
  /** Mês do calendário em que a partida começa (1 a 12). Só vale nos modos com datas. */
  startMonth?: number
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
  /** Matéria-prima: quanto começar a produzir (fica pronto depois da colheita). Construtora: casas a começar. */
  produce: number
  /** Matéria-prima: quanto vender do estoque pela cotação do mês. */
  sell: number
  /** Matéria-prima: venda antecipada, pela cotação de hoje, para entregar no mês seguinte. */
  forward: number
  /** Indústria: máquinas da fábrica neste mês (comprar novas ou vender usadas). */
  machines: number
  /** Indústria: desconto para os pedidos grandes dos atacadistas (de 0 a 0,3). */
  volumeDiscount: number
  /** Varejo: liquidação do estoque que sobrou do mês passado, em parte do preço (de 0 a 0,5). */
  promo: number
  /** Serviços: resposta ao pedido de aumento da equipe (só vale no mês em que ela pede). */
  raise: 'accept' | 'decline'
  /** Turismo: reservas aceitas além da capacidade (de 0 a 0,3) e política de cancelamento das novas reservas. */
  overbooking: number
  cancelPolicy: CancelPolicy
  /** Transporte: veículos novos a comprar e usados a vender (os mais desgastados) no começo do mês. */
  buyVehicles: number
  sellVehicles: number
  /** Transporte: manutenção da frota no mês. */
  maintenance: Maintenance
  /** App de corrida: parte da tarifa que fica com o app (de 0,1 a 0,4). */
  commission: number
  /** Aluguel de imóveis: imóveis a comprar e a vender (os mais antigos) no começo do mês. */
  buyProperties: number
  sellProperties: number
  /** Construção: parte financiada das obras novas e dos imóveis comprados (de 0 a 0,7). */
  financeShare: number
  /** Economia completa: quanto ofertar no mercado entre equipes e o preço mínimo aceito. */
  offer: number
  minPrice: number
  /** Economia completa: quanto comprar no mercado entre equipes e o preço máximo aceito. */
  order: number
  maxPrice: number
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
  /** Matéria-prima: produção a caminho (mês em que fica pronta e quantidade). */
  pipeline?: { ready: number; units: number; cost?: number }[]
  /** Matéria-prima: custo dos insumos do que está no estoque (vira despesa quando é vendido ou se perde). */
  stockCost?: number
  /** Matéria-prima: venda antecipada a entregar no mês seguinte e o preço travado. */
  forwardUnits?: number
  forwardPrice?: number
  /** Indústria: máquinas, valor delas, matéria-prima em estoque e o custo dela. */
  machines?: number
  machineValue?: number
  rawUnits?: number
  rawCost?: number
  /** Varejo: lotes do estoque, do mais antigo para o mais novo. */
  stockLots?: StockLot[]
  /** Serviços: mensalistas, multiplicador dos salários pelos aumentos dados e o mês do próximo pedido de aumento. */
  members?: number
  salaryMult?: number
  raiseRound?: number
  lastRaiseRound?: number
  /** Turismo: reservas para o mês seguinte, sinal recebido delas, preço e política com que foram feitas. */
  bookings?: number
  bookingDeposits?: number
  bookingPrice?: number
  bookingPolicy?: CancelPolicy
  /** Transporte: frota em lotes (veículos comprados no mesmo mês) e motoristas parceiros do app de corrida. */
  fleet?: VehicleLot[]
  drivers?: number
  /** Construtora: obras em andamento e a dívida do financiamento das casas prontas que ainda não foram vendidas. */
  projects?: BuildProject[]
  stockDebt?: number
  /** Construtora: acabamento médio das casas prontas (1 = padrão). */
  stockFinish?: number
  /** Aluguel de imóveis: imóveis em lotes e inquilinos. Imobiliária: contratos de administração de aluguel. */
  properties?: PropertyLot[]
  tenants?: number
  portfolio?: number
  /** Economia completa: insumo em estoque (e o que ele custou) e a compra que chega no mês seguinte. */
  inputUnits?: number
  inputCost?: number
  incoming?: { units: number; cost: number }
}

/** Construtora: obra começada num mês, com o gasto por mês, o que já foi gasto e financiado e a parte financiada. */
export interface BuildProject {
  /** Mês em que as casas ficam prontas para vender. */
  ready: number
  units: number
  perMonth: number
  cost: number
  debt: number
  share: number
  /** Acabamento: atratividade da qualidade com que as casas foram construídas (1 = padrão). */
  finish: number
}

/** Aluguel de imóveis: imóveis comprados no mesmo mês. */
export interface PropertyLot {
  units: number
  /** Preço pago e valor de hoje, por imóvel. */
  price: number
  value: number
  /** Financiamento do lote todo: valor financiado e o que falta pagar. */
  principal: number
  debt: number
  /** Meses desde a compra. */
  age: number
}

/** Transporte: veículos comprados no mesmo mês, com o preço pago, o valor de cada um hoje, a idade e o desgaste. */
export interface VehicleLot {
  units: number
  price: number
  /** Valor de cada veículo hoje (nunca sobe). */
  value: number
  /** Meses de uso. */
  age: number
  /** Desgaste de 0 a 100. */
  wear: number
}

/** Varejo: um lote do estoque, com o valor pelo custo (já sem as perdas) e os meses que passou na loja. */
export interface StockLot {
  units: number
  cost: number
  /** 0 = comprado neste mês. */
  age: number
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

/** Cotação de um produto no mês (Matéria-prima). */
export interface Quote {
  /** Na abertura do mês. */
  open: number
  /** Previsão para a abertura do mês seguinte (pode errar). */
  forecast: number
}

export interface MarketQuote extends Quote {
  /** Depois das vendas de todas as equipes. */
  close: number
  /** Vendido pelas equipes (vendas do mês e venda antecipada entregue) e o normal de quem tinha o que vender. */
  sold: number
  expected: number
  /** Efeito das vendas na cotação (de 0,85 a 1,05). */
  supplyFactor: number
}

/** Transporte: preço do litro do combustível no mês e a previsão para o mês seguinte (pode errar). */
export interface FuelQuote {
  price: number
  forecast: number
}

/** Mercado do mês, igual para todas as equipes (cada modo preenche o que usa). */
export interface MonthMarket {
  /** Online: preço dos anúncios (1 = normal) e gasto médio com anúncios por empresa. */
  adIndex?: number
  adSpend?: number
  /** Matéria-prima: cotações de abertura e fechamento de cada produto. */
  quotes?: Partial<Record<BusinessId, MarketQuote>>
  /** Transporte: combustível do mês. */
  fuel?: FuelQuote
  /** Economia completa: como ficou o mercado de cada produto entre as equipes. */
  trades?: Partial<Record<ProductId, ProductTrade>>
}

/** Economia completa: o mercado de um produto no mês. */
export interface ProductTrade {
  /** O que as equipes ofereceram e pediram, o que elas negociaram entre si e o preço médio pago. */
  offered: number
  ordered: number
  traded: number
  price: number
  /** O que sobrou foi para o comprador de fora; o que faltou veio do fornecedor de fora. */
  toExternal: number
  fromExternal: number
  /** Preços de fora no mês: o fornecedor cobra mais caro, o comprador paga mais barato. */
  externalBuy: number
  externalSell: number
}

/** Resultado do modo Indústria. */
export interface IndustryResult {
  /** Máquinas no mês, compradas e vendidas, dinheiro delas no mês (positivo: compra) e valor no fim. */
  machines: number
  machinesBought: number
  machinesSold: number
  machineCash: number
  machineValue: number
  /** Capacidade de produção pelos funcionários e pelas máquinas (vale a menor). */
  workerCapacity: number
  machineCapacity: number
  /** Matéria-prima comprada, desconto da compra grande, preço pago por unidade, usada e em estoque no fim. */
  rawBought: number
  bulkDiscount: number
  rawPrice: number
  rawUsed: number
  rawLeft: number
  produced: number
  energy: number
  /** Custo por unidade produzida: matéria-prima, energia, salários, aluguel e desgaste das máquinas. */
  unitCost: number
  /** Desconto por volume e os pedidos grandes que ele trouxe: procura e atendidos. */
  volumeDiscount: number
  bigDemand: number
  bigServed: number
}

export interface RetailResult {
  /** Mês do calendário (1 a 12), procura do calendário (1 = normal) e promoção do mês. */
  month: number
  season: number
  promo: number
  /** Estoque que sobrou do mês passado, compra do mês (unidades e valor), vendido e o custo do vendido. */
  startUnits: number
  bought: number
  purchase: number
  sold: number
  soldCost: number
  /** Vendas possíveis com a mercadoria do mês (a loja só vende parte do que tem). */
  sellable: number
  /** Liquidação: unidades do estoque que sobrou vendidas com desconto e o desconto dado. */
  promoUnits: number
  promoCost: number
  /** Perda do mês (validade e quebra). */
  lostUnits: number
  lostCost: number
  /** Estoque parado: o que sobrou do mês passado e continua na loja, o que se perdeu (fora de moda, vencido ou
   * avariado) e o custo do que se perdeu. */
  oldUnits: number
  staleUnits: number
  writeDown: number
  /** Estoque no fim do mês: unidades e valor pelo custo. */
  stockUnits: number
  stockValue: number
  /** Giro no mês (custo do vendido ÷ estoque médio) e quantos dias de venda o estoque que sobrou aguenta. */
  turnover: number
  daysOfStock: number
}

export interface ServicesResult {
  /** Mensalistas no começo do mês, parte que cancelou e os que saíram com os funcionários. */
  membersStart: number
  churn: number
  cancelled: number
  membersLeaving: number
  /** Atendimento: mensalistas atendidos, clientes novos que procuraram e que foram atendidos. */
  servedMembers: number
  newClients: number
  servedNew: number
  /** Clientes novos que viraram mensalistas e mensalistas no fim do mês. */
  newMembers: number
  members: number
  /** Atendidos ÷ capacidade. */
  load: number
  /** Pedido de aumento deste mês, resposta, funcionários que saíram, salários extras e o próximo pedido. */
  raiseRequested: boolean
  raiseAccepted: boolean
  quitters: number
  salaryMult: number
  extraSalaries: number
  nextRaiseRequest: boolean
}

export interface TourismResult {
  /** Mês do calendário (1 a 12) e procura da temporada (1 = normal). */
  month: number
  season: number
  /** Reservas feitas no mês passado para este mês: canceladas, que chegaram, atendidas e sem vaga (overbooking). */
  booked: number
  cancelled: number
  arrived: number
  servedBooked: number
  overbooked: number
  /** Sinal devolvido (cancelamentos na flexível e quem ficou sem vaga), sinal que ficou (rígida) e compensação. */
  refunds: number
  keptDeposits: number
  compensation: number
  /** Flexível: vagas que ficaram paradas por cancelamento em cima da hora. */
  heldByCancellations: number
  /** Clientes sem reserva: procuraram e foram atendidos. */
  walkIns: number
  servedWalkIns: number
  /** Reservas para o mês seguinte: pedidas, aceitas e o sinal recebido. */
  requests: number
  newBookings: number
  newDeposits: number
  policy: CancelPolicy
  overbooking: number
}

/** Transporte: frota do mês. */
export interface FleetResult {
  /** Veículos no começo, vendidos (os mais desgastados), comprados e no mês. */
  vehiclesStart: number
  sold: number
  bought: number
  vehicles: number
  /** Preço de um novo no mês, dinheiro da compra, dinheiro das vendas e perda na venda (valor − dinheiro recebido). */
  vehiclePrice: number
  purchase: number
  saleValue: number
  saleLoss: number
  /** Veículos que quebraram, capacidade dos veículos (com o tempo parado) e uso da frota (0 a 1). */
  broken: number
  vehicleCapacity: number
  utilization: number
  /** Manutenção escolhida, custo dela, consertos e depreciação da frota (idade e desgaste). */
  maintenance: Maintenance
  maintenanceCost: number
  repairCost: number
  depreciation: number
  /** Desgaste médio no começo (com a compra e a venda) e no fim, chance média de quebra no mês seguinte e valor da frota. */
  wearStart: number
  wear: number
  nextBreakChance: number
  value: number
}

/** Transporte: motoristas parceiros do app de corrida. */
export interface DriversResult {
  /** Motoristas no começo, que saíram, que entraram e no fim do mês. */
  start: number
  left: number
  joined: number
  end: number
  /** Comissão, ganho do motorista por corrida e no mês, parte do mês trabalhada (1 = cheio) e corridas possíveis. */
  commission: number
  perRide: number
  income: number
  hours: number
  capacity: number
}

export interface TransportResult {
  /** Preço do litro no mês, litros usados (no app de corrida, pelos motoristas) e gasto da empresa com combustível. */
  fuelPrice: number
  fuelLiters: number
  fuelCost: number
  /** Capacidade pelos funcionários e salários a mais (ou a menos) pela qualidade. */
  staffCapacity: number
  qualityPay: number
  fleet?: FleetResult
  drivers?: DriversResult
}

/** Construtora: casas e obras do mês. */
export interface BuilderResult {
  /** Casas prontas no começo do mês, que ficaram prontas nele, vendidas (com o dilema) e as que sobraram. */
  stockStart: number
  readyNow: number
  sold: number
  stockLeft: number
  /** Casas começadas, casas em obra no fim do mês e o mês em que as novas ficam prontas. */
  started: number
  inProgress: number
  readyRound: number
  /** Gasto do mês nas obras, parte financiada, dívida quitada nas vendas, custo das vendidas e custo das casas paradas. */
  buildSpend: number
  financed: number
  payoff: number
  soldCost: number
  holding: number
}

/** Aluguel de imóveis: imóveis e inquilinos do mês. */
export interface RentalResult {
  /** Imóveis no começo e no fim, comprados e vendidos, preço de um imóvel no mês. */
  unitsStart: number
  units: number
  bought: number
  sold: number
  price: number
  /** Compra: dinheiro e financiado. Venda: valor, custo (6%) e dívida quitada. */
  purchaseCash: number
  financed: number
  saleValue: number
  saleCost: number
  payoff: number
  /** Quem procurou imóvel no mês; inquilinos no começo, que saíram, novos e no fim; imóveis vagos e o custo deles. */
  lookers: number
  tenantsStart: number
  moveOuts: number
  newTenants: number
  tenants: number
  vacant: number
  holding: number
  /** Parcelas pagas (amortização) e valor dos imóveis no fim do mês. */
  amortization: number
  value: number
}

/** Imobiliária: vendas e contratos de administração do mês. */
export interface BrokerResult {
  portfolioStart: number
  lost: number
  newContracts: number
  portfolio: number
  adminRevenue: number
  salesRevenue: number
  salesCapacity: number
}

export interface ConstructionResult {
  /** Juros do financiamento no mês (ao mês) e juros pagos. */
  rate: number
  interest: number
  /** Dívida do financiamento no fim do mês: sai do valuation, mesmo com parcelas depois do fim da partida. */
  debt: number
  /** Salários a mais (ou a menos) pela qualidade. */
  qualityPay: number
  builder?: BuilderResult
  rental?: RentalResult
  broker?: BrokerResult
}

/** Resultado do modo Matéria-prima. */
export interface CommodityResult {
  /** Produção começada no mês e o mês em que fica pronta. */
  produced: number
  /** Insumos pagos pela produção começada no mês (viram despesa quando ela for vendida). */
  inputs: number
  readyRound: number
  /** Produção que ficou pronta no mês, o que o clima levou e quanto o seguro pagou. */
  harvested: number
  weatherLost: number
  indemnity: number
  /** Venda antecipada do mês anterior: a entregar, entregue, preço travado e multa pelo que faltou. */
  forwardDue: number
  forwardDelivered: number
  forwardPrice: number
  forwardPenalty: number
  /** Vendido pela cotação de fechamento (com prêmio de 10% se teve essa sorte). */
  sold: number
  premium: boolean
  open: number
  close: number
  supplyFactor: number
  storage: number
  freight: number
  /** Venda antecipada nova, para entregar no mês seguinte. */
  forwardNew: number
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

/** Economia completa: o que a empresa comprou e vendeu no mercado entre equipes. */
export interface EconomyResult {
  /** Produto que a empresa vende no mercado e insumo que ela compra. */
  product?: ProductId
  input?: ProductId
  /** Venda no mercado: ofertado, vendido para equipes e para o comprador de fora, e o preço médio. */
  offered: number
  soldTeams: number
  soldExternal: number
  marketRevenue: number
  marketPrice: number
  /** Compra: pedido, o que veio das equipes e do fornecedor de fora, quanto custou e o que chega no mês seguinte. */
  ordered: number
  boughtTeams: number
  boughtExternal: number
  purchaseCost: number
  arriving: number
  /** Insumo: o que chegou neste mês, o que foi usado, o que se perdeu e o que sobrou. */
  arrived: number
  inputUsed: number
  inputLost: number
  inputLeft: number
  /** Produção do mês (fábricas e produtores). */
  produced: number
  capacity: number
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
  commodity?: CommodityResult
  industry?: IndustryResult
  retail?: RetailResult
  services?: ServicesResult
  tourism?: TourismResult
  transport?: TransportResult
  construction?: ConstructionResult
  economy?: EconomyResult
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
  /** Mercado do mês (Online e Matéria-prima). */
  market?: MonthMarket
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
  /** Matéria-prima: cotações de cada mês, gravadas quando o mês abre. */
  quotes?: Record<string, Partial<Record<BusinessId, Quote>>>
  /** Transporte: combustível de cada mês, gravado quando o mês abre. */
  fuel?: Record<string, FuelQuote>
}
