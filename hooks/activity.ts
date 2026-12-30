import type { Mood } from '../types'

export type Activity = { mood: Mood; label: string }

export const THINKING: Activity = { mood: 'think', label: 'Pensando el siguiente paso' }

const fileOf = (input: Readonly<Record<string, unknown>>) => {
  const path = input['file_path'] ?? input['notebook_path']

  return typeof path === 'string' ? (path.split(/[\\/]/).pop() ?? '') : ''
}

/** Qué está haciendo quien llama a esta herramienta, en palabras sencillas. */
export const activityOf = (tool: string, input: Readonly<Record<string, unknown>>): Activity => {
  const file = fileOf(input)

  switch (tool) {
    case 'Read':
      return { mood: 'read', label: file ? `Lee ${file}` : 'Lee un archivo' }
    case 'Grep':
    case 'Glob':
      return { mood: 'read', label: 'Busca en los archivos' }
    case 'Write':
      return { mood: 'type', label: file ? `Escribe ${file}` : 'Escribe un archivo' }
    case 'Edit':
    case 'NotebookEdit':
      return { mood: 'type', label: file ? `Edita ${file}` : 'Edita un archivo' }
    case 'Bash':
    case 'PowerShell':
      return { mood: 'run', label: 'Ejecuta un comando' }
    case 'WebSearch':
    case 'WebFetch':
      return { mood: 'web', label: 'Consulta internet' }
    case 'Agent':
      return { mood: 'coffee', label: 'Reparte trabajo a su equipo' }
    case 'Workflow':
      return { mood: 'coffee', label: 'Organiza a su equipo' }
    case 'AskUserQuestion':
      return { mood: 'ask', label: 'Te hizo una pregunta' }
    case 'Skill':
      return { mood: 'read', label: typeof input['skill'] === 'string' ? `Usa la skill ${input['skill']}` : 'Usa una skill' }
    default:
      return /browser|chrome|playwright/i.test(tool)
        ? { mood: 'web', label: 'Usa el navegador' }
        : { mood: 'run', label: 'Usa una herramienta' }
  }
}

export const duration = (ms: number): string => {
  const seconds = Math.max(0, Math.round(ms / 1000))

  if (seconds < 60) return `${seconds} s`
  const minutes = Math.floor(seconds / 60)

  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}
