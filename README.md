# mi-equipo

Mod para Claude Code: un panel en pixel art que muestra en vivo a Claude y a sus subagentes trabajando.

![Ejemplo del panel: Claude espera con un café mientras tres subagentes trabajan](docs/panel.png)

## Qué es

`mi-equipo` añade un panel llamado "Mi equipo" a Claude Code. Dibuja a Claude en su mesa y debajo la lista de subagentes que ha lanzado, cada uno con su miniatura, su tarea y lo que está haciendo en ese momento. Es solo de lectura: no cambia el resultado ni los errores de las herramientas.

## Qué se ve en el panel

- **Claude**: una escena pixel art con su estado actual. Según lo que hace, aparece pensando, escribiendo, ejecutando un comando, leyendo un archivo, consultando internet, esperando tu respuesta, durmiendo (sin trabajo pendiente), con un fallo, o esperando a sus subagentes. Al lado aparece cuánto lleva en la tarea actual o cuánto tardó la última.
- **Su equipo**: un resumen de cuántos trabajan y cuántos han terminado, y una tarjeta por subagente (hasta 15) con su título, su tipo, el tiempo que lleva o que tardó, y el número de pasos.
- **Estados de cada subagente**: trabajando, terminó su parte, tuvo un error o lo detuvieron.
- **Detalles de la escena**: una ventana que cambia con la hora del día, un reloj de pared y, en diciembre y los primeros días de enero, un árbol de Navidad en lugar de la planta. Las animaciones se desactivan si el sistema tiene activada la reducción de movimiento.
- **Botón "Quitar los terminados"**: limpia de la lista los subagentes que ya acabaron. La lista guarda como mucho 40 entradas; al pasar de ese límite se quitan los terminados más antiguos, nunca los que siguen trabajando.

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

El panel se abre solo al iniciar una sesión. Si lo has cerrado, escribe en Claude Code:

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
hooks/            hooks (register.tsx), lógica de actividad y dibujos SVG
types/            tipos del estado compartido del mod
tests/            tests del panel
```

## Licencia

MIT. Ver [LICENSE](LICENSE). Autor: DraftraX.

---

## English

**mi-equipo** is a Claude Code mod that shows a pixel-art panel ("Mi equipo") with Claude at its desk and the subagents it launches, each with a thumbnail, its task, its type, elapsed time and step count, updated live. It only reads session activity and never changes tool results or errors.

**Install** (any of these, same marketplace `DraftraX/mi-equipo`):

- In a terminal session: `/plugin install mi-equipo --marketplace DraftraX/mi-equipo`
- From the shell: `claude plugin install mi-equipo --marketplace DraftraX/mi-equipo`
- Desktop app: `+` next to the message box → Plugins → Add marketplace (`DraftraX/mi-equipo`) → Add plugin.

**Open the panel:** it opens at session start; to reopen it, run `/equipo`.

**Requirements:** Claude Code with plugin and panel support. No npm dependencies.

**Test:** `claude plugin validate .` and `claude plugin test .`

**License:** MIT, see [LICENSE](LICENSE). Author: DraftraX.
