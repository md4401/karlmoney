import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'

const calls: { sql: string; params: unknown[] }[] = []
vi.mock('@neondatabase/serverless', () => ({
  neon: () => ({
    query: async (sql: string, params: unknown[]) => {
      calls.push({ sql, params })
      return [{ r: 'ok' }]
    },
  }),
}))

const { OPS, runOp } = await import('../../api/rpc')

describe('api/rpc', () => {
  it('atende toda operação que o site pede, com os mesmos nomes de parâmetro', () => {
    const client = readFileSync(new URL('./api.ts', import.meta.url), 'utf8')
    const used = [...client.matchAll(/rpc<[^>]*>\(\s*'(\w+)'(?:,\s*\{([^}]*)\})?/g)]
    expect(used.length).toBeGreaterThan(15)
    for (const [, op, args] of used) {
      expect(OPS, op).toHaveProperty(op)
      const names = OPS[op].args.map(([name]) => name)
      const keys = (args ?? '').split(',').map((part) => part.split(':')[0].trim()).filter(Boolean)
      for (const key of keys) expect(names, `${op}.${key}`).toContain(key)
    }
  })

  it('monta os parâmetros na ordem da função, com JSON em texto e nulos no que faltar', async () => {
    calls.length = 0
    await runOp('postgres://x', 'submit_decision', {
      p_team_id: 't',
      p_token: 'k',
      p_round: 3,
      p_data: { price: 10 },
    })
    expect(calls[0].sql).toContain('submit_decision($1::uuid, $2::uuid, $3::int, $4::jsonb, $5::text, $6::text)')
    expect(calls[0].params).toEqual(['t', 'k', 3, '{"price":10}', null, null])
  })

  it('recusa operações fora da lista e valores do tipo errado', async () => {
    await expect(runOp('postgres://x', 'drop_everything')).rejects.toThrow('Operação desconhecida')
    await expect(runOp('postgres://x', 'toString')).rejects.toThrow('Operação desconhecida')
    await expect(runOp('postgres://x', 'host_get_decisions', { p_round: 'x' })).rejects.toThrow('Número inválido')
    await expect(runOp('postgres://x', 'join_game', { p_code: { a: 1 } })).rejects.toThrow('Valor inválido')
  })
})
