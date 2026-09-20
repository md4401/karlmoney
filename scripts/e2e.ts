/**
 * Teste ponta a ponta contra o Supabase local: partida completa de 6 meses com muitas equipes e timer,
 * mais uma partida rápida de 3 meses e uma partida curta em cada modo especial,
 * usando as mesmas funções que o site usa (api + ações do organizador + motor).
 * Uso: npm run e2e -- 30
 */
import { BOT_BY } from '../src/engine/bots'
import { BUSINESSES, CONSTRUCTION, DEFAULT_ROUNDS, ECONOMY, MAX_TEAMS } from '../src/engine/config'
import { EVENTS } from '../src/engine/events'
import { normalizeState } from '../src/engine/game'
import { MODES, MODE_IDS } from '../src/engine/modes'
import { seededRandom } from '../src/engine/rng'
import { allowedLocations, defaultDecision, devEffortFor } from '../src/engine/rules'
import type { BusinessId, Decision, LocationId, ModeId, Quality } from '../src/engine/types'
import { api, type GameRow } from '../src/lib/api'
import {
  addBots,
  closeRound,
  finishGame,
  openRound,
  reopenRound,
  updateSettings,
  type DilemmaOption,
  type EventOption,
} from '../src/lib/hostActions'
import { buildCsv } from '../src/lib/report'
import { supabase } from '../src/lib/supabase'

interface TestTeam {
  id: string
  token: string
  name: string
  business: BusinessId
  location: LocationId
}

const N = Number(process.argv[2] ?? MAX_TEAMS)
const ROUNDS = DEFAULT_ROUNDS
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const failures: string[] = []
const target = process.env.VITE_SUPABASE_URL
if (!target || !['localhost', '127.0.0.1'].includes(new URL(target).hostname)) {
  throw new Error('E2E exige VITE_SUPABASE_URL apontando para o Supabase local')
}

function check(ok: boolean, message: string) {
  console.log(`  ${ok ? '✓' : '✗'} ${message}`)
  if (!ok) failures.push(message)
}

async function expectError(promise: Promise<unknown>, contains: string, message: string) {
  try {
    await promise
    check(false, `${message} (não deu erro)`)
  } catch (e) {
    const text = (e as Error).message
    check(text.includes(contains), `${message} → "${text}"`)
  }
}

async function load(code: string): Promise<GameRow> {
  const row = await api.fetchGame(code)
  if (!row) throw new Error('partida não encontrada')
  return { ...row, state: normalizeState(row.state) }
}

async function sendDecision(teamId: string, token: string, round: number, data: Decision, by = 'Teste', device = `e2e-${teamId}`) {
  await api.claimTeamDevice(teamId, token, device, by)
  return api.submitDecision(teamId, token, round, data, by, device)
}

async function concurrencyChecks() {
  const { code } = await api.createGame()
  const attempts = await Promise.allSettled(
    Array.from({ length: MAX_TEAMS + 2 }, (_, i) => api.joinGame(code, `Paralela ${i + 1}`)),
  )
  check(attempts.filter((result) => result.status === 'fulfilled').length === MAX_TEAMS,
    'entradas simultâneas respeitam o limite de equipes')

  const closeGame = await api.createGame()
  const joined = await api.joinGame(closeGame.code, 'Corrida')
  let game = await load(closeGame.code)
  await openRound(game, closeGame.host_token, 1)
  game = await load(closeGame.code)
  await api.claimTeamDevice(joined.team_id, joined.token, 'corrida', 'Corrida')
  const [submission, closing] = await Promise.allSettled([
    api.submitDecision(joined.team_id, joined.token, 1, defaultDecision(), 'Corrida', 'corrida'),
    closeRound(game, closeGame.host_token),
  ])
  check(closing.status === 'fulfilled', 'fechamento concorrente terminou')
  const result = (await load(closeGame.code)).state.history[0]?.results[joined.team_id]
  check(submission.status !== 'fulfilled' || Boolean(result?.submitted),
    'envio aceito durante fechamento aparece no resultado')
}

