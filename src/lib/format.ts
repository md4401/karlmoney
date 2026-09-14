const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const brlCompact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const brlCents = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 })

export const money = (n: number) => brl.format(Math.round(n))

export const money2 = (n: number) => brlCents.format(n)

export const moneyCompact = (n: number) => (Math.abs(n) < 100_000 ? brl.format(Math.round(n)) : brlCompact.format(n))

export const signedMoney = (n: number) => (n > 0 ? '+' : '') + brl.format(Math.round(n))

export const int = (n: number) => integer.format(Math.round(n))

export const signedInt = (n: number) => (n > 0 ? '+' : '') + integer.format(Math.round(n))

export const points = (n: number) => decimal.format(n)

export const pct = (n: number) => (n > 0 ? '+' : '') + decimal.format(n) + '%'

export const share = (fraction: number) => decimal.format(fraction * 100) + '%'

export const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

export const trend =(n: number): 'up' | 'down' | 'flat' => (n > 0.05 ? 'up' : n < -0.05 ? 'down' : 'flat')
