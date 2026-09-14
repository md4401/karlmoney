function read(store: () => Storage, key: string): string | null {
  try {
    return store().getItem(key)
  } catch {
    return null
  }
}

function write(store: () => Storage, key: string, value: string | null) {
  try {
    if (value === null) store().removeItem(key)
    else store().setItem(key, value)
  } catch {
    // Navegador sem armazenamento: o jogo continua, só não lembra a sessão.
  }
}

const local = () => localStorage
const session = () => sessionStorage

function newId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  }
}

export interface TeamSession {
  teamId: string
  token: string
  name: string
}

export interface Device {
  /** Identifica esta aba/aparelho (muda se a aba for fechada). */
  id: string
  /** Apelido de quem usa o aparelho (lembrado entre visitas). */
  nickname: string
}

export const storage = {
  getHostToken: (code: string) => read(local, `km:host:${code}`),
  setHostToken: (code: string, token: string) => write(local, `km:host:${code}`, token),

  getTeamSession(code: string): TeamSession | null {
    const raw = read(local, `km:team:${code}`)
    if (!raw) return null
    try {
      return JSON.parse(raw) as TeamSession
    } catch {
      return null
    }
  },
  setTeamSession: (code: string, value: TeamSession) => write(local, `km:team:${code}`, JSON.stringify(value)),
  clearTeamSession: (code: string) => write(local, `km:team:${code}`, null),

  getDevice(): Device {
    let id = read(session, 'km:device')
    if (!id) {
      id = newId()
      write(session, 'km:device', id)
    }
    return { id, nickname: read(local, 'km:nickname') ?? '' }
  },
  setNickname: (nickname: string) => write(local, 'km:nickname', nickname),

  /** A intro aparece sozinha uma vez por aparelho (por partida e por tela). */
  introSeen: (key: string) => read(local, `km:intro:${key}`) === '1',
  setIntroSeen: (key: string) => write(local, `km:intro:${key}`, '1'),
}
