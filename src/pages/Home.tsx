import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Notice, Panel, Shell } from '../components/ui'
import { MODES, MODE_IDS } from '../engine/modes'
import { api } from '../lib/api'
import { storage } from '../lib/storage'

export default function Home() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function create() {
    setBusy(true)
    setError(null)
    try {
      const game = await api.createGame()
      storage.setHostToken(game.code, game.host_token)
      navigate(`/host/${game.code}`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function join(e: FormEvent) {
    e.preventDefault()
    const clean = code.trim().toUpperCase()
    if (clean) navigate(`/j/${clean}`)
  }

  return (
    <Shell>
      <div className="hero">
        <h1>
          KARL<span>MONEY</span>
        </h1>
        <p className="muted">
          A bolsa de valores das empresas da turma · modos {MODE_IDS.map((id) => MODES[id].label).join(', ')} · de 2 a 48
          meses
        </p>
      </div>

      <Panel title="Entrar como equipe">
        <form className="stack-sm" onSubmit={join}>
          <label className="field">
            <span className="field-label">Código da partida</span>
            <div className="input-wrap">
              <input
                type="text"
                value={code}
                maxLength={5}
                placeholder="ABCDE"
                autoCapitalize="characters"
                autoComplete="off"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
            </div>
          </label>
          <button type="submit" className="btn primary block" disabled={!code.trim()}>
            Entrar
          </button>
        </form>
      </Panel>

      <Panel title="Jogar contra bots">
        <div className="stack-sm">
          <p className="muted">
            Sozinho e sem organizador: escolha o modo, a duração e quantos bots vão disputar a cidade com você.
          </p>
          <Link className="btn block" to="/solo">
            Jogar contra bots
          </Link>
        </div>
      </Panel>

      <Panel title="Primeira vez?">
        <div className="stack-sm">
          <p className="muted">Veja como jogar, as regras e como os números são calculados.</p>
          <Link className="btn block" to="/manual">
            Abrir o manual
          </Link>
        </div>
      </Panel>

      <Panel title="Organizador">
        <div className="stack-sm">
          <p className="muted">Cria uma partida nova com QR code para as equipes entrarem.</p>
          <button type="button" className="btn block" disabled={busy} onClick={create}>
            {busy ? 'Criando…' : 'Criar partida'}
          </button>
          {error && <Notice kind="error">{error}</Notice>}
        </div>
      </Panel>
    </Shell>
  )
}
