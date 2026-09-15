import { useState } from 'react'
import { BOT_LEVELS, BOT_LEVEL_IDS, botNames } from '../engine/bots'
import { MAX_TEAMS } from '../engine/config'
import type { BotLevel } from '../engine/types'
import type { TeamRow } from '../lib/api'
import { Segmented } from './ui'

export interface BotRequest {
  level: BotLevel
  count: number
  /** Nome escolhido, quando é um bot só (o 🤖 entra sozinho). */
  name?: string
}

/** Organizador adiciona bots: empresas que decidem sozinhas quando cada mês abre. */
export function BotsPanel({
  teams,
  busy,
  onAdd,
}: {
  teams: TeamRow[]
  busy?: boolean
  onAdd: (request: BotRequest) => void
}) {
  const [level, setLevel] = useState<BotLevel>('medio')
  const [count, setCount] = useState('1')
  const [name, setName] = useState('')
  const room = MAX_TEAMS - teams.length
  if (room <= 0) return <p className="hint">A partida já tem {MAX_TEAMS} empresas.</p>

  const n = Math.round(Number(count))
  const valid = Number.isFinite(n) && n >= 1 && n <= room
  const suggestion = botNames(
    teams.map((t) => t.name),
    1,
  )[0]

  return (
    <div className="stack-sm">
      <Segmented<BotLevel>
        label="Dificuldade"
        value={level}
        options={BOT_LEVEL_IDS.map((id): [BotLevel, string] => [id, BOT_LEVELS[id].label])}
        onChange={setLevel}
        disabled={busy}
        hint={BOT_LEVELS[level].description}
      />
      <div className="fields">
        <label className="field">
          <span className="field-label">Quantos bots</span>
          <div className="input-wrap">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={room}
              step={1}
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </div>
          <span className="hint">
            Cabem mais {room} {room === 1 ? 'empresa' : 'empresas'}.
          </span>
        </label>
        {n === 1 && (
          <label className="field">
            <span className="field-label">Nome do bot</span>
            <div className="input-wrap">
              <input
                type="text"
                maxLength={27}
                value={name}
                placeholder={suggestion?.replace('🤖 ', '')}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <span className="hint">Em branco: {suggestion}.</span>
          </label>
        )}
      </div>
      <button
        type="button"
        className="btn block"
        disabled={busy || !valid}
        onClick={() => {
          onAdd({ level, count: n, name: n === 1 && name.trim() ? name : undefined })
          setName('')
        }}
      >
        {valid && n > 1 ? `Adicionar ${n} bots` : 'Adicionar bot'}
      </button>
      <p className="hint">
        Os bots decidem sozinhos quando cada mês abre e aparecem com 🤖 no ranking. Para tirar um bot, toque em Remover na
        lista de equipes.
      </p>
    </div>
  )
}
