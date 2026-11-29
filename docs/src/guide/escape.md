# Escape Sequences

The low-level builders that everything else in xAnsi is made of. For everyday use, the grouped builders on
[Terminal Control](/guide/control) read better, so `cursor.to(5, 10)` rather than `controlSequence('H', 5, 10)`.
Reach for these when a sequence has no named builder.

## Import

```ts
import { controlSequence, escapeSequence, operatingSystemCommand, privateMode, PrivateMode } from '@remotex-labs/xansi';
```

## Constants

| Constant                    | Value   | Use                                       |
|-----------------------------|---------|-------------------------------------------|
| `Escape`                    | `ESC`   | The byte that opens every sequence.       |
| `ControlSequenceIntroducer` | `ESC [` | Cursor, erase, style, and mode sequences. |
| `OperatingSystemCommand`    | `ESC ]` | Titles, hyperlinks, and the clipboard.    |
| `StringTerminator`          | `ESC \` | Ends an OSC sequence.                     |
| `Bell`                      | `BEL`   | Also ends an OSC sequence.                |

## `controlSequence`

Builds a CSI sequence from its final byte and its parameters.

```ts
controlSequence('H', 5, 10); // '\x1b[5;10H'
controlSequence('J', 2);     // '\x1b[2J'
controlSequence('r');        // '\x1b[r'
```

::: tip ⚡ Hot paths
`controlSequence` joins a rest parameter, which allocates on every call. In a loop that runs per cell, write the
sequence inline as a template string instead, as the screen does for its cursor moves.
:::

## `privateMode`

Builds the on and off pair of one or more DEC private modes, as a `TogglePrivateModeInterface` with read-only `open`
and `close` strings. The pair has the same shape as an [`xterm`](/guide/xterm#types) chain, so writing `open` now and
keeping `close` for later is the whole pattern.

```ts
const paste = privateMode(PrivateMode.BracketedPaste);
// { open: '\x1b[?2004h', close: '\x1b[?2004l' }

const mouse = privateMode(PrivateMode.MouseNormal, PrivateMode.MouseSgr);
// { open: '\x1b[?1000h\x1b[?1006h', close: '\x1b[?1006l\x1b[?1000l' }

process.stdout.write(mouse.open);
process.on('exit', () => process.stdout.write(mouse.close));
```

With several modes, `open` turns them on in the order given and `close` turns them off in reverse.

`PrivateMode` names every mode, and a bare number works as well. It is a plain object rather than an `enum`, so the
module runs no code when it loads, a bundler drops it when nothing reads it, and it is safe under `isolatedModules`.
`PrivateModeType` is the union of its values.

| Member                      | Mode   | `open` turns on                                   |
|-----------------------------|--------|---------------------------------------------------|
| `AutoWrap`                  | `7`    | Wrapping at the right margin.                     |
| `CursorBlink`               | `12`   | A blinking cursor.                                |
| `CursorVisible`             | `25`   | The cursor.                                       |
| `MouseNormal`               | `1000` | Click reports.                                    |
| `MouseButtonEvent`          | `1002` | Drag reports as well.                             |
| `MouseAnyEvent`             | `1003` | All motion reports.                               |
| `FocusEvents`               | `1004` | `ESC [ I` and `ESC [ O` on focus and blur.        |
| `MouseSgr`                  | `1006` | The SGR report format, needed for wide terminals. |
| `AlternateScroll`           | `1007` | The wheel as arrow keys on the alternate screen.  |
| `AlternateScreenSaveCursor` | `1049` | The alternate buffer, as `vim` and `less` use it. |
| `BracketedPaste`            | `2004` | Pastes wrapped in `ESC [ 200~` and `ESC [ 201~`.  |
| `SynchronizedOutput`        | `2026` | Holds the display until the matching `close`.     |

The object also names the rarer modes, such as `ApplicationCursorKeys`, `OriginMode`, `MouseUrxvt`, and
`AlternateScreen`.

## `operatingSystemCommand`

Builds an OSC sequence ended with the string terminator. [`osc`](/guide/control#osc) has named builders for the common
commands.

```ts
operatingSystemCommand(0, 'build');             // '\x1b]0;build\x1b\\'
operatingSystemCommand(8, '', 'https://x.dev'); // the start of a hyperlink
```

## `escapeSequence`

Builds a two-byte sequence.

```ts
escapeSequence('7'); // '\x1b7'
escapeSequence('c'); // '\x1bc' - a full terminal reset
```

## See also

- [Terminal Control](/guide/control)
- [Terminal Queries](/guide/queries)
