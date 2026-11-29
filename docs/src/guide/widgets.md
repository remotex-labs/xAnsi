# Widgets

Ready-made [nodes](/guide/layout) for the common parts of a terminal app. Each one changes through `set()` and
redraws on the next frame.

## Import

```ts
import { Log, List, Progress, Spinner, Dialog, dialog, navigate } from '@remotex-labs/xansi';
```

## `Log`

A scrolling log that follows new lines until the user scrolls up.

```ts
const log = new Log().set({ limit: 500 });

log.write('step 1 ... ');
log.write('done\n');     // one line: 'step 1 ... done'
log.lines;               // [ 'step 1 ... done' ]
```

`write()` takes raw output, newlines included, and a write without a trailing newline leaves the line open for the
next one. An empty write adds nothing. The log keeps the newest `limit` lines. Pass a log as the screen's `capture` option to show console output
inside it.

| Member             | Description                                                         |
|--------------------|---------------------------------------------------------------------|
| `write(text)`      | Appends text, splitting it at newlines.                             |
| `scrollTo(offset)` | Scrolls to a line. `0` is the oldest, `Infinity` the newest.        |
| `lines`            | The lines, oldest first.                                            |
| `limit`            | The most lines kept. Defaults to `1000`.                            |
| `follow`           | Whether the view sticks to the newest line.                         |
| `offset`, `end`    | The first line in view, and the largest offset that fills the view. |

Scrolling up turns `follow` off, and scrolling back to the bottom turns it on again.

## `List`

A list to pick one item from, or several with `multiple` set.

```ts
const list = new List([ 'red', 'green', { label: 'blue', disabled: true } ]);
list.onSubmit = (): void => console.log(list.value); // 'red'
```

`new List<T>(items)` takes strings or `OptionInterface<T>` objects, and `T` is the type that `value` and `values`
report.

| `OptionInterface` field | Description                                          |
|-------------------------|------------------------------------------------------|
| `label`                 | The text shown for the item.                         |
| `value`                 | The value reported for it. Defaults to the label.    |
| `disabled`              | Whether the cursor skips it. It still draws, dimmed. |

The cursor skips disabled items, a click moves the cursor, space toggles an item in a multiple list, and Enter
calls `onSubmit`.

| Member       | Description                                     |
|--------------|-------------------------------------------------|
| `items`      | The items.                                      |
| `index`      | The item under the cursor.                      |
| `value`      | The value under the cursor.                     |
| `values`     | The values toggled on, in list order.           |
| `multiple`   | Whether space toggles items.                    |
| `selected`   | The indexes toggled on.                         |
| `move(rows)` | Moves the cursor, stepping over disabled items. |
| `onSubmit`   | Called with the list on Enter.                  |

## `Progress`

A one-row bar with an optional label after it.

```ts
const bar = new Progress().set({ total: 20 });
bar.set({ value: 5, label: '5/20' });
bar.set({ style: xterm.red });   // color the filled part
```

| Field    | Default       | Effect                         |
|----------|---------------|--------------------------------|
| `value`  | `0`           | The amount done.               |
| `total`  | `100`         | The amount that fills the bar. |
| `label`  | `''`          | The text after the bar.        |
| `style`  | `xterm.green` | Colors the filled part.        |
| `height` | `1`           | A bar is one row.              |

## `Spinner`

A one-row spinner with a label. It animates while it is in the tree and costs nothing once it leaves it.

```ts
const spinner = new Spinner().set({ label: 'Installing' });
spinner.set({ frames: '◐◓◑◒', interval: 120 });
```

| Field      | Default              | Effect                                  |
|------------|----------------------|-----------------------------------------|
| `label`    | `''`                 | The text after the spinner.             |
| `frames`   | `'⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'`       | The animation, one character per frame. |
| `interval` | `80`                 | Milliseconds per frame.                 |
| `style`    | `xterm.canaryYellow` | Colors the frame.                       |
| `height`   | `1`                  | A spinner is one row.                   |

## `Dialog`

A bordered message with a row of buttons, created with `new Dialog(message, buttons?)` and meant for
[`screen.open()`](/guide/screen#overlays). Left, Right, and
Tab move between the buttons. Enter or space closes the dialog with the button index, and Escape closes it with
`-1`.

| Member    | Default    | Description                                      |
|-----------|------------|--------------------------------------------------|
| `buttons` | `[ 'OK' ]` | The button labels.                               |
| `index`   | `0`        | The button under the cursor.                     |
| `onClose` | none       | Called with the chosen index, or `-1` on Escape. |
| `title`   | none       | The title in the border.                         |

A dialog is a [`Box`](/guide/layout#box) with a round border, a padding of `1`, a width of `54`, and `xterm.cyan` as
its style, and any of those can change with `set()`. Its `onClose` does not remove it from the screen, which is
the job of the function that `screen.open()` returned:

```ts
const box = new Dialog('Delete the file?', [ 'Yes', 'No' ]).set({ title: 'Confirm' });
const close = screen.open(box);

box.onClose = (index): void => {
    close();
    if (index === 0) remove();
};
```

`dialog()` wraps the whole flow in a promise:

```ts
const answer = await dialog(screen, 'Overwrite the file?', [ 'Yes', 'No' ], 'Confirm');

if (answer === 0) save();
```

## `navigate`

Reads a navigation key as a number of rows to move. `List` and `Log` use it, and a custom scrolling widget can use it
so every list in an app answers the same keys.

```ts
key(key: KeyInterface): boolean {
    const rows = navigate(key, this.h - 1); // ±1, ±page, or ±Infinity for Home and End
    if (rows) this.scrollBy(rows);

    return rows !== 0;
}
```

| Keys                     | Returns     |
|--------------------------|-------------|
| `up`, `k`, `wheelUp`     | `-1`        |
| `down`, `j`, `wheelDown` | `1`         |
| `pageUp`                 | `-page`     |
| `pageDown`               | `page`      |
| `home`                   | `-Infinity` |
| `end`                    | `Infinity`  |
| anything else            | `0`         |

## See also

- [Layout](/guide/layout)
- [Events](/guide/events)
- [Live Test Runner](/guide/test-runner)
- [Inline Progress Bars](/guide/progress)
