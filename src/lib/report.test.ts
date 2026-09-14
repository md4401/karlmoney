import { describe, expect, it } from 'vitest'
import { emptyGameState } from '../engine/game'
import { defaultDecision } from '../engine/rules'
import { closeMonth } from '../engine/simulate'
import { buildCsv } from './report'

describe('planilha CSV', () => {
  it('tem BOM, cabeçalho e uma linha por equipe em cada mês', () => {
    const teams = [
      { id: 'a', name: 'Alfa; SA' },
      { id: 'b', name: 'Beta' },
    ]
    let state = closeMonth({
      gameId: 'g',
      round: 1,
      event: 'none',
      state: emptyGameState(),
      teams,
      decisions: { a: defaultDecision('cafeteria'), b: defaultDecision('loja') },
    })
    state = closeMonth({ gameId: 'g', round: 2, event: 'crise', state, teams, decisions: {} })

    const csv = buildCsv(state)
    const lines = csv.slice(1).split('\r\n')

    expect(csv.startsWith('﻿')).toBe(true)
    expect(lines).toHaveLength(1 + 4)
    expect(lines[0].split(';')[0]).toBe('Mês')
    expect(csv).toContain('"Alfa; SA"')
    expect(lines[3]).toContain('Crise econômica')
    expect(lines[0].split(';')).toContain('Ação')
    expect(csv).toContain(';ALFA3;')
    expect(csv).toContain(';BETA3;')
  })
})