async function main() {
  const [gamesRead, teamsRead] = await Promise.all([
    supabase.from('games').select('id,code,state').limit(1),
    supabase.from('teams').select('id,game_id,name').limit(1),
  ])
  check(Boolean(gamesRead.error) && Boolean(teamsRead.error), 'tabelas de partidas e equipes não permitem leitura anônima direta')
  const helperCall = await supabase.rpc('iso_time', { p: new Date().toISOString() })
  check(Boolean(helperCall.error), 'funções auxiliares do banco não ficam expostas à API anônima')

  console.log(`\nPartida de teste com ${N} equipes`)
  const created = await api.createGame()
  const { code, host_token: host, game_id: gameId } = created
  console.log(`  código ${code}`)

  const rand = seededRandom(code)
  const combos = MODES.classico.businesses.flatMap((b) => allowedLocations(b).map((l) => [b, l] as const))

  console.log('\nEntrada')
  const teams: TestTeam[] = []
  for (let i = 1; i <= N; i++) {
    const joined = await api.joinGame(code, `Equipe ${String(i).padStart(2, '0')}`)
    const [business, location] = combos[Math.floor(rand() * combos.length)]
    teams.push({ id: joined.team_id, token: joined.token, name: joined.name, business, location })
    // Nome repetido é testado antes da partida lotar (com 30 equipes o limite responde primeiro).
    if (i === 1) await expectError(api.joinGame(code, 'equipe 01'), 'Já existe', 'nome repetido é recusado')
  }
  check(teams.length === N, `${N} equipes entraram`)
  if (N >= MAX_TEAMS) await expectError(api.joinGame(code, 'Extra'), `${MAX_TEAMS} equipes`, 'limite de equipes')
  await expectError(
    api.updateGame(gameId, '00000000-0000-0000-0000-000000000000', 0, 'lobby', 0),
    'inválido',
    'token de organizador falso é recusado',
  )
  await expectError(
    sendDecision(teams[0].id, teams[0].token, 1, defaultDecision()),
    'não está aberto',
    'enviar antes de abrir o mês é recusado',
  )
  await expectError(
    api.submitDecision(teams[0].id, teams[1].token, 1, defaultDecision()),
    'inválida',
    'token de outra equipe é recusado',
  )
  await expectError(
    api.submitDecision(teams[0].id, teams[0].token, 1, [] as unknown as Decision),
    'Decisão inválida',
    'payload de decisão malformado é recusado',
  )
  const recovered = await api.teamToken(gameId, host, teams[0].id)
  check(recovered.token === teams[0].token, 'link de recuperação devolve o token da equipe')

  console.log('\nConfiguração dos eventos')
  let game = await load(code)
  check(game.state.settings.rounds === ROUNDS && !game.state.settings.timer.enabled, 'partida nova: 6 meses e sem timer')
  await updateSettings(game, host, {
    ...game.state.settings,
    eventMode: 'manual',
    luck: true,
    dilemmas: true,
    intensity: 'normal',
    timer: { enabled: true, firstSeconds: 900, otherSeconds: 480 },
  })
  game = await load(code)
  check(
    game.state.settings.eventMode === 'manual' && game.state.settings.luck && game.state.settings.dilemmas,
    'configuração salva: manual, sorte e azar e dilemas ligados',
  )
  await expectError(
    api.updateGame(gameId, host, game.revision - 1, game.status, game.round),
    'mudou em outro aparelho',
    'revisão antiga não sobrescreve a partida',
  )
  check(game.state.settings.timer.enabled, 'timer ligado: 15 min no mês 1 e 8 min nos outros')

  // Meses 1 e 2 no modo manual; do 3 em diante, automático.
  const manualPlan: Record<number, { event: EventOption; dilemma: DilemmaOption }> = {
    1: { event: 'crise', dilemma: 'pedido' },
    2: { event: 'none', dilemma: 'pedido' },
  }
  const lastDemand = new Map<string, number>()
  const qualities: Quality[] = ['economica', 'padrao', 'premium']

  for (let round = 1; round <= ROUNDS; round++) {
    console.log(`\nMês ${round}`)
    const opened = await openRound(game, host, round, manualPlan[round])
    game = await load(code)
    check(
      game.status === 'open' && game.round === round,
      `aberto no modo ${game.state.settings.eventMode} (evento: ${opened.event}, dilema: ${opened.dilemma})`,
    )
    const expectedTimer = round === 1 ? 900 : 480
    check(
      game.timer?.round === round && game.timer.duration === expectedTimer && Boolean(game.timer.deadline),
      `timer começou com ${expectedTimer / 60} min`,
    )
    if (round === 1) {
      check(opened.event === 'crise' && opened.dilemma === 'none', 'manual respeita o evento e não há dilema no mês 1')
      const before = game.updated_at
      const paused = await api.hostTimer(gameId, host, 'pause')
      check(paused?.deadline === null && (paused?.remaining ?? 0) > 880, `pausar guarda o tempo que falta (${paused?.remaining} s)`)
      await expectError(
        api.hostTimer(gameId, '00000000-0000-0000-0000-000000000000', 'pause'),
        'inválido',
        'timer com token falso é recusado',
      )
      const resumed = await api.hostTimer(gameId, host, 'resume')
      check(Boolean(resumed?.deadline) && resumed?.remaining === null, 'continuar volta a contar')
      const added = await api.hostTimer(gameId, host, 'add', 60)
      check(added?.duration === 960, '+1 min soma no tempo total')
      const meta = await api.fetchGameMeta(code)
      check(meta?.updated_at === before && meta?.timer?.duration === 960, 'mexer no timer não força baixar o estado inteiro')
    }
    if (round === 2) check(opened.event === 'none' && opened.dilemma === 'pedido', 'manual respeita o dilema escolhido')
    if (round === 3) {
      check(
        opened.event === 'none' || EVENTS[opened.event].duration === 1,
        'sorteio não começa outro evento longo com a crise em andamento',
      )
    }
    if (round >= 3) check(opened.dilemma !== 'none', 'automático sorteia um dilema')

    // No mês 5, o organizador remove a última empresa no meio do jogo.
    if (round === 5) {
      const removed = teams.pop()!
      await api.removeTeam(gameId, host, removed.id)
      check(!(await api.fetchTeams(code)).some((t) => t.id === removed.id), `empresa ${removed.name} removida no mês 5`)
      await expectError(api.teamSession(removed.id, removed.token), 'inválida', 'celular da empresa removida perde o acesso')
    }

    // No mês 1, a última equipe não envia; nos meses 3 e 5, três equipes não enviam.
    const skipped = new Set(
      round === 1 ? [teams[teams.length - 1].id] : round === 3 || round === 5 ? teams.slice(0, 3).map((t) => t.id) : [],
    )
    const submissions = teams
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => !skipped.has(t.id))
      .map(({ t, i }) => {
        const biz = BUSINESSES[t.business]
        const expected = (lastDemand.get(t.id) ?? biz.baseDemand) * (0.9 + rand() * 0.4)
        const decision: Decision = {
          ...defaultDecision(t.business, t.location),
          price: Math.round(biz.refPrice * (0.9 + rand() * 0.3) * 100) / 100,
          quality: qualities[Math.floor(rand() * 3)],
          employees: Math.max(1, Math.ceil(expected / biz.capacityPerEmployee)),
          stock: biz.hasStock ? Math.ceil(expected) : 0,
          marketing: Math.round(1000 + rand() * 5000),
          loan: round === 2 ? 10_000 : 0,
          investment: round === 3 && rand() < 0.3 ? 15_000 : 0,
          insurance: i % 3 === 0,
          dilemma: i % 2 === 0 ? 'accept' : 'decline',
        }
        return sendDecision(t.id, t.token, round, decision, `Celular ${i + 1}`, `aparelho-${i + 1}`)
      })
    await Promise.all(submissions)

    if (round === 1) {
      // Dois celulares da mesma equipe enviam decisões diferentes: vale a última.
      const t = teams[0]
      await sendDecision(t.id, t.token, 1, defaultDecision(t.business, t.location), 'Ana', 'aparelho-ana')
      await sendDecision(
        t.id,
        t.token,
        1,
        { ...defaultDecision(t.business, t.location), marketing: 4321 },
        'Bruno',
        'aparelho-bruno',
      )
      const session = await api.teamSession(t.id, t.token)
      check(
        session.meta['1']?.by === 'Bruno' && session.meta['1']?.device === 'aparelho-bruno' && session.decisions['1']?.marketing === 4321,
        'dois celulares: vale o último envio e fica registrado quem enviou',
      )
      const row = (await api.fetchTeams(code)).find((x) => x.id === t.id)
      check(row?.last_submit_by === 'Bruno', 'lista de equipes mostra quem enviou por último')
      await api.claimTeamDevice(t.id, t.token, 'aparelho-extra-1', 'Extra 1')
      await expectError(
        api.claimTeamDevice(t.id, t.token, 'aparelho-extra-2', 'Extra 2'),
        '5 celulares',
        'sexto celular é recusado pelo banco',
      )
    }

    const registered = (await api.fetchTeams(code)).filter((t) => t.submitted_round === round).length
    check(registered === teams.length - skipped.size, `${registered} decisões registradas`)

    if (round === 5) {
      // O tempo acaba: as decisões travam.
      await api.hostTimer(gameId, host, 'start', 10)
      await sleep(12_500)
      await expectError(
        sendDecision(teams[0].id, teams[0].token, round, defaultDecision(teams[0].business, teams[0].location)),
        'acabou',
        'decisão enviada depois do tempo é recusada',
      )
    }

    const started = Date.now()
    await closeRound(game, host)
    const elapsed = Date.now() - started
    game = await load(code)
    check(game.status === 'results', `fechado em ${elapsed} ms`)

    const record = game.state.history.find((h) => h.round === round)
    if (!record) throw new Error(`mês ${round} sem resultado`)
    const results = Object.values(record.results)
    check(record.ranking.length === teams.length, `ranking com ${teams.length} equipes`)
    check(game.timer === null, 'fechar o mês desliga o timer')
    check(
      record.ranking.every((r, i) => r.position === i + 1),
      'posições em ordem',
    )
    check(
      results.every(
        (r) =>
          Number.isFinite(r.valuation) &&
          Number.isFinite(r.profit) &&
          r.cash >= 0 &&
          r.reputation >= 0 &&
          r.reputation <= 100 &&
          r.teamShare >= 0.51 - 1e-9,
      ),
      'números válidos (caixa ≥ 0, reputação 0–100, equipe com ≥ 51%)',
    )
    if (round === 1) {
      const late = teams[teams.length - 1]
      const result = record.results[late.id]
      check(
        Boolean(result) && !result.submitted && result.business === 'cafeteria',
        'no mês 1, quem não enviou entra com a cafeteria padrão',
      )
      late.business = result.business
      late.location = result.location
    }
    if (skipped.size) {
      check(
        [...skipped].every((id) => !record.results[id].submitted && record.results[id].decision.dilemma === 'decline'),
        'quem não enviou repetiu a decisão e recusou o dilema',
      )
    }
    for (const r of results) lastDemand.set(r.teamId, r.demand)

    if (round === 2) {
      const accepted = results.filter((r) => r.decision.dilemma === 'accept')
      check(
        accepted.length > 0 && accepted.every((r) => r.dilemma?.id === 'pedido' && r.dilemma.accepted),
        `${accepted.length} equipes aceitaram o pedido e têm o resultado do dilema`,
      )
      const insured = results.filter((r) => r.decision.insurance)
      check(insured.length > 0 && insured.every((r) => r.insuranceCost > 0), `seguro cobrado de ${insured.length} equipes`)
      await updateSettings(game, host, { ...game.state.settings, eventMode: 'auto' })
      game = await load(code)
      check(game.state.settings.eventMode === 'auto', 'organizador trocou para o modo automático')
    }
    if (round === 3) check(record.activeEvents.includes('crise'), 'a crise do mês 1 continua ativa no mês 3')

    if (round === 4) {
      check(!record.activeEvents.includes('crise'), 'a crise acabou depois de 3 meses')
      const before = JSON.stringify(record.ranking)
      await reopenRound(game, host)
      game = await load(code)
      check(game.status === 'open' && !game.state.history.some((h) => h.round === 4), 'reabrir desfaz o fechamento')
      await closeRound(game, host)
      game = await load(code)
      const again = game.state.history.find((h) => h.round === 4)
      check(JSON.stringify(again?.ranking) === before, 'fechar de novo dá o mesmo ranking (inclusive imprevistos)')
    }
  }

  console.log('\nFinal')
  check(
    Object.values(game.state.teams).every((t) => t.bankDebt === 0),
    'dívida bancária quitada no mês 6',
  )
  const luckCount = game.state.history.reduce(
    (sum, h) => sum + Object.values(h.results).reduce((n, r) => n + r.luck.length, 0),
    0,
  )
  check(luckCount > 0, `${luckCount} imprevistos sorteados em ${ROUNDS} meses`)
  await expectError(api.joinGame(code, 'Atrasada'), 'já começou', 'criar equipe depois do mês 1 é recusado')
  await finishGame(game, host)
  game = await load(code)
  check(game.status === 'finished', 'partida encerrada')
  const csvLines = buildCsv(game.state).slice(1).split('\r\n').length
  const rows = game.state.history.reduce((n, h) => n + h.ranking.length, 0)
  check(csvLines === 1 + rows, `planilha com ${rows} linhas (a empresa removida fica nos meses 1 a 4)`)
  const sizeKb = Math.round(JSON.stringify(game.state).length / 1024)
  check(sizeKb < 1024, `estado final com ${sizeKb} KB`)

  await quickGame()
  for (const mode of MODE_IDS) if (mode !== 'classico') await modeGame(mode)
  await botGame()

  const ranking = game.state.history[game.state.history.length - 1].ranking
  const losers = Object.values(game.state.teams).filter((t) => t.profitHistory.reduce((a, b) => a + b, 0) < 0).length
  console.log(
    `\n  Pódio: ${ranking
      .slice(0, 3)
      .map((r) => `${r.position}º ${r.name} (${BUSINESSES[r.business].label}, ${r.points} pts)`)
      .join(' · ')}`,
  )
  console.log(`  Equipes com prejuízo acumulado: ${losers}/${N} (as decisões deste teste são sorteadas)`)
  await concurrencyChecks()
  console.log(failures.length ? `\n${failures.length} FALHA(S)` : '\nTUDO OK')
  process.exit(failures.length ? 1 : 0)
}

