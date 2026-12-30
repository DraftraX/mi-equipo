import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface, Register } from 'claude-code'

import type { Boss, Empresa, Mood, Worker } from '../types'
import { THINKING, activityOf, duration } from './activity'
import type { Activity } from './activity'
import { FICHA, LOCAL, PUERTO, SITIO, cabe, empresaCon, pestanaDeLaOficina, resumen, tipoDeLogo } from './oficina'
import { COLORS, momentOf, stage, thumb } from './sprites'

const PANE = 'mi-equipo'
const TITLE = 'Mi equipo'
const TICK_MS = 2000
const CLOCK_MS = 5 * 60 * 1000
const MAX_KEPT = 40
const MAX_SHOWN = 15

const RESTING: Boss = {
  isBusy: false,
  isAsking: false,
  mood: 'sleep',
  label: '',
  startedAt: 0,
  lastMs: null,
}

const team = atom({ plugin: 'mi-equipo', key: 'team' } as const, [], { shape: 'team-2' })
const boss = atom({ plugin: 'mi-equipo', key: 'boss' } as const, RESTING, { shape: 'boss-1' })
const now = atom({ plugin: 'mi-equipo', key: 'now' } as const, 0)

const isWorking = (worker: Worker) => worker.outcome === 'working'

/** Una skill en uso también se ve en la oficina, pero no es un subagente. */
const SKILL = 'skill:'
const isSkill = (worker: Worker) => worker.id.startsWith(SKILL)

const ENDINGS = {
  done: { mood: 'sleep', label: 'Terminó su parte' },
  failed: { mood: 'fail', label: 'Tuvo un error' },
  stopped: { mood: 'sleep', label: 'Lo detuvieron' },
} as const

const finish = (worker: Worker, outcome: keyof typeof ENDINGS, at: number): Worker => ({
  ...worker,
  ...ENDINGS[outcome],
  outcome,
  endedAt: at,
})

/** Quita los terminados más antiguos; a quien trabaja no lo quita nunca. */
const trim = (list: Worker[]): Worker[] => {
  let excess = list.length - MAX_KEPT

  return excess <= 0 ? list : list.filter(one => isWorking(one) || excess-- <= 0)
}

const hire = (list: Worker[], fresh: Pick<Worker, 'id' | 'title' | 'type' | 'startedAt'>): Worker[] =>
  list.some(one => one.id === fresh.id)
    ? list
    : trim([
        ...list,
        {
          ...fresh,
          ...THINKING,
          outcome: 'working' as const,
          steps: 0,
          color: ((list[list.length - 1]?.color ?? -1) + 1) % COLORS.length,
          endedAt: null,
          isListed: false,
        },
      ])

/** Pone la lista al día con lo que el motor dice de cada agente. */
const reconcile = (list: Worker[], agents: readonly AgentInfo[], at: number): Worker[] => {
  const known = agents
    .filter(agent => agent.status === 'running' || agent.status === 'waiting')
    .reduce(
      (all, agent) =>
        hire(all, {
          id: agent.id,
          title: agent.description,
          type: agent.type,
          startedAt: agent.startTime,
        }),
      list,
    )

  return known.map(worker => {
    const status = agents.find(agent => agent.id === worker.id)?.status

    if (!isWorking(worker)) return worker
    if (status === undefined) return worker.isListed ? finish(worker, 'done', at) : worker
    if (status === 'completed' || status === 'idle') return finish(worker, 'done', at)
    if (status === 'failed') return finish(worker, 'failed', at)
    if (status === 'killed') return finish(worker, 'stopped', at)

    return worker.isListed ? worker : { ...worker, isListed: true }
  })
}

const bossScene = (chief: Boss, working: number): { mood: Mood; label: string } => {
  if (chief.isAsking) return { mood: 'ask', label: 'Necesita tu respuesta para seguir' }
  if (working > 0 && (!chief.isBusy || chief.mood === 'coffee')) {
    return {
      mood: 'coffee',
      label:
        working === 1
          ? 'Espera a su agente, que sigue trabajando'
          : `Espera a sus ${working} agentes, que siguen trabajando`,
    }
  }
  if (chief.isBusy) return { mood: chief.mood, label: chief.label }

  return { mood: 'sleep', label: 'Descansa hasta tu próximo mensaje' }
}

const headcount = (list: readonly Worker[]) => {
  const working = list.filter(isWorking).length
  const ended = list.length - working

  return `${working} trabajando · ${ended} ${ended === 1 ? 'terminó' : 'terminaron'}`
}

const inOrder = (list: readonly Worker[]) => [
  ...list.filter(isWorking),
  ...list.filter(one => !isWorking(one)).sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0)),
]

