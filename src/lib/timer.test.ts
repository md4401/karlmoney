import { describe, expect, it } from 'vitest'
import { clockText, minutesText, parseTime, timerLevel, timerView, type RoundTimer } from './timer'

const now = Date.parse('2026-09-14T20:00:00.000Z')
const timer = (patch: Partial<RoundTimer> = {}): RoundTimer => ({
  round: 2,
  duration: 480,
  deadline: '2026-09-14T20:01:30.500Z',
  remaining: null,
  ...patch,
})

describe('timer do pregão', () => {
  it('rodando, esgotado e pausado', () => {
    expect(timerView(timer(), 'open', 2, now)).toEqual({ phase: 'running', seconds: 91, duration: 480 })
    expect(timerView(timer(), 'open', 2, now + 91_000)).toEqual({ phase: 'expired', seconds: 0, duration: 480 })
    expect(timerView(timer({ deadline: null, remaining: 42 }), 'open', 2, now).phase).toBe('paused')
  })

  it('não aparece com o pregão fechado, em outro mês ou sem timer', () => {
    expect(timerView(timer(), 'results', 2, now).phase).toBe('off')
    expect(timerView(timer(), 'open', 3, now).phase).toBe('off')
    expect(timerView(null, 'open', 2, now).phase).toBe('off')
  })

  it('cores: normal, último minuto e últimos 30 s', () => {
    const at = (seconds: number) => timerLevel({ phase: 'running', seconds, duration: 480 })
    expect(at(61)).toBe('normal')
    expect(at(60)).toBe('warn')
    expect(at(30)).toBe('danger')
    expect(timerLevel({ phase: 'expired', seconds: 0, duration: 480 })).toBe('danger')
    expect(timerLevel({ phase: 'paused', seconds: 10, duration: 480 })).toBe('normal')
  })

  it('texto do relógio e horários com microssegundos', () => {
    expect(clockText(125)).toBe('02:05')
    expect(clockText(3725)).toBe('1:02:05')
    expect(clockText(0)).toBe('00:00')
    expect(minutesText(900)).toBe('15 min')
    expect(minutesText(90)).toBe('1 min 30 s')
    expect(parseTime('2026-09-14T19:24:30.014574+00:00')).toBe(Date.parse('2026-09-14T19:24:30.014+00:00'))
  })
})
