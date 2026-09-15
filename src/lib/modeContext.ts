import { createContext, useContext } from 'react'
import { modeConfig, type ModeConfig } from '../engine/modes'
import type { ModeId } from '../engine/types'

/** Modo de jogo da partida na tela (Clássico fora de uma partida). */
export const ModeContext = createContext<ModeId>('classico')

export function useMode(): ModeConfig {
  return modeConfig(useContext(ModeContext))
}