const act = async ($: EngineInterface, agentId: string | undefined, does: Activity, steps: number) => {
  if (agentId === undefined) {
    await update($, boss, chief => ({ ...chief, ...does }))

    return
  }
  await update($, team, list =>
    list.map(one =>
      one.id === agentId && isWorking(one) ? { ...one, ...does, steps: one.steps + steps } : one,
    ),
  )
}

const tick = async ($: EngineInterface) => {
  const at = await $.clock.now()
  const list = await read($, team)
  const chief = await read($, boss)
  const isLive = chief.isBusy || list.some(isWorking)

  if (isLive) {
    const agents = await $.agent.list()
    const next = reconcile(list, agents, at)
    const isChanged = next.length !== list.length || next.some((one, i) => one !== list[i])

    if (isChanged) await update($, team, current => reconcile(current, agents, at))
  }
  if (isLive || at - (await read($, now)) >= CLOCK_MS) await update($, now, () => at)
}

/** Manda a la oficina el estado de esta sesión; dice si el puente respondió. */
const envia = async ($: EngineInterface, id: string, empresa?: Empresa, abrir = false): Promise<boolean> => {
  const sesion = resumen(id, await read($, boss), await read($, team))

  try {
    const { ok } = await $.http.fetch(`${LOCAL}/estado`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-oficina': '1' },
      body: JSON.stringify({ sesion, ...(empresa ? { empresa } : {}), ...(abrir ? { abrir } : {}) }),
      timeoutMs: 2000,
    })

    return ok
  } catch {
    return false
  }
}

const guardada = async ($: EngineInterface): Promise<Empresa> => ((await $.store.get('empresa')) ?? {}) as Empresa

/** Arranca el puente local. Si otra sesión ya lo tiene abierto, el nuevo se cierra solo. */
const arranca = ($: EngineInterface) => {
  void (async () => {
    try {
      const puente = $.process.spawn({ argv: ['node', `${$.plugin.root}/oficina/servidor.mjs`, String(PUERTO)] })
      for await (const { text } of puente) $.ui.log(text, { to: 'debug' })
    } catch {
      $.ui.log('La oficina necesita Node.js para abrirse.', { to: 'debug' })
    }
  })()
}

/** Al recargar el mod, lo que estaba a medias se corta: no es un fallo. */
const sinRuido = () => {}

const abre = async ($: EngineInterface, id: string, abrir = false): Promise<boolean> => {
  const empresa = await guardada($)
  if (await envia($, id, empresa, abrir)) return true
  arranca($)
  for (let i = 0; i < 12; i++) {
    await $.clock.sleep(350)
    if (await envia($, id, empresa, abrir)) return true
  }

  return false
}

/**
 * En la app de escritorio la oficina se ve en su propia pestaña de navegador,
 * al lado de la conversación, y el pixel art se cierra salvo que lo hayan pedido.
 * Dice si quedó abierta.
 */
const enLaApp = async ($: EngineInterface, conPanel: boolean): Promise<boolean> => {
  try {
    if (!(await $.session.surfaces()).includes('desktop')) return false
    const abiertas = await $.mcp.call('Claude_Browser', 'tabs_context', {})
    const pestana = pestanaDeLaOficina(abiertas.content.map(uno => ('text' in uno ? String(uno.text) : '')).join('\n'))
    const { isError } =
      pestana === undefined
        ? await $.mcp.call('Claude_Browser', 'preview_start', { url: `${LOCAL}/` })
        : await $.mcp.call('Claude_Browser', 'tabs_select', { tabId: pestana })
    if (isError) return false
    if (!conPanel) await $.ui.close({ id: PANE }).catch(sinRuido)
    await $.mcp.call('ccd_view', 'show_pane', { pane: 'preview' }).catch(sinRuido)

    return true
  } catch {
    return false
  }
}

/** La oficina en la app o, si no se puede, el panel y el navegador de siempre. */
const ensena = async ($: EngineInterface, id: string, conPanel: boolean): Promise<boolean> => {
  if ((await abre($, id)) && (await enLaApp($, conPanel))) return true
  void $.ui.open({ id: PANE, title: TITLE }).catch(sinRuido)

  return abre($, id, true)
}

