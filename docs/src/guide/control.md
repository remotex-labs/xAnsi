# Terminal Control

Grouped builders for the sequences that move the cursor, clear, scroll, edit the grid in place, and talk to the
window. Every method returns a string and writes nothing, so a sequence can go to a stream, into a test assertion, or
into a longer string built for one write.

## Import

```ts
import { cursor, erase, scroll, edit, osc, resetTerminal, CursorStyle, xterm } from '@remotex-labs/xansi';
```

```ts
process.stdout.write(cursor.hide() + erase.screen() + cursor.to(5, 10) + 'Hello' + cursor.show());
```

Rows and columns are 1-based, as the terminal counts them. A count below one returns an empty string, since a
terminal reads a count of `0` as `1`, so a computed count of zero does nothing instead of moving one cell.

## `cursor`

| Method                 | Sequence       | Effect                                     |
|------------------------|----------------|--------------------------------------------|
| `to(row, column?)`     | `CSI r ; c H`  | Moves to a cell. `column` defaults to `1`. |
| `column(column)`       | `CSI n G`      | Moves to a column on the current row.      |
| `up(count?)`           | `CSI n A`      | Moves up.                                  |
| `down(count?)`         | `CSI n B`      | Moves down.                                |
| `forward(count?)`      | `CSI n C`      | Moves right.                               |
| `back(count?)`         | `CSI n D`      | Moves left.                                |
| `nextLine(count?)`     | `CSI n E`      | Moves down to the first column.            |
| `previousLine(count?)` | `CSI n F`      | Moves up to the first column.              |
| `save()`               | `ESC 7`        | Saves the position and the style.          |
| `restore()`            | `ESC 8`        | Restores them.                             |
| `show()` / `hide()`    | `CSI ? 25 h/l` | Shows or hides the cursor.                 |
| `style(style)`         | `CSI n SP q`   | Sets the shape from `CursorStyle`.         |

```ts
cursor.to(5, 10);                     // '\x1b[5;10H'
cursor.up(0);                         // '' - nothing to move
cursor.style(CursorStyle.SteadyBar);  // '\x1b[6 q'
```

`CursorStyle` names the shapes: `Default`, `BlinkingBlock`, `SteadyBlock`, `BlinkingUnderline`, `SteadyUnderline`,
`BlinkingBar`, and `SteadyBar`. Set `CursorStyle.Default` on the way out so the user gets back the shape that they
configured. `CursorStyleType` is the union of its values, for a parameter that takes a shape.

## `erase`

| Method          | Sequence  | Clears                                            |
|-----------------|-----------|---------------------------------------------------|
| `screen()`      | `CSI 2 J` | The whole screen, keeping the scrollback.         |
| `below()`       | `CSI J`   | From the cursor to the bottom.                    |
| `above()`       | `CSI 1 J` | From the top to the cursor.                       |
| `scrollback()`  | `CSI 3 J` | The scrollback, leaving the screen alone.         |
| `line()`        | `CSI 2 K` | The whole line.                                   |
| `lineRight()`   | `CSI K`   | From the cursor to the end of the line.           |
| `lineLeft()`    | `CSI 1 K` | From the start of the line to the cursor.         |
| `chars(count?)` | `CSI n X` | Characters to the right, without moving the rest. |

## `scroll`

| Method                | Sequence      | Effect                                 |
|-----------------------|---------------|----------------------------------------|
| `up(count?)`          | `CSI n S`     | Scrolls the region up.                 |
| `down(count?)`        | `CSI n T`     | Scrolls the region down.               |
| `region(top, bottom)` | `CSI t ; b r` | Limits scrolling to a band of rows.    |
| `region()`            | `CSI r`       | Resets the region to the whole screen. |

A scroll region keeps the rows outside it in place, which is how a status bar stays at the bottom while output
scrolls above it:

```ts
const { rows } = process.stdout;

process.stdout.write(scroll.region(1, rows - 1) + cursor.to(rows - 1));
setInterval(() => {
    process.stdout.write('another log line\n');
    process.stdout.write(cursor.save() + cursor.to(rows) + xterm.inverse(' status ') + erase.lineRight() + cursor.restore());
}, 500);
```

## `edit`

Editing the grid in place is cheaper than redrawing it, and it stays inside the scroll region.

| Method                | Sequence  | Effect                                              |
|-----------------------|-----------|-----------------------------------------------------|
| `insertLines(count?)` | `CSI n L` | Inserts blank lines, pushing the rest down.         |
| `deleteLines(count?)` | `CSI n M` | Deletes lines, pulling the rest up.                 |
| `insertChars(count?)` | `CSI n @` | Inserts blanks, pushing the rest of the line right. |
| `deleteChars(count?)` | `CSI n P` | Deletes characters, pulling the rest left.          |

## `osc`

The operating system commands end with the bell byte, which more terminals accept than `ESC \`. A terminal that does
not know a command ignores it, so only the text around it shows.

| Method                 | Effect                                                         | Terminals                                              |
|------------------------|----------------------------------------------------------------|--------------------------------------------------------|
| `title(text, target?)` | Sets the window and tab title. `1` is the tab, `2` the window. | Almost all.                                            |
| `hyperlink(text, url)` | Makes the text a clickable link.                               | iTerm2, kitty, WezTerm, VTE, Windows Terminal, VS Code |
| `notify(message)`      | Posts a desktop notification.                                  | iTerm2, kitty, WezTerm, Windows Terminal               |
| `clipboard(text)`      | Copies UTF-8 text to the system clipboard.                     | Most, some after asking the user                       |
| `mark()`               | Marks the line, so the user can jump back to it.               | iTerm2                                                 |
| `attention(kind?)`     | Bounces the dock icon, or fireworks with `'fireworks'`.        | iTerm2                                                 |
| `badge(text?)`         | Draws a large faint badge over the session.                    | iTerm2                                                 |
| `tabColor(color?)`     | Colors the tab, or resets it without an argument.              | iTerm2                                                 |

```ts
console.log(`See ${ osc.hyperlink('the docs', 'https://remotex-labs.github.io/xAnsi/') }`);

process.stdout.write(osc.title('xJet - running'));
process.stdout.write(failed ? osc.tabColor({ red: 220, green: 50, blue: 50 }) : osc.tabColor());
process.stdout.write(osc.notify('Tests finished'));
```

## `resetTerminal`

One string that turns off everything a terminal program commonly turns on: it shows the cursor and resets its shape,
the style, and the scroll region, leaves the alternate screen, turns off mouse, focus, paste, and synchronized output,
and turns line wrapping back on.

```ts
process.on('exit', () => process.stdout.write(resetTerminal()));
```

A [Screen](/guide/screen) undoes exactly the modes that it turned on, so it does not need this. It is for a program
that writes sequences directly, or for cleaning up after a crash left the terminal in a mode.

## See also

- [Escape Sequences](/guide/escape)
- [Terminal Queries](/guide/queries)
- [Screen](/guide/screen)
- [Inline Progress Bars](/guide/progress)
