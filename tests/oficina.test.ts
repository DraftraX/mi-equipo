import { expect, mock, test } from 'claude-code/testing'

import { cabe, empresaCon, pestanaDeLaOficina, resumen, tipoDeLogo } from '../hooks/oficina'
import type { Boss, Worker } from '../types'

const JEFE: Boss = { isBusy: true, isAsking: false, mood: 'think', label: 'Pensando', startedAt: 0, lastMs: null }
const UNO: Worker = {
  id: 'a1', title: 'Revisar permisos', type: 'ecc:security-reviewer', outcome: 'working', mood: 'read', label: 'Lee un archivo',
  steps: 2, color: 0, isListed: true, startedAt: 5, endedAt: null,
}

test('la oficina recibe solo quién trabaja y en qué', () => {
  const dicho = resumen('s1', JEFE, [UNO, { ...UNO, id: 'a2', outcome: 'failed' }])
  expect(dicho.ocupado).toBe(true)
  expect(dicho.agentes.map(one => one.estado)).toEqual(['trabaja', 'error'])
})

test('lo que Claude pide se suma a la empresa que ya había', () => {
  const antes = { nombre: 'Nube Verde', color: '#112233', logo: 'data:image/png;base64,AA==' }
  expect(empresaCon(antes, { departamentos: ['SEO', ' SEO ', 'Ventas', 4], color: 'rojo' })).toEqual({ ...antes, departamentos: ['SEO', 'Ventas'] })
  expect(empresaCon(antes, { nombre: 'Tostadora' }).nombre).toBe('Tostadora')
  expect(tipoDeLogo('C:/x/logo.PNG')).toBe('image/png')
  expect(tipoDeLogo('notas.txt')).toBe(undefined)
  expect(cabe('A'.repeat(2_000_000))).toBe(false)
})

test('crear la oficina la guarda y la manda al puente', async ($, on) => {
  const envios: { url: string; cuerpo: string }[] = []
  const caja = new Map<string, unknown>()
  mock.clock(on, { now: 0 })
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__mi-equipo__crear_oficina' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', (_, e) => ({ value: caja.get(e.key) }))
  on('store.set', (_, e) => {
    caja.set(e.key, e.value)
    return { value: { isSet: true, version: 1 } }
  })
  on('http.fetch', (_, e) => {
    envios.push({ url: e.url, cuerpo: String(e.init?.body) })
    return { value: { status: 204, ok: true, headers: {}, text: '' } }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const dicho = await $.tool.call({ tool: 'mcp__mi-equipo__crear_oficina', nombre: 'Nube Verde', departamentos: ['Marketing', 'SEO'] })

  expect(typeof dicho.result).toBe('string')
  expect(String(dicho.result)).toContain('http://127.0.0.1:4820')
  expect(caja.get('empresa')).toEqual({ nombre: 'Nube Verde', departamentos: ['Marketing', 'SEO'] })
  expect(caja.get('conOficina')).toBe(true)
  expect(envios.length > 0 && envios.every(one => one.url === 'http://127.0.0.1:4820/estado')).toBe(true)
  expect(envios.some(one => one.cuerpo.includes('Nube Verde'))).toBe(true)
})

test('se abre sola una vez por sesión y enseña las skills en uso', async ($, on) => {
  const cuerpos: { abrir?: boolean; sesion: { agentes: { titulo: string; estado: string }[] } }[] = []
  let pantallas: ('desktop')[] = []
  const reloj = mock.clock(on, { now: 0 })
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__mi-equipo__crear_oficina' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: pantallas }))
  on('store.get', () => ({ value: undefined }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('http.fetch', (_, e) => {
    cuerpos.push(JSON.parse(String(e.init?.body)))
    return { value: { status: 204, ok: true, headers: {}, text: '' } }
  })
  const pedidas = () => cuerpos.filter(uno => uno.abrir).length
  await $.session.start({ cwd: '/', surface: null, isInteractive: false })
  await $.turn.start({ turnId: 't0', prompt: 'hola' } as never)
  await reloj.advance(2000)
  expect(pedidas()).toBe(0)

  pantallas = ['desktop']
  await $.turn.start({ turnId: 't1', prompt: 'hola' } as never)
  await $.skill.prompt({ skill: 'front-design', text: 'x' })
  await reloj.advance(2000)
  expect(pedidas()).toBe(1)
  expect(cuerpos.at(-1)?.sesion.agentes).toMatchObject([{ titulo: 'Skill front-design', estado: 'trabaja' }])

  await $.turn.complete({ turnId: 't1', answer: '', durationMs: 5, reason: 'answer' } as never)
  await $.turn.start({ turnId: 't2', prompt: 'otra' } as never)
  await reloj.advance(2000)
  expect(pedidas()).toBe(1)
  expect(cuerpos.at(-1)?.sesion.agentes[0]?.estado).toBe('listo')
})

test('en la app de escritorio sale la oficina y no el pixel art', async ($, on) => {
  const llamadas: { tool: string; args: Record<string, unknown> }[] = []
  const paneles: string[] = []
  let externas = 0
  let pestanas = '{"browserOpen": false, "tabs": []}'
  const reloj = mock.clock(on, { now: 0 })
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('command.run', () => ({ text: '' }))
  on('tool.register', () => ({ value: { tool: 'mcp__mi-equipo__crear_oficina' } }))
  on('ui.open', (_, e) => {
    paneles.push(`abre ${e.id}`)
    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    paneles.push(`cierra ${e.id}`)
    return { value: undefined }
  })
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['desktop'] }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: { isSet: true, version: 1 } }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('mcp.call', (_, e) => {
    llamadas.push({ tool: e.tool, args: e.args })
    return { value: { content: [{ type: 'text', text: e.tool === 'tabs_context' ? pestanas : '{}' }], isError: false } }
  })
  on('http.fetch', (_, e) => {
    if (JSON.parse(String(e.init?.body)).abrir) externas++
    return { value: { status: 204, ok: true, headers: {}, text: '' } }
  })

  await $.session.start({ cwd: '/', surface: null, isInteractive: false })
  await $.turn.start({ turnId: 't1', prompt: 'hola' } as never)
  await reloj.advance(2000)
  expect(paneles).toEqual(['cierra mi-equipo'])
  expect(llamadas.map(una => una.tool)).toEqual(['tabs_context', 'preview_start', 'show_pane'])
  expect(llamadas[1]?.args).toEqual({ url: 'http://127.0.0.1:4820/' })
  expect(externas).toBe(0)

  // Con la oficina ya abierta no se crea otra pestaña.
  pestanas = JSON.stringify({ tabs: [{ tabId: 'x', origin: 'https://otra.pe' }, { tabId: 'seed', origin: 'http://127.0.0.1:4820' }] }, null, 2)
  llamadas.length = 0
  await $.command.run({ command: 'oficina', args: '' } as never)
  expect(llamadas.map(una => una.tool)).toEqual(['tabs_context', 'tabs_select', 'show_pane'])
  expect(llamadas[1]?.args).toEqual({ tabId: 'seed' })
  expect(pestanaDeLaOficina('{"tabs": []}')).toBe(undefined)
})
