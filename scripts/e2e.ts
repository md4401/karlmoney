/**
 * Teste ponta a ponta contra o Supabase real: partida completa de 6 meses com muitas equipes,
 * usando as mesmas funções que o site usa (api + ações do organizador + motor).
 * Uso: npm run e2e -- 30
 */
import { BUSINESSES, BUSINESS_IDS, MAX_TEAMS, ROUNDS } from '../src/engine/config'
import { normalizeState } from '../src/engine/game'
import { seededRandom } from '../src/engine/rng'
import { allowedLocations, defaultDecision } from '../src/engine/rules'
import type { BusinessId, Decision, LocationId, Quality } from '../src/engine/types'
import { api, type GameRow } from '../src/lib/api'
import { closeRound, finishGame, openRound, reopenRound } from '../src/lib/hostActions'
import { buildCsv } from '../src/lib/report'

interface TestTeam {
  id: string
  token: string
  name: string
  business: BusinessId
  location: LocationId
}

const N = Number(process.argv[2] ?? MAX_TEAMS)
const failures: string[] = []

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

async function main() {
  console.log(`\nPartida de teste com ${N} equipes`)
  const created = await api.createGame()
  const { code, host_token: host, game_id: gameId } = created
  console.log(`  código ${code}`)

  const rand = seededRandom(code)
  const combos = BUSINESS_IDS.flatMap((b) => allowedLocations(b).map((l) => [b, l] as const))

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
  if (N < MAX_TEAMS) await expectError(api.joinGame(code, 'equipe 01'), 'Já existe', 'nome repetido é recusado')
  if (N >= MAX_TEAMS) await expectError(api.joinGame(code, 'Extra'), `${MAX_TEAMS} equipes`, 'limite de equipes')
  await expectError(
    api.updateGame(gameId, '00000000-0000-0000-0000-000000000000', 'lobby', 0),
    'inválido',
    'token de organizador falso é recusado',
  )
  await expectError(
    api.submitDecision(teams[0].id, teams[0].token, 1, defaultDecision()),
    'não está aberto',
    'enviar antes de abrir o mês é recusado',
  )
  await expectError(
    api.submitDecision(teams[0].id, teams[1].token, 1, defaultDecision()),
    'inválida',
    'token de outra equipe é recusado',
  )
  const recovered = await api.teamToken(gameId, host, teams[0].id)
  check(recovered.token === teams[0].token, 'link de recuperação devolve o token da equipe')

  const lastDemand = new Map<string, number>()
  const qualities: Quality[] = ['economica', 'padrao', 'premium']
  let game = await load(code)

  for (let round = 1; round <= ROUNDS; round++) {
    console.log(`\nMês ${round}`)
    await openRound(game, host, round, 'random')
    game = await load(code)
    check(game.status === 'open' && game.round === round, `aberto (evento: ${game.state.events[round]})`)

    // Nos meses 3 e 5, três equipes não enviam.
    const skipped = new Set(round === 3 || round === 5 ? teams.slice(0, 3).map((t) => t.id) : [])
    const submissions = teams
      .filter((t) => !skipped.has(t.id))
      .map((t) => {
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
        }
        return api.submitDecision(t.id, t.token, round, decision)
      })
    await Promise.all(submissions)

    const registered = (await api.fetchTeams(gameId)).filter((t) => t.submitted_round === round).length
    check(registered === N - skipped.size, `${registered} decisões registradas`)

    const started = Date.now()
    await closeRound(game, host)
    const elapsed = Date.now() - started
    game = await load(code)
    check(game.status === 'results', `fechado em ${elapsed} ms`)

    const record = game.state.history.find((h) => h.round === round)
    if (!record) throw new Error(`mês ${round} sem resultado`)
    const results = Object.values(record.results)
    check(record.ranking.length === N, `ranking com ${N} equipes`)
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
    if (skipped.size) check([...skipped].every((id) => !record.results[id].submitted), 'quem não enviou repetiu a decisão')
    for (const r of results) lastDemand.set(r.teamId, r.demand)

    if (round === 4) {
      const before = JSON.stringify(record.ranking)
      await reopenRound(game, host)
      game = await load(code)
      check(game.status === 'open' && !game.state.history.some((h) => h.round === 4), 'reabrir desfaz o fechamento')
      await closeRound(game, host)
      game = await load(code)
      const again = game.state.history.find((h) => h.round === 4)
      check(JSON.stringify(again?.ranking) === before, 'fechar de novo dá o mesmo ranking')
    }
  }

  console.log('\nFinal')
  check(
    Object.values(game.state.teams).every((t) => t.bankDebt === 0),
    'dívida bancária quitada no mês 6',
  )
  await expectError(api.joinGame(code, 'Atrasada'), 'já começou', 'entrar depois do mês 1 é recusado')
  await finishGame(game, host)
  game = await load(code)
  check(game.status === 'finished', 'partida encerrada')
  const csvLines = buildCsv(game.state).slice(1).split('\r\n').length
  check(csvLines === 1 + N * ROUNDS, `planilha com ${N * ROUNDS} linhas`)
  const sizeKb = Math.round(JSON.stringify(game.state).length / 1024)
  check(sizeKb < 1024, `estado final com ${sizeKb} KB`)

  const ranking = game.state.history[game.state.history.length - 1].ranking
  const losers = Object.values(game.state.teams).filter((t) => t.profitHistory.reduce((a, b) => a + b, 0) < 0).length
  console.log(
    `\n  Pódio: ${ranking
      .slice(0, 3)
      .map((r) => `${r.position}º ${r.name} (${BUSINESSES[r.business].label}, ${r.points} pts)`)
      .join(' · ')}`,
  )
  console.log(`  Equipes com prejuízo acumulado: ${losers}/${N}`)
  console.log(failures.length ? `\n${failures.length} FALHA(S)` : '\nTUDO OK')
  process.exit(failures.length ? 1 : 0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
