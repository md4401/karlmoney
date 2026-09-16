import { int, money, money2 } from '../lib/format'
import {
  BUSINESSES,
  COMMODITY,
  CONSTRUCTION,
  DELIVERY_APPS,
  ECONOMY,
  INDUSTRY,
  RETAIL,
  RETAIL_DATES,
  SERVICES,
  TOURISM,
  TOURISM_DATES,
  TRANSPORT,
} from './config'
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
  /** Polícia, dinheiro sujo, propina e guerra de território (sem seguro e sem impostos). */
  crime?: boolean
  /** Online: anúncios mais caros quando todos anunciam, clientes que voltam e taxa das plataformas. */
  adAuction?: boolean
  /** Matéria-prima: cotação do mercado, produção que leva meses, armazenagem e venda antecipada. */
  commodities?: boolean
  /** Indústria: máquinas, matéria-prima com desconto em compra grande e desconto por volume no atacado. */
  industry?: boolean
  /** Datas: o mês 1 da partida é o mês de início, e as telas mostram o nome dos meses. */
  calendar?: boolean
  /** Varejo: estoque que vende do mais antigo, estoque parado que perde valor e promoção do mês. */
  retail?: boolean
  /** Serviços: mensalistas que voltam todo mês e pedido de aumento de quem fica sobrecarregado. */
  services?: boolean
  /** Turismo e lazer: reservas com sinal para o mês seguinte, política de cancelamento e overbooking. */
  tourism?: boolean
  /** Transporte e logística: combustível que muda todo mês, frota que se desgasta e quebra, manutenção e depreciação. */
  transport?: boolean
  /** Construção e imóveis: obras que levam meses, financiamento próprio com juros que mudam, inquilinos e contratos. */
  construction?: boolean
  /** Economia completa: as equipes compram e vendem umas das outras, com fornecedor e comprador de fora como reserva. */
  economy?: boolean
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
  /** Modos com datas: o que muda a procura em cada mês do ano (janeiro = 1). */
  calendarDates?: Record<number, string>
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
  crime: {
    id: 'crime',
    label: 'Crime',
    icon: '🕶️',
    tagline: 'Negócios ilegais na cidade: dinheiro fácil, polícia de olho e rivais disputando território.',
    teaches: 'Risco, lavagem de dinheiro e por que o crime não compensa no longo prazo.',
    rules: [
      'A polícia presta atenção: negócio grande, divulgação e ataques chamam atenção, e com atenção alta vêm as batidas.',
      'O dinheiro do crime é sujo: só entra no caixa (e nos pontos) depois de lavado por uma empresa de fachada.',
      'Propina baixa a atenção da polícia, mas pode ser denunciada.',
      'Guerra de território: dá para atacar os rivais do mesmo local; seguranças e respeito decidem quem vence.',
      'Não há impostos nem seguro.',
    ],
    mechanics: { crime: true },
    businesses: ['trafico', 'cassino', 'bar_clandestino', 'contrabando', 'agiotagem', 'desmanche'],
    events: [
      'operacao_policial',
      'crise',
      'delegado_novo',
      'eleicao',
      'guerra_faccoes',
      'apreensao_porto',
      'carnaval',
      'receita_federal',
      'fronteira_fechada',
      'salario',
      'juros_altos',
      'aluguel',
      'inflacao',
      'milicia',
      'informante',
      'moda_carros',
      'calote',
    ],
    dilemmas: ['pedido', 'aumento', 'fundo', 'promocao', 'reforma'],
    exchange: { name: 'Bolsa do Submundo', index: 'Índice do Submundo', indexShort: 'ISM' },
    reputationLabel: 'Respeito',
    luckText: {
      viral: { label: 'Fama no submundo' },
      cliente_vip: { label: 'Cliente grande apareceu' },
      elogio: { label: 'Respeito na rua' },
      desconto: { label: 'Fornecedor baratinho' },
      doente: { label: 'Capanga sumiu' },
      quebra: {
        label: 'Equipamento apreendido',
        description: 'Custo de 20% do investimento inicial (mínimo R$ 1.500). Chance de 6%.',
      },
      furto: { label: 'Rival roubou o estoque', description: 'Perde 40% do estoque que sobrou e R$ 800. Chance de 5%.' },
      avaliacao: { label: 'Cliente espalhou fofoca' },
      demissao: { label: 'Capanga traiu e saiu' },
      multa: { label: 'Achaque de policial corrupto' },
    },
    dilemmaText: {
      pedido: {
        label: 'Encomenda grande',
        summary: 'Um cliente de fora quer um lote extra com 20% de desconto. Quem aceitar e não entregar tudo paga multa.',
        acceptLabel: 'Aceitar a encomenda',
      },
      aumento: {
        label: 'Capangas pedem aumento',
        summary: 'Os capangas pedem 10% de aumento. Recusar pode causar greve.',
        text: () =>
          'Aceitar: salários +10% neste mês, capacidade +5% e respeito +2. Recusar: 35% de chance de greve, com capacidade −30% neste mês.',
      },
      fundo: {
        label: 'Sócio oculto quer entrar',
        summary: 'Um figurão oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      promocao: {
        label: 'Queima de estoque',
        summary: 'Preço −30% no mês com procura +60%. Cuidado com a capacidade.',
        text: (_n, biz) =>
          `Neste mês seu preço cai 30% e a procura sobe 60%; respeito +2. Garanta capangas${
            biz.hasStock ? ' e estoque' : ''
          } para atender, senão o respeito cai.`,
      },
      reforma: {
        label: 'Reforçar o esconderijo',
        summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
        text: (n) =>
          `Invista ${money(n.reformCost)} agora (vira equipamento). ` +
          'A partir do próximo mês a procura fica 8% maior (até +25% somando reformas).',
      },
    },
  },
  online: {
    id: 'online',
    label: 'Online',
    icon: '🛒',
    tagline: 'Lojas virtuais, marketplaces, cursos e canais de vídeo disputando clientes do país inteiro.',
    teaches: 'Quanto custa conquistar cada cliente e quanto vale o cliente que volta.',
    rules: [
      'Sem aluguel: todos vendem para o país inteiro. Loja virtual, loja em marketplace e revenda sem estoque disputam os mesmos compradores.',
      'O anúncio fica mais caro quando todo mundo anuncia: o preço sobe com o gasto médio das empresas com anúncios.',
      `A plataforma fica com parte das vendas: de ${Math.round(
        (BUSINESSES.loja_virtual.platformFee ?? 0) * 100,
      )}% na loja virtual a ${Math.round((BUSINESSES.canal_videos.platformFee ?? 0) * 100)}% no canal de vídeos.`,
      'Parte dos clientes volta a comprar sem anúncio, e o resultado mostra quanto o anúncio custou por cliente novo.',
    ],
    mechanics: { adAuction: true },
    businesses: ['loja_virtual', 'marketplace', 'curso_online', 'canal_videos', 'dropshipping'],
    events: [
      'anuncios_caros',
      'crise',
      'black_friday_online',
      'taxa_plataformas',
      'frete_gratis_marketplace',
      'salario',
      'greve_correios',
      'juros_altos',
      'juros_baixos',
      'impostos',
      'taxa_importados',
      'videos_curtos',
      'anunciantes_cortam',
      'ia_ensina',
      'ano_novo_estudos',
      'golpes_internet',
      'dolar_online',
      'algoritmo_online',
      'inflacao',
    ],
    dilemmas: ALL_DILEMMAS,
    exchange: { name: 'Bolsa Digital', index: 'Índice Digital', indexShort: 'IDG' },
    reputationLabel: 'Avaliação',
    stars: true,
    luckText: {
      viral: { label: 'Vídeo da empresa viralizou' },
      cliente_vip: { label: 'Compra grande de uma empresa' },
      elogio: { label: 'Influenciador elogiou' },
      desconto: { label: 'Fornecedor deu desconto' },
      quebra: { label: 'Site fora do ar' },
      furto: { label: 'Extravio nas entregas' },
      demissao: { label: 'Funcionário pediu demissão' },
    },
    dilemmaText: {
      pedido: {
        label: 'Compra grande de uma empresa',
        summary: 'Uma empresa quer um lote extra com 20% de desconto. Quem aceitar e não entregar tudo paga multa.',
        acceptLabel: 'Aceitar a compra',
        text: (n, biz) =>
          `Uma empresa quer ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada, além dos seus clientes normais. ` +
          `Você precisa de capacidade${biz.hasStock ? ' e estoque' : ''} sobrando. ` +
          `O que não entregar custa ${money2(n.pedidoPenalty)} de multa por unidade e avaliação −5.`,
      },
      influenciador: {
        label: 'Publi com influenciador',
        summary: 'Um influenciador cobra R$ 4.000 por uma publi: 60% de chance de a procura subir 30% no mês.',
      },
      aumento: {
        text: () =>
          'Aceitar: salários +10% neste mês, capacidade +5% e avaliação +2. Recusar: 35% de chance de greve, com capacidade −30% neste mês.',
      },
      sustentavel: {
        label: 'Embalagem sem plástico',
        summary: 'Custo do produto +10% no mês em troca de avaliação +4.',
        text: () => 'Trocar as embalagens por papel: custo do produto +10% neste mês e avaliação +4.',
      },
      fundo: {
        label: 'Fundo de venture capital',
        summary: 'Um fundo de venture capital oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      promocao: {
        label: 'Cupom de desconto',
        summary: 'Uma plataforma propõe preço −30% no mês com procura +60%. Cuidado com a capacidade.',
        text: (_n, biz) =>
          `Neste mês seu preço cai 30% e a procura sobe 60%; avaliação +2. Garanta funcionários${
            biz.hasStock ? ' e estoque' : ''
          } para atender, senão a avaliação cai.`,
      },
      reforma: {
        label: 'Site novo',
        summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
      },
    },
  },
  materia_prima: {
    id: 'materia_prima',
    label: 'Matéria-prima',
    icon: '🌾',
    tagline: 'Fazendas, mineradoras, madeireiras e barcos de pesca vendendo pela cotação do mercado.',
    teaches: 'Commodities, estoque estratégico e proteção contra a queda do preço.',
    rules: [
      'O preço é a cotação do mercado, igual para todos. Ela aparece quando o mês abre, com uma previsão para o mês seguinte que pode errar.',
      `Se as equipes venderem muito no mesmo mês, a cotação cai até ${Math.round(
        (1 - COMMODITY.minSupplyFactor) * 100,
      )}% no fechamento.`,
      'A equipe escolhe quanto produzir e quanto vender: dá para guardar esperando um preço melhor, pagando armazenagem.',
      `Grãos, café, gado e madeira ficam prontos em 2 meses; minério e pesca, em 1 (em partidas de até ${COMMODITY.shortGameRounds} meses, tudo em 1). O clima muda a produção.`,
      'Venda antecipada: trava hoje o preço do que vai entregar no mês seguinte. Quem não entregar paga multa.',
    ],
    mechanics: { commodities: true },
    businesses: ['graos', 'cafe', 'gado', 'mineradora', 'madeireira', 'pesca'],
    events: [
      'seca',
      'juros_altos',
      'geada',
      'china_compra',
      'chuvas_fortes',
      'salario',
      'safra_recorde',
      'clima_perfeito',
      'el_nino',
      'china_freia',
      'dolar_exportacao',
      'impostos',
      'defeso',
      'aftosa',
      'greve_caminhoneiros',
      'juros_baixos',
      'praga',
      'boom_construcao',
      'fiscalizacao_ambiental',
      'inflacao',
    ],
    dilemmas: ['pedido', 'aumento', 'sustentavel', 'fundo', 'reforma'],
    exchange: { name: 'Bolsa de Mercadorias', index: 'Índice das Commodities', indexShort: 'ICM' },
    reputationLabel: 'Reputação',
    luckText: {
      viral: { label: 'Comprador pagou prêmio', description: 'Vendas do mês 10% acima da cotação. Chance de 3%.' },
      cliente_vip: { label: 'Contrato extra com uma trading' },
      elogio: { label: 'Selo de qualidade' },
      desconto: { label: 'Insumos com desconto', description: 'Insumos −20% no mês. Chance de 5%.' },
      doente: {
        label: 'Trabalhador doente',
        description: 'Um trabalhador a menos no mês: a produção cai (o salário é pago). Chance de 6%, com 2 ou mais trabalhadores.',
      },
      quebra: { label: 'Máquina quebrou' },
      furto: { label: 'Roubo de carga' },
      avaliacao: { label: 'Comprador reclamou da qualidade' },
      demissao: { label: 'Trabalhador pediu demissão' },
      multa: { label: 'Multa ambiental' },
    },
    dilemmaText: {
      pedido: {
        label: 'Encomenda de uma trading',
        summary:
          'Uma trading quer comprar um lote extra 20% abaixo da cotação de referência. Quem aceitar e não entregar tudo paga multa.',
        acceptLabel: 'Aceitar a encomenda',
        text: (n, biz) =>
          `Uma trading quer ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada. O lote sai do estoque que sobrar depois da venda antecipada e das vendas do mês. ` +
          `O que não entregar custa ${money2(n.pedidoPenalty)} de multa por unidade e reputação −5.`,
      },
      aumento: {
        label: 'Trabalhadores pedem aumento',
        summary: 'Os trabalhadores pedem 10% de aumento. Recusar pode causar greve.',
        text: () =>
          'Aceitar: salários +10% neste mês, produção +5% e reputação +2. Recusar: 35% de chance de greve, com produção −30% neste mês.',
      },
      sustentavel: {
        label: 'Certificação sustentável',
        summary: 'Insumos +10% no mês em troca de reputação +4.',
        text: () => 'Seguir as regras da certificação: insumos +10% neste mês e reputação +4.',
      },
      fundo: {
        label: 'Fundo do agronegócio',
        summary: 'Um fundo oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      reforma: {
        label: 'Máquinas novas',
        summary: 'Investir 30% do investimento inicial para produzir 8% mais por trabalhador em todos os meses seguintes.',
        text: (n) =>
          `Invista ${money(n.reformCost)} agora (vira equipamento). A partir do próximo mês cada trabalhador produz 8% mais (até +25% somando).`,
      },
    },
  },
  industria: {
    id: 'industria',
    label: 'Indústria',
    icon: '🏭',
    tagline: 'Fábricas de roupas, móveis, bebidas e alimentos vendendo no atacado para as lojas.',
    teaches: 'Custo de produção e ganho de escala.',
    rules: [
      'Cada unidade produzida gasta uma unidade de matéria-prima: compre antes de produzir. Compra grande tem desconto.',
      'As máquinas limitam a produção: a fábrica produz o menor valor entre o que funcionários e máquinas conseguem. Máquina usada é vendida pela metade do preço.',
      `No atacado, o desconto por volume (até ${Math.round(
        INDUSTRY.maxVolumeDiscount * 100,
      )}%) traz pedidos grandes, que pagam o preço com desconto.`,
      'O relatório mostra o custo de cada unidade produzida: produzindo mais, o aluguel e as máquinas pesam menos em cada unidade.',
    ],
    mechanics: { industry: true },
    businesses: ['fabrica_roupas', 'fabrica_moveis', 'fabrica_bebidas', 'fabrica_alimentos'],
    events: [
      'algodao_caro',
      'crise',
      'energia_cara',
      'varejo_aquecido',
      'madeira_cara',
      'salario',
      'importados_baratos',
      'verao_forte',
      'juros_altos',
      'embalagens_caras',
      'inverno_rigoroso',
      'black_friday_industria',
      'trigo_caro',
      'greve_transportes',
      'maquinas_baratas',
      'juros_baixos',
      'credito_industria',
      'fiscalizacao_trabalho',
      'apagao_industria',
      'reforma_casa',
      'impostos',
      'inflacao',
    ],
    dilemmas: ALL_DILEMMAS,
    exchange: { name: 'Bolsa da Indústria', index: 'Índice Industrial', indexShort: 'IIN' },
    reputationLabel: 'Reputação',
    luckText: {
      viral: { label: 'Produto virou moda nas lojas' },
      cliente_vip: { label: 'Pedido extra de uma rede de lojas' },
      elogio: { label: 'Prêmio de qualidade do setor' },
      desconto: { label: 'Fornecedor deu desconto', description: 'Matéria-prima e energia usadas −20% no mês. Chance de 5%.' },
      doente: { label: 'Operário doente' },
      quebra: { label: 'Máquina quebrou' },
      furto: { label: 'Roubo de carga' },
      avaliacao: { label: 'Lote com defeito devolvido' },
      demissao: { label: 'Operário pediu demissão' },
      multa: { label: 'Multa ambiental' },
    },
    dilemmaText: {
      pedido: {
        label: 'Pedido de uma rede de lojas',
        summary: 'Uma rede de lojas quer um lote extra com 20% de desconto. Quem aceitar e não entregar tudo paga multa.',
        acceptLabel: 'Aceitar o pedido',
        text: (n, biz) =>
          `Uma rede quer ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada, além dos pedidos normais. ` +
          'O lote sai dos produtos prontos que sobrarem. ' +
          `O que não entregar custa ${money2(n.pedidoPenalty)} de multa por unidade e reputação −5.`,
      },
      influenciador: {
        label: 'Estande na feira do setor',
        summary: 'Um estande na feira custa R$ 4.000: 60% de chance de os pedidos subirem 30% no mês.',
        text: (n) =>
          `Pague ${money(n.influencerFee)} agora. Com 60% de chance os pedidos sobem 30% neste mês; se a feira for fraca, o dinheiro é perdido.`,
      },
      aumento: {
        label: 'Operários pedem aumento',
        summary: 'Os operários pedem 10% de aumento. Recusar pode causar greve.',
        text: () =>
          'Aceitar: salários +10% neste mês, produção por operário +5% e reputação +2. Recusar: 35% de chance de greve, com produção por operário −30% neste mês.',
      },
      sustentavel: {
        label: 'Energia solar na fábrica',
        summary: 'Matéria-prima e energia +10% no mês em troca de reputação +4.',
        text: () => 'Contratar energia solar e fornecedores certificados: matéria-prima e energia +10% neste mês e reputação +4.',
      },
      fundo: {
        label: 'Fundo de private equity',
        summary: 'Um fundo oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      promocao: {
        label: 'Liquidação para os lojistas',
        summary: 'Preço −30% no mês com pedidos +60%. Cuidado com a produção.',
        text: () =>
          'Neste mês seu preço cai 30% e os pedidos sobem 60%; reputação +2. Garanta matéria-prima, máquinas e funcionários para produzir, senão a reputação cai.',
      },
      reforma: {
        label: 'Modernizar a fábrica',
        summary: 'Investir 30% do investimento inicial para ter +8% de pedidos em todos os meses seguintes.',
      },
    },
  },
  varejo: {
    id: 'varejo',
    label: 'Varejo',
    icon: '🛒',
    tagline: 'Supermercados, farmácias, lojas de roupas, papelarias e lojas de material de construção vendendo para a cidade.',
    teaches: 'Giro de estoque e datas comemorativas.',
    rules: [
      'Cada mês da partida é um mês do calendário: Natal, Dia das Mães, volta às aulas e Black Friday mudam a procura de cada negócio.',
      'A loja só vende parte da mercadoria que tem (prateleira vazia não vende). O que sobra do mês passado vende primeiro, mas na metade do ritmo, e perde valor se continuar parado.',
      `Liquidação (até ${Math.round(
        RETAIL.maxPromo * 100,
      )}%): desconto no estoque que sobrou do mês passado. Ele vende mais rápido, e o preço médio menor atrai mais clientes.`,
      'O relatório mostra o giro do estoque e quantos dias de venda o estoque que sobrou aguenta.',
    ],
    mechanics: { calendar: true, retail: true },
    calendarDates: RETAIL_DATES,
    businesses: ['supermercado', 'farmacia', 'loja_roupas', 'papelaria', 'material_construcao'],
    events: [
      'atacarejo_abriu',
      'crise',
      'surto_gripe',
      'frete_caro_varejo',
      'moda_viral',
      'salario',
      'chuvas_varejo',
      'dinheiro_extra',
      'juros_altos',
      'material_escolar_gratis',
      'credito_reforma',
      'desemprego_sobe',
      'genericos_baratos',
      'assaltos_rua',
      'juros_baixos',
      'shopping_reforma',
      'onda_calor_varejo',
      'app_compras',
      'impostos',
      'procon',
      'importados_internet',
      'inflacao',
    ],
    dilemmas: ['pedido', 'influenciador', 'aumento', 'sustentavel', 'fundo', 'reforma'],
    exchange: { name: 'Bolsa do Varejo', index: 'Índice do Varejo', indexShort: 'IVJ' },
    reputationLabel: 'Reputação',
    luckText: {
      viral: { label: 'Vitrine viralizou nas redes' },
      cliente_vip: { label: 'Compra grande de uma empresa' },
      elogio: { label: 'Elogio no jornal do bairro' },
      desconto: { label: 'Fornecedor deu desconto', description: 'Custo da mercadoria do mês −20%. Chance de 5%.' },
      doente: { label: 'Funcionário doente' },
      quebra: { label: 'Geladeira ou balcão quebrou' },
      furto: { label: 'Furto na loja' },
      avaliacao: { label: 'Reclamação na internet' },
      demissao: { label: 'Funcionário pediu demissão' },
      multa: { label: 'Multa da vigilância sanitária' },
    },
    dilemmaText: {
      pedido: {
        label: 'Compra grande de uma empresa',
        summary: 'Uma empresa quer um lote extra com 20% de desconto. Quem aceitar e não entregar tudo paga multa.',
        acceptLabel: 'Aceitar a compra',
        text: (n, biz) =>
          `Uma empresa quer ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada, além das vendas normais. ` +
          'O lote sai do estoque e do atendimento que sobrarem. ' +
          `O que não entregar custa ${money2(n.pedidoPenalty)} de multa por unidade e reputação −5.`,
      },
      influenciador: {
        label: 'Influenciador da cidade',
        summary: 'Um influenciador cobra R$ 4.000: 60% de chance de a procura subir 30% no mês.',
        text: (n) =>
          `Pague ${money(n.influencerFee)} agora. Com 60% de chance a procura sobe 30% neste mês; se o post não engajar, o dinheiro é perdido.`,
      },
      aumento: {
        label: 'Funcionários pedem aumento',
        summary: 'A equipe da loja pede 10% de aumento. Recusar pode causar greve.',
        text: () =>
          'Aceitar: salários +10% neste mês, atendimento por funcionário +5% e reputação +2. Recusar: 35% de chance de greve, com atendimento por funcionário −30% neste mês.',
      },
      sustentavel: {
        label: 'Sacolas e embalagens sustentáveis',
        summary: 'Mercadoria +10% no mês em troca de reputação +4.',
        text: () => 'Trocar sacolas e embalagens por versões sustentáveis: mercadoria comprada +10% neste mês e reputação +4.',
      },
      fundo: {
        label: 'Rede de lojas quer investir',
        summary: 'Uma rede oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      reforma: {
        label: 'Reformar a loja',
        summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
      },
    },
  },
  servicos: {
    id: 'servicos',
    label: 'Serviços',
    icon: '✂️',
    tagline: 'Salões, academias, oficinas, escolas de idiomas, clínicas e empresas de limpeza vendendo o tempo da equipe.',
    teaches: 'Capacidade e fidelização.',
    rules: [
      'Não há estoque: o produto é o tempo dos funcionários. Quem não é atendido vai embora e a reputação cai.',
      'Parte dos clientes novos vira mensalista e volta todo mês sem disputar a concorrência, menos os que cancelam. Mensalistas são atendidos primeiro.',
      `Equipe sobrecarregada (${Math.round(
        SERVICES.raiseLoad * 100,
      )}% da capacidade ou mais) pede aumento no mês seguinte. Aceitar sobe os salários ${Math.round(
        SERVICES.raiseSalary * 100,
      )}% de vez (até três aumentos); recusar faz ${Math.round(SERVICES.quitShare * 100)}% dos funcionários saírem levando mensalistas.`,
    ],
    mechanics: { services: true },
    businesses: ['salao', 'estudio_fitness', 'oficina', 'escola_idiomas', 'clinica', 'limpeza'],
    events: [
      'ano_novo_academia',
      'crise',
      'temporada_casamentos',
      'falta_mao_de_obra',
      'intercambio_em_alta',
      'salario',
      'carros_velhos',
      'app_de_servicos',
      'juros_altos',
      'plano_de_saude',
      'empresas_terceirizam',
      'gripe_forte',
      'juros_baixos',
      'fiscalizacao_servicos',
      'pecas_importadas',
      'impostos',
      'inflacao',
    ],
    dilemmas: ['pedido', 'influenciador', 'sustentavel', 'fundo', 'promocao', 'reforma'],
    exchange: { name: 'Bolsa de Serviços', index: 'Índice de Serviços', indexShort: 'ISV' },
    reputationLabel: 'Reputação',
    luckText: {
      viral: { label: 'Cliente elogiou nas redes' },
      cliente_vip: { label: 'Empresa fechou pacote para os funcionários' },
      elogio: { label: 'Nota máxima no Google' },
      desconto: { label: 'Fornecedor deu desconto', description: 'Custo por atendimento −20% no mês. Chance de 5%.' },
      doente: { label: 'Profissional doente' },
      quebra: { label: 'Equipamento quebrou' },
      furto: { label: 'Furto no local' },
      avaliacao: { label: 'Cliente reclamou nas redes' },
      demissao: { label: 'Profissional pediu demissão' },
      multa: { label: 'Multa da prefeitura' },
    },
    dilemmaText: {
      pedido: {
        label: 'Pacote para uma empresa',
        summary: 'Uma empresa quer atendimentos extras com 20% de desconto. Quem aceitar e não atender tudo paga multa.',
        acceptLabel: 'Aceitar o pacote',
        text: (n, biz) =>
          `Uma empresa quer ${int(n.lote)} atendimentos (${biz.unitLabel}) a ${money2(n.pedidoPrice)} cada, além dos clientes normais. ` +
          'Eles usam a capacidade que sobrar depois de atender os clientes. ' +
          `O que não atender custa ${money2(n.pedidoPenalty)} de multa por atendimento e reputação −5.`,
      },
      influenciador: {
        label: 'Parceria com um influenciador',
        summary: 'Um influenciador cobra R$ 4.000: 60% de chance de a procura subir 30% no mês.',
        text: (n) =>
          `Pague ${money(n.influencerFee)} agora. Com 60% de chance a procura sobe 30% neste mês; se o post não engajar, o dinheiro é perdido.`,
      },
      sustentavel: {
        label: 'Produtos e materiais sustentáveis',
        summary: 'Custo por atendimento +10% no mês em troca de reputação +4.',
        text: () => 'Usar produtos e materiais certificados: custo por atendimento +10% neste mês e reputação +4.',
      },
      fundo: {
        label: 'Rede de franquias quer investir',
        summary: 'Uma rede oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      promocao: {
        label: 'Semana de portas abertas',
        summary: 'Preço −30% no mês com procura +60%. Cuidado com a capacidade.',
        text: () =>
          'Neste mês seu preço cai 30% e a procura sobe 60%; reputação +2. Garanta funcionários para atender, senão a reputação cai e a equipe pode pedir aumento.',
      },
      reforma: {
        label: 'Reformar o espaço',
        summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
      },
    },
  },
  turismo: {
    id: 'turismo',
    label: 'Turismo e lazer',
    icon: '🏖️',
    tagline: 'Hotéis, pousadas, agências de viagens, bares e casas de shows vivendo de temporada, feriados e reservas.',
    teaches: 'Sazonalidade e reservas.',
    rules: [
      'Cada mês da partida é um mês do calendário: férias, Carnaval, feriados e festas de fim de ano mudam a procura de cada negócio.',
      `Parte dos clientes reserva com um mês de antecedência e paga ${Math.round(
        TOURISM.deposit * 100,
      )}% de sinal. Quem reservou e não cancelou chega primeiro.`,
      'Política flexível atrai mais reservas, mas cancelam mais e o sinal volta; na rígida, o sinal de quem cancela fica com a empresa.',
      `Overbooking (até ${Math.round(
        TOURISM.maxOverbooking * 100,
      )}%): aceitar mais reservas que a capacidade. Quem chega sem vaga recebe o sinal de volta e uma compensação, e a avaliação cai.`,
    ],
    mechanics: { calendar: true, tourism: true },
    calendarDates: TOURISM_DATES,
    businesses: ['hotel', 'pousada', 'agencia_viagens', 'bar', 'casa_shows'],
    events: [
      'feriadao_emendado',
      'crise',
      'chuvas_na_temporada',
      'dolar_alto_turismo',
      'festival_na_cidade',
      'salario',
      'temporada_cruzeiros',
      'app_hospedagem',
      'juros_altos',
      'noticias_violencia',
      'passagens_caras',
      'grande_evento',
      'juros_baixos',
      'blitz_lei_seca',
      'turistas_estrangeiros',
      'surto_dengue',
      'impostos',
      'inflacao',
    ],
    dilemmas: ['pedido', 'influenciador', 'aumento', 'sustentavel', 'fundo', 'promocao', 'reforma'],
    exchange: { name: 'Bolsa do Turismo', index: 'Índice do Turismo', indexShort: 'ITR' },
    reputationLabel: 'Avaliação',
    stars: true,
    luckText: {
      viral: { label: 'Viralizou num perfil de viagens' },
      cliente_vip: { label: 'Excursão fechou pacote' },
      elogio: { label: 'Selo de excelência num site de viagens' },
      desconto: { label: 'Fornecedor deu desconto', description: 'Custo por cliente −20% no mês. Chance de 5%.' },
      doente: { label: 'Funcionário doente' },
      quebra: { label: 'Ar-condicionado quebrou' },
      furto: { label: 'Furto de equipamento' },
      avaliacao: { label: 'Avaliação ruim num site de viagens' },
      demissao: { label: 'Funcionário pediu demissão' },
      multa: { label: 'Multa da vigilância sanitária' },
    },
    dilemmaText: {
      pedido: {
        label: 'Grupo de uma empresa',
        summary: 'Uma empresa quer vagas extras para um grupo com 20% de desconto. Quem aceitar e não atender tudo paga multa.',
        acceptLabel: 'Aceitar o grupo',
        text: (n, biz) =>
          `Uma empresa quer ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada, além dos clientes normais. ` +
          'O grupo usa a capacidade que sobrar depois de quem reservou e dos clientes sem reserva. ' +
          `O que não atender custa ${money2(n.pedidoPenalty)} de multa por vaga e avaliação −5.`,
      },
      influenciador: {
        label: 'Influenciador de viagens',
        summary: 'Um influenciador cobra R$ 4.000: 60% de chance de a procura subir 30% no mês.',
        text: (n) =>
          `Pague ${money(n.influencerFee)} agora. Com 60% de chance a procura sobe 30% neste mês; se o post não engajar, o dinheiro é perdido.`,
      },
      aumento: {
        label: 'Equipe pede aumento na temporada',
        summary: 'A equipe pede 10% de aumento. Recusar pode causar greve.',
        text: () =>
          'Aceitar: salários +10% neste mês, atendimento por funcionário +5% e avaliação +2. Recusar: 35% de chance de greve, com atendimento por funcionário −30% neste mês.',
      },
      sustentavel: {
        label: 'Selo de turismo sustentável',
        summary: 'Custo por cliente +10% no mês em troca de avaliação +4.',
        text: () => 'Adotar práticas sustentáveis certificadas: custo por cliente +10% neste mês e avaliação +4.',
      },
      fundo: {
        label: 'Rede hoteleira quer investir',
        summary: 'Uma rede oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      promocao: {
        label: 'Pacote promocional',
        summary: 'Preço −30% no mês com procura +60%. Cuidado com a capacidade.',
        text: () =>
          'Neste mês seu preço cai 30% e a procura sobe 60%; avaliação +2. Garanta funcionários para atender, senão a avaliação cai.',
      },
      reforma: {
        label: 'Reformar o espaço',
        summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
      },
    },
  },
  transporte: {
    id: 'transporte',
    label: 'Transporte e logística',
    icon: '🚚',
    tagline:
      'Transportadoras, entregas de moto, apps de corrida e locadoras de carros com combustível que muda e veículos que se desgastam.',
    teaches: 'Manutenção e depreciação.',
    rules: [
      'O preço do combustível muda todo mês e aparece quando o mês abre, com uma previsão para o mês seguinte.',
      'Os veículos se desgastam com o uso: quanto mais gastos, mais quebram. O veículo quebrado fica parado metade do mês e precisa de conserto, que o seguro não cobre.',
      'A manutenção (nenhuma, preventiva ou completa) custa por veículo e diminui o desgaste; a completa ainda recupera um pouco dele.',
      `A frota perde valor todo mês pela idade e pelo desgaste, e essa depreciação entra no resultado. Veículo usado é vendido por ${Math.round(
        TRANSPORT.resale * 100,
      )}% do valor.`,
      'No app de corrida os carros são dos motoristas parceiros: com combustível caro ou comissão alta eles ganham menos, trabalham menos e deixam o app.',
    ],
    mechanics: { transport: true },
    businesses: ['transportadora', 'entregas_moto', 'app_corrida', 'locadora'],
    events: [
      'petroleo_dispara',
      'crise',
      'estradas_esburacadas',
      'compras_online_alta',
      'imposto_combustivel_cai',
      'salario',
      'roubo_de_cargas',
      'greve_metro',
      'juros_altos',
      'veiculos_caros',
      'paralisacao_caminhoneiros',
      'ferias_aluguel_carros',
      'juros_baixos',
      'pecas_caras',
      'lei_dos_apps',
      'app_concorrente',
      'impostos',
      'inflacao',
    ],
    dilemmas: ALL_DILEMMAS,
    exchange: { name: 'Bolsa do Transporte', index: 'Índice de Transporte e Logística', indexShort: 'ITL' },
    reputationLabel: 'Reputação',
    luckText: {
      viral: { label: 'Vídeo da empresa viralizou' },
      cliente_vip: { label: 'Contrato extra com uma empresa grande' },
      elogio: { label: 'Reportagem elogiou a pontualidade' },
      desconto: { label: 'Posto deu desconto', description: 'Combustível e custo por viagem −20% no mês. Chance de 5%.' },
      doente: { label: 'Motorista doente' },
      quebra: { label: 'Equipamento da garagem quebrou' },
      furto: { label: 'Furto na garagem' },
      avaliacao: { label: 'Avaliação ruim viralizou' },
      demissao: { label: 'Motorista pediu demissão' },
      multa: { label: 'Multa da fiscalização de trânsito' },
    },
    dilemmaText: {
      pedido: {
        label: 'Contrato de uma empresa',
        summary: 'Uma empresa quer um lote extra de viagens com 20% de desconto. Quem aceitar e não atender tudo paga multa.',
        acceptLabel: 'Aceitar o contrato',
        text: (n, biz) =>
          `Uma empresa quer ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada, além dos clientes normais${
            biz.ridesPerDriver ? ' (a parte dos motoristas é repassada a eles)' : ''
          }. ` +
          `Usa a capacidade que sobrar ${biz.ridesPerDriver ? 'dos motoristas' : 'da frota'} e dos funcionários. ` +
          `O que não atender custa ${money2(n.pedidoPenalty)} de multa por unidade e reputação −5.`,
      },
      influenciador: {
        label: 'Parceria com um influenciador',
        summary: 'Um influenciador cobra R$ 4.000: 60% de chance de a procura subir 30% no mês.',
        text: (n) =>
          `Pague ${money(n.influencerFee)} agora. Com 60% de chance a procura sobe 30% neste mês; se o vídeo não engajar, o dinheiro é perdido.`,
      },
      aumento: {
        label: 'Motoristas pedem aumento',
        summary: 'Os funcionários pedem 10% de aumento. Recusar pode causar greve.',
        text: () =>
          'Aceitar: salários +10% neste mês, capacidade dos funcionários +5% e reputação +2. Recusar: 35% de chance de greve, com capacidade dos funcionários −30% neste mês.',
      },
      sustentavel: {
        label: 'Combustível renovável',
        summary: 'Combustível e custo por viagem +10% no mês em troca de reputação +4.',
        text: () =>
          'Abastecer com combustível renovável e compensar as emissões: combustível e custo por viagem +10% neste mês e reputação +4.',
      },
      fundo: {
        label: 'Empresa de logística quer investir',
        summary: 'Uma empresa de logística oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      promocao: {
        label: 'Cupom de desconto',
        summary: 'Preço −30% no mês com procura +60%. Cuidado com a capacidade.',
        text: () =>
          'Neste mês seu preço cai 30% e a procura sobe 60%; reputação +2. Garanta veículos, motoristas e funcionários para atender, senão a reputação cai.',
      },
      reforma: {
        label: 'Sistema de rastreamento',
        summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
      },
    },
  },
  construcao: {
    id: 'construcao',
    label: 'Construção e imóveis',
    icon: '🏗️',
    tagline: 'Construtoras, imobiliárias, reformas e aluguel de imóveis, com obras que levam meses e juros que pesam.',
    teaches: 'Investimento de longo prazo.',
    rules: [
      `As casas levam meses para ficar prontas (1 mês em partidas de até ${CONSTRUCTION.shortRounds} meses, até 2 nas de até ${CONSTRUCTION.mediumRounds} e 3 nas mais longas): a construtora gasta durante a obra e só recebe quando vende.`,
      `Financiamento próprio de até ${Math.round(
        CONSTRUCTION.maxFinance * 100,
      )}% das obras e dos imóveis comprados: os juros saem todo mês, e o que falta pagar é dívida que sai do valuation, mesmo com parcelas depois do fim da partida.`,
      `Os juros do financiamento (${String(CONSTRUCTION.rate * 100).replace(
        '.',
        ',',
      )}% ao mês) mudam com os eventos, e juros altos afastam quem precisa de crédito para comprar ou reformar.`,
      `Aluguel de imóveis: os inquilinos ficam meses, parte sai todo mês e os imóveis valorizam aos poucos. Vender um imóvel custa ${Math.round(
        CONSTRUCTION.saleCost * 100,
      )}% do valor.`,
      'Imobiliária: além da comissão das vendas, cada venda pode virar um contrato de administração de aluguel, que paga todo mês.',
    ],
    mechanics: { construction: true },
    businesses: ['construtora', 'imobiliaria', 'reformas', 'aluguel_imoveis'],
    events: [
      'selic_sobe',
      'crise',
      'boom_imobiliario',
      'cimento_caro',
      'credito_imobiliario',
      'salario',
      'chuvas_nas_obras',
      'habitacao_popular',
      'juros_altos',
      'reformas_em_alta',
      'falta_pedreiros',
      'alugueis_em_alta',
      'juros_baixos',
      'inquilinos_atrasam',
      'inseguranca_centro',
      'imoveis_valorizam',
      'impostos',
      'inflacao',
    ],
    dilemmas: ALL_DILEMMAS,
    exchange: { name: 'Bolsa Imobiliária', index: 'Índice da Construção e Imóveis', indexShort: 'ICI' },
    reputationLabel: 'Reputação',
    luckText: {
      viral: { label: 'Lançamento viralizou' },
      cliente_vip: { label: 'Investidor pagou à vista' },
      elogio: { label: 'Prêmio de melhor obra do ano' },
      desconto: { label: 'Fornecedor deu desconto no material' },
      doente: { label: 'Pedreiro doente' },
      quebra: { label: 'Betoneira quebrou' },
      furto: { label: 'Furto de material na obra' },
      avaliacao: { label: 'Reclamação de cliente viralizou' },
      demissao: { label: 'Mestre de obras pediu demissão' },
      multa: { label: 'Multa da prefeitura' },
    },
    dilemmaText: {
      pedido: {
        label: 'Encomenda de uma empresa',
        summary: 'Uma empresa quer um lote extra com 20% de desconto. Quem aceitar e não atender tudo paga multa.',
        acceptLabel: 'Aceitar a encomenda',
        text: (n, biz) =>
          `Uma empresa quer ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada, além dos clientes normais. ` +
          (biz.buildMonths
            ? 'Sai das casas prontas que sobrarem. '
            : biz.propertyPrice
              ? 'Ela aluga imóveis vagos por um mês. '
              : `Usa a capacidade que sobrar da equipe${biz.hasStock ? ' e o material em estoque' : ''}. `) +
          `O que não atender custa ${money2(n.pedidoPenalty)} de multa por unidade e reputação −5.`,
      },
      influenciador: {
        label: 'Estande num feirão de imóveis',
        summary: 'Um estande no feirão custa R$ 4.000: 60% de chance de a procura subir 30% no mês.',
        text: (n) =>
          `Pague ${money(n.influencerFee)} agora. Com 60% de chance a procura sobe 30% neste mês; se o feirão for fraco, o dinheiro é perdido.`,
      },
      aumento: {
        label: 'Pedreiros pedem aumento',
        summary: 'Os funcionários pedem 10% de aumento. Recusar pode causar greve.',
        text: () =>
          'Aceitar: salários +10% neste mês, capacidade da equipe +5% e reputação +2. Recusar: 35% de chance de greve, com capacidade da equipe −30% neste mês.',
      },
      sustentavel: {
        label: 'Selo de obra sustentável',
        summary: 'Custo +10% no mês em troca de reputação +4.',
        text: () =>
          'Usar material certificado e reaproveitar água e entulho: custo das obras novas, do material e da manutenção +10% neste mês e reputação +4.',
      },
      fundo: {
        label: 'Fundo imobiliário quer investir',
        summary: 'Um fundo imobiliário oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      promocao: {
        label: 'Feirão com desconto',
        summary: 'Preço −30% no mês com procura +60%. Cuidado com a capacidade.',
        text: () =>
          'Neste mês seu preço cai 30% e a procura sobe 60%; reputação +2. Garanta casas prontas, imóveis vagos ou equipe para atender, senão a reputação cai.',
      },
      reforma: {
        label: 'Estande de vendas novo',
        summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
      },
    },
  },

  economia: {
    id: 'economia',
    label: 'Economia completa',
    icon: '🌐',
    tagline: 'Fazendas, fábricas e lojas de três cadeias: as equipes compram e vendem umas das outras.',
    teaches: 'Como as empresas dependem umas das outras.',
    rules: [
      'Três cadeias: grãos → indústria de alimentos → mercado e restaurante; algodão → confecção → loja de roupas; madeira → marcenaria → loja de móveis.',
      'Mercado automático entre as equipes: quem vende diz quanto oferta e o preço mínimo; quem compra diz quanto quer e o preço máximo. O mais barato vende primeiro, e o negócio sai pelo preço de quem vende.',
      `A compra chega no mês seguinte: quem não se planeja fica sem insumo (e a compra do último mês chegaria depois do fim).`,
      `Sempre há um fornecedor de fora, que cobra ${Math.round((ECONOMY.externalBuy - 1) * 100)}% acima da referência, e um comprador de fora, que paga ${Math.round(
        (1 - ECONOMY.externalSell) * 100,
      )}% abaixo: ninguém trava, mas negociar entre equipes rende bem mais.`,
      'Só as lojas vendem para os clientes da cidade. Fazendas e fábricas vivem do mercado entre equipes, e a reputação delas vem de vender para as outras equipes.',
    ],
    mechanics: { economy: true },
    businesses: [
      'fazenda_graos',
      'industria_alimentos',
      'mercado',
      'restaurante_popular',
      'fazenda_algodao',
      'confeccao',
      'magazine',
      'serraria',
      'marcenaria',
      'loja_moveis',
    ],
    events: [
      'quebra_safra',
      'crise',
      'safra_farta',
      'energia_no_limite',
      'moda_nova',
      'salario',
      'casa_nova',
      'feira_de_alimentos',
      'impostos',
      'desemprego',
      'madeira_escassa',
      'algodao_em_alta',
      'inflacao',
      'turismo_na_cidade',
      'frete_caro',
      'juros_altos',
      'roupas_importadas',
      'juros_baixos',
    ],
    dilemmas: ALL_DILEMMAS,
    exchange: { name: 'Bolsa da Economia', index: 'Índice Geral da Economia', indexShort: 'IGE' },
    reputationLabel: 'Reputação',
    luckText: {
      viral: { label: 'Reportagem sobre a empresa' },
      cliente_vip: { label: 'Pedido grande de uma rede' },
      elogio: { label: 'Prêmio de melhor fornecedor' },
      desconto: { label: 'Desconto na compra de insumos' },
      doente: { label: 'Funcionário doente' },
      quebra: { label: 'Máquina quebrou' },
      furto: { label: 'Furto de carga no galpão' },
      avaliacao: { label: 'Reclamação de cliente viralizou' },
      demissao: { label: 'Encarregado pediu demissão' },
      multa: { label: 'Multa da vigilância sanitária' },
    },
    dilemmaText: {
      pedido: {
        label: 'Pedido de uma rede grande',
        summary: 'Uma rede quer um lote extra com 20% de desconto. Quem aceitar e não atender tudo paga multa.',
        acceptLabel: 'Aceitar o pedido',
        text: (n, biz) =>
          `Uma rede quer ${int(n.lote)} ${biz.unitLabel} a ${money2(n.pedidoPrice)} cada, além dos clientes normais. ` +
          (biz.consumer ? 'Sai do insumo que sobrar no estoque. ' : 'Sai do que a equipe produzir neste mês. ') +
          `O que não atender custa ${money2(n.pedidoPenalty)} de multa por unidade e reputação −5.`,
      },
      influenciador: {
        label: 'Patrocínio de um programa de culinária',
        summary: 'O patrocínio custa R$ 4.000: 60% de chance de a procura subir 30% no mês.',
        text: (n) =>
          `Pague ${money(n.influencerFee)} agora. Com 60% de chance a procura sobe 30% neste mês; se o programa der audiência baixa, o dinheiro é perdido.`,
      },
      aumento: {
        label: 'Equipe pede aumento',
        summary: 'Os funcionários pedem 10% de aumento. Recusar pode causar greve.',
        text: () =>
          'Aceitar: salários +10% neste mês, capacidade da equipe +5% e reputação +2. Recusar: 35% de chance de greve, com capacidade da equipe −30% neste mês (e menos produção para vender).',
      },
      sustentavel: {
        label: 'Selo de produção sustentável',
        summary: 'Custo +10% no mês em troca de reputação +4.',
        text: () =>
          'Reduzir desperdício, tratar resíduos e comprar de quem tem certificado: custo +10% neste mês e reputação +4.',
      },
      fundo: {
        label: 'Fundo do agronegócio quer investir',
        summary: 'Um fundo oferece pagar 30% acima do valuation por 10% da empresa.',
      },
      promocao: {
        label: 'Semana de ofertas',
        summary: 'Preço −30% no mês com procura +60%. Cuidado com o insumo em estoque.',
        text: () =>
          'Neste mês seu preço cai 30% e a procura sobe 60%; reputação +2. Garanta insumo comprado e equipe para atender, senão a reputação cai.',
      },
      reforma: {
        label: 'Reforma da loja e do depósito',
        summary: 'Investir 30% do investimento inicial para ter +8% de procura em todos os meses seguintes.',
      },
    },
  },
}

export const MODE_IDS = Object.keys(MODES) as ModeId[]

/** Configuração do modo; partidas antigas (sem modo) são do Clássico. */
export function modeConfig(mode: ModeId | undefined): ModeConfig {
  return (mode && MODES[mode]) || MODES.classico
}
