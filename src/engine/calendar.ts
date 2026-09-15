// Calendário dos modos com datas: o mês 1 da partida é o mês de início escolhido pelo organizador.
import { MODES } from './modes'
import type { GameSettings } from './types'

export const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

/** Mês do calendário (1 a 12) de um mês da partida. Sem mês de início, a partida começa em janeiro. */
export function calendarMonth(settings: Pick<GameSettings, 'startMonth'>, round: number): number {
  const start = settings.startMonth ?? 1
  return ((((start - 1 + round - 1) % 12) + 12) % 12) + 1
}

/** O modo usa o calendário (datas comemorativas e nome dos meses nas telas). */
export function usesCalendar(settings: Pick<GameSettings, 'mode'>): boolean {
  return MODES[settings.mode]?.mechanics.calendar === true
}

/** Nome do mês do calendário de um mês da partida. */
export function monthName(settings: Pick<GameSettings, 'startMonth'>, round: number): string {
  return MONTH_NAMES[calendarMonth(settings, round) - 1]
}

/** "Mês 3 · novembro" nos modos com calendário; "Mês 3" nos outros. */
export function monthLabel(settings: Pick<GameSettings, 'mode' | 'startMonth'>, round: number, word = 'Mês'): string {
  return usesCalendar(settings) ? `${word} ${round} · ${monthName(settings, round)}` : `${word} ${round}`
}

/** " · NOV" para as barras do topo nos modos com calendário. */
export function monthTag(settings: Pick<GameSettings, 'mode' | 'startMonth'>, round: number): string {
  return usesCalendar(settings) && round > 0 ? ` · ${monthName(settings, round).slice(0, 3).toUpperCase()}` : ''
}

/** Mês atual do aparelho: o padrão do mês de início (só nas telas, nunca no fechamento). */
export function currentMonth(): number {
  return new Date().getMonth() + 1
}
