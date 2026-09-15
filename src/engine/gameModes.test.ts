import { describe, expect, it } from 'vitest'
import { BUSINESSES, LOCATIONS } from './config'
import { DILEMMAS, DILEMMA_IDS, dilemmaDef, drawDilemma } from './dilemmas'
import { EVENTS, drawEvent } from './events'
import { normalizeSettings } from './game'
import { LUCK, LUCK_IDS, luckInfo } from './luck'
import { MODES, MODE_IDS } from './modes'
import { allowedLocations, defaultBusiness, sanitizeDecision } from './rules'
import type { BusinessId, GameSettings } from './types'

describe('modos de jogo', () => {
  it('partida antiga ou modo desconhecido vira Clássico', () => {
    expect(normalizeSettings({} as Partial<GameSettings>).mode).toBe('classico')
    expect(normalizeSettings({ mode: 'xadrez' } as unknown as Partial<GameSettings>).mode).toBe('classico')
  })

  it('cada modo só usa negócios, eventos e dilemas que existem, e todo negócio tem onde abrir', () => {
    for (const id of MODE_IDS) {
      const m = MODES[id]
      expect(m.businesses.length).toBeGreaterThan(1)
      for (const b of m.businesses) {
        expect(BUSINESSES[b]).toBeDefined()
        expect(allowedLocations(b).length).toBeGreaterThan(0)
        for (const l of allowedLocations(b)) expect(LOCATIONS[l].online).toBe(BUSINESSES[b].online)
      }
      for (const e of m.events) expect(EVENTS[e]).toBeDefined()
      for (const d of m.dilemmas) expect(DILEMMA_IDS).toContain(d)
      expect(new Set(m.events).size).toBe(m.events.length)
    }
  })

  it('Clássico continua com os mesmos locais, textos e empresa padrão', () => {
    expect(allowedLocations('cafeteria')).toEqual(['shopping', 'centro', 'bairro', 'universidade', 'turistica'])
    expect(allowedLocations('ecommerce')).toEqual(['online'])
    expect(defaultBusiness()).toBe('cafeteria')
    for (const id of DILEMMA_IDS) expect(dilemmaDef(id)).toEqual(DILEMMAS[id])
    for (const id of LUCK_IDS) expect(luckInfo(id)).toEqual(LUCK[id])
  })

  it('negócio de fora do modo vira o negócio padrão do modo', () => {
    for (const id of MODE_IDS) {
      const d = sanitizeDecision({ business: 'nao_existe' as BusinessId }, null, 1, 6, id)
      expect(d.business).toBe(MODES[id].businesses[0])
    }
  })

  it('sorteios só escolhem eventos e dilemas do modo', () => {
    for (const id of MODE_IDS) {
      for (let i = 0; i < 50; i++) {
        const event = drawEvent(() => i / 50, {}, 1, id)
        expect(event === 'none' || MODES[id].events.includes(event)).toBe(true)
        expect(MODES[id].dilemmas).toContain(drawDilemma(() => i / 50, {}, 2, 6, id))
      }
    }
  })
})
