import type { AgentInfo } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { activityOf, duration } from '../hooks/activity'
import { COLORS, momentOf, stage, thumb } from '../hooks/sprites'
import type { Mood } from '../types'

const PANE = {
  plugin: 'mi-equipo',
  component: 'Pane',
  requestId: 'mi-equipo',
  props: {
    title: 'Mi equipo',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const START = Date.UTC(2026, 11, 27, 21, 0, 0)
const MOODS: Mood[] = ['think', 'type', 'run', 'read', 'web', 'coffee', 'ask', 'sleep', 'fail']
const SPAWN = {
  tool_use_id: 'tu-1',
  prompt: 'prueba',
  description: 'Pruebas del servidor',
  subagentType: 'Explore',
  provider: { plugin: 'engine', tier: 'core' },
  parentModel: 'claude-opus-5-6',
  background: false,
  fork: false,
} as const

type On = Parameters<Parameters<typeof mock.clock>[0] extends infer O ? (on: O) => void : never>[0]

const engine = (on: On, listed: () => AgentInfo[] = () => []) => {
  const clock = mock.clock(on, { now: START })
  on('command.register', () => ({ value: { command: 'equipo' } }))
  on('tool.register', () => ({ value: { tool: 'mcp__mi-equipo__crear_oficina' } }))
  on('store.get', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('agent.list', () => ({ value: listed() }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('agent.spawn', () => ({ model: 'claude-opus-5-6', agentId: 'a1' }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.state', (_, e) => e)

  return clock
}

test('un subagente aparece, trabaja y termina', async ($, on) => {
  const clock = engine(on)
  on('tool.call', () => ({ result: {} }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Todavía no hay subagentes/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Descansa/ })).toBeDefined()

  await $.agent.spawn(SPAWN)
  expect(await ui.find({ type: 'Text', text: /Pruebas del servidor/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /1 trabajando · 0 terminaron/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Espera a su agente/ })).toBeDefined()

  await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' })
  await clock.advance(120_000)
  expect(await ui.find({ type: 'Text', text: /lleva 2 min · 1 paso$/ })).toBeDefined()

  await $.turn.complete({ answer: 'ok', durationMs: 120_000, isAborted: false, turnId: 't', agentId: 'a1', reason: 'answer' })
  expect(await ui.find({ type: 'Text', text: /Terminó su parte/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /0 trabajando · 1 terminó/ })).toBeDefined()

  await ui.press({ key: 'limpiar' })
  expect(await ui.find({ type: 'Text', text: /Pruebas del servidor/ })).toBeUndefined()
  await ui.unmount()
})

test('la herramienta en curso se ve, y pensar vuelve al acabar la última', async ($, on) => {
  engine(on)
  const releases: (() => void)[] = []
  on('tool.call', async () => {
    await new Promise<void>(done => releases.push(done))

    return { result: {} }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.agent.spawn(SPAWN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  const first = $.tool.call({ tool: 'Read', file_path: 'C:\\x\\uno.ts', agentId: 'a1' })
  while (releases.length < 1) await Promise.resolve()
  expect(await ui.find({ type: 'Text', text: /Lee uno\.ts/ })).toBeDefined()
  const second = $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' })
  while (releases.length < 2) await Promise.resolve()
  releases[0]?.()
  await first
  expect(await ui.find({ type: 'Text', text: /Ejecuta un comando/ })).toBeDefined()
  releases[1]?.()
  await second
  expect(await ui.find({ type: 'Text', text: /Pensando el siguiente paso/ })).toBeDefined()
  await ui.unmount()
})

test('el panel no cambia el resultado ni el error de una herramienta', async ($, on) => {
  engine(on)
  on('tool.call', () => ({ result: { stdout: 'intacto' } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ran = await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(JSON.stringify(ran)).toContain('intacto')
})

test('errores, paradas y preguntas tienen su propio estado', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.agent.spawn(SPAWN)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const end = { answer: '', durationMs: 1, turnId: 't', agentId: 'a1' }

  await $.turn.complete({ ...end, isAborted: false, reason: 'error' })
  expect(await ui.find({ type: 'Text', text: /Tuvo un error/ })).toBeDefined()
  await $.turn.start({ text: 'sigue', turnId: 't2', agentId: 'a1' })
  expect(await ui.find({ type: 'Text', text: /1 trabajando/ })).toBeDefined()
  await $.turn.complete({ ...end, isAborted: true, reason: 'aborted' })
  expect(await ui.find({ type: 'Text', text: /Lo detuvieron/ })).toBeDefined()
  await ui.unmount()
})

test('se dibuja en todas las superficies', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.agent.spawn(SPAWN)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /Pruebas del servidor/ })).toBeDefined()
    await ui.unmount()
  }
})

const info = (id: string): AgentInfo => ({
  id,
  description: `Tarea ${id}`,
  type: 'Explore',
  status: 'running',
  kind: 'local_agent',
  taskStatus: 'running',
  label: '',
  startTime: START,
  cwd: '/',
  tokenCount: 0,
  tokenSamples: [],
  hasRow: true,
})

test('quien desaparece del motor deja de figurar como activo', async ($, on) => {
  let agents = [info('a1')]
  const clock = engine(on, () => agents)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /1 trabajando/ })).toBeDefined()
  agents = []
  await clock.advance(4000)
  expect(await ui.find({ type: 'Text', text: /0 trabajando · 1 terminó/ })).toBeDefined()
  await ui.unmount()
})

test('con más de 40 agentes no se pierde ninguno activo', async ($, on) => {
  const agents = Array.from({ length: 45 }, (_, i) => info(`n${i}`))
  engine(on, () => agents)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /45 trabajando/ })).toBeDefined()
  await ui.unmount()
})

test('textos y dibujos', () => {
  expect(duration(3000)).toBe('3 s')
  expect(duration(20 * 60_000)).toBe('20 min')
  expect(duration(90 * 60_000)).toBe('1 h 30 min')
  expect(activityOf('mcp__Claude_Browser__computer', {}).label).toBe('Usa el navegador')
  for (const mood of MOODS) {
    for (const source of [stage(mood, momentOf(START)), thumb(mood, COLORS[0])]) {
      expect(source.includes('undefined') || source.includes('NaN')).toBe(false)
      expect(source.length < 131072).toBe(true)
    }
  }
})
