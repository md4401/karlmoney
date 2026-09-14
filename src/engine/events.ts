import type { BusinessId, EventChoice, EventId, LocationId, Quality } from './types'

export interface GameEvent {
  id: EventId
  label: string
  effects: string
  demandAll?: number
  demandBusiness?: Partial<Record<BusinessId, number>>
  demandLocation?: Partial<Record<LocationId, number>>
  elasticityMult?: number
  costMult?: number
  salaryMult?: number
  valuationMult?: Partial<Record<BusinessId, number>>
  reputation?: { businesses: BusinessId[]; byQuality: Partial<Record<Quality, number>> }
}

export const EVENTS: Record<EventId, GameEvent> = {
  chuva: {
    id: 'chuva',
    label: 'Semana de chuvas',
    effects: 'Demanda: food truck −40% · zona turística −20% · online +15%',
    demandBusiness: { food_truck: 0.6 },
    demandLocation: { turistica: 0.8, online: 1.15 },
  },
  feriado: {
    id: 'feriado',
    label: 'Feriado prolongado',
    effects: 'Demanda: zona turística +40% · shopping +20% · centro −20% · universidade −30%',
    demandLocation: { turistica: 1.4, shopping: 1.2, centro: 0.8, universidade: 0.7 },
  },
  crise: {
    id: 'crise',
    label: 'Crise econômica',
    effects: 'Demanda de todos −15% · sensibilidade a preço +30%',
    demandAll: 0.85,
    elasticityMult: 1.3,
  },
  inflacao: {
    id: 'inflacao',
    label: 'Inflação dos fornecedores',
    effects: 'Custo de mercadoria e custo variável +25%',
    costMult: 1.25,
  },
  fitness: {
    id: 'fitness',
    label: 'Febre fitness nas redes',
    effects: 'Demanda: academia +35%',
    demandBusiness: { academia: 1.35 },
  },
  black_friday: {
    id: 'black_friday',
    label: 'Black Friday',
    effects: 'Demanda: e-commerce +50% · loja de roupas +20% · sensibilidade a preço +20%',
    demandBusiness: { ecommerce: 1.5, loja: 1.2 },
    elasticityMult: 1.2,
  },
  salario: {
    id: 'salario',
    label: 'Aumento do salário mínimo',
    effects: 'Salários +15%',
    salaryMult: 1.15,
  },
  aulas: {
    id: 'aulas',
    label: 'Volta às aulas',
    effects: 'Demanda: perto da universidade +25%',
    demandLocation: { universidade: 1.25 },
  },
  hype_tech: {
    id: 'hype_tech',
    label: 'Hype de tecnologia',
    effects: 'Startup: demanda +20% · valuation +30%',
    demandBusiness: { startup: 1.2 },
    valuationMult: { startup: 1.3 },
  },
  fiscalizacao: {
    id: 'fiscalizacao',
    label: 'Fiscalização sanitária',
    effects: 'Cafeteria e food truck: reputação −6 com qualidade econômica · +2 com premium',
    reputation: { businesses: ['cafeteria', 'food_truck'], byQuality: { economica: -6, premium: 2 } },
  },
}

export const EVENT_IDS = Object.keys(EVENTS) as EventId[]

export function getEvent(choice: EventChoice | undefined): GameEvent | null {
  return choice && choice !== 'none' ? EVENTS[choice] : null
}

export function eventLabel(choice: EventChoice | undefined): string {
  return getEvent(choice)?.label ?? 'Sem evento'
}

export function eventDemandMult(ev: GameEvent | null, business: BusinessId, location: LocationId): number {
  if (!ev) return 1
  return (ev.demandAll ?? 1) * (ev.demandBusiness?.[business] ?? 1) * (ev.demandLocation?.[location] ?? 1)
}

export function drawEvent(random: () => number = Math.random): EventChoice {
  const options: EventChoice[] = [...EVENT_IDS, 'none']
  return options[Math.floor(random() * options.length)]
}
