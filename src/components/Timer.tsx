import { useEffect, useRef, useState } from 'react'
import { MAX_TIMER_SECONDS, TIMER_ADD_SECONDS } from '../engine/config'
import { clamp } from '../engine/rules'
import type { TimerAction } from '../lib/api'
import { TIMER_WARN_SECONDS, clockText, timerLevel, type TimerView } from '../lib/timer'

/** Relógio do pregão: faixa no topo (celulares), painel (organizador) ou grande (telão). */
export function RoundClock({ view, variant = 'bar' }: { view: TimerView; variant?: 'bar' | 'panel' | 'tv' }) {
  if (view.phase === 'off') return null
  const level = timerLevel(view)
  const label = view.phase === 'paused' ? 'Pausado' : view.phase === 'expired' ? 'Tempo esgotado' : 'Tempo restante'
  const progress = view.duration > 0 ? Math.min(1, view.seconds / view.duration) : 0
  return (
    <div className={`round-clock ${variant} ${level} ${view.phase}`} role="timer">
      <span className="clock-label">{label}</span>
      <span className="clock-time">{clockText(view.seconds)}</span>
      <span className="clock-track" aria-hidden>
        <i style={{ width: `${progress * 100}%` }} />
      </span>
    </div>
  )
}

/** Botões do organizador para o timer do pregão aberto. */
export function HostTimerControls({
  view,
  defaultSeconds,
  busy,
  onAction,
}: {
  view: TimerView
  defaultSeconds: number
  busy?: boolean
  onAction: (action: TimerAction, seconds?: number) => void
}) {
  const [minutes, setMinutes] = useState(String(Math.round(defaultSeconds / 60)))

  if (view.phase === 'off') {
    const value = Number(minutes.replace(',', '.'))
    const valid = Number.isFinite(value) && value > 0
    return (
      <div className="timer-controls">
        <label className="field">
          <span className="field-label">Timer (minutos)</span>
          <div className="input-wrap">
            <input
              type="number"
              inputMode="decimal"
              min={1}
              step={1}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </div>
        </label>
        <button
          type="button"
          className="btn"
          disabled={busy || !valid}
          onClick={() => onAction('start', Math.round(clamp(value * 60, 30, MAX_TIMER_SECONDS)))}
        >
          Iniciar timer
        </button>
      </div>
    )
  }

  return (
    <div className="timer-controls">
      {view.phase === 'paused' ? (
        <button type="button" className="btn" disabled={busy} onClick={() => onAction('resume')}>
          Continuar
        </button>
      ) : (
        <button type="button" className="btn" disabled={busy || view.phase === 'expired'} onClick={() => onAction('pause')}>
          Pausar
        </button>
      )}
      <button type="button" className="btn" disabled={busy} onClick={() => onAction('add', TIMER_ADD_SECONDS)}>
        +1 min
      </button>
      <button type="button" className="btn ghost" disabled={busy} onClick={() => onAction('clear')}>
        Desligar timer
      </button>
    </div>
  )
}

let audio: AudioContext | null = null

/** Precisa de um toque na tela (regra dos navegadores para tocar som). */
export function enableSound(): boolean {
  try {
    audio ??= new AudioContext()
    void audio.resume()
    return true
  } catch {
    return false
  }
}

/** Três bipes curtos. */
export function playAlarm() {
  if (!audio) return
  const start = audio.currentTime
  for (let i = 0; i < 3; i++) {
    const at = start + i * 0.35
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.frequency.value = 880
    osc.connect(gain)
    gain.connect(audio.destination)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.25)
    osc.start(at)
    osc.stop(at + 0.3)
  }
}

/** Vibra no último minuto e quando o tempo acaba; toca o alarme no fim, se o som estiver ligado. */
export function useTimerAlerts(view: TimerView, { vibrate, sound }: { vibrate?: boolean; sound?: boolean }) {
  const previous = useRef(view)
  useEffect(() => {
    const before = previous.current
    previous.current = view
    if (before.phase !== 'running') return
    if (view.phase === 'running' && before.seconds > TIMER_WARN_SECONDS && view.seconds <= TIMER_WARN_SECONDS) {
      if (vibrate) navigator.vibrate?.(200)
    }
    if (view.phase === 'expired') {
      if (vibrate) navigator.vibrate?.([300, 150, 300])
      if (sound) playAlarm()
    }
  }, [view, vibrate, sound])
}