export const register: Register = on => {
  const sesion = `s${Math.random().toString(36).slice(2, 10)}`
  let conOficina = false
  let vueltas = 0
  // La ventana se abre sola una vez por sesión: si la cierran, no insiste.
  let mostrada = false
  // Con /equipo la persona pide el pixel art: la oficina ya no se lo cierra.
  let panelPedido = false

  // Herramientas en curso de cada hilo: con varias a la vez, el personaje
  // vuelve a pensar solo cuando termina la última.
  const running = new Map<string, number>()
  let timer: { cancel: () => void } | undefined

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'equipo',
      description: 'Abre el panel pixel art con Claude y sus subagentes',
    })
    const at = await $.clock.now()
    const agents = await $.agent.list()
    await update($, now, () => at)
    await update($, team, list => reconcile(list, agents, at))
    timer?.cancel()
    await $.command.register({
      name: 'oficina',
      description: 'Abre tu oficina en 3D. Se abre sola; con "apagar" deja de hacerlo',
    })
    await $.tool.register(FICHA)
    conOficina = (await $.store.get('conOficina')) !== false
    if (conOficina) void abre($, sesion).catch(sinRuido)
    timer = $.clock.every(TICK_MS, () => {
      void (async () => {
        await tick($)
        if (!conOficina) return
        vueltas = (await envia($, sesion)) ? 0 : vueltas + 1
        // Se cayó el puente (se cerró la sesión que lo tenía): lo abre esta.
        if (vueltas === 2 || vueltas % 15 === 14) await abre($, sesion)
      })().catch(sinRuido)
    })
    // La app se conecta después de empezar: ahí se decide con el primer mensaje.
    if (e.surface !== null || !conOficina) void $.ui.open({ id: PANE, title: TITLE }).catch(sinRuido)

    return next(e)
  })

  on('command.run', { command: 'equipo' }, async $ => {
    panelPedido = true
    await $.ui.open({ id: PANE, title: TITLE })

    return { text: 'Panel de tu equipo abierto.' }
  })

  on('command.run', { command: 'oficina' }, async ($, e) => {
    if (/^(apagar|off)$/i.test(e.args.trim())) {
      conOficina = false
      await $.store.set('conOficina', false)

      return { text: 'La oficina ya no se abrirá sola. Escribe /oficina para volver a encenderla.' }
    }
    panelPedido = false
    conOficina = await ensena($, sesion, panelPedido)
    // Que falle una vez (falta Node.js) no la apaga para siempre.
    if (conOficina) {
      mostrada = true
      await $.store.set('conOficina', true)
    }

    return {
      text: conOficina
        ? `Tu oficina está abierta en ${LOCAL} y también en ${SITIO} (botón "Conectar").`
        : 'No se pudo abrir la oficina. Revisa que Node.js esté instalado.',
    }
  })

  on('tool.run', { tool: 'mcp__mi-equipo__crear_oficina' as never }, async ($, e: object) => {
    const pide = { ...e } as Readonly<Record<string, unknown>>
    let empresa = empresaCon(await guardada($), pide)
    const ruta = pide['logo']

    if (typeof ruta === 'string' && ruta !== '') {
      const tipo = tipoDeLogo(ruta)
      if (tipo === undefined) return { deny: 'El logo debe ser un archivo PNG, JPG, WebP o SVG.' }
      try {
        const { base64 } = await $.fs.read(ruta, { as: 'bytes' })
        if (!cabe(base64)) return { deny: 'El logo pesa más de 1 MB.' }
        empresa = { ...empresa, logo: `data:${tipo};base64,${base64}` }
      } catch {
        return { deny: `No se pudo leer el logo en ${ruta}.` }
      }
    }
    await $.store.set('empresa', empresa)
    conOficina = await abre($, sesion)
    if (conOficina) await $.store.set('conOficina', true)
    if (!conOficina) return { deny: 'La oficina quedó guardada, pero no se pudo abrir: hace falta Node.js.' }
    if (await enLaApp($, panelPedido)) mostrada = true

    // Una herramienta de complemento responde con texto; un objeto no pasa la validación del motor.
    return {
      result: [
        `La oficina de ${empresa.nombre ?? 'la empresa'} está abierta en ${LOCAL}`,
        `Departamentos: ${empresa.departamentos?.join(', ') ?? 'los de siempre'}.`,
        `También se ve en ${SITIO} con el botón Conectar.`,
        'Pasa el enlace local al usuario. Los subagentes que lances aparecerán en su departamento.',
      ].join('\n') as never,
    }
  })

  on('session.state', async ($, e, next) => {
    const isAsking = e.status === 'waiting'
    await update($, boss, chief => (chief.isAsking === isAsking ? chief : { ...chief, isAsking }))

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    const at = await $.clock.now()
    const { agentId } = e
    await update($, now, () => at)

    if (agentId === undefined) {
      running.delete('')
      await update($, boss, chief => ({ ...chief, ...THINKING, isBusy: true, startedAt: at }))
      // Sin pantalla (claude -p, tareas de fondo) no se abre ninguna ventana.
      if (conOficina && !mostrada && (await $.session.surfaces()).length > 0) {
        mostrada = true
        void ensena($, sesion, panelPedido)
          .then(ok => {
            mostrada = ok
          })
          .catch(sinRuido)
      }
    } else {
      // Un agente que ya había terminado y recibe otro mensaje vuelve al trabajo.
      running.delete(agentId)
      await update($, team, list =>
        list.map(one =>
          one.id === agentId && !isWorking(one)
            ? { ...one, ...THINKING, outcome: 'working' as const, startedAt: at, endedAt: null }
            : one,
        ),
      )
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const at = await $.clock.now()
    const { agentId } = e
    await update($, now, () => at)

    if (agentId === undefined) {
      await update($, boss, chief => ({ ...chief, isBusy: false, isAsking: false, lastMs: e.durationMs }))
      await update($, team, list => list.map(one => (isSkill(one) && isWorking(one) ? finish(one, 'done', at) : one)))
    } else {
      const outcome = e.reason === 'answer' ? 'done' : e.reason === 'aborted' ? 'stopped' : 'failed'
      await update($, team, list =>
        list.map(one => (one.id === agentId && isWorking(one) ? finish(one, outcome, at) : one)),
      )
    }

    return next(e)
  })

  on('agent.spawn', async ($, e, next) => {
    const spawned = await next(e)
    const id = spawned.agentId

    if (id !== undefined) {
      const at = await $.clock.now()
      await update($, team, list =>
        hire(list, { id, title: e.description || e.subagentType, type: e.subagentType, startedAt: at }),
      )
    }

    return spawned
  })

  on('skill.prompt', async ($, e, next) => {
    const at = await $.clock.now()
    const id = `${SKILL}${e.skill}`
    await update($, team, list =>
      hire(
        list.filter(one => one.id !== id),
        { id, title: `Skill ${e.skill}`, type: e.skill, startedAt: at },
      ).map(one => (one.id === id ? { ...one, mood: 'read' as const, label: 'Guía el trabajo de Claude' } : one)),
    )

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const loop = e.agentId ?? ''
    running.set(loop, (running.get(loop) ?? 0) + 1)

    try {
      await act($, e.agentId, activityOf(String(e.tool), { ...e }), 1)

      return await next(e)
    } finally {
      const left = Math.max(0, (running.get(loop) ?? 1) - 1)
      running.set(loop, left)
      if (left === 0) await act($, e.agentId, THINKING, 0)
    }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Button, Text } = ui
    const Svg = 'Svg' in ui ? ui.Svg : null
    const at = await read($, now)
    const chief = await read($, boss)
    const list = await read($, team)
    const working = list.filter(one => isWorking(one) && !isSkill(one)).length
    const scene = bossScene(chief, working)
    const shown = inOrder(list).slice(0, MAX_SHOWN)
    const bossTime = chief.isBusy
      ? `lleva ${duration(at - chief.startedAt)}`
      : chief.lastMs === null
        ? ''
        : `tardó ${duration(chief.lastMs)}`

    return (
      <Box flexDirection="column" gap="md">
        {Svg && <Svg source={stage(scene.mood, momentOf(at))} alt={`Claude: ${scene.label}`} isInteractive />}
        <Box flexDirection="column">
          <Box justifyContent="space-between" gap="sm">
            <Text weight="semibold">Claude</Text>
            <Text size="caption" dimColor tabular>
              {bossTime}
            </Text>
          </Box>
          <Text>{scene.label}</Text>
        </Box>
        <Box justifyContent="space-between" gap="sm">
          <Text weight="semibold">Su equipo</Text>
          <Text size="caption" dimColor tabular>
            {headcount(list)}
          </Text>
        </Box>
        {list.length === 0 && (
          <Text dimColor>Todavía no hay subagentes. Aparecerán aquí cuando Claude reparta trabajo.</Text>
        )}
        {shown.map(one => (
          <Box key={`agente-${one.id}`} gap="md" alignItems="center">
            {Svg && (
              <Box flexShrink={0}>
                <Svg
                  source={thumb(one.mood, COLORS[one.color] ?? COLORS[0])}
                  alt={one.label}
                  width={100}
                  height={60}
                  isInteractive
                />
              </Box>
            )}
            <Box flexDirection="column" flexGrow={1} flexShrink={1}>
              <Text weight="semibold" wrap="truncate-end">
                {one.title}
              </Text>
              <Text wrap="truncate-end">{one.label}</Text>
              <Text size="caption" dimColor tabular wrap="truncate-end">
                {one.type} · {isWorking(one) ? 'lleva' : 'tardó'} {duration((one.endedAt ?? at) - one.startedAt)} ·{' '}
                {one.steps} {one.steps === 1 ? 'paso' : 'pasos'}
              </Text>
            </Box>
          </Box>
        ))}
        {list.length > shown.length && <Text dimColor>Y {list.length - shown.length} más</Text>}
        {list.some(one => !isWorking(one)) && (
          <Box>
            <Button
              key="limpiar"
              label="Quitar los terminados"
              onPress={() => update($, team, all => all.filter(isWorking))}
            />
          </Box>
        )}
      </Box>
    )
  })
}
