<p align="center"><img src="oficina/web/logo.svg" alt="Logo de Oficina Viva" width="80"></p>

# mi-equipo

Mod para Claude Code con dos vistas en vivo de Claude y sus subagentes: un panel en pixel art y **una oficina en 3D** con los departamentos de tu empresa.

![La oficina en 3D con sus áreas y el equipo trabajando](docs/oficina.jpg)

![Ejemplo del panel: Claude espera con un café mientras tres subagentes trabajan](docs/panel.png)

## Qué es

`mi-equipo` añade un panel llamado "Mi equipo" a Claude Code. Dibuja a Claude en su mesa y debajo la lista de subagentes que ha lanzado, cada uno con su miniatura, su tarea y lo que está haciendo en ese momento. Es solo de lectura: no cambia el resultado ni los errores de las herramientas.

## Qué se ve en el panel

- **Claude**: una escena pixel art con su estado actual. Según lo que hace, aparece pensando, escribiendo, ejecutando un comando, leyendo un archivo, consultando internet, esperando tu respuesta, durmiendo (sin trabajo pendiente), con un fallo, o esperando a sus subagentes. Al lado aparece cuánto lleva en la tarea actual o cuánto tardó la última.
- **Su equipo**: un resumen de cuántos trabajan y cuántos han terminado, y una tarjeta por subagente (hasta 15) con su título, su tipo, el tiempo que lleva o que tardó, y el número de pasos.
- **Estados de cada subagente**: trabajando, terminó su parte, tuvo un error o lo detuvieron.
- **Detalles de la escena**: una ventana que cambia con la hora del día, un reloj de pared y, en diciembre y los primeros días de enero, un árbol de Navidad en lugar de la planta. Las animaciones se desactivan si el sistema tiene activada la reducción de movimiento.
- **Botón "Quitar los terminados"**: limpia de la lista los subagentes que ya acabaron. La lista guarda como mucho 40 entradas; al pasar de ese límite se quitan los terminados más antiguos, nunca los que siguen trabajando.

## La oficina en 3D

Pídesela a Claude con tus palabras:

> Crea la oficina de mi empresa Nube Verde con marketing, desarrollo, seguridad y SEO. El logo está en ./logo.png

Claude usa la herramienta `crear_oficina` y te da el enlace `http://127.0.0.1:4820`. Cada subagente entra a su departamento según su tipo y su tarea; si esa área no existe, se abre. Cuando nadie trabaja, el equipo camina, toma café, conversa o juega ping-pong.

- A la derecha ves quién trabaja ahora, en qué y hace cuánto, y el registro de lo terminado.
- El trabajo lo sigues pidiendo en Claude Code. Si escribes un pedido en la oficina, se copia para que lo pegues ahí.
- Se abre sola con el primer mensaje de cada sesión: dentro de la app de escritorio, en su pestaña de navegador; en la terminal, en tu navegador, si no tienes ya una ventana con ella. `/oficina` la vuelve a abrir y `/oficina apagar` hace que deje de abrirse sola.
- Las skills que usa Claude también aparecen, cada una en el departamento que le toca.
- También puedes verla en [oficina.archity.pe](https://oficina.archity.pe) con el botón **Conectar**.
- Su código está en [DraftraX/oficina-viva](https://github.com/DraftraX/oficina-viva).
- Necesita [Node.js](https://nodejs.org). El puente (`oficina/servidor.mjs`) escucha solo en `127.0.0.1` y recibe el título, el tipo y la actividad de cada agente (por ejemplo, "Edita web.ts"), nunca tus mensajes ni el contenido de los archivos.

## Instalación

Elige una de estas tres vías. Las tres usan el mismo marketplace, `DraftraX/mi-equipo`.

**En una sesión de terminal** (dentro de Claude Code):

```
/plugin install mi-equipo --marketplace DraftraX/mi-equipo
```

**Desde la shell**:

```bash
claude plugin install mi-equipo --marketplace DraftraX/mi-equipo
```

**App de escritorio**: pulsa `+` junto al cuadro de mensaje, elige **Plugins**, pulsa **Add marketplace**, escribe `DraftraX/mi-equipo` y después pulsa **Add plugin**.

## Cómo abrirlo

En la app de escritorio, tu primer mensaje abre la oficina en 3D en la pestaña de navegador, al lado de la conversación. En la terminal, el panel se abre solo al iniciar la sesión. Para ver el panel pixel art en cualquier momento, escribe en Claude Code:

```
/equipo
```

Ese comando es el que registra el mod y vuelve a abrir el panel "Mi equipo".

## Requisitos

- Claude Code con soporte de plugins (mods) y paneles de interfaz.
- El repositorio no declara dependencias de npm: no hay `package.json`.

## Probarlo

Desde la carpeta del repositorio:

```bash
claude plugin validate .   # valida el manifiesto, los hooks y el módulo
claude plugin test .       # ejecuta los tests de tests/
```

`validate` comprueba el manifiesto `.claude-plugin/plugin.json` y los hooks de `hooks/hooks.json`. `test` ejecuta `tests/panel.test.tsx`, que cubre la aparición, el trabajo y el fin de un subagente, los errores, las paradas, las preguntas, que no se pierde ningún subagente activo aunque haya más de 40, y los textos y dibujos.

## Estructura

```
.claude-plugin/   manifiesto del plugin y marketplace
hooks/            hooks (register.tsx), lógica de actividad, oficina y dibujos SVG
oficina/          puente local y la web de la oficina ya compilada
types/            tipos del estado compartido del mod
tests/            tests del panel y de la oficina
```

## Licencia

MIT. Ver [LICENSE](LICENSE). Autor: DraftraX.

---

## English

**mi-equipo** is a Claude Code mod that shows a pixel-art panel ("Mi equipo") with Claude at its desk and the subagents it launches, each with a thumbnail, its task, its type, elapsed time and step count, updated live. It only reads session activity and never changes tool results or errors.

**3D office:** ask Claude to create your company's office (name, departments, logo) or run `/oficina`. It opens at `http://127.0.0.1:4820`, needs Node.js, and only listens on your machine.

**Install** (any of these, same marketplace `DraftraX/mi-equipo`):

- In a terminal session: `/plugin install mi-equipo --marketplace DraftraX/mi-equipo`
- From the shell: `claude plugin install mi-equipo --marketplace DraftraX/mi-equipo`
- Desktop app: `+` next to the message box → Plugins → Add marketplace (`DraftraX/mi-equipo`) → Add plugin.

**Open the panel:** it opens at session start; to reopen it, run `/equipo`.

**Requirements:** Claude Code with plugin and panel support. No npm dependencies.

**Test:** `claude plugin validate .` and `claude plugin test .`

**License:** MIT, see [LICENSE](LICENSE). Author: DraftraX.
