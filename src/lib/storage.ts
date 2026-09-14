function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Navegador sem armazenamento: o jogo continua, só não lembra a sessão.
  }
}

export interface TeamSession {
  teamId: string
  token: string
  name: string
}

export const storage = {
  getHostToken: (code: string) => read(`km:host:${code}`),
  setHostToken: (code: string, token: string) => write(`km:host:${code}`, token),

  getTeamSession(code: string): TeamSession | null {
    const raw = read(`km:team:${code}`)
    if (!raw) return null
    try {
      return JSON.parse(raw) as TeamSession
    } catch {
      return null
    }
  },
  setTeamSession: (code: string, session: TeamSession) => write(`km:team:${code}`, JSON.stringify(session)),
  clearTeamSession: (code: string) => write(`km:team:${code}`, null),
}
