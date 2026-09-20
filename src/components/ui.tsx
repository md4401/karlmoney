import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { ModeId } from '../engine/types'
import type { GameStatus } from '../lib/api'
import { pct, trend } from '../lib/format'
import { ModeContext } from '../lib/modeContext'

export function Shell({
  right,
  children,
  wide,
  hideHelp,
  onHelp,
  tape,
  timer,
  mode = 'classico',
}: {
  right?: ReactNode
  children: ReactNode
  wide?: boolean
  hideHelp?: boolean
  /** Botão “?” abre a intro da tela em vez do manual. */
  onHelp?: () => void
  /** Letreiro de cotações abaixo do topo. */
  tape?: ReactNode
  /** Timer do mês, preso ao topo junto com a barra. */
  timer?: ReactNode
  /** Modo de jogo da partida: cores e nomes da bolsa. */
  mode?: ModeId
}) {
  return (
    <ModeContext.Provider value={mode}>
      <div className="app" data-mode={mode}>
        <div className="top-sticky">
          <header className="topbar">
            <Link to="/" className="brand">
              KARL<span>MONEY</span>
            </Link>
            <div className="topbar-right">
              {right}
              {onHelp ? (
                <button type="button" className="help-link" title="Como jogar" aria-label="Como jogar" onClick={onHelp}>
                  ?
                </button>
              ) : (
                !hideHelp && (
                  // Abre em outra aba para não tirar ninguém da partida.
                  <a href="/manual" target="_blank" rel="noreferrer" className="help-link" title="Manual do jogo">
                    ?
                  </a>
                )
              )}
            </div>
          </header>
          {timer}
        </div>
        {tape}
        <main className={wide ? 'container wide' : 'container'}>{children}</main>
      </div>
    </ModeContext.Provider>
  )
}

export function Panel({
  title,
  right,
  children,
  className,
}: {
  title?: ReactNode
  right?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`panel ${className ?? ''}`}>
      {(title || right) && (
        <div className="panel-head">
          {title && <h2 className="panel-title">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

const STATUS_LABEL: Record<GameStatus, string> = {
  lobby: 'Esperando equipes',
  open: 'Mês aberto',
  closing: 'Fechando o mês',
  results: 'Mês fechado',
  finished: 'Encerrado',
}

export function StatusPill({ status }: { status: GameStatus }) {
  return <span className={`pill ${status}`} role="status">{STATUS_LABEL[status]}</span>
}

export function Notice({ kind, children }: { kind: 'ok' | 'error' | 'info'; children: ReactNode }) {
  return <div className={`notice ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>
}

export function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Sem permissão de área de transferência: o campo continua selecionável.
    }
  }
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="copy-row">
        <div className="input-wrap grow">
          <input type="text" readOnly value={value} aria-label={label} onFocus={(e) => e.currentTarget.select()} />
        </div>
        <button type="button" className="btn small" onClick={copy}>
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
    </div>
  )
}

export function NumberField({
  label,
  value,
  onChange,
  step,
  prefix,
  hint,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  step?: number
  prefix?: string
  hint?: ReactNode
}) {
  const [text, setText] = useState(String(value))

  // Mantém o texto digitado, mas acompanha mudanças vindas de fora (ex.: valor corrigido).
  useEffect(() => {
    setText((current) => (Number(current) === value ? current : String(value)))
  }, [value])

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <div className="input-wrap">
        {prefix && <span className="prefix">{prefix}</span>}
        <input
          type="number"
          inputMode="decimal"
          step={step}
          min={0}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            const n = Number(e.target.value)
            onChange(Number.isFinite(n) ? n : 0)
          }}
        />
      </div>
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
  disabled,
}: {
  label?: string
  value: T
  options: [T, string][]
  onChange: (value: T) => void
  hint?: ReactNode
  disabled?: boolean
}) {
  return (
    <div className="field">
      {label && <span className="field-label">{label}</span>}
      <div className="segmented" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
        {options.map(([v, text]) => (
          <button
            type="button"
            key={v}
            className={value === v ? 'active' : ''}
            disabled={disabled}
            onClick={() => value !== v && onChange(v)}
          >
            {text}
          </button>
        ))}
      </div>
      {hint && <span className="hint">{hint}</span>}
    </div>
  )
}

export type Tone = 'up' | 'down' | 'strong' | undefined

export function Line({ label, value, tone, total }: { label: string; value: string; tone?: Tone; total?: boolean }) {
  return (
    <div className={`line ${total ? 'total' : ''}`}>
      <dt>{label}</dt>
      <dd className={tone}>{value}</dd>
    </div>
  )
}

export function Delta({ value }: { value: number }) {
  const t = trend(value)
  return (
    <span className={`delta ${t}`}>
      {t === 'up' ? '▲' : t === 'down' ? '▼' : '■'} {pct(value)}
    </span>
  )
}

export function RepBar({ value }: { value: number }) {
  return (
    <span className="rep">
      <span>{value}</span>
      <span className="rep-bar">
        <i style={{ width: `${value}%` }} />
      </span>
    </span>
  )
}
