import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { DecisionForm, type SavedDecision } from '../components/DecisionForm'
import { MonthBanner, TeamList } from '../components/GameBits'
import { HostQuickControls } from '../components/HostQuickControls'
import { Intro, teamSteps, useIntro } from '../components/Intro'
import { GameTape, StockHeader } from '../components/Market'
import { HistoryTable, MonthReport } from '../components/MonthReport'
import { RankingTable } from '../components/RankingTable'
import { RoundClock, useTimerAlerts } from '../components/Timer'
import { CopyRow, Notice, Panel, Shell, StatusPill } from '../components/ui'
import { MAX_DEVICES } from '../engine/config'
import { eventLabel } from '../engine/events'
import { monthContext } from '../engine/game'
import { monthLabel, monthTag } from '../engine/calendar'
import { modeConfig } from '../engine/modes'
import { defaultBusiness, defaultDecision, sanitizeDecision } from '../engine/rules'
import type { Decision } from '../engine/types'
import { api, type SubmitMeta } from '../lib/api'
import { clock } from '../lib/format'
import { teamInviteUrl } from '../lib/hostActions'
import { buildMarket } from '../lib/market'
import { storage, type Device, type TeamSession } from '../lib/storage'
import { useGame } from '../lib/useGame'
import { useTeamDeviceLease, useTeamPresence, type PresenceMember } from '../lib/usePresence'
import { useRoundTimer } from '../lib/useRoundTimer'

const NICKNAME_MAX = 20

function NicknameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      <span className="field-label">Seu apelido</span>
      <div className="input-wrap">
        <input
          type="text"
          value={value}
          maxLength={NICKNAME_MAX}
          placeholder="Ex.: Ana"
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <span className="hint">Aparece para a sua equipe quando você envia uma decisão.</span>
    </label>
  )
}

function JoinForm({
  code,
  defaultNickname,
  onJoined,
}: {
  code: string
  defaultNickname: string
  onJoined: (session: TeamSession, nickname: string) => void
}) {
  const [name, setName] = useState('')
  const [nickname, setNickname] = useState(defaultNickname)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const r = await api.joinGame(code, name)
      onJoined({ teamId: r.team_id, token: r.token, name: r.name }, nickname)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Panel title={`Criar equipe na partida ${code}`}>
      <form className="stack-sm" onSubmit={submit}>
        <label className="field">
          <span className="field-label">Nome da equipe</span>
          <div className="input-wrap">
            <input
              type="text"
              value={name}
              maxLength={30}
              placeholder="Ex.: Os Visionários"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        </label>
        <NicknameField value={nickname} onChange={setNickname} />
        {error && <Notice kind="error">{error}</Notice>}
        <button type="submit" className="btn primary block" disabled={busy || !name.trim() || !nickname.trim()}>
          {busy ? 'Entrando…' : 'Criar equipe'}
        </button>
        <p className="hint">
          Sua equipe já foi criada por um colega? Peça para ele abrir “Celulares da equipe” e mostrar o QR code.
        </p>
      </form>
    </Panel>
  )
}

function InviteForm({
  invite,
  device,
  members,
  onJoin,
  onCancel,
}: {
  invite: TeamSession
  device: Device
  members: PresenceMember[]
  onJoin: (nickname: string) => void
  onCancel: () => void
}) {
  const [nickname, setNickname] = useState(device.nickname)
  const others = members.filter((m) => m.deviceId !== device.id)
  const full = others.length >= MAX_DEVICES
  return (
    <Panel title={`Entrar na equipe ${invite.name}`}>
      <div className="stack-sm">
        <p className="muted">
          Conectados agora: {others.length ? others.map((m) => m.nickname).join(', ') : 'ninguém'} ({others.length}/
          {MAX_DEVICES})
        </p>
        {full ? (
          <Notice kind="error">A equipe já tem {MAX_DEVICES} celulares conectados.</Notice>
        ) : (
          <NicknameField value={nickname} onChange={setNickname} />
        )}
        <button
          type="button"
          className="btn primary block"
          disabled={full || !nickname.trim()}
          onClick={() => onJoin(nickname)}
        >
          Entrar na equipe
        </button>
        <button type="button" className="btn ghost block" onClick={onCancel}>
          Não é a minha equipe
        </button>
      </div>
    </Panel>
  )
}

