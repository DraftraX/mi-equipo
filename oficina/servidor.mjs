/**
 * Puente local de la oficina: recibe el estado de las sesiones de Claude Code y
 * lo muestra en el navegador. Escucha solo en 127.0.0.1; nada sale del equipo.
 */
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const PUERTO = Number(process.argv[2]) || 4820
const WEB = join(fileURLToPath(new URL('.', import.meta.url)), 'web')
const SITIO = 'https://oficina.archity.pe'
const PROPIOS = [`http://127.0.0.1:${PUERTO}`, `http://localhost:${PUERTO}`]
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8' }
const TOPE = 2_000_000
const CADUCA = 40_000

const sesiones = new Map()
const oyentes = new Set()
let empresa = null
let ultimo = ''

const politica = existsSync(join(WEB, '_headers'))
  ? (readFileSync(join(WEB, '_headers'), 'utf8').match(/Content-Security-Policy: (.+)/)?.[1] ?? "default-src 'self'")
  : "default-src 'self'"

/** Abre la oficina en el navegador, salvo que ya haya una ventana mirándola. */
let abierta = 0
const muestra = () => {
  if (oyentes.size > 0 || Date.now() - abierta < 20_000) return
  abierta = Date.now()
  const [orden, ...resto] =
    process.platform === 'win32' ? ['cmd', '/c', 'start', '', PROPIOS[0]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', PROPIOS[0]]
  spawn(orden, resto, { stdio: 'ignore', detached: true, windowsHide: true }).on('error', () => {}).unref()
}

const estado = () => JSON.stringify({ v: 1, empresa, sesiones: [...sesiones.values()].map(s => s.datos) })
const avisa = () => {
  const texto = estado()
  if (texto === ultimo) return
  ultimo = texto
  for (const r of oyentes) r.write(`data: ${texto}\n\n`)
}

const servidor = createServer((q, r) => {
  const origen = q.headers.origin
  const deCasa = origen === undefined || origen === SITIO || PROPIOS.includes(origen)
  // Un nombre ajeno que apunte a 127.0.0.1 no debe poder leer nada.
  if (!PROPIOS.includes(`http://${q.headers.host}`) || !deCasa) return void r.writeHead(403).end()

  const ruta = new URL(q.url ?? '/', PROPIOS[0]).pathname
  const comparte = origen === SITIO ? { 'access-control-allow-origin': SITIO, vary: 'Origin' } : {}

  if (q.method === 'OPTIONS') {
    return void r
      .writeHead(204, { ...comparte, 'access-control-allow-methods': 'GET', 'access-control-allow-private-network': 'true' })
      .end()
  }
  if (q.method === 'POST' && ruta === '/estado') {
    // Solo el complemento escribe: los navegadores siempre mandan Origin.
    if (origen !== undefined || q.headers['x-oficina'] !== '1') return void r.writeHead(403).end()
    const partes = []
    let peso = 0
    q.on('data', trozo => {
      peso += trozo.length
      if (peso > TOPE) q.destroy()
      else partes.push(trozo)
    })
    q.on('end', () => {
      try {
        const { sesion, empresa: nueva, abrir } = JSON.parse(Buffer.concat(partes).toString('utf8'))
        if (nueva) empresa = nueva
        if (sesion?.id) sesiones.set(sesion.id, { datos: sesion, visto: Date.now() })
        avisa()
        // Una ventana ya abierta tarda hasta 1,5 s en volver a conectarse.
        if (abrir === true) setTimeout(muestra, 2500)
        r.writeHead(204).end()
      } catch {
        r.writeHead(400).end()
      }
    })
    return
  }
  if (q.method !== 'GET') return void r.writeHead(405).end()
  if (ruta === '/salud') return void r.writeHead(200, { ...comparte, 'content-type': 'text/plain' }).end('mi-equipo')
  if (ruta === '/eventos') {
    r.writeHead(200, { ...comparte, 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' })
    r.write(`retry: 1500\ndata: ${estado()}\n\n`)
    oyentes.add(r)
    r.on('close', () => oyentes.delete(r))
    return
  }

  let archivo
  try {
    archivo = normalize(join(WEB, decodeURIComponent(ruta === '/' ? '/index.html' : ruta)))
  } catch {
    return void r.writeHead(400).end()
  }
  if (!archivo.startsWith(WEB + sep) || !existsSync(archivo) || !statSync(archivo).isFile()) return void r.writeHead(404).end()
  r.writeHead(200, {
    'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream',
    'content-security-policy': politica,
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-cache',
  })
  createReadStream(archivo).pipe(r)
})

servidor.on('error', e => process.exit(e.code === 'EADDRINUSE' ? 3 : 1))
servidor.listen(PUERTO, '127.0.0.1')
setInterval(() => {
  for (const [id, s] of sesiones) if (Date.now() - s.visto > CADUCA) sesiones.delete(id)
  avisa()
  for (const r of oyentes) r.write(': sigo\n\n')
}, 10_000)
