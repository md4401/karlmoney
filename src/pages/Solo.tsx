import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarSettings, ModeSettings, RoundsSettings } from '../components/GameBits'
import { Notice, Panel, Segmented, Shell } from '../components/ui'
import { BOT_LEVELS, BOT_LEVEL_IDS } from '../engine/bots'
import { currentMonth, usesCalendar } from '../engine/calendar'
import { DEFAULT_SETTINGS, MAX_TEAMS } from '../engine/config'
import type { BotLevel, GameSettings } from '../engine/types'
import { startSoloGame } from '../lib/solo'
import { storage } from '../lib/storage'

const NAME_MAX = 30
const NICKNAME_MAX = 20
const MAX_BOTS = MAX_TEAMS - 1

export default function Solo() {
  const navigate = useNavigate()
  const [company, setCompany] = useState('')
  const [nickname, setNickname] = useState(() => storage.getDevice().nickname)
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS)
  const [bots, setBots] = useState('5')
  const [level, setLevel] = useState<BotLevel>('medio')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const count = Math.round(Number(bots))
  const validCount = Number.isFinite(count) && count >= 1 && count <= MAX_BOTS
  const ready = Boolean(company.trim() && nickname.trim() && validCount && !busy)

  async function start(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    setError(null)
    try {
      const code = await startSoloGame({
        company: company.trim(),
        nickname: nickname.trim(),
        settings,
        bots: count,
        level,
      })
      navigate(`/j/${code}`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Shell mode={settings.mode}>
      <div className="hero">
        <h1>
          KARL<span>MONEY</span>
        </h1>
        <p className="muted">Jogar contra bots</p>
      </div>

      <form className="stack" onSubmit={start}>
        <Panel title="Sua empresa">
          <div className="fields">
            <label className="field">
              <span className="field-label">Nome da empresa</span>
              <div className="input-wrap">
                <input
                  type="text"
                  value={company}
                  maxLength={NAME_MAX}
                  placeholder="Ex.: Os Visionários"
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>
            </label>
            <label className="field">
              <span className="field-label">Seu apelido</span>
              <div className="input-wrap">
                <input
                  type="text"
                  value={nickname}
                  maxLength={NICKNAME_MAX}
                  placeholder="Ex.: Ana"
                  onChange={(e) => setNickname(e.target.value)}
                />
              </div>
            </label>
          </div>
        </Panel>

        <Panel title="Partida">
          <div className="fields">
            <ModeSettings
              mode={settings.mode}
              onChange={(mode) => setSettings((s) => ({ ...s, mode, startMonth: s.startMonth ?? currentMonth() }))}
              disabled={busy}
            />
            <RoundsSettings rounds={settings.rounds} onChange={(rounds) => setSettings((s) => ({ ...s, rounds }))} disabled={busy} />
            {usesCalendar(settings) && (
              <CalendarSettings
                startMonth={settings.startMonth}
                onChange={(startMonth) => setSettings((s) => ({ ...s, startMonth }))}
                disabled={busy}
              />
            )}
          </div>
        </Panel>

        <Panel title="Bots">
          <div className="fields">
            <label className="field">
              <span className="field-label">Quantos bots</span>
              <div className="input-wrap">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_BOTS}
                  step={1}
                  value={bots}
                  onChange={(e) => setBots(e.target.value)}
                />
              </div>
              <span className="hint">De 1 a {MAX_BOTS}.</span>
            </label>
            <Segmented<BotLevel>
              label="Dificuldade"
              value={level}
              options={BOT_LEVEL_IDS.map((id): [BotLevel, string] => [id, BOT_LEVELS[id].label])}
              onChange={setLevel}
              disabled={busy}
              hint={BOT_LEVELS[level].description}
            />
          </div>
        </Panel>

        {error && <Notice kind="error">{error}</Notice>}
        <button type="submit" className="btn primary block" disabled={!ready}>
          {busy ? 'Preparando a partida…' : 'Começar'}
        </button>
        <p className="hint">
          Você decide pelo celular e toca em <strong>Fechar mês</strong> quando terminar. Eventos e dilemas são sorteados e
          não há timer. Dúvidas? <Link to="/manual">Manual do jogo</Link>.
        </p>
      </form>
    </Shell>
  )
}