function DevicesPanel({
  code,
  session,
  members,
  deviceId,
  open,
}: {
  code: string
  session: TeamSession
  members: PresenceMember[]
  deviceId: string
  open?: boolean
}) {
  const url = teamInviteUrl(window.location.origin, code, session.teamId, session.token)
  return (
    <Panel className="no-print">
      <details open={open}>
        <summary>
          Celulares da equipe ({members.length}/{MAX_DEVICES}) · adicionar celular
        </summary>
        <div className="stack-sm">
          <div className="chips">
            {members.map((m) => (
              <span key={m.deviceId} className="chip ok">
                {m.nickname}
                {m.deviceId === deviceId ? ' (você)' : ''}
              </span>
            ))}
          </div>
          {members.length >= MAX_DEVICES ? (
            <p className="hint">A equipe já tem {MAX_DEVICES} celulares conectados.</p>
          ) : (
            <div className="recovery">
              <div className="qr-box">
                <QRCodeSVG value={url} size={150} marginSize={0} />
              </div>
              <div className="stack-sm grow">
                <p className="muted">
                  Um colega da equipe lê este QR code e entra com o apelido dele. Todos podem preencher e enviar; vale o
                  último envio, e os outros celulares são avisados na hora.
                </p>
                <CopyRow label="Link da equipe (não passe para outras equipes)" value={url} />
              </div>
            </div>
          )}
        </div>
      </details>
    </Panel>
  )
}

