import { expect, mock, test } from 'claude-code/testing'

import { cabe, empresaCon, resumen, tipoDeLogo } from '../hooks/oficina'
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
