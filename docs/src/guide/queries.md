# Terminal Queries

Ask the terminal about itself: where the cursor is, how big the window is, what it supports, and what color its
background is. The terminal answers on the input as if the user had typed it, so every query waits for that answer
with a timeout.

## Import

```ts
import { getCursorPosition, getTerminalSize, getBackgroundColor, isDarkBackground } from '@remotex-labs/xansi';
```

## Picking a palette

The most common use is choosing colors that stay readable on the user's theme:

```ts
const dark = await isDarkBackground().catch(() => true);   // assume dark when the terminal stays silent
const muted = dark ? xterm.gray : xterm.darkGray;
```

`isDarkBackground` reads the background with `getBackgroundColor` and compares its brightness, the ITU-R BT.601
luma, with the middle of the range.

## The queries

| Function                | Asks with    | Resolves to                              |
|-------------------------|--------------|------------------------------------------|
| `getCursorPosition()`   | `CSI 6 n`    | `{ row, column }`, 1-based               |
| `getTerminalSize()`     | `CSI 18 t`   | `{ rows, columns }`                      |
| `getPixelSize()`        | `CSI 14 t`   | `{ width, height }` in pixels            |
| `getDeviceAttributes()` | `CSI c`      | `{ terminal, features }`                 |
| `getBackgroundColor()`  | `OSC 11 ; ?` | `{ red, green, blue }`, each `0`-`255`   |
| `isDarkBackground()`    | `OSC 11 ; ?` | `true` when the background reads as dark |

```ts
await getCursorPosition();   // { row: 12, column: 1 }
await getTerminalSize();     // { rows: 40, columns: 120 }

const { terminal, features } = await getDeviceAttributes();
terminal === TerminalClass.VT220;        // the conformance level
features.has(DeviceFeature.Sixel);       // whether the terminal draws images
```

`TerminalClass` names the levels (`VT100` to `VT500`) and `DeviceFeature` names the features, such as `Sixel`,
`AnsiColor`, `RectangularEditing`, and `Columns132`. A feature on the list is one the terminal claims, which is a
stronger signal than its `TERM` value.

## Options

Every query takes an optional `QueryOptionsInterface`:

| Option    | Default                     | Effect                                         |
|-----------|-----------------------------|------------------------------------------------|
| `timeout` | `200`                       | Milliseconds to wait before the query rejects. |
| `input`   | `process.stdin`             | The stream that the answer arrives on.         |
| `write`   | a write to `process.stdout` | Sends the request.                             |

```ts
await getBackgroundColor({ timeout: 50 });
```

## Types

| Type                        | Fields                                        |
|-----------------------------|-----------------------------------------------|
| `CursorPositionInterface`   | `row`, `column`, both 1-based                 |
| `TerminalSizeInterface`     | `rows`, `columns`                             |
| `PixelSizeInterface`        | `width`, `height`                             |
| `DeviceAttributesInterface` | `terminal`, and `features` as a `Set<number>` |
| `ColorInterface`            | `red`, `green`, `blue`, each `0`-`255`        |
| `QueryOptionsInterface`     | `timeout`, `input`, `write`                   |

## Errors

A query rejects with `The terminal can only be queried from a TTY` when the input is not a terminal, and with
`Timed out waiting for the terminal to answer` when nothing comes back in time. A terminal that does not know a
request never answers, so the timeout is what ends the wait. Catch it and fall back to a default.

## How it waits

`query()` is the building block behind every function above:

```ts
import { query } from '@remotex-labs/xansi';

const match = await query('\x1b[6n', /\x1b\[(\d+);(\d+)R/);
match[1]; // the row
```

It turns raw mode on, listens, writes the request, and cuts the answer out of whatever else arrives. Then it puts
raw mode and the stream back as they were. When nothing else was reading the input, the rest of what arrived goes
back onto the stream, so a key typed during the query is not lost.

::: info 🪟 Queries while a Screen runs
A running [Screen](/guide/screen) skips terminal answers instead of reading them as keys, so a query can run next to
it. The screen captures `process.stdout` by default, so pass a `write` that reaches the terminal, or ask before the
screen opens, which is the usual place for picking a palette.
:::

## See also

- [Terminal Control](/guide/control)
- [Screen](/guide/screen)