/** Partida rápida: 3 meses, 2 equipes e timer de 1 minuto. */
async function quickGame() {
  console.log('\nPartida rápida (3 meses)')
  const { code, host_token: host, game_id: gameId } = await api.createGame()
  const a = await api.joinGame(code, 'Rápida A')
  const b = await api.joinGame(code, 'Rápida B')
  let game = await load(code)
  await updateSettings(game, host, {
    ...game.state.settings,
    rounds: 3,
    timer: { enabled: true, firstSeconds: 60, otherSeconds: 60 },
  })
  game = await load(code)
  check(game.state.settings.rounds === 3, 'duração salva: 3 meses')
  for (let round = 1; round <= 3; round++) {
    await openRound(game, host, round)
    game = await load(code)
    check(game.timer?.duration === 60, `mês ${round} aberto com timer de 1 min`)
    await sendDecision(a.team_id, a.token, round, { ...defaultDecision('cafeteria'), loan: round === 1 ? 20_000 : 0 })
    if (round === 2) await expectError(api.hostTimer(gameId, host, 'add', 5), 'inválido', '+ tempo menor que 10 s é recusado')
    await closeRound(game, host)
    game = await load(code)
  }
  check(game.state.history.length === 3, 'três meses fechados')
  check(game.state.teams[a.team_id].bankDebt === 0, 'empréstimo quitado no mês 3')
  check(
    game.state.history[0].results[b.team_id]?.business === 'cafeteria',
    'equipe sem decisão no mês 1 jogou com a cafeteria padrão',
  )
}

