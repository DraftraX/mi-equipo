/** Lo que hace un personaje; cada una tiene su dibujo. */
export type Mood = 'think' | 'type' | 'run' | 'read' | 'web' | 'coffee' | 'ask' | 'sleep' | 'fail'

/** Un subagente de la sesión. */
export type Worker = {
  id: string
  title: string
  type: string
  outcome: 'working' | 'done' | 'failed' | 'stopped'
  mood: Mood
  label: string
  steps: number
  color: number
  /** El motor lo ha tenido en su lista: si luego falta, es que acabó. */
  isListed: boolean
  startedAt: number
  endedAt: number | null
}

/** Claude, el hilo principal. */
export type Boss = {
  isBusy: boolean
  isAsking: boolean
  mood: Mood
  label: string
  startedAt: number
  lastMs: number | null
}

/** La empresa del usuario, tal como la dibuja la oficina en 3D. */
export type Empresa = {
  nombre?: string
  color?: string
  logo?: string
  departamentos?: string[]
}

declare module 'claude-code' {
  interface PluginState {
    'mi-equipo': {
      team: Shaped<Worker[]>
      boss: Shaped<Boss>
      now: number
    }
  }
}
