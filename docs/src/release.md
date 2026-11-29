# Release Notes

What changed in the notable releases of `@remotex-labs/xansi`. The current line is `v2.0.x`. For the lines before it
see [Earlier releases](#earlier-releases).

## v2.0.0

A rewrite around a terminal UI layer. The Shadow renderer is gone, and in its place a [Screen](guide/screen) draws a
tree of nodes into one cell grid and writes only the cells that changed.

```ts
import { Screen, Log, Progress, column } from '@remotex-labs/xansi';

const log = new Log();
const bar = new Progress();
const screen = new Screen(column(log.set({ grow: 1 }), bar), { capture: log });

bar.set({ value: 40, label: '40%' });
screen.on('exit', () => process.exit(0));
```

- **Added**: [`Screen`](guide/screen) - alternate buffer, cell diffing inside synchronized output, frame batching,
  key and mouse routing, focus and Tab order, overlays, console capture, and a terminal restore on exit, crash,
  and signals.
- **Added**: [`Node`, `Text`, `Box`, `row`, and `column`](guide/layout) - a layout of fixed and flexible sizes with
  borders, titles, and padding, and a one-method base class for custom widgets.
- **Added**: [`Log`, `List`, `Progress`, `Spinner`, `Dialog`, `dialog`, and `navigate`](guide/widgets).
- **Added**: [Events](guide/events) - `screen.events$` and `screen.on()` report keys, focus, resizes, overlays,
  captured output, per-frame render stats, and the close.
- **Added**: [`width`, `strip`, `wrap`, `scan`, `clusterWidth`, and `escapeEnd`](guide/text) - wide characters,
  emoji, and combining marks measure as the terminal draws them.
- **Added**: [`cursor`, `erase`, `scroll`, `edit`, `osc`, and `resetTerminal`](guide/control) - grouped builders that
  return strings, with counts below one dropped rather than sent. `osc` covers titles, hyperlinks, notifications,
  the clipboard, and iTerm2 marks, badges, attention, and tab colors.
- **Added**: [Terminal queries](guide/queries) - `query`, `getCursorPosition`, `getTerminalSize`, `getPixelSize`,
  `getDeviceAttributes`, `getBackgroundColor`, and `isDarkBackground`, with `TerminalClass` and `DeviceFeature`.
- **Added**: [`controlSequence`, `privateMode`, `operatingSystemCommand`, `escapeSequence`](guide/escape), the
  sequence constants they build on, and `PrivateMode` and `CursorStyle` as plain objects that are safe under
  `isolatedModules`. `privateMode` takes several modes and closes them in reverse.
- **Added**: [`channel`, `hex`, and `parseHex`](guide/xterm#color-helpers).
- **Changed**: A nested [`xterm`](guide/xterm#nesting) chain reopens the outer style after the inner one closes,
  instead of letting the inner reset run to the end of the text. Two styles that share a reset, such as `bold` and
  `dim`, both end where they should.
- **Changed**: An `xterm` chain returns an empty string unchanged, so styling a blank writes nothing.
- **Changed**: [`rgb` and `bgRgb`](guide/xterm#rgb-and-hex-colors) round and clamp a finite component to `0`-`255`
  rather than passing it through. A component that is not a finite number still throws.
- **Changed**: `xterm` is a plain object of getters rather than a `Proxy`, and a named style read from the root is
  cached, so `xterm.red` allocates nothing after its first read.
- **Changed**: Nothing runs when the module loads. The segmenter and the patterns that text measuring needs are
  created on first use.
- **Changed**: Node.js 22 or newer is required.
- **Migration**: The package has a single entry point. The `/ansi.component`, `/xterm.component`, and
  `/shadow.service` subpaths are gone, so import everything from `@remotex-labs/xansi`.
- **Migration**: `ShadowRenderer` is removed. Build the view from nodes and let the [`Screen`](guide/screen) diff it.
- **Migration**: The `ANSI` constants, `writeRaw`, and `moveCursor` are removed in favor of the
  [terminal control builders](guide/control) and a plain stream write.
- **Migration**: `stripAnsi` is now [`strip`](guide/text#strip).

| v1                        | v2                                                               |
|---------------------------|------------------------------------------------------------------|
| `writeRaw(text)`          | `process.stdout.write(text)`                                     |
| `moveCursor(row, column)` | `cursor.to(row, column)`                                         |
| `ANSI.HIDE_CURSOR`        | `cursor.hide()`                                                  |
| `ANSI.SHOW_CURSOR`        | `cursor.show()`                                                  |
| `ANSI.CLEAR_SCREEN`       | `erase.screen() + cursor.to(1)`                                  |
| `ANSI.CLEAR_LINE`         | `erase.lineRight()`                                              |
| `ANSI.SAVE_CURSOR`        | `controlSequence('s')`, or `cursor.save()` to keep the style too |
| `ANSI.RESTORE_CURSOR`     | `controlSequence('u')`, or `cursor.restore()`                    |
| `stripAnsi(text)`         | `strip(text)`                                                    |
| `new ShadowRenderer(...)` | `new Screen(root)` with [nodes](guide/layout)                    |

## Earlier releases

- [v1.3.x](/v1.3.x/release) - `CURSOR_LINE_START`, `clear()` split from `clearScreen()`, and the pure `xterm` chain
  (archived docs).
- [v1.2.x](/v1.2.x/release) - `writeBlock`, `flushToTerminal`, and 256-color parsing (archived docs).
- [v1.1.x](/v1.1.x/release) - `NO_COLOR` support and the exported chain types (archived docs).

## See also

- [Getting Started](guide)
- [Screen](guide/screen)
