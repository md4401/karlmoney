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
  }
  for (const ev of events) {
    mods.demand *= scale(ev.demandAll) * scale(ev.demandBusiness?.[business]) * scale(ev.demandLocation?.[location])
    mods.elasticity *= scale(ev.elasticityMult)
    mods.cost *= scale(ev.costMult) * scale(ev.costBusiness?.[business])
    mods.salary *= scale(ev.salaryMult)
    mods.valuation *= scale(ev.valuationMult?.[business])
    mods.marketing *= scale(ev.marketingMult)
    if (!LOCATIONS[location].online) mods.rent *= scale(ev.rentMult)
    mods.bankRateAdd += (ev.bankRateAdd ?? 0) * k
    mods.taxAdd += (ev.taxAdd ?? 0) * k
    mods.appDemand *= scale(ev.appDemandMult)
    mods.appFeeAdd += (ev.appFeeAdd ?? 0) * k
    if (ev.reputation && (!ev.reputation.businesses || ev.reputation.businesses.includes(business))) {
      mods.reputation += Math.round((ev.reputation.byQuality[quality] ?? 0) * k)
    }
  }
  return mods
}