/** Bots: o organizador adiciona antes e durante o mês 1; eles decidem sozinhos e entram no ranking. */
async function botGame() {
  console.log('\nBots (3 meses)')
  const { code, host_token: host, game_id: gameId } = await api.createGame()
  const people = await api.joinGame(code, 'Pessoas SA')
  let game = await load(code)
  await updateSettings(game, host, { ...game.state.settings, rounds: 3 })
  game = await load(code)
  const first = await addBots(game, host, { count: 3, level: 'medio' })
  game = await load(code)
  check(first.length === 3 && first.every((n) => n.startsWith('🤖 ')), `3 bots adicionados: ${first.join(', ')}`)
  check(Object.keys(game.state.bots ?? {}).length === 3 && game.state.settings.rounds === 3, 'bots guardados sem perder a configuração')

  await openRound(game, host, 1)
  game = await load(code)
  let teams = await api.fetchTeams(code)
  check(
    teams.filter((t) => game.state.bots?.[t.id]).every((t) => t.submitted_round === 1 && t.last_submit_by === BOT_BY),
    'bots enviaram as decisões ao abrir o mês 1',
  )
  const late = await addBots(game, host, { count: 1, level: 'dificil', name: 'Tardio' })
  game = await load(code)
  teams = await api.fetchTeams(code)
  check(
    late[0] === '🤖 Tardio' && teams.find((t) => t.name === late[0])?.submitted_round === 1,
    'bot adicionado com o mês 1 aberto já decide',
  )
  await sendDecision(people.team_id, people.token, 1, defaultDecision('cafeteria'))
  await closeRound(game, host)
  game = await load(code)
  check(game.state.history[0].ranking.length === 5, 'ranking do mês 1 com a equipe de pessoas e 4 bots')
  check(Object.keys(game.state.bots ?? {}).length === 4, 'fechar o mês mantém a lista de bots')

  // Mês 2 aberto sem os bots decidirem, como se o celular do organizador tivesse fechado no meio.
  await api.updateGame(gameId, host, game.revision, 'open', 2, {
    ...game.state,
    events: { ...game.state.events, 2: 'none' },
    dilemmas: { ...game.state.dilemmas, 2: 'none' },
  })
  game = await load(code)
  await closeRound(game, host)
  game = await load(code)
  const month2 = game.state.history.find((h) => h.round === 2)
  check(
    Boolean(month2) && Object.keys(game.state.bots ?? {}).every((id) => month2?.results[id]?.submitted),
    'bot sem decisão enviada decide no fechamento',
  )

  await openRound(game, host, 3)
  game = await load(code)
  await closeRound(game, host)
  game = await load(code)
  const before = JSON.stringify(game.state.history.find((h) => h.round === 3)?.ranking)
  await reopenRound(game, host)
  game = await load(code)
  await closeRound(game, host)
  game = await load(code)
  check(
    JSON.stringify(game.state.history.find((h) => h.round === 3)?.ranking) === before,
    'reabrir e fechar de novo dá o mesmo ranking com bots',
  )
  await expectError(addBots(game, host, { count: 1, level: 'facil' }), 'já começou', 'não dá para adicionar bots depois do mês 1')
}

