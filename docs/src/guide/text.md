# Text

Functions that read styled text the way a terminal draws it: how many columns it takes, where its escape sequences
are, and how it breaks across lines.

## Import

```ts
import { width, strip, wrap, scan, clusterWidth, escapeEnd } from '@remotex-labs/xansi';
```

## `width`

The number of terminal columns that text takes, with its escape sequences left out.

```ts
width('hello');               // 5
width(xterm.red('red'));      // 3
width('漢字');                // 4 - East Asian wide characters take two columns
width('👍');                  // 2
width('é');             // 1 - a combining mark joins the character before it
```

Printable ASCII returns its length without a walk, so measuring plain text costs a single loop.

::: warning 🧩 Combined emoji
A family or flag emoji is several code points joined into one picture. Terminals disagree on how many columns one
takes, so text that holds them can misalign by a column in some terminals.
:::

## `strip`

Removes every escape sequence. Text that holds no escape byte comes back as it came, without a copy.

```ts
strip(xterm.bold.red('x')); // 'x'
```

## `wrap`

Breaks text into lines no wider than a column count, at spaces where it can and at the edge where a word is too long
for any line.

```ts
wrap('the quick brown fox', 10); // [ 'the quick ', 'brown fox' ]
wrap('abcdefghijkl', 5);         // [ 'abcde', 'fghij', 'kl' ]
```

Escape sequences stay with the word that follows them and take no width. A line keeps no style of its own,
so a color opened on one line continues on the next only when the painter carries it, as the
[`Text`](/guide/layout#text) node does.

## `scan`

The single reader behind measuring, wrapping, and painting. It calls back once per grapheme cluster with its width,
and once per escape sequence with `-1`.

```ts
scan('\x1b[1mhi', (cell, size) => console.log(JSON.stringify(cell), size));
// "\u001b[1m" -1
// "h" 1
// "i" 1
```

Return `false` from the callback to stop early, which is how a painter quits at the right edge.

Text below U+0300 is read one code unit at a time. A run holding anything higher goes through `Intl.Segmenter`,
which the module creates on first use, so an emoji built from several code points still arrives as one cluster.

## Lower-level helpers

| Function                 | Returns                                                             |
|--------------------------|---------------------------------------------------------------------|
| `clusterWidth(cluster)`  | `0`, `1`, or `2` columns for one grapheme cluster.                  |
| `escapeEnd(text, start)` | The index just past the escape sequence at `start`, or `start + 1`. |

```ts
clusterWidth('漢');           // 2
escapeEnd('\x1b[31mred', 0); // 5
escapeEnd('\x1b', 0);        // 1 - a lone escape byte is consumed on its own
```

## See also

- [xTerm](/guide/xterm)
- [Layout](/guide/layout)