export default function Team() {
  const code = (useParams().code ?? '').toUpperCase()
  const { game, teams, error, loading, refresh } = useGame(code)
  const [session, setSession] = useState<TeamSession | null>(() => storage.getTeamSession(code))
  const [device, setDevice] = useState<Device>(() => storage.getDevice())
  const [invite, setInvite] = useState<TeamSession | null>(null)
  const [checkingInvite, setCheckingInvite] = useState(() => window.location.hash.startsWith('#equipe='))
  const [decisions, setDecisions] = useState<Record<string, Partial<Decision>>>({})
  const [meta, setMeta] = useState<Record<string, SubmitMeta>>({})
  const [readyRound, setReadyRound] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // Aparelho do organizador que também joga (ou jogo sozinho contra bots).
  const [hostToken] = useState(() => storage.getHostToken(code))
  const status = game?.status
  const round = game?.round ?? 0
  const lastSubmitAt = session ? (teams.find((t) => t.id === session.teamId)?.last_submit_at ?? null) : null
  const me = session && device.nickname ? { deviceId: device.id, nickname: device.nickname } : null
  const lease = useTeamDeviceLease(session?.teamId ?? null, session?.token ?? null, me)
  const presence = useTeamPresence(session?.teamId ?? invite?.teamId ?? null, lease.access === 'ready' ? me : null)
  // Explicação do jogo: aparece sozinha quando o mês abre (uma vez por celular).
  const intro = useIntro(`team:${code}`, status === 'open' && Boolean(session) && Boolean(device.nickname))
  const timerView = useRoundTimer(game)
  useTimerAlerts(timerView, { vibrate: true })

  function chooseNickname(nickname: string) {
    const clean = nickname.trim().slice(0, NICKNAME_MAX)
    storage.setNickname(clean)
    setDevice((d) => ({ ...d, nickname: clean }))
  }

  // Convite de outro celular da equipe (ou link de recuperação): /j/CODIGO#equipe=<id>:<token>
  useEffect(() => {
    const hash = window.location.hash
    if (!hash.startsWith('#equipe=')) return
    const [teamId, token] = hash.slice('#equipe='.length).split(':')
    api
      .teamSession(teamId, token)
      .then((r) => {
        const found = { teamId, token, name: r.team.name }
        const current = storage.getTeamSession(code)
        if (current?.teamId === teamId) setSession(current)
        else setInvite(found)
      })
      .catch((e: Error) => setNotice(e.message))
      .finally(() => {
        setCheckingInvite(false)
        window.history.replaceState(null, '', window.location.pathname)
      })
  }, [code])

  // Decisões já enviadas pela equipe; recarrega quando qualquer celular da equipe envia.
  useEffect(() => {
    if (!session || !status) return
    let cancelled = false
    api
      .teamSession(session.teamId, session.token)
      .then((r) => {
        if (cancelled) return
        setDecisions(r.decisions ?? {})
        setMeta(r.meta ?? {})
        setReadyRound(round)
      })
      .catch((e: Error) => {
        if (cancelled) return
        if (/inválida/i.test(e.message)) {
          storage.clearTeamSession(code)
          setSession(null)
          setNotice('Sua equipe não está mais nesta partida (o organizador pode ter removido a empresa).')
        } else {
          setReadyRound(round)
        }
      })
    return () => {
      cancelled = true
    }
  }, [session, code, status, round, lastSubmitAt])

  if (!game) {
    return (
      <Shell>
        {loading ? (
          <p className="muted">Carregando…</p>
        ) : (
          <Panel>
            <Notice kind="error">{error ?? 'Partida não encontrada'}</Notice>
            <div className="actions">
              <Link className="btn" to="/">
                Voltar
              </Link>
            </div>
          </Panel>
        )}
      </Shell>
    )
  }

  const rounds = game.state.settings.rounds
  const mode = game.state.settings.mode
  const settings = game.state.settings
  const modeInfo = modeConfig(mode)
  const market = buildMarket(game.state.history, Object.values(game.state.teams), teams)
  const tape = <GameTape market={market} teams={teams} highlight={session?.teamId} />
  const timerBar = <RoundClock view={timerView} />
  const introEl = intro.open && (
    <Intro
      label="Como jogar"
      steps={teamSteps({
        dilemmas: game.state.settings.dilemmas,
        luck: game.state.settings.luck,
        rounds,
        timer: game.state.settings.timer.enabled,
        mode,
      })}
      onClose={intro.close}
    />
  )

  const header = (
    <>
      {session && (
        <span className="team-chip">
          {session.name}
          {device.nickname ? ` · ${device.nickname}` : ''}
        </span>
      )}
      {round > 0 && (
        <span>
          MÊS {round}/{rounds}
          {monthTag(game.state.settings, round)}
        </span>
      )}
      <StatusPill status={game.status} />
    </>
  )

  if (checkingInvite) {
    return (
      <Shell right={header} tape={tape} mode={mode}>
        <p className="muted">Verificando o convite…</p>
      </Shell>
    )
  }

  if (!session && invite) {
    return (
      <Shell right={header} tape={tape} timer={timerBar} onHelp={intro.show} mode={mode}>
        {introEl}
        <InviteForm
          invite={invite}
          device={device}
          members={presence.members}
          onJoin={(nickname) => {
            chooseNickname(nickname)
            storage.setTeamSession(code, invite)
            setSession(invite)
            setInvite(null)
          }}
          onCancel={() => setInvite(null)}
        />
      </Shell>
    )
  }

  if (!session) {
    const canJoin = game.status === 'lobby' || (game.status === 'open' && game.round === 1)
    return (
      <Shell right={header} tape={tape} timer={timerBar} onHelp={intro.show} mode={mode}>
        {introEl}
        {notice && <Notice kind="info">{notice}</Notice>}
        {canJoin ? (
          <JoinForm
            code={code}
            defaultNickname={device.nickname}
            onJoined={(s, nickname) => {
              chooseNickname(nickname)
              storage.setTeamSession(code, s)
              setSession(s)
              setNotice(null)
              refresh()
            }}
          />
        ) : (
          <Panel title="Partida em andamento">
            <p className="muted">
              Não é mais possível criar equipe nesta partida. Para entrar numa equipe que já existe, peça o QR code a um
              colega da equipe ou ao organizador.
            </p>
          </Panel>
        )}
      </Shell>
    )
  }

  if (!device.nickname) {
    return (
      <Shell right={header} tape={tape} timer={timerBar} onHelp={intro.show} mode={mode}>
        {introEl}
        <NicknamePrompt teamName={session.name} onSave={chooseNickname} />
      </Shell>
    )
  }

  if (lease.access !== 'ready') {
    return (
      <Shell right={header} tape={tape} timer={timerBar} mode={mode}>
        <Panel title="Conectando seu celular à equipe">
          {lease.access === 'error' ? (
            <div className="stack-sm">
              <Notice kind="error">{lease.accessError}</Notice>
              <button type="button" className="btn primary" onClick={lease.retry}>Tentar novamente</button>
            </div>
          ) : <p className="muted">Verificando a equipe…</p>}
        </Panel>
      </Shell>
    )
  }

  const { teamId, token } = session
  const teamName = session.name
  const myTeam = game.state.teams[teamId] ?? null
  const history = game.state.history
  const record = history.find((h) => h.round === round)
  const previous = history.filter((h) => h.round < round).at(-1)
  const myResult = record?.results[teamId]
  const myRow = record?.ranking.find((r) => r.teamId === teamId)
  const devices = (
    <DevicesPanel
      code={code}
      session={session}
      members={presence.members}
      deviceId={device.id}
      open={game.status === 'lobby'}
    />
  )
  const hostControls = hostToken && (
    <HostQuickControls
      game={game}
      teams={teams}
      hostToken={hostToken}
      myTeamId={teamId}
      timerView={timerView}
      refresh={refresh}
    />
  )

  function renderOpen() {
    if (readyRound !== round) return <p className="muted">Carregando…</p>
    const savedDecision = decisions[String(round)]
    const savedMeta = meta[String(round)]
    const saved: SavedDecision | undefined =
      savedDecision && savedMeta
        ? {
            decision: sanitizeDecision(savedDecision, myTeam, round, rounds, mode),
            by: savedMeta.by,
            device: savedMeta.device,
            at: savedMeta.at,
          }
        : undefined
    const initial =
      saved?.decision ??
      (myTeam
        ? sanitizeDecision(
            { ...myTeam.lastDecision, location: myTeam.location, loan: 0, investment: 0, forward: 0, promo: 0, dilemma: 'decline' },
            myTeam,
            round,
            rounds,
            mode,
          )
        : defaultDecision(defaultBusiness(mode)))
    return (
      <>
        <StockHeader
          market={market}
          teamId={teamId}
          name={teamName}
          business={myTeam?.business}
          location={myTeam?.location}
          row={previous?.ranking.find((r) => r.teamId === teamId)}
          total={previous?.ranking.length}
        />
        <MonthBanner state={game!.state} round={round} hideDilemma />
        {saved && (
          <Notice kind="ok">
            Decisões do mês {round} enviadas por {saved.by ?? 'um celular da equipe'} às {clock(saved.at)} ✓ Qualquer
            celular da equipe pode alterar até o organizador fechar o mês.
          </Notice>
        )}
        <DecisionForm
          key={round}
          round={round}
          team={myTeam}
          ctx={monthContext(game!.state, round)}
          initial={initial}
          saved={saved}
          deviceId={device.id}
          lastResult={previous?.results[teamId]}
          others={Object.values(game!.state.teams).filter((t) => t.id !== teamId)}
          locked={timerView.phase === 'expired'}
          onSubmit={async (d) => {
            const at = await api.submitDecision(teamId, token, round, d, device.nickname, device.id)
            setDecisions((prev) => ({ ...prev, [round]: d }))
            setMeta((prev) => ({ ...prev, [round]: { by: device.nickname, device: device.id, at } }))
            refresh()
            return at
          }}
        />
        {hostControls}
        {previous?.results[teamId] && (
          <Panel>
            <details>
              <summary>Resultado do {monthLabel(settings, previous.round, 'mês')}</summary>
              <div className="stack top-gap">
                <MonthReport
                  result={previous.results[teamId]}
                  row={previous.ranking.find((r) => r.teamId === teamId)}
                />
                <RankingTable rows={previous.ranking} highlight={teamId} market={market} round={previous.round} />
              </div>
            </details>
          </Panel>
        )}
      </>
    )
  }

  function renderResults(final: boolean) {
    return (
      <>
        {!final && hostControls}
        <StockHeader
          market={market}
          teamId={teamId}
          name={teamName}
          business={myResult?.business}
          location={myResult?.location}
          row={myRow}
          total={record?.ranking.length}
          upTo={round}
        />
        <Panel
          title={final ? 'Resultado final' : `Resultado do ${monthLabel(settings, round, 'mês')}`}
          right={<span className="hint">{eventLabel(record?.event)}</span>}
        >
          {myResult ? (
            <MonthReport result={myResult} row={myRow} />
          ) : (
            <p className="muted">Sua equipe não participou deste mês.</p>
          )}
        </Panel>
        <Panel title="Ranking">
          <RankingTable rows={record?.ranking ?? []} highlight={teamId} market={market} round={round} />
        </Panel>
        {final && (
          <Panel title="Sua evolução">
            <HistoryTable history={history} teamId={teamId} />
          </Panel>
        )}
      </>
    )
  }

  return (
    <Shell right={header} tape={tape} timer={timerBar} onHelp={intro.show} mode={mode}>
      {introEl}
      {error && <Notice kind="error">Conexão instável: {error}</Notice>}

      {game.status === 'lobby' && (
        <>
          <StockHeader market={market} teamId={teamId} name={teamName} />
          <Panel title="Você está na partida">
            <div className="stack-sm">
              <p className="muted">Aguardando o organizador abrir o mês 1.</p>
              <p>
                Modo de jogo:{' '}
                <strong>
                  {modeInfo.icon} {modeInfo.label}
                </strong>{' '}
                · {modeInfo.tagline}
              </p>
              <button type="button" className="btn block" onClick={intro.show}>
                Como jogar
              </button>
            </div>
            <div className="top-gap">
              <TeamList teams={teams} round={0} tickers={market.tickers} bots={game.state.bots} />
            </div>
          </Panel>
          {hostControls}
          {devices}
        </>
      )}

      {game.status === 'open' && renderOpen()}

      {game.status === 'closing' && (
        <>
          <Panel title={`Fechando o mês ${round}`}>
            <p className="muted">Calculando as cotações…</p>
          </Panel>
          {hostControls}
        </>
      )}

      {game.status === 'results' && renderResults(false)}
      {game.status === 'finished' && renderResults(true)}

      {game.status !== 'lobby' && devices}
    </Shell>
  )
}

function NicknamePrompt({ teamName, onSave }: { teamName: string; onSave: (nickname: string) => void }) {
  const [nickname, setNickname] = useState('')
  return (
    <Panel title={`Equipe ${teamName}`}>
      <div className="stack-sm">
        <NicknameField value={nickname} onChange={setNickname} />
        <button type="button" className="btn primary block" disabled={!nickname.trim()} onClick={() => onSave(nickname)}>
          Continuar
        </button>
      </div>
    </Panel>
  )
}
