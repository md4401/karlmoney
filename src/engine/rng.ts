function hashSeed(seed: string): number {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return (h ^ (h >>> 16)) >>> 0
}

/** O que o sorteio do fechamento precisa saber do mês. */
export interface MonthSeed {
  gameId: string
  round: number
  /** false desliga os sorteios. */
  randomness?: boolean
  /** Substitui os sorteios (usado nos testes). */
  random?: (stream: string) => () => number
}

/** Sorteio de um fluxo do fechamento: a mesma partida, o mesmo mês e o mesmo fluxo dão sempre o mesmo resultado. */
export function monthRandom(input: MonthSeed, stream: string): () => number {
  if (input.random) return input.random(stream)
  if (input.randomness === false) return () => 0.99
  return seededRandom(`${input.gameId}:${input.round}:${stream}`)
}

/** Gerador determinístico (mulberry32) a partir de uma string. */
export function seededRandom(seed: string): () => number {
  let a = hashSeed(seed)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
