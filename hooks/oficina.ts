import type { Boss, Empresa, Worker } from '../types'

export const PUERTO = 4820
export const LOCAL = `http://127.0.0.1:${PUERTO}`
export const SITIO = 'https://oficina.archity.pe'
export const HERRAMIENTA = 'crear_oficina'
const MAX_LOGO = 1_000_000

const ESTADOS = { working: 'trabaja', done: 'listo', failed: 'error', stopped: 'detenido' } as const

/** Lo que la oficina necesita saber de esta sesión: nada de textos ni resultados. */
export const resumen = (id: string, chief: Boss, list: readonly Worker[]) => ({
  id,
  ocupado: chief.isBusy || list.some(one => one.outcome === 'working'),
  pregunta: chief.isAsking,
  texto: chief.isBusy ? chief.label : 'Espera a su equipo',
  agentes: list.map(one => ({
    id: one.id,
    titulo: one.title,
    tipo: one.type,
    texto: one.label,
    estado: ESTADOS[one.outcome],
    desde: one.startedAt,
  })),
})

/** La pestaña que ya tiene la oficina, según lo que cuenta el navegador de la app. */
export const pestanaDeLaOficina = (dicho: string): string | undefined =>
  dicho.match(/"tabId":\s*"([^"]+)",\s*"origin":\s*"http:\/\/127\.0\.0\.1:4820"/)?.[1]

const TIPOS: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' }

export const tipoDeLogo = (ruta: string): string | undefined => TIPOS[ruta.split('.').pop()?.toLowerCase() ?? '']

export const cabe = (base64: string) => base64.length * 0.75 <= MAX_LOGO

const texto = (valor: unknown, tope: number) =>
  typeof valor === 'string' && valor.trim() !== '' ? valor.trim().slice(0, tope) : undefined

/** Junta lo que Claude pide ahora con la empresa que ya había. */
export const empresaCon = (antes: Empresa, pide: Readonly<Record<string, unknown>>): Empresa => {
  const areas = Array.isArray(pide['departamentos'])
    ? [...new Set(pide['departamentos'].map(uno => texto(uno, 24)).filter(uno => uno !== undefined))].slice(0, 9)
    : []
  const color = texto(pide['color'], 7)
  const nombre = texto(pide['nombre'], 32)

  return {
    ...antes,
    ...(nombre === undefined ? {} : { nombre }),
    ...(color !== undefined && /^#[0-9a-f]{6}$/i.test(color) ? { color } : {}),
    ...(areas.length === 0 ? {} : { departamentos: areas }),
  }
}

export const FICHA = {
  name: HERRAMIENTA,
  title: 'Crear la oficina',
  description:
    'Crea o cambia la oficina en 3D de la empresa del usuario, donde se ve trabajar a Claude y a sus subagentes por departamentos. ' +
    'Úsala cuando pida crear, montar, abrir o cambiar su oficina, su empresa o startup, sus áreas o departamentos, su nombre o su logo. ' +
    'Si no nombra áreas, elige de 4 a 7 que encajen con lo que hace la empresa. "departamentos" reemplaza la lista completa. ' +
    'Áreas con mobiliario y gente propios: marketing, desarrollo, diseño, seguridad, SEO, ventas, soporte, datos, finanzas, legal, personas, investigación, calidad; también acepta otras.',
  searchHint: 'oficina empresa startup departamentos áreas logo agentes',
  isDeferred: false,
  inputSchema: {
    type: 'object',
    properties: {
      nombre: { type: 'string', description: 'Nombre de la empresa' },
      departamentos: { type: 'array', items: { type: 'string' }, maxItems: 9, description: 'Lista completa de áreas, en orden' },
      color: { type: 'string', description: 'Color de la marca, como #e8573f' },
      logo: { type: 'string', description: 'Ruta de un archivo PNG, JPG, WebP o SVG de hasta 1 MB que el usuario haya indicado' },
    },
  },
} as const
