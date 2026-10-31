/**
 * Única porta do site para o banco (Neon). O navegador manda `{ op, args }` e só pode pedir as operações
 * listadas abaixo: as funções do banco (que conferem o token do organizador ou da equipe) e leituras de
 * games/teams sem as colunas secretas. A conexão com o banco fica só aqui, em DATABASE_URL.
 *
 * Fica num arquivo só, sem importar nada do projeto, para a Vercel empacotar sem surpresas.
 */
import { neon } from '@neondatabase/serverless'

type Arg = 'text' | 'uuid' | 'int' | 'jsonb'

interface Op {
  args: [string, Arg][]
  /** SQL com $1, $2… na ordem de `args`. A coluna devolvida se chama `r`, salvo em `rows`. */
  sql: string
  /** Devolve todas as linhas (leituras de tabela) em vez de só `r` da primeira. */
  rows?: 'many' | 'one'
}

// Horários sempre por iso_time: texto ISO com milissegundos, igual em todas as leituras (o `updated_at` é
// comparado entre consultas) e que o Safari entende.
const GAME_META = 'id, status, round, public.iso_time(updated_at) as updated_at, timer'
const GAME_FULL = 'id, code, status, round, state, public.iso_time(updated_at) as updated_at, timer'
const TEAM_COLUMNS =
  'id, game_id, name, submitted_round, public.iso_time(created_at) as created_at, last_submit_by, public.iso_time(last_submit_at) as last_submit_at'

function call(fn: string, args: [string, Arg][]): Op {
  const params = args.map(([, type], i) => `$${i + 1}::${type}`).join(', ')
  return { args, sql: `select public.${fn}(${params}) as r` }
}

const HOST: [string, Arg][] = [
  ['p_game_id', 'uuid'],
  ['p_host_token', 'uuid'],
]
const TEAM: [string, Arg][] = [
  ['p_team_id', 'uuid'],
  ['p_token', 'uuid'],
]

export const OPS: Record<string, Op> = {
  create_game: call('create_game', []),
  host_login: call('host_login', [
    ['p_code', 'text'],
    ['p_host_token', 'uuid'],
  ]),
  host_get_decisions: call('host_get_decisions', [...HOST, ['p_round', 'int']]),
  host_update_game: call('host_update_game', [
    ...HOST,
    ['p_status', 'text'],
    ['p_round', 'int'],
    ['p_state', 'jsonb'],
  ]),
  host_remove_team: call('host_remove_team', [...HOST, ['p_team_id', 'uuid']]),
  host_team_token: call('host_team_token', [...HOST, ['p_team_id', 'uuid']]),
  host_timer: call('host_timer', [...HOST, ['p_action', 'text'], ['p_seconds', 'int']]),
  join_game: call('join_game', [
    ['p_code', 'text'],
    ['p_name', 'text'],
  ]),
  team_session: call('team_session', TEAM),
  submit_decision: {
    args: [...TEAM, ['p_round', 'int'], ['p_data', 'jsonb'], ['p_by', 'text'], ['p_device', 'text']],
    // Horário em ISO com "T" e "Z": o Safari não entende o formato padrão do Postgres.
    sql: 'select public.iso_time(public.submit_decision($1::uuid, $2::uuid, $3::int, $4::jsonb, $5::text, $6::text)) as r',
  },
  server_time: call('server_time', []),
  presence_ping: call('presence_ping', [
    ['p_team_id', 'uuid'],
    ['p_device', 'text'],
    ['p_nickname', 'text'],
  ]),
  presence_list: call('presence_list', [['p_team_id', 'uuid']]),
  presence_leave: call('presence_leave', [
    ['p_team_id', 'uuid'],
    ['p_device', 'text'],
  ]),
  game_meta: { args: [['code', 'text']], sql: `select ${GAME_META} from public.games where code = $1::text`, rows: 'one' },
  game: { args: [['code', 'text']], sql: `select ${GAME_FULL} from public.games where code = $1::text`, rows: 'one' },
  teams: {
    args: [['game_id', 'uuid']],
    sql: `select ${TEAM_COLUMNS} from public.teams where game_id = $1::uuid order by created_at`,
    rows: 'many',
  },
  /** Consulta periódica: status/rodada/timer da partida e a lista de equipes numa ida só. */
  poll: {
    args: [['code', 'text']],
    sql: `select jsonb_build_object(
        'game', jsonb_build_object(
          'id', g.id, 'status', g.status, 'round', g.round, 'updated_at', public.iso_time(g.updated_at), 'timer', g.timer
        ),
        'teams', coalesce(
          (select jsonb_agg(jsonb_build_object(
              'id', t.id, 'game_id', t.game_id, 'name', t.name, 'submitted_round', t.submitted_round,
              'created_at', public.iso_time(t.created_at), 'last_submit_by', t.last_submit_by,
              'last_submit_at', public.iso_time(t.last_submit_at)
            ) order by t.created_at)
           from public.teams t where t.game_id = g.id),
          '[]'::jsonb)
      ) as r
      from public.games g where g.code = $1::text`,
  },
}

function toParam(type: Arg, value: unknown): unknown {
  if (value === undefined || value === null) return null
  if (type === 'jsonb') return JSON.stringify(value)
  if (type === 'int') {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new BadRequest('Número inválido')
    return Math.trunc(value)
  }
  if (typeof value !== 'string') throw new BadRequest('Valor inválido')
  return value
}

class BadRequest extends Error {}

/** Converte datas em texto ISO para o navegador comparar e mostrar igual em todos os aparelhos. */
function plain(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) out[key] = value instanceof Date ? value.toISOString() : value
  return out
}

export async function runOp(databaseUrl: string, op: string, args: Record<string, unknown> = {}): Promise<unknown> {
  const spec = Object.prototype.hasOwnProperty.call(OPS, op) ? OPS[op] : undefined
  if (!spec) throw new BadRequest('Operação desconhecida')
  const params = spec.args.map(([name, type]) => toParam(type, args[name]))
  const sql = neon(databaseUrl)
  const rows = (await sql.query(spec.sql, params)) as Record<string, unknown>[]
  if (spec.rows === 'many') return rows.map(plain)
  if (spec.rows === 'one') return rows[0] ? plain(rows[0]) : null
  // Sem linhas (ex.: poll de uma partida que não existe) volta null.
  return rows[0]?.r ?? null
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export async function POST(request: Request): Promise<Response> {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) return json({ error: 'Servidor sem banco de dados configurado (DATABASE_URL)' }, 500)

  let body: { op?: unknown; args?: unknown }
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Pedido inválido' }, 400)
  }
  const op = typeof body.op === 'string' ? body.op : ''
  const args = body.args && typeof body.args === 'object' ? (body.args as Record<string, unknown>) : {}

  try {
    return json({ data: await runOp(databaseUrl, op, args) })
  } catch (e) {
    if (e instanceof BadRequest) return json({ error: e.message }, 400)
    const err = e as { message?: string; code?: string }
    // Erros com código SQLSTATE vêm do banco (mensagens das funções, uuid inválido…) e podem ir para a tela.
    if (err.code && /^[0-9A-Z]{5}$/.test(err.code)) return json({ error: err.message ?? 'Erro no banco' }, 400)
    console.error(e)
    return json({ error: 'Não foi possível falar com o banco de dados. Tente de novo em alguns minutos.' }, 503)
  }
}
