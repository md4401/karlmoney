import type { SectorRules } from '../sector'
import type { ModeId } from '../types'
import { ONLINE_RULES } from './online'

/**
 * Etapas próprias do modo no fechamento do mês. Os modos sem etapas próprias usam só as regras gerais.
 * É uma função (e não um objeto) para não depender da ordem em que os arquivos são carregados.
 */
export function sectorRules(mode: ModeId): SectorRules | undefined {
  switch (mode) {
    case 'online':
      return ONLINE_RULES
    default:
      return undefined
  }
}
