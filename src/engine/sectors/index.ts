import { MODES } from '../modes'
import type { SectorRules } from '../sector'
import type { GameState, ModeId } from '../types'
import { COMMODITY_RULES, openQuotes } from './commodities'
import { CONSTRUCTION_RULES } from './construction'
import { ECONOMY_RULES } from './economy'
import { INDUSTRY_RULES } from './industry'
import { ONLINE_RULES } from './online'
import { RETAIL_RULES } from './retail'
import { SERVICES_RULES } from './services'
import { TOURISM_RULES } from './tourism'
import { TRANSPORT_RULES, openFuel } from './transport'

/**
 * Etapas próprias do modo no fechamento do mês. Os modos sem etapas próprias usam só as regras gerais.
 * É uma função (e não um objeto) para não depender da ordem em que os arquivos são carregados.
 */
export function sectorRules(mode: ModeId): SectorRules | undefined {
  switch (mode) {
    case 'online':
      return ONLINE_RULES
    case 'materia_prima':
      return COMMODITY_RULES
    case 'industria':
      return INDUSTRY_RULES
    case 'varejo':
      return RETAIL_RULES
    case 'servicos':
      return SERVICES_RULES
    case 'turismo':
      return TOURISM_RULES
    case 'transporte':
      return TRANSPORT_RULES
    case 'construcao':
      return CONSTRUCTION_RULES
    case 'economia':
      return ECONOMY_RULES
    default:
      return undefined
  }
}

/**
 * O que as equipes precisam ver quando o mês abre: as cotações da Matéria-prima e o combustível do Transporte ficam
 * gravados.
 */
export function openMonthMarket(gameId: string, state: GameState, round: number): GameState {
  const { mechanics } = MODES[state.settings.mode]
  if (mechanics.commodities) {
    return { ...state, quotes: { ...state.quotes, [round]: openQuotes({ gameId, round }, state, round) } }
  }
  if (mechanics.transport) {
    return { ...state, fuel: { ...state.fuel, [round]: openFuel({ gameId, round }, state, round) } }
  }
  return state
}
