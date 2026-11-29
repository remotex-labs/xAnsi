# Screen

`Screen` takes over the terminal, draws a tree of [nodes](/guide/layout), routes keys to them, and puts the terminal
back when it closes.

## Import

```ts
import { Screen } from '@remotex-labs/xansi';
```

## Creating a screen

```ts
const log = new Log();
const screen = new Screen(column(new Text('Build output'), log), { capture: log });
```

The first argument is the root node, which fills the whole terminal. The second is a `ScreenOptionsInterface`,
where every field is optional. The screen draws its first frame on the next tick, so listeners added right after the
constructor see every event.

| Option        | Default          | Effect                                                                                  |
|---------------|------------------|-----------------------------------------------------------------------------------------|
| `fps`         | `60`             | The most frames per second. Changes inside one frame collapse into one draw.            |
| `mouse`       | `false`          | Reports clicks and the wheel.                                                           |
| `alternate`   | `true`           | Draws on the alternate buffer, which leaves the shell history untouched.                |
| `capture`     | `true`           | Where console output goes while the screen runs. See [Console output](#console-output). |
| `exitOnCtrlC` | `true`           | Ctrl+C closes the screen and ends the process.                                          |
| `input`       | `process.stdin`  | The stream to read keys from.                                                           |
| `output`      | `process.stdout` | The stream to draw to.                                                                  |

## How it draws

The screen owns one grid of cells, a character and a style for each one. Each frame clears the grid,
lets the tree paint into it, then compares it with the grid that it wrote last. Only the changed cells go out,
inside one synchronized update, with a cursor move only where a run of changes breaks.

- **A change costs what it touches.** Moving a progress bar by one cell writes a few dozen bytes, not the line.
- **Anything can paint anywhere.** A dialog drawn over a box simply covers it, and a node never sees a cell outside
  its own rectangle.
- **Colors are parsed, not passed through.** Painting reads the color sequences in the text into cell styles,
  so any [`xterm`](/guide/xterm) string works in any node.

### Asking for a redraw

`node.set({...})` and `node.update()` ask for a redraw. So does `screen.invalidate(delay?)`, which defaults to one
frame. A draw already due sooner absorbs the request, so a thousand changes inside one frame cost one draw.

## Keys and focus

A key goes to one node:

1. An open [overlay](#overlays) takes every key.
2. A mouse event goes to the focusable node under it, and a click also focuses that node.
3. Any other key goes to the focused node. The first focusable node drawn gets the focus on the first frame.
4. Tab and Shift+Tab move the focus when the focused node leaves them unused.

The screen then reports the key as a [`key` event](/guide/events), whose `used` field says whether a node handled
it. Unused keys are where an app adds its own shortcuts:

```ts
screen.on('key', ({ key, used }) => {
    if (!used && key.name === 'q') screen.close();
});
```

`screen.focused` holds the focused node and `screen.focus(node)` moves the focus.

### Key names

| `name`                                        | Keys                                                   |
|-----------------------------------------------|--------------------------------------------------------|
| `up`, `down`, `left`, `right`                 | The arrows, in both `ESC [` and `ESC O` forms.         |
| `home`, `end`, `pageUp`, `pageDown`           | Navigation keys.                                       |
| `insert`, `delete`, `backspace`               | Editing keys.                                          |
| `enter`, `tab`, `shiftTab`, `space`, `escape` | The named keys.                                        |
| `a`-`z` with `ctrl: true`                     | Ctrl chords, so Ctrl+S is `{ name: 's', ctrl: true }`. |
| `mouse`, `mouseUp`, `mouseMove`               | Mouse buttons, with zero-based `x` and `y`.            |
| `wheelUp`, `wheelDown`                        | The wheel, with `x` and `y`.                           |
| Any other character                           | The character itself, so `q` is `{ name: 'q' }`.       |

A chunk of input can hold many keys, from fast typing or a paste, and the screen splits it into one event per key.
Answers to [terminal queries](/guide/queries) are not keys, so the screen skips them.

Each key is a `KeyInterface`:

| Field      | Description                                                        |
|------------|--------------------------------------------------------------------|
| `name`     | The name from the table above.                                     |
| `ctrl`     | Whether the key arrived with Ctrl held.                            |
| `sequence` | The raw bytes the terminal sent, for keys the table does not name. |
| `x`, `y`   | The zero-based cell of a mouse or wheel event.                     |

## Overlays

`screen.open(node)` shows a node centered above the tree and sends it every key until the returned function runs.

```ts
const close = screen.open(new Text('Saving…').set({ width: 20, height: 1 }));
await save();
close();
```

The overlay takes its `width`, or the smaller of 60 columns and the screen width less 4. It takes its `height`,
then its measured height, then the screen height. [`dialog()`](/guide/widgets#dialog) wraps this flow in a promise.

## Console output

While the screen runs, a stray `console.log` would tear through the frame, so the screen captures stdout and stderr.

| `capture` | Behavior                                                    |
|-----------|-------------------------------------------------------------|
| `true`    | Holds the output back and prints it once the screen closes. |
| `Log`     | Shows the output live inside that log.                      |
| `false`   | Leaves the streams alone.                                   |

Every captured write also goes out as an [`output` event](/guide/events).

## Closing and restoring

`screen.close()` restores everything the screen changed: it leaves the alternate buffer, shows the cursor, turns
off mouse reporting, ends raw mode, removes its listeners, and prints the held console output. A second call does
nothing. A `using` declaration closes the screen when its block ends.

The screen also closes on its own when the process exits, crashes, or receives SIGINT, SIGTERM, or SIGHUP, then
raises the signal again so the process ends the way it would have. Only SIGKILL can leave the terminal in the
screen's state.

```ts
screen.on('exit', () => {
    console.log('Done');    // the terminal is back, so this reaches the shell
    process.exit(0);
});
```

## Resizing

Each frame reads the terminal size again. A new size allocates a new grid and redraws every cell, and every node
gets its new rectangle, so a node that sizes itself from `this.w` and `this.h` needs no resize code.
Listen for the [`resize` event](/guide/events) to change the layout itself, as the
[test runner recipe](/guide/test-runner#adapting-to-the-terminal-size) does.

## Terminal support

The screen relies on ordinary VT sequences, which iTerm2, kitty, WezTerm, Alacritty, Ghostty, GNOME Terminal,
Konsole, xterm, the VS Code terminal, Windows Terminal, and tmux all handle.

| Feature             | Sequence                    | Without support                                           |
|---------------------|-----------------------------|-----------------------------------------------------------|
| Alternate screen    | `?1049`                     | Draws over the shell, then restores it.                   |
| Flicker-free frames | `?2026`                     | Ignored, so a large redraw may tear slightly.             |
| Mouse               | `?1000` and `?1006`         | No mouse events, while the keys still work.               |
| True color          | `38;2` from `rgb` and `hex` | Shown approximately or wrongly, as in older Terminal.app. |

::: warning 🤖 Check for a terminal first
The screen does not check that its output is a terminal. Under CI or a pipe it would write escape sequences into a
log and fall back to 80 by 24. Create it only when `process.stdout.isTTY` is true, and print plain lines otherwise.
:::

::: info ⌨️ Keys the screen does not name
Modified arrows such as Ctrl+Up arrive as plain `up`. F1-F12 arrive as their raw sequence, Alt+key arrives as
`escape` followed by the key, and bracketed paste is off, so a paste arrives as one `key` event per character.
:::

## API

| Member                            | Description                                                                                |
|-----------------------------------|--------------------------------------------------------------------------------------------|
| `root`                            | The node that fills the screen. Assign a new one and call `invalidate()`.                  |
| `columns`, `rows`                 | The grid size as of the last frame.                                                        |
| `focused`                         | The node that receives keys.                                                               |
| `events$`                         | The stream of every [event](/guide/events).                                                |
| `on(type, listener)`              | Listens for one event type and returns a function that stops listening.                    |
| `focus(node?)`                    | Moves the focus.                                                                           |
| `invalidate(delay?)`              | Schedules a draw.                                                                          |
| `open(node)`                      | Shows an overlay and returns the function that removes it.                                 |
| `render()`                        | Draws now, without waiting for the frame.                                                  |
| `close()`                         | Puts the terminal back.                                                                    |
| `[Symbol.dispose]()`              | Closes the screen, so `using screen = new Screen(root)` closes it at the end of the block. |
| `place(node, x, y, w, h)`         | Sets a node's rectangle and lets it paint. Containers call it for each child.              |
| `text(x, y, text, right?, keep?)` | Paints text into the grid. Nodes reach it through `line()`.                                |

## See also

- [Layout](/guide/layout)
- [Widgets](/guide/widgets)
- [Events](/guide/events)
- [Package Picker](/guide/package-picker)
- [Release Dashboard](/guide/release-dashboard)
