import type { Mood } from '../types'

// Todo se dibuja en una rejilla de pixeles: el escenario mide 96x30, la
// miniatura 40x24. Un actor ocupa 40x24 y pisa el suelo en y = 21.

const NIGHT = '#141c3c'
const FLOOR = '#4356ad'
const FLOOR_DARK = '#2b387c'
const INK = '#10131f'
const WOOD = '#9a6238'
const WHITE = '#e9edf5'

export const CLAUDE = '#e07f5a'
export const COLORS = [
  '#ea8fb2',
  '#f2b632',
  '#3f9ff0',
  '#4cc4cf',
  '#7ccb5f',
  '#a98bf0',
  '#ef6f6c',
  '#c9d1e3',
] as const

const px = (x: number, y: number, w: number, h: number, fill: string, cls = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${cls && ` class="${cls}"`}/>`

const g = (cls: string, body: string) => `<g class="${cls}">${body}</g>`

const STYLE = `<style>
.up{animation:up 2.4s steps(6) infinite}
.d1{animation-delay:.8s}.d2{animation-delay:1.6s}
.bob{animation:bob 1.2s steps(1) infinite}
.tap{animation:bob .4s steps(1) infinite}
.on{animation:on 1.2s steps(1) infinite}
.o1{animation-delay:.4s}.o2{animation-delay:.8s}
.lid{opacity:0;animation:lid 4s steps(1) infinite}
.scan{animation:scan 2.4s steps(6) infinite}
.star{animation:on 3s steps(1) infinite}
@keyframes up{0%{transform:translateY(2px);opacity:0}30%{opacity:1}100%{transform:translateY(-2px);opacity:0}}
@keyframes bob{0%{transform:translateY(0)}50%{transform:translateY(-1px)}}
@keyframes on{0%{opacity:1}60%{opacity:.25}}
@keyframes lid{0%{opacity:0}94%{opacity:1}}
@keyframes scan{0%{transform:translateY(0)}100%{transform:translateY(6px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`

const legs = (color: string) => [11, 13, 17, 19].map(x => px(x, 18, 1, 3, color)).join('')

const standing = (color: string, arms: string, eyes?: string) =>
  legs(color) +
  px(10, 11, 11, 7, color) +
  (eyes ??
    px(13, 13, 1, 2, INK) + px(18, 13, 1, 2, INK) + g('lid', px(13, 13, 1, 2, color) + px(18, 13, 1, 2, color))) +
  arms

const armsDown = (color: string) => px(8, 14, 2, 2, color) + px(21, 14, 2, 2, color)
const armsBusy = (color: string) => px(8, 14, 2, 2, color) + g('tap', px(21, 14, 3, 2, color))

const table = px(23, 18, 15, 1, WOOD) + px(24, 19, 1, 2, WOOD) + px(36, 19, 1, 2, WOOD)

const screen = (body: string) =>
  table + px(25, 8, 12, 8, '#39415f') + px(26, 9, 10, 6, INK) + px(30, 16, 2, 2, '#39415f') + body

const letterZ = (x: number, y: number, size: number) => {
  const diagonal = Array.from({ length: size - 2 }, (_, i) => px(x + size - 2 - i, y + 1 + i, 1, 1, WHITE))

  return px(x, y, size, 1, WHITE) + diagonal.join('') + px(x, y + size - 1, size, 1, WHITE)
}

const PROPS: Record<Mood, (color: string) => string> = {
  coffee: color =>
    standing(color, armsDown(color)) +
    table +
    px(24, 13, 6, 5, WHITE) +
    px(25, 13, 4, 1, '#7a4524') +
    px(30, 14, 1, 1, WHITE) +
    px(31, 14, 1, 3, WHITE) +
    px(30, 16, 1, 1, WHITE) +
    g('up', px(25, 9, 1, 2, WHITE)) +
    g('up d1', px(27, 8, 1, 2, WHITE)) +
    g('up d2', px(29, 9, 1, 2, WHITE)),

  think: color =>
    g('bob', standing(color, armsDown(color))) +
    px(22, 10, 1, 1, WHITE) +
    px(24, 8, 2, 2, WHITE) +
    px(26, 2, 12, 6, WHITE) +
    px(25, 3, 14, 4, WHITE) +
    px(28, 4, 2, 2, '#5b668c', 'on') +
    px(31, 4, 2, 2, '#5b668c', 'on o1') +
    px(34, 4, 2, 2, '#5b668c', 'on o2'),

  type: color =>
    standing(color, armsBusy(color)) +
    screen(
      px(27, 10, 5, 1, '#f2b632') +
        px(28, 11, 6, 1, '#4cc4cf', 'on') +
        px(28, 12, 4, 1, '#ea8fb2', 'on o1') +
        px(27, 13, 7, 1, '#7ccb5f', 'on o2'),
    ),

  run: color =>
    standing(color, armsBusy(color)) +
    screen(
      px(27, 10, 1, 1, '#7ccb5f') +
        px(28, 11, 1, 1, '#7ccb5f') +
        px(27, 12, 1, 1, '#7ccb5f') +
        px(30, 12, 3, 1, '#7ccb5f', 'on'),
    ),

  read: color =>
    standing(color, armsDown(color)) +
    px(24, 7, 11, 12, WHITE) +
    [9, 11, 13, 15].map((y, i) => px(26, y, i % 2 ? 5 : 7, 1, '#8b95b5')).join('') +
    g('scan', px(25, 9, 9, 1, '#f2b632')) +
    px(23, 14, 2, 2, color),

  web: color =>
    standing(color, armsDown(color)) +
    px(27, 7, 6, 10, '#3f9ff0') +
    px(26, 8, 8, 8, '#3f9ff0') +
    px(25, 9, 10, 6, '#3f9ff0') +
    g('on', px(27, 8, 3, 3, '#7ccb5f') + px(31, 12, 3, 2, '#7ccb5f')) +
    px(26, 12, 2, 2, '#7ccb5f') +
    px(31, 9, 2, 1, '#7ccb5f') +
    px(29, 17, 2, 2, WOOD) +
    px(27, 19, 6, 2, WOOD),

  ask: color =>
    standing(color, px(8, 14, 2, 2, color) + g('tap', px(21, 9, 2, 5, color))) +
    px(26, 3, 9, 10, '#f2b632') +
    px(25, 11, 1, 1, '#f2b632') +
    g('on', px(30, 5, 1, 4, INK) + px(30, 10, 1, 1, INK)),

  sleep: color =>
    px(10, 15, 11, 6, color) +
    px(8, 19, 2, 2, color) +
    px(21, 19, 2, 2, color) +
    px(12, 18, 2, 1, INK) +
    px(17, 18, 2, 1, INK) +
    g('on', letterZ(23, 13, 3)) +
    g('on o1', letterZ(27, 8, 4)) +
    g('on o2', letterZ(32, 2, 5)),

  fail: color =>
    standing(
      color,
      armsDown(color),
      [12, 17]
        .map(
          x =>
            px(x, 13, 1, 1, INK) +
            px(x + 2, 13, 1, 1, INK) +
            px(x + 1, 14, 1, 1, INK) +
            px(x, 15, 1, 1, INK) +
            px(x + 2, 15, 1, 1, INK),
        )
        .join(''),
    ) +
    px(26, 4, 9, 9, '#c8443f') +
    [0, 1, 2, 3, 4]
      .map(i => px(28 + i, 6 + i, 1, 1, WHITE) + (i === 2 ? '' : px(32 - i, 6 + i, 1, 1, WHITE)))
      .join(''),
}

const svg = (w: number, h: number, scale: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}" shape-rendering="crispEdges">${STYLE}${body}</svg>`

export const thumb = (mood: Mood, color: string): string =>
  svg(
    40,
    24,
    2.5,
    px(0, 0, 40, 24, mood === 'sleep' ? NIGHT : '#24345f') +
      px(0, 21, 40, 1, FLOOR) +
      px(0, 22, 40, 2, FLOOR_DARK) +
      PROPS[mood](color),
  )

/** El momento que pinta el escenario; cambia cada cinco minutos. */
export type Moment = { hour: number; minute: number; month: number; day: number }

export const momentOf = (ms: number): Moment => {
  const date = new Date(ms)

  return {
    hour: date.getHours(),
    minute: Math.floor(date.getMinutes() / 5) * 5,
    month: date.getMonth() + 1,
    day: date.getDate(),
  }
}

const windowView = (hour: number) => {
  const isDay = hour >= 6 && hour < 18
  const isDusk = hour === 6 || hour === 17
  const sky = isDusk ? '#e58a5b' : isDay ? '#79c3f1' : '#0a1029'
  const lights = isDay
    ? px(14, 5, 3, 3, '#ffd95a') + px(5, 7, 5, 1, WHITE) + px(6, 6, 3, 1, WHITE)
    : px(14, 5, 3, 1, '#fff3c4') +
      px(14, 6, 1, 1, '#fff3c4') +
      px(14, 7, 3, 1, '#fff3c4') +
      px(6, 5, 1, 1, WHITE, 'star') +
      px(9, 11, 1, 1, WHITE, 'star o1') +
      px(15, 11, 1, 1, WHITE, 'star o2')

  return px(3, 3, 17, 12, WOOD) + px(4, 4, 15, 10, sky) + lights + px(11, 4, 1, 10, WOOD) + px(4, 9, 15, 1, WOOD)
}

const hand = (turn: number, length: number, color: string) => {
  const angle = turn * Math.PI * 2
  const dots = new Set<string>()

  for (let step = 0; step <= length * 2; step += 1) {
    dots.add(`${Math.round(Math.sin(angle) * (step / 2))},${Math.round(-Math.cos(angle) * (step / 2))}`)
  }

  return [...dots]
    .map(dot => dot.split(',').map(Number))
    .map(([x = 0, y = 0]) => px(68 + x, 8 + y, 1, 1, color))
    .join('')
}

const wallClock = ({ hour, minute }: Moment) =>
  px(65, 3, 7, 11, '#d98a45') +
  px(63, 5, 11, 7, '#d98a45') +
  px(64, 4, 9, 9, '#d98a45') +
  px(65, 4, 7, 9, WHITE) +
  px(64, 5, 9, 7, WHITE) +
  hand(minute / 60, 3, '#39415f') +
  hand(((hour % 12) + minute / 60) / 12, 2, '#d23c3c')

const christmasTree =
  px(84, 3, 1, 1, '#ffd95a') +
  px(83, 4, 3, 1, '#ffd95a') +
  px(84, 5, 1, 1, '#ffd95a') +
  px(83, 6, 3, 3, '#3fa35b') +
  px(81, 9, 7, 4, '#3fa35b') +
  px(79, 13, 11, 5, '#3fa35b') +
  px(77, 18, 15, 5, '#3fa35b') +
  px(81, 12, 7, 1, '#2f8147') +
  px(79, 17, 11, 1, '#2f8147') +
  px(83, 23, 3, 3, '#6d4324') +
  px(82, 10, 1, 1, '#ef6f6c', 'on') +
  px(86, 11, 1, 1, '#ffd95a', 'on o1') +
  px(81, 15, 1, 1, '#3f9ff0', 'on o2') +
  px(87, 15, 1, 1, '#ef6f6c', 'on') +
  px(84, 19, 1, 1, '#ffd95a', 'on o2') +
  px(89, 20, 1, 1, '#ef6f6c', 'on o1') +
  px(73, 21, 7, 5, '#d23c3c') +
  px(76, 21, 1, 5, '#ffd95a') +
  px(75, 20, 1, 1, '#ffd95a') +
  px(77, 20, 1, 1, '#ffd95a')

const plant =
  px(82, 11, 2, 10, '#3fa35b') +
  px(79, 13, 3, 2, '#3fa35b') +
  px(84, 10, 4, 2, '#56bd74') +
  px(84, 15, 3, 2, '#3fa35b') +
  px(78, 9, 2, 4, '#56bd74') +
  px(80, 20, 7, 1, '#d98a45') +
  px(81, 21, 5, 5, '#b9692f')

const isChristmas = ({ month, day }: Moment) => month === 12 || (month === 1 && day <= 6)

export const stage = (mood: Mood, moment: Moment): string =>
  svg(
    96,
    30,
    8,
    px(0, 0, 96, 30, NIGHT) +
      windowView(moment.hour) +
      wallClock(moment) +
      px(0, 26, 96, 1, FLOOR) +
      px(0, 27, 96, 3, FLOOR_DARK) +
      (isChristmas(moment) ? christmasTree : plant) +
      `<g transform="translate(22 5)">${PROPS[mood](CLAUDE)}</g>`,
  )