/** Partida curta num modo especial: 3 meses e uma equipe para cada negócio do modo. */
async function modeGame(mode: ModeId) {
  const info = MODES[mode]
  console.log(`\nModo ${info.label} (3 meses)`)
  const { code, host_token: host } = await api.createGame()
  const joined: { team_id: string; token: string; business: BusinessId }[] = []
  for (const [i, business] of info.businesses.entries()) {
    const t = await api.joinGame(code, `Equipe ${i + 1}`)
    joined.push({ team_id: t.team_id, token: t.token, business })
  }
  let game = await load(code)
  await updateSettings(game, host, {
    ...game.state.settings,
    mode,
    rounds: 3,
    luck: true,
    dilemmas: true,
    // Modos com datas: novembro, dezembro e janeiro.
    ...(info.mechanics.calendar ? { startMonth: 11 } : {}),
  })
  game = await load(code)
  check(game.state.settings.mode === mode, `modo salvo: ${info.label}`)
  const rand = seededRandom(code)
  for (let round = 1; round <= 3; round++) {
    const opened = await openRound(game, host, round)
    game = await load(code)
    const events: string[] = info.events
    const dilemmas: string[] = info.dilemmas
    check(opened.event === 'none' || events.includes(opened.event), `mês ${round}: evento do modo (${opened.event})`)
    if (round > 1) check(dilemmas.includes(opened.dilemma), `mês ${round}: dilema do modo (${opened.dilemma})`)
    await Promise.all(
      joined.map((t, i) => {
        const biz = BUSINESSES[t.business]
        return sendDecision(t.team_id, t.token, round, {
          ...defaultDecision(t.business),
          // Produtos em desenvolvimento ficam prontos no mês 1, mesmo se um funcionário ficar doente.
          employees: Math.max(
            devEffortFor(biz, 3, mode) + 1,
            Math.ceil((biz.baseDemand * (0.8 + rand() * 0.4)) / biz.capacityPerEmployee),
          ),
          stock: biz.hasStock ? Math.ceil(biz.baseDemand * (0.8 + rand() * 0.6)) : 0,
          apps: i % 2 === 0,
          launder: 20_000,
          security: i % 2 === 0 ? 3000 : 0,
          bribe: i === 0 ? 2000 : 0,
          attack: i === 1,
          front: round >= 2 ? 'lavajato' : 'nenhuma',
          // Matéria-prima: a primeira equipe vende antecipado nos meses 1 e 2.
          forward: i === 0 && round < 3 ? 5 : 0,
          // Indústria: metade das fábricas dá desconto por volume.
          volumeDiscount: i % 2 === 1 ? 0.15 : 0,
          // Varejo: uma equipe em cada três faz promoção.
          promo: i % 3 === 2 ? 0.2 : 0,
          // Serviços: metade das empresas recusa os pedidos de aumento.
          raise: i % 2 === 0 ? 'accept' : 'decline',
          // Turismo: metade das empresas faz overbooking; uma em cada três usa a política rígida.
          overbooking: i % 2 === 1 ? 0.2 : 0,
          cancelPolicy: i % 3 === 0 ? 'rigida' : 'flexivel',
          // Transporte: a primeira empresa compra um veículo no mês 2 e vende um no mês 3; a manutenção varia; o app
          // cobra 30% de comissão.
          buyVehicles: i === 0 && round === 2 ? 1 : 0,
          sellVehicles: i === 0 && round === 3 ? 1 : 0,
          maintenance: (['nenhuma', 'preventiva', 'completa'] as const)[i % 3],
          commission: 0.3,
          // Construção: a construtora começa 2 casas por mês; o aluguel compra um imóvel no mês 2 e vende um no mês 3;
          // metade das empresas financia o máximo e a outra metade não financia nada.
          produce: 2,
          buyProperties: i === 3 && round === 2 ? 1 : 0,
          sellProperties: i === 3 && round === 3 ? 1 : 0,
          financeShare: i % 2 === 0 ? CONSTRUCTION.maxFinance : 0,
          // Economia completa: todo mundo oferta o que produz e compra insumo; metade paga o preço do fornecedor de
          // fora e a outra metade só compra das equipes.
          offer: biz.chainOutput ? biz.baseDemand : 0,
          minPrice: biz.chainOutput ? ECONOMY.reference[biz.chainOutput] : 0,
          order: biz.chainInput ? biz.baseDemand : 0,
          maxPrice: biz.chainInput
            ? ECONOMY.reference[biz.chainInput] * (i % 2 === 0 ? ECONOMY.externalBuy : 1)
            : 0,
          dilemma: i % 2 === 0 ? 'accept' : 'decline',
        })
      }),
    )
    await closeRound(game, host)
    game = await load(code)
  }
  const results = game.state.history.flatMap((h) => Object.values(h.results))
  check(results.length === 3 * info.businesses.length, `${results.length} resultados em 3 meses`)
  check(
    results.every((r) => info.businesses.includes(r.business)),
    'todas as empresas são negócios do modo',
  )
  if (info.mechanics.spoilage) {
    check(
      results.every((r) => r.stockLeft === 0 && r.food !== undefined && r.food.wasted >= 0),
      'a comida que sobra estraga no fim do mês',
    )
  }
  if (info.mechanics.deliveryApps) {
    const withApps = results.filter((r) => r.food?.apps)
    check(
      withApps.length > 0 && withApps.every((r) => (r.food?.appFee ?? 0) > 0 || r.served === 0),
      `${withApps.length} resultados pagaram a taxa dos apps`,
    )
    check(
      results.filter((r) => !r.decision.apps).every((r) => r.food?.appFee === 0),
      'quem não vende pelos apps não paga taxa',
    )
  }
  if (info.mechanics.development) {
    const products = Object.values(game.state.history[0].results).filter((r) => (r.tech?.devEffort ?? 0) > 0)
    check(
      products.length > 0 && products.every((r) => r.revenue === 0 && r.tech?.launchedNow),
      `${products.length} produtos ficaram prontos no mês 1 sem vender`,
    )
  }
  if (info.mechanics.crime) {
    check(
      results.every((r) => r.crime !== undefined && r.taxes === 0 && !r.decision.insurance),
      'todas as empresas têm dinheiro sujo e atenção da polícia, sem impostos nem seguro',
    )
    const laundered = results.filter((r) => (r.crime?.laundered ?? 0) > 0)
    check(laundered.length > 0, `${laundered.length} lavagens de dinheiro`)
    check(
      Object.values(game.state.teams).every((t) => t.front === 'lavajato'),
      'fachada comprada no mês 2 continua no mês 3',
    )
  }
  if (info.mechanics.tourism) {
    check(
      results.every((r) => r.tourism !== undefined && r.tourism.month === ((10 + r.round - 1) % 12) + 1),
      'temporada de novembro a janeiro nos resultados',
    )
    check(
      results.every((r) => r.tourism!.arrived === r.tourism!.booked - r.tourism!.cancelled),
      'reservas: chegaram = reservadas − canceladas',
    )
    const lastRound = Math.max(...results.map((r) => r.round))
    check(
      results.filter((r) => r.round === lastRound).every((r) => r.tourism!.newBookings === 0),
      'sem reservas para depois do último mês',
    )
    check(Object.values(game.state.teams).every((t) => (t.bookings ?? 0) === 0), 'nenhuma reserva pendente no fim')
  }
  if (info.mechanics.transport) {
    check(
      [1, 2, 3].every((round) => (game.state.fuel?.[round]?.price ?? 0) > 0),
      'combustível de cada mês gravado ao abrir',
    )
    check(
      results.every((r) => r.transport !== undefined && r.transport.fuelPrice === game.state.fuel?.[r.round]?.price),
      'resultados com o combustível do mês',
    )
    const fleets = results.filter((r) => r.transport?.fleet)
    check(
      fleets.length > 0 &&
        fleets.every((r) => {
          const f = r.transport!.fleet!
          return f.vehicles === f.vehiclesStart - f.sold + f.bought
        }),
      `${fleets.length} resultados com frota: começo − vendidos + comprados`,
    )
    const first = joined[0].team_id
    check(game.state.history[1].results[first]?.transport?.fleet?.bought === 1, 'veículo comprado no mês 2')
    check(game.state.history[2].results[first]?.transport?.fleet?.sold === 1, 'veículo usado vendido no mês 3')
    const apps = results.filter((r) => r.transport?.drivers)
    check(
      apps.length > 0 && apps.every((r) => r.decision.commission === 0.3 && r.transport!.drivers!.start > 0),
      `${apps.length} resultados do app de corrida com motoristas e comissão`,
    )
  }
  if (info.mechanics.economy) {
    const sellers = results.filter((r) => r.economy?.product)
    check(
      sellers.length > 0 && sellers.every((r) => r.economy!.soldTeams + r.economy!.soldExternal === r.economy!.offered),
      `${sellers.length} resultados de venda: tudo o que foi ofertado foi vendido (equipes ou comprador de fora)`,
    )
    check(
      sellers.some((r) => r.economy!.soldTeams > 0),
      'houve venda de uma equipe para outra',
    )
    const buyers = results.filter((r) => r.economy?.input)
    check(
      buyers.length > 0 &&
        buyers.every((r) => r.economy!.boughtTeams + r.economy!.boughtExternal === r.economy!.arriving),
      `${buyers.length} resultados de compra: o que foi comprado chega no mês seguinte`,
    )
    check(
      game.state.history[1].results[joined[0].team_id] !== undefined &&
        buyers.filter((r) => r.round > 1).every((r) => r.economy!.arrived >= 0 && r.economy!.inputUsed <= r.economy!.arrived + 100_000),
      'o insumo do mês anterior chega antes de ser usado',
    )
    check(
      results.every((r) => r.round < 3 || r.economy?.input === undefined || r.decision.order === 0),
      'no último mês ninguém compra insumo (chegaria depois do fim)',
    )
  }
  if (info.mechanics.construction) {
    check(
      results.every((r) => r.construction !== undefined && r.construction.rate > 0),
      'juros do financiamento em todos os resultados',
    )
    const builders = results.filter((r) => r.construction?.builder)
    check(
      builders.length > 0 &&
        builders.every((r) => {
          const b = r.construction!.builder!
          return b.started === r.decision.produce && b.sold <= b.stockStart + b.readyNow
        }),
      `${builders.length} resultados da construtora: obras começadas e vendas até as casas prontas`,
    )
    check(
      builders.some((r) => r.construction!.builder!.inProgress > 0 && r.construction!.debt > 0),
      'casas em obra e dívida do financiamento no fim do mês',
    )
    const rentals = results.filter((r) => r.construction?.rental)
    check(
      rentals.length > 0 &&
        rentals.every((r) => {
          const x = r.construction!.rental!
          return x.units === x.unitsStart - x.sold + x.bought && x.tenants + x.vacant <= x.units
        }),
      `${rentals.length} resultados do aluguel: imóveis do começo − vendidos + comprados`,
    )
    const landlord = joined[3]?.team_id
    check(game.state.history[1].results[landlord]?.construction?.rental?.bought === 1, 'imóvel comprado no mês 2')
    check(game.state.history[2].results[landlord]?.construction?.rental?.sold === 1, 'imóvel vendido no mês 3')
    const brokers = results.filter((r) => r.construction?.broker)
    check(
      brokers.length > 0 &&
        brokers.every((r) => {
          const b = r.construction!.broker!
          return b.portfolio === b.portfolioStart - b.lost + b.newContracts
        }),
      `${brokers.length} resultados da imobiliária: carteira do começo − saídas + contratos novos`,
    )
  }
  if (info.mechanics.services) {
    check(results.every((r) => r.services !== undefined), 'resultado de clientes e equipe em todos os meses')
    check(
      results.every((r) => r.services!.members === r.services!.servedMembers + r.services!.newMembers),
      'mensalistas no fim = atendidos + novos',
    )
    check(
      Object.values(game.state.teams).every((t) => typeof t.members === 'number'),
      'mensalistas guardados nas equipes',
    )
    const requests = results.filter((r) => r.services?.raiseRequested)
    check(
      requests.every((r) => r.services!.raiseAccepted === (r.decision.raise === 'accept')),
      `${requests.length} pedidos de aumento respondidos`,
    )
  }
  if (info.mechanics.retail) {
    check(game.state.settings.startMonth === 11, 'mês de início salvo: novembro')
    check(
      results.every((r) => r.retail !== undefined && r.retail.month === ((10 + r.round - 1) % 12) + 1),
      'calendário de novembro a janeiro nos resultados',
    )
    const stocked = Object.values(game.state.teams).filter((t) => t.stockUnits > 0)
    check(
      stocked.every((t) => (t.stockLots ?? []).reduce((sum, lot) => sum + lot.units, 0) === t.stockUnits),
      `lotes do estoque batem com o estoque de ${stocked.length} equipes`,
    )
    const promos = results.filter((r) => r.decision.promo > 0)
    check(
      promos.length > 0 && promos.every((r) => r.retail?.promo === r.decision.promo),
      `${promos.length} resultados com promoção`,
    )
  }
  if (info.mechanics.industry) {
    check(
      results.every(
        (r) =>
          r.industry !== undefined &&
          r.industry.produced <= r.industry.machines * (BUSINESSES[r.business].machineOutput ?? 0),
      ),
      'produção de todas as fábricas dentro do limite das máquinas',
    )
    check(Object.values(game.state.teams).every((t) => (t.machines ?? 0) >= 1), 'máquinas guardadas nas equipes')
    const big = results.filter((r) => r.decision.volumeDiscount > 0 && (r.industry?.bigDemand ?? 0) > 0)
    check(big.length > 0, `${big.length} resultados com pedidos grandes pelo desconto por volume`)
  }
  if (info.mechanics.commodities) {
    check(
      [1, 2, 3].every((round) => info.businesses.every((b) => (game.state.quotes?.[round]?.[b]?.open ?? 0) > 0)),
      'cotações de todos os produtos gravadas ao abrir cada mês',
    )
    check(
      results.every(
        (r) =>
          r.commodity !== undefined &&
          r.decision.marketing === 0 &&
          r.decision.price === BUSINESSES[r.business].refPrice,
      ),
      'todas as empresas vendem pela cotação, sem marketing nem preço próprio',
    )
    check(
      Object.values(game.state.history[0].results).every((r) => (r.commodity?.sold ?? 0) > 0),
      'no mês 1 todas venderam o estoque inicial',
    )
    const ready = Object.values(game.state.history[1].results).filter((r) => (r.commodity?.harvested ?? 0) > 0)
    check(
      ready.length === info.businesses.length,
      `${ready.length} empresas com produção pronta no mês 2 (partida de 3 meses: tudo em 1 mês)`,
    )
    check(
      (game.state.history[1].results[joined[0].team_id]?.commodity?.forwardDelivered ?? 0) > 0,
      'venda antecipada do mês 1 entregue no mês 2',
    )
  }
  if (info.mechanics.adAuction) {
    check(
      results.every(
        (r) => r.online !== undefined && r.online.adIndex > 0 && r.online.returning + r.online.newCustomers === r.served,
      ),
      'todas as empresas têm clientes novos, clientes que voltaram e o preço dos anúncios do mês',
    )
    const fees = results.filter((r) => (r.online?.platformFee ?? 0) > 0)
    check(fees.length > 0, `${fees.length} resultados pagaram a taxa da plataforma`)
    const back = results.filter((r) => r.round > 1 && (r.online?.returning ?? 0) > 0)
    check(back.length > 0, `${back.length} resultados com clientes que voltaram sem anúncio`)
  }
  if (info.mechanics.subscriptions) {
    const [, second, third] = game.state.history
    const carried = Object.values(third.results).filter((r) => (r.tech?.subscribersStart ?? 0) > 0)
    check(
      carried.length > 0 &&
        carried.every((r) => r.tech?.subscribersStart === second.results[r.teamId]?.tech?.subscribers),
      `${carried.length} empresas começaram o mês 3 com os assinantes do mês 2`,
    )
  }
  check(
    results.every((r) => Number.isFinite(r.valuation) && r.cash >= 0),
    'números válidos',
  )
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
